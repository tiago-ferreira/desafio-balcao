import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10)
  const agentPasswordHash = await bcrypt.hash('Agente@123', 10)
  const customerPasswordHash = await bcrypt.hash('Cliente@123', 10)

  const admin = await prisma.user.upsert({
    where: { email: 'admin@balcao.dev' },
    update: {
      name: 'Admin',
      passwordHash: adminPasswordHash,
      role: 'admin',
    },
    create: {
      name: 'Admin',
      email: 'admin@balcao.dev',
      passwordHash: adminPasswordHash,
      role: 'admin',
    },
  })

  const agent = await prisma.user.upsert({
    where: { email: 'agente@balcao.dev' },
    update: {
      name: 'Ana Atendente',
      passwordHash: agentPasswordHash,
      role: 'agent',
    },
    create: {
      name: 'Ana Atendente',
      email: 'agente@balcao.dev',
      passwordHash: agentPasswordHash,
      role: 'agent',
    },
  })

  const customer = await prisma.user.upsert({
    where: { email: 'cliente@balcao.dev' },
    update: {
      name: 'Carlos Cliente',
      passwordHash: customerPasswordHash,
      role: 'customer',
    },
    create: {
      name: 'Carlos Cliente',
      email: 'cliente@balcao.dev',
      passwordHash: customerPasswordHash,
      role: 'customer',
    },
  })

  // Seed idempotente para tickets
  const ticket1Title = 'Não consigo emitir a segunda via do boleto'
  const t1 = await prisma.ticket.findFirst({
    where: { customerId: customer.id, title: ticket1Title },
  })
  if (!t1) {
    await prisma.ticket.create({
      data: {
        title: ticket1Title,
        description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
        customerId: customer.id,
      },
    })
  }

  const ticket2Title = 'Erro ao salvar o perfil'
  const t2 = await prisma.ticket.findFirst({
    where: { customerId: customer.id, title: ticket2Title },
  })
  if (!t2) {
    await prisma.ticket.create({
      data: {
        title: ticket2Title,
        description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
        status: 'in_progress',
        category: 'technical',
        priority: 'medium',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
        },
      },
    })
  }

  const ticket3Title = 'Dúvida sobre troca de senha'
  const t3 = await prisma.ticket.findFirst({
    where: { customerId: customer.id, title: ticket3Title },
  })
  if (!t3) {
    await prisma.ticket.create({
      data: {
        title: ticket3Title,
        description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
        status: 'resolved',
        category: 'account',
        priority: 'low',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [
            { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
            { authorId: customer.id, body: 'Obrigado!' },
          ],
        },
      },
    })
  }

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
