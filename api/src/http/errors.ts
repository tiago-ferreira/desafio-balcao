import { NextFunction, Request, Response } from 'express'
import { DomainError } from '../domain/errors'

export class HttpError extends DomainError {
  constructor(status: number, code: string, message: string) {
    super(status, code, message)
    this.name = 'HttpError'
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next)
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

export function errorHandler(
  err: Error & { status?: number; code?: string; type?: string },
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof DomainError) {
    return res.status(err.status).json({ error: err.code, message: err.message })
  }
  if (err.name === 'MulterError') {
    return res.status(422).json({ error: 'validation_error', message: err.message })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
  }

  res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
