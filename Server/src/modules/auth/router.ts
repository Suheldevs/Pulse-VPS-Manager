import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { requireAuth } from '../../middleware/auth';
import * as service from './service';

export const authRouter = Router();

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

authRouter.post(
  '/register',
  validateBody(credentialsSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.register(req.body.email, req.body.password));
  })
);

authRouter.post(
  '/login',
  validateBody(credentialsSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.login(req.body.email, req.body.password));
  })
);

// Current user (also used by the client to validate a stored token on launch).
authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await service.getUser(req.user!.sub));
  })
);
