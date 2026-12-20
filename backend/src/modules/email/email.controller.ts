import { Request, Response } from 'express';
import { env } from '../../config/env';
import { NotFoundError, ValidationError } from '../../utils/appError';
import { ActivityService } from '../admin';
import { createEmailAutomationSchema } from './email.schemas';
import * as service from './email.service';

export async function getEmailStatus(_req: Request, res: Response): Promise<void> {
  res.json(service.getEmailStatus());
}

export async function getEmailQuota(_req: Request, res: Response): Promise<void> {
  const result = await service.getEmailQuota();
  res.json(result);
}

export async function getEmailAutomations(_req: Request, res: Response): Promise<void> {
  const result = await service.getEmailAutomations();
  res.json(result);
}

export async function createEmailAutomation(req: Request, res: Response): Promise<void> {
  const parsed = createEmailAutomationSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message || 'Invalid automation payload');
  }
  const automation = await service.createEmailAutomation(parsed.data);
  res.status(201).json(automation);
}

export async function toggleEmailAutomation(req: Request, res: Response): Promise<void> {
  const result = await service.toggleEmailAutomation(req.params.id);
  if ('notFound' in result) {
    throw new NotFoundError('Automation not found');
  }
  res.json({ success: true, automation: result.updated });
}

export async function runEmailAutomation(req: Request, res: Response): Promise<void> {
  const result = await service.runEmailAutomation(req.params.id);
  if ('notFound' in result) {
    throw new NotFoundError('Automation not found');
  }

  await ActivityService.log({
    eventId: env.ACTIVE_EVENT_ID,
    category: 'EMAIL',
    action: `Executed email automation: ${result.auto.name}`,
    details: `Sent ${result.sentCount}/${result.studentCount} (${result.failedCount} failed) via template: ${result.auto.template.name}`,
    status:
      result.failedCount === 0
        ? 'SUCCESS'
        : result.sentCount > 0
          ? 'WARNING'
          : 'ERROR',
  });

  res.json({ success: true, run: result.run });
}

export async function getEmailHistory(_req: Request, res: Response): Promise<void> {
  const result = await service.getEmailHistory();
  res.json(result);
}

export async function getEmailTemplates(_req: Request, res: Response): Promise<void> {
  const result = await service.getEmailTemplates();
  res.json(result);
}
