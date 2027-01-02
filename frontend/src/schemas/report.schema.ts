import { z } from 'zod';
import { text } from './shared';

const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Enter a year of four digits.').transform((value) => value || undefined);
const days = { from: day, to: day };
const inOrder = ({ from, to }: { from?: string; to?: string }) => !from || !to || from <= to;
const wrongOrder = { path: ['to'], message: 'Choose the same day as “From” or a later one.' };

export const reportPeriodSchema = z.object(days).refine(inOrder, wrongOrder);

const search = text(100).transform((value) => value || undefined);

export const auditFilterSchema = z.object({ ...days, action: search, entityType: search }).refine(inOrder, wrongOrder);
