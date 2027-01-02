import { z } from 'zod';
import { text } from './shared';

/** An empty field counts as none. */
const isCount = (value: string, most: number) => /^\d*$/.test(value) && Number(value) <= most;

const line = z
  .object({ itemId: z.string(), title: z.string(), most: z.number(), received: z.string().trim(), damaged: z.string().trim(), note: text(1000) })
  .superRefine(({ most, received, damaged }, context) => {
    if (!isCount(received, most)) context.addIssue({ code: 'custom', path: ['received'], message: `Enter a number from 0 to ${most}.` });
    else if (!isCount(damaged, Number(received))) context.addIssue({ code: 'custom', path: ['damaged'], message: `Enter a number from 0 to ${Number(received)}.` });
  })
  .transform(({ itemId, received, damaged, note }) => ({
    itemId,
    receivedQty: Number(received),
    damagedQty: Number(damaged),
    acceptedQty: Number(received) - Number(damaged),
    reason: note || undefined,
  }));

/** What arrived of a transfer or a purchase order. */
export const receivingSchema = z.object({
  items: z.array(line).refine((lines) => lines.some(({ receivedQty }) => receivedQty > 0), { path: [0, 'received'], error: 'Enter how many arrived.' }),
});

export type ReceivedItem = z.output<typeof receivingSchema>['items'][number];
