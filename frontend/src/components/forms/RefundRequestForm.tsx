'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useRequestRefund } from '@/hook/business-order.hook';
import { useAppForm } from '@/hook/form.hook';
import { refundRequestSchema } from '@/schemas/payment.schema';
import type { Payment } from '@/types/payment.type';
import { refundable } from '@/utils/order';

export default function RefundRequestForm({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const request = useRequestRefund(payment.id);
  const most = refundable(payment);
  const schema = refundRequestSchema(most);
  const form = useAppForm({
    defaultValues: { amount: most.toFixed(2), reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => request.mutate(schema.parse(value), { onSuccess: onClose }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4">
        <form.AppField name="amount">{(field) => <field.FormField theme="panel" label="Amount" type="number" min={0.01} max={most} step="0.01" />}</form.AppField>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="panel" label="Reason" maxLength={300} />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={request.isPending}>{request.isPending ? 'Saving…' : 'Request refund'}</button>
      </form.Form>
    </form.AppForm>
  );
}
