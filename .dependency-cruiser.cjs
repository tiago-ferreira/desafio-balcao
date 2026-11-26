/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'G4',
      comment: 'HTTP routes cannot import Prisma or Repositories',
      severity: 'error',
      from: { path: '^api/src/http' },
      to: { path: ['(@prisma/client|prisma)', '^api/src/repositories'] },
    },
    {
      name: 'G6',
      comment: 'Services cannot import Express, Multer, or HTTP modules (including type imports)',
      severity: 'error',
      from: { path: '^api/src/services' },
      to: { path: ['(express|@types/express|multer|@types/multer)', '^api/src/http'] },
    },
    {
      name: 'G7',
      comment: 'OpenAI can only be imported in api/src/integrations/',
      severity: 'error',
      from: { pathNot: '^api/src/integrations' },
      to: { path: 'openai' },
    },
    {
      name: 'G8',
      comment: 'Web cannot import anything from API (including type imports)',
      severity: 'error',
      from: { path: '^web' },
      to: { path: '^api' },
    },
    {
      name: 'G9',
      comment: 'No circular dependencies in api/src or web/src',
      severity: 'error',
      from: { path: ['^api/src', '^web/src'] },
      to: { circular: true },
    },
    {
      name: 'G11',
      comment: 'Repositories cannot import Express or HTTP modules',
      severity: 'error',
      from: { path: '^api/src/repositories' },
      to: { path: ['(express|@types/express)', '^api/src/http'] },
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    tsPreCompilationDeps: true,
  },
}
