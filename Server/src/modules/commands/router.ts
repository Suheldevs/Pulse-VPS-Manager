import { Router } from 'express';
import { asyncHandler, HttpError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { createCommandSchema, runCommandSchema, updateCommandSchema } from './schema';
import * as service from './service';

export const commandsRouter = Router();

function idParam(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid command id');
  return id;
}

commandsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const serverId = req.query.serverId ? Number(req.query.serverId) : undefined;
    res.json(await service.listCommands(serverId));
  })
);

commandsRouter.post(
  '/',
  validateBody(createCommandSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.createCommand(req.body));
  })
);

commandsRouter.put(
  '/:id',
  validateBody(updateCommandSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.updateCommand(idParam(req.params.id), req.body));
  })
);

commandsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await service.deleteCommand(idParam(req.params.id));
    res.status(204).send();
  })
);

commandsRouter.post(
  '/:id/run',
  validateBody(runCommandSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await service.runCommand(
        idParam(req.params.id),
        req.body.serverId,
        req.body.confirmed,
        req.user?.role
      )
    );
  })
);
