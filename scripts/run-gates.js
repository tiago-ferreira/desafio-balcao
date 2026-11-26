#!/usr/bin/env node

import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const ROOT_DIR = process.cwd()
const violations = new Set()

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
      const output = err.stdout?.toString() || ''
      const lines = output.split('\n')
      for (const line of lines) {
        // Ex: src/services/contagem-pendentes.ts(3,10): error TS2322...
        const match = line.match(/^([^(]+)\(\d+,\d+\):\s*error\s*TS\d+:/)
        if (match) {
          const filePath = path.join(dir, match[1].trim())
          addViolation('G1', filePath)
        }
      }
    }
  }
}

// -----------------------------------------------------------------------------
// G2 & G12: ESLint (any, unused vars/imports e console.log)
// -----------------------------------------------------------------------------
function checkLint() {
  try {
    execSync('npx eslint -f json "api/src/**/*.{ts,tsx}" "web/src/**/*.{ts,tsx}"', {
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
      // Ignora erro de parse de JSON se output não for JSON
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
    const output = (err.stdout?.toString() || '') + (err.stderr?.toString() || '')
    const lines = output.split('\n')
    for (const line of lines) {
      // Vitest output: FAIL src/services/conferencia.test.ts > ...
      const match = line.match(/FAIL\s+(src\/.*\.test\.ts)/)
      if (match) {
        addViolation('G3', path.join('api', match[1].trim()))
      }
    }
  }
}

// -----------------------------------------------------------------------------
// G4, G6, G7, G8, G9, G11: Dependency-Cruiser
// -----------------------------------------------------------------------------
function checkDependencies() {
  try {
    const raw = execSync(
      'npx depcruise --config .dependency-cruiser.cjs --output-type json api/src web/src',
      { cwd: ROOT_DIR, stdio: 'pipe' }
    ).toString()
    parseDepcruise(raw)
  } catch (err) {
    const raw = err.stdout?.toString() || ''
    parseDepcruise(raw)
  }
}

function parseDepcruise(rawJson) {
  if (!rawJson) return
  try {
    // depcruise pode imprimir avisos antes do json
    const jsonStart = rawJson.indexOf('{')
    if (jsonStart === -1) return
    const data = JSON.parse(rawJson.slice(jsonStart))
    if (!data.summary || !data.summary.violations) return

    for (const v of data.summary.violations) {
      const rule = v.rule.name
      const fromFile = v.from
      addViolation(rule, fromFile)
      if (rule === 'G9' && v.to) {
        addViolation('G9', v.to)
      }
    }
  } catch {
    // fallback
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
  try {
    raw = execSync('npx knip --reporter json', { cwd: ROOT_DIR, stdio: 'pipe' }).toString()
  } catch (err) {
    raw = err.stdout?.toString() || ''
  }

  if (!raw) return
  try {
    const jsonStart = raw.indexOf('{')
    if (jsonStart === -1) return
    const data = JSON.parse(raw.slice(jsonStart))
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
    }
  } catch {
    // fallback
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

if (sortedViolations.length > 0) {
  process.exit(1)
} else {
  console.log('Todos os gates passaram com sucesso!')
  process.exit(0)
}
