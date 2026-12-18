export interface ErrorDetail {
  path: string;
  message: string;
}

/**
 * Application error with an HTTP status and a stable machine-readable code.
 * The centralized error handler turns this into the consistent API error body.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(status: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code: string, message: string, details?: ErrorDetail[]) =>
  new AppError(400, code, message, details);

export const unauthorized = (message = 'You need to sign in to continue.') =>
  new AppError(401, 'UNAUTHENTICATED', message);

export const forbidden = (
  message = 'You do not have permission to perform this action.',
  code = 'FORBIDDEN',
) => new AppError(403, code, message);

export const notFound = (
  message = 'The requested resource could not be found.',
  code = 'NOT_FOUND',
) => new AppError(404, code, message);

export const conflict = (code: string, message: string) => new AppError(409, code, message);

export const unprocessable = (code: string, message: string, details?: ErrorDetail[]) =>
  new AppError(422, code, message, details);

export const badGateway = (code: string, message: string) => new AppError(502, code, message);
