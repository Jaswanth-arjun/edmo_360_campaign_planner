import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../lib/http-error';

export const apiNotFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `No API endpoint matches ${req.method} ${req.originalUrl}.`,
    },
  });
};

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: Array<{ path: string; message: string }>,
): { status: number; body: ErrorBody } {
  return {
    status,
    body: { error: { code, message, ...(details && details.length > 0 ? { details } : {}) } },
  };
}

/**
 * Centralized error boundary. Converts known error types into the consistent
 * `{ error: { code, message, details? } }` envelope and never leaks stack
 * traces, SQL, or secrets to clients.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (error instanceof AppError) {
    const { status, body } = errorResponse(error.status, error.code, error.message, error.details);
    res.status(status).json(body);
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    const { status, body } = errorResponse(
      400,
      'INVALID_JSON',
      'The request body is not valid JSON.',
    );
    res.status(status).json(body);
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const { status, body } = errorResponse(
        409,
        'CONFLICT',
        'That change conflicts with an existing record.',
      );
      res.status(status).json(body);
      return;
    }
    if (error.code === 'P2025') {
      const { status, body } = errorResponse(
        404,
        'NOT_FOUND',
        'The requested record could not be found. It may have been removed.',
      );
      res.status(status).json(body);
      return;
    }
    if (error.code === 'P2034') {
      const { status, body } = errorResponse(
        409,
        'CONCURRENT_UPDATE',
        'Another update is in progress. Please try again.',
      );
      res.status(status).json(body);
      return;
    }
  }

  if (!env.isTest) {
    // Unexpected errors are logged server-side for diagnosis, never returned.
    console.error('[api] Unhandled error:', error);
  }
  const { status, body } = errorResponse(
    500,
    'INTERNAL_ERROR',
    'Something went wrong on our side. Please try again.',
  );
  res.status(status).json(body);
};
