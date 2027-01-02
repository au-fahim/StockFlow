'use client';

import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { useAppForm } from '@/hook/form.hook';
import { useBranchStock } from '@/hook/inventory.hook';
import { useRequestTransfer } from '@/hook/transfer.hook';
import { transferSchema } from '@/schemas/transfer.schema';
import type { Branch } from '@/types/business.type';
import { resetAfterSave } from '@/utils/reset-form';

const toOption = ({ id, name }: Branch) => ({ value: id, label: name });

/** Asks for stock of another branch. `branches` are the ones the person works for. */
export default function TransferForm({ branches }: { branches: Branch[] }) {
  const request = useRequestTransfer();
  const form = useAppForm({
    defaultValues: { sourceBranchId: '', destinationBranchId: '', variantId: '', quantity: '1', reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: transferSchema },
    onSubmit: ({ value, formApi }) =>
      // The next request is often between the same branches.
      request.mutate(transferSchema.parse(value), { onSuccess: () => resetAfterSave(formApi, value, { ...value, quantity: '1', reason: '' }, { keepDefaultValues: true }) }),
  });
  const { sourceBranchId, variantId } = useSelector(form.store, (state) => state.values);
  const stock = useBranchStock(sourceBranchId);
  const inStock = stock.data?.filter(({ quantityAvailable }) => quantityAvailable > 0) ?? [];
  const available = inStock.find((record) => record.variantId === variantId)?.quantityAvailable;
  const loading = Boolean(sourceBranchId) && stock.isPending;

  return (
    <form.AppForm>
      <form.Form className="space-y-3.5">
        <form.AppField
          name="sourceBranchId"
          listeners={{
            onChange: ({ value }) => {
              form.setFieldValue('variantId', '');
              if (form.getFieldValue('destinationBranchId') === value) form.setFieldValue('destinationBranchId', '');
            },
          }}
        >
          {(field) => <field.FormSelect theme="catalog" label="Source branch" placeholder="Select source" options={branches.map(toOption)} />}
        </form.AppField>
        <form.AppField name="destinationBranchId">
          {(field) => <field.FormSelect theme="catalog" label="Destination branch" placeholder="Select destination" options={branches.filter(({ id }) => id !== sourceBranchId).map(toOption)} />}
        </form.AppField>
        <form.AppField name="variantId">
          {(field) => (
            <field.FormSelect
              theme="catalog"
              label="Product variant"
              placeholder={loading ? 'Loading stock…' : 'Select available variant'}
              options={inStock.map((record) => ({ value: record.variantId, label: `${record.product.name} · ${record.variant.variantName} · ${record.quantityAvailable} available` }))}
            />
          )}
        </form.AppField>
        {!stock.data && stock.error && <ErrorState error={stock.error} message="The stock of this branch could not be loaded." onRetry={() => void stock.refetch()} className="text-[var(--portal-danger)]" />}
        {stock.data && !inStock.length && <p className="text-xs text-[var(--portal-muted)]">This branch has no stock to send. Choose another source.</p>}
        <form.AppField
          name="quantity"
          validators={{ onDynamic: ({ value }) => (available !== undefined && Number(value) > available ? { message: `Only ${available} are available.` } : undefined) }}
        >
          {(field) => <field.FormField theme="catalog" label="Quantity" type="number" min={1} max={available} step={1} />}
        </form.AppField>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="catalog" label="Reason" maxLength={1000} />}</form.AppField>
        <button type="submit" disabled={request.isPending} className={`${primaryClass} w-full`}>{request.isPending ? 'Submitting…' : 'Submit transfer request'}</button>
      </form.Form>
    </form.AppForm>
  );
}
