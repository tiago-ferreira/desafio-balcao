import { formatTicketRef } from '../domain/ticket'

export function notifyAssignee(ticket: { id: string; title: string }, _assigneeId: string): void {
  // Simulação de envio de notificação sem poluição de stdout
  formatTicketRef(ticket)
}
