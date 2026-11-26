import { prisma } from '../repositories/prisma'

export interface StatsResult {
  byStatus: Record<string, number>
  byCategory: Record<string, number>
  byPriority: Record<string, number>
}

export async function getTicketStats(): Promise<StatsResult> {
  const [statusRows, categoryRows, priorityRows] = await Promise.all([
    prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } }),
    prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } }),
  ])

  const byStatus: Record<string, number> = { open: 0, in_progress: 0, resolved: 0 }
  for (const row of statusRows) {
    byStatus[row.status] = row._count._all
  }

  const byCategory: Record<string, number> = {
    billing: 0,
    technical: 0,
    account: 0,
    other: 0,
    untriaged: 0,
  }
  for (const row of categoryRows) {
    byCategory[row.category || 'untriaged'] = row._count._all
  }

  const byPriority: Record<string, number> = {
    low: 0,
    medium: 0,
    high: 0,
    urgent: 0,
    untriaged: 0,
  }
  for (const row of priorityRows) {
    byPriority[row.priority || 'untriaged'] = row._count._all
  }

  return { byStatus, byCategory, byPriority }
}
