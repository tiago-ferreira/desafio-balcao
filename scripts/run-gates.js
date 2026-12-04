#!/usr/bin/env node

import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const ROOT_DIR = process.cwd()
const violations = new Set()
const toolErrors = []

function addViolation(rule, file, extra = '') {
  // Normaliza o caminho relativo ao root
  let rel = path.relative(ROOT_DIR, path.resolve(ROOT_DIR, file))
  if (rel.startsWith('./')) rel = rel.slice(2)
  if (extra) {
    violations.add(`${rule} ${rel} ${extra}`)
  } else {
    violations.add(`${rule} ${rel}`)
  }
}

// -----------------------------------------------------------------------------
// G1: TypeScript Typecheck (api e web)
// -----------------------------------------------------------------------------
function checkTypes() {
  const dirs = ['api', 'web']
  for (const dir of dirs) {
    try {
      execSync('npx tsc --noEmit', { cwd: path.join(ROOT_DIR, dir), stdio: 'pipe' })
    } catch (err) {
      const output = (err.stdout?.toString() || '') + '\n' + (err.stderr?.toString() || '')
      const lines = output.split('\n')
      let matched = false
      for (const line of lines) {
        // Ex: src/services/contagem-pendentes.ts(3,10): error TS2322...
        const match = line.match(/^([^(]+)\(\d+,\d+\):\s*error\s*TS\d+:/)
        if (match) {
          const filePath = path.join(dir, match[1].trim())
          addViolation('G1', filePath)
          matched = true
        }
      }
      if (!matched) {
        const stderr = output.trim() || err.message
        toolErrors.push(`TypeScript (${dir}) falhou ao executar: ${stderr}`)
      }
    }
  }
}

// -----------------------------------------------------------------------------
// G2 & G12: ESLint (any, unused vars/imports e console.log)
// -----------------------------------------------------------------------------
function checkLint() {
  try {
    execSync('npx --no-install eslint --max-warnings=0 -f json "api/src/**/*.{ts,tsx}" "web/src/**/*.{ts,tsx}"', {
      cwd: ROOT_DIR,
      stdio: 'pipe',
    })
  } catch (err) {
    const stdout = err.stdout?.toString() || ''
    try {
      const results = JSON.parse(stdout)
      for (const res of results) {
        if (!res.messages || res.messages.length === 0) continue
        for (const msg of res.messages) {
          if (msg.ruleId === 'no-console') {
            addViolation('G12', res.filePath)
          } else {
            addViolation('G2', res.filePath)
          }
        }
      }
    } catch {
      const stderr = err.stderr?.toString().trim() || err.message
      toolErrors.push(`ESLint falhou ao executar (rode "npm run up" ou "npm install" na raiz): ${stderr}`)
    }
  }
}

// -----------------------------------------------------------------------------
// G3: Testes Unitários da API (api/src/**/*.test.ts)
// -----------------------------------------------------------------------------
function checkUnitTests() {
  try {
    execSync('npm test', { cwd: path.join(ROOT_DIR, 'api'), stdio: 'pipe' })
  } catch (err) {
    const output = (err.stdout?.toString() || '') + '\n' + (err.stderr?.toString() || '')
    const lines = output.split('\n')
    let matched = false
    for (const line of lines) {
      // Vitest output: FAIL src/services/conferencia.test.ts
      const match = line.match(/FAIL\s+([^\s[]+\.test\.tsx?)/)
      if (match) {
        addViolation('G3', path.join('api', match[1].trim()))
        matched = true
      }
    }
    if (!matched) {
      const stderr = output.trim() || err.message
      toolErrors.push(`Testes unitários (G3) falharam ao executar: ${stderr}`)
    }
  }
}

// -----------------------------------------------------------------------------
// G4, G6, G7, G8, G9, G11: Dependency-Cruiser
// -----------------------------------------------------------------------------
function checkDependencies() {
  try {
    const raw = execSync(
      'npx --no-install depcruise --config .dependency-cruiser.cjs --output-type json api/src web/src',
      { cwd: ROOT_DIR, stdio: 'pipe' }
    ).toString()
    if (!parseDepcruise(raw)) {
      toolErrors.push('dependency-cruiser retornou saída inválida.')
    }
  } catch (err) {
    const raw = err.stdout?.toString() || ''
    if (!parseDepcruise(raw)) {
      const stderr = err.stderr?.toString().trim() || err.message
      toolErrors.push(`dependency-cruiser falhou ao executar (rode "npm run up" ou "npm install" na raiz): ${stderr}`)
    }
  }
}

function parseDepcruise(rawJson) {
  if (!rawJson) return false
  try {
    // depcruise pode imprimir avisos antes do json
    const jsonStart = rawJson.indexOf('{')
    if (jsonStart === -1) return false
    const data = JSON.parse(rawJson.slice(jsonStart))
    if (!data.summary || !data.summary.violations) return false

    for (const v of data.summary.violations) {
      const rule = v.rule.name
      const fromFile = v.from
      addViolation(rule, fromFile)
      if (rule === 'G9' && v.to) {
        addViolation('G9', v.to)
      }
    }
    return true
  } catch {
    return false
  }
}

// -----------------------------------------------------------------------------
// G5: Isolamento de process.env e import.meta.env
// -----------------------------------------------------------------------------
function checkEnvUsage() {
  function scanDir(dir, pattern, allowedPrefix) {
    if (!fs.existsSync(dir)) return
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        scanDir(fullPath, pattern, allowedPrefix)
      } else if (entry.isFile() && /\.(ts|tsx|js|mjs)$/.test(entry.name)) {
        const rel = path.relative(ROOT_DIR, fullPath)
        if (rel.startsWith(allowedPrefix)) continue
        const content = fs.readFileSync(fullPath, 'utf8')
        if (pattern.test(content)) {
          addViolation('G5', rel)
        }
      }
    }
  }

  scanDir(path.join(ROOT_DIR, 'api/src'), /process\.env/, 'api/src/config/')
  scanDir(path.join(ROOT_DIR, 'web/src'), /import\.meta\.env/, 'web/src/config/')
}

// -----------------------------------------------------------------------------
// G10: Knip (dead code, unused exports, unused dependencies)
// -----------------------------------------------------------------------------
function checkKnip() {
  let raw = ''
  let execErr = null
  try {
    raw = execSync('npx --no-install knip --reporter json', { cwd: ROOT_DIR, stdio: 'pipe' }).toString()
  } catch (err) {
    execErr = err
    raw = err.stdout?.toString() || ''
  }

  if (!raw) {
    if (execErr) {
      const stderr = execErr.stderr?.toString().trim() || execErr.message
      toolErrors.push(`knip falhou ao executar (rode "npm run up" ou "npm install" na raiz): ${stderr}`)
    }
    return
  }
  try {
    const jsonStart = raw.indexOf('{')
    if (jsonStart === -1) {
      if (execErr) {
        const stderr = execErr.stderr?.toString().trim() || execErr.message
        toolErrors.push(`knip falhou ao executar (rode "npm run up" ou "npm install" na raiz): ${stderr}`)
      }
      return
    }
    const data = JSON.parse(raw.slice(jsonStart))
    if (Array.isArray(data.files)) {
      for (const unusedFile of data.files) {
        addViolation('G10', unusedFile)
      }
    }
    if (!data.issues) return

    for (const issue of data.issues) {
      const file = issue.file
      if (issue.files && issue.files.length > 0) {
        addViolation('G10', file)
      }
      if (issue.exports && issue.exports.length > 0) {
        addViolation('G10', file)
      }
      if (issue.types && issue.types.length > 0) {
        addViolation('G10', file)
      }
      if (issue.dependencies && issue.dependencies.length > 0) {
        for (const dep of issue.dependencies) {
          addViolation('G10', file, dep.name)
        }
      }
      if (issue.devDependencies && issue.devDependencies.length > 0) {
        for (const dep of issue.devDependencies) {
          addViolation('G10', file, dep.name)
        }
      }
    }
  } catch {
    if (execErr) {
      const stderr = execErr.stderr?.toString().trim() || execErr.message
      toolErrors.push(`knip falhou ao executar (rode "npm run up" ou "npm install" na raiz): ${stderr}`)
    }
  }
}

// -----------------------------------------------------------------------------
// Execução de todas as checagens
// -----------------------------------------------------------------------------
checkTypes()
checkLint()
checkUnitTests()
checkDependencies()
checkEnvUsage()
checkKnip()

// Imprime a lista final padronizada
const sortedViolations = Array.from(violations).sort()
for (const v of sortedViolations) {
  console.log(v)
}

for (const errMsg of toolErrors) {
  console.error(errMsg)
}

if (sortedViolations.length > 0 || toolErrors.length > 0) {
  process.exit(1)
} else {
  console.log('Todos os gates passaram com sucesso!')
  process.exit(0)
}
