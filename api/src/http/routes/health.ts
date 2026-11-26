import { Router } from 'express'
import { checkDatabaseHealth } from '../../services/health-service'

const router = Router()

router.get('/', async (_req, res) => {
  try {
    await checkDatabaseHealth()
    res.json({ status: 'ok', db: 'ok' })
  } catch {
    res.status(503).json({ error: 'db_unavailable', message: 'Banco de dados não responde' })
  }
})

export default router
