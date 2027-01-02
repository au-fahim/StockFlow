'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { useRequestReturn } from '@/hook/return.hook';
import { returnRequestSchema, type ReturnRequestValues } from '@/schemas/order.schema';
import type { CustomerOrder } from '@/types/order.type';

export default function ReturnRequestForm({ order, onSent }: { order: CustomerOrder; onSent: () => void }) {
  const request = useRequestReturn();
  const defaultValues: ReturnRequestValues = {
    items: order.items
      .filter(({ returnable }) => returnable > 0)
      .map(({ id, name, returnable }) => ({ orderItemId: id, name, returnable, quantity: String(returnable) })),
    reason: '',
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: returnRequestSchema },
    onSubmit: ({ value }) => request.mutate({ orderId: order.id, ...returnRequestSchema.parse(value) }, { onSuccess: onSent }),
  });

  return (
    <form.AppForm>
      <form.Form className="mt-4 space-y-3 border-t border-line pt-4">
        <form.AppField name="items" mode="array">
          {(items) => items.state.value.map((item, index) => (
            <form.AppField key={item.orderItemId} name={`items[${index}].quantity`}>
              {(field) => <field.FormField theme="row" label={item.name} type="number" min={0} max={item.returnable} />}
            </form.AppField>
          ))}
        </form.AppField>
        <form.AppField name="reason">{(field) => <field.FormField label="Reason" hideLabel placeholder="Why are you returning it?" maxLength={300} />}</form.AppField>
        <button type="submit" className="btn btn-primary disabled:opacity-50" disabled={request.isPending}>{request.isPending ? 'Sending…' : 'Send request'}</button>
      </form.Form>
    </form.AppForm>
  );
}
