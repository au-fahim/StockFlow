'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useReconcilePayment } from '@/hook/business-order.hook';
import { useAppForm } from '@/hook/form.hook';
import { reconcileSchema, type ReconcileValues } from '@/schemas/payment.schema';

const results = [{ value: 'PAID', label: 'Paid' }, { value: 'FAILED', label: 'Failed' }];
const defaultValues: ReconcileValues = { status: 'PAID', reason: '' };

export default function ReconcileForm({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const reconcile = useReconcilePayment(paymentId);
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: reconcileSchema },
    onSubmit: ({ value }) => reconcile.mutate(reconcileSchema.parse(value), { onSuccess: onClose }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4">
        <form.AppField name="status">{(field) => <field.FormSelect theme="panel" label="Result" native options={results} />}</form.AppField>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="panel" label="Reason" maxLength={300} />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={reconcile.isPending}>{reconcile.isPending ? 'Saving…' : 'Save result'}</button>
      </form.Form>
    </form.AppForm>
  );
}
