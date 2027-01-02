'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useRequestAdjustment } from '@/hook/inventory.hook';
import { stockAdjustmentSchema } from '@/schemas/inventory.schema';

interface StockAdjustmentFormProps {
  branchId: string;
  variantId: string;
  onClose: () => void;
}

export default function StockAdjustmentForm({ branchId, variantId, onClose }: StockAdjustmentFormProps) {
  const request = useRequestAdjustment(branchId, variantId);
  const form = useAppForm({
    defaultValues: { requestedDelta: '', reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: stockAdjustmentSchema },
    onSubmit: ({ value }) => request.mutate(stockAdjustmentSchema.parse(value), { onSuccess: onClose }),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="requestedDelta">{(field) => <field.FormField theme="catalog" label="Quantity change" type="number" step={1} placeholder="Use a negative number to remove stock" />}</form.AppField>
        <div className="mt-4">
          <form.AppField name="reason">{(field) => <field.FormTextarea theme="catalog" label="Reason" maxLength={1000} />}</form.AppField>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryClass} disabled={request.isPending}>{request.isPending ? 'Submitting…' : 'Submit request'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
