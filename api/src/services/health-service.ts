import { prisma } from '../repositories/prisma'

export async function checkDatabaseHealth(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`
}
