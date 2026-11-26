import { Router } from 'express'
import { requireAuth, requireRole } from '../middlewares/auth'
import { getTicketStats } from '../../services/stats-service'

const router = Router()

router.get('/', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const stats = await getTicketStats()
    res.json(stats)
  } catch (err) {
    next(err)
  }
})

export default router
