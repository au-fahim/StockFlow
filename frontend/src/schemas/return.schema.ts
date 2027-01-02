import { z } from 'zod';
import { requiredText } from './shared';

export const inspectionSchema = z.object({
  items: z
    .array(z.object({ orderItemId: z.string(), name: z.string(), condition: z.enum(['SELLABLE', 'DAMAGED']) }))
    .transform((items) => items.map(({ orderItemId, condition }) => ({ orderItemId, condition }))),
});

/** Why a return is rejected. The customer reads it. */
export const decisionNoteSchema = z.object({ reason: requiredText(3, 300, 'Enter a note of at least 3 characters.') });

export type InspectionValues = z.input<typeof inspectionSchema>;
export type InspectedItem = z.output<typeof inspectionSchema>['items'][number];
