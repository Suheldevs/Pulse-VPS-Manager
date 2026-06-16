import type { RequestHandler } from 'express';
import type { ZodSchema } from 'zod';

/** Validate req.body against a Zod schema, replacing it with the parsed value. */
export function validateBody(schema: ZodSchema): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(result.error);
    req.body = result.data;
    next();
  };
}
