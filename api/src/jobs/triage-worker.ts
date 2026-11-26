import { PrismaClient } from '@prisma/client'
import { classifyTicket } from '../integrations/ai-client'
import { env } from '../config/env'

const prisma = new PrismaClient({
  datasources: { db: { url: env.DATABASE_URL } },
})

const interval = env.TRIAGE_INTERVAL_MS

async function runOnce() {
  const tickets = await prisma.ticket.findMany({
    where: { triageStatus: 'pending' },
    orderBy: { createdAt: 'asc' },
    take: 10,
  })

  for (const ticket of tickets) {
    try {
      const result = await classifyTicket(ticket)
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { category: result.category, priority: result.priority, triageStatus: 'done' },
      })
    } catch {
      await prisma.ticket.update({ where: { id: ticket.id }, data: { triageStatus: 'failed' } })
    }
  }
}

async function loop() {
  try {
    await runOnce()
  } catch {
    // Tratamento silencioso em produção
  }
  setTimeout(loop, interval)
}

loop()
