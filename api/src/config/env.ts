import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.string().default('postgresql://balcao:balcao@localhost:5432/balcao'),
  DATABASE_URL_TEST: z.string().optional().default(''),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  JWT_SECRET: z.string().default('dev-secret'),
  AI_MODE: z.enum(['fake', 'openai']).default('fake'),
  OPENAI_API_KEY: z.string().optional().default(''),
  UPLOAD_DIR: z.string().default('/tmp/balcao/uploads'),
  TRIAGE_INTERVAL_MS: z.coerce.number().default(2000),
  CORS_ORIGIN: z.string().optional(),
})

export const env = schema.parse(process.env)
