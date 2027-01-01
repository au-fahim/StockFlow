'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { label, primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { ledgerFilterSchema, type LedgerFilterInput } from '@/schemas/inventory.schema';
import type { MovementType } from '@/types/inventory.type';

const movements: MovementType[] = ['PURCHASE_RECEIPT', 'POS_SALE', 'ORDER_RESERVATION', 'RESERVATION_RELEASE', 'TRANSFER_DISPATCH', 'TRANSFER_RECEIPT', 'RETURN_RESTOCK', 'STOCK_ADJUSTMENT'];
const options = [{ value: '', label: 'All movements' }, ...movements.map((value) => ({ value, label: label(value) }))];

export default function LedgerFilterForm({ onApply }: { onApply: (filters: LedgerFilterInput) => void }) {
  const form = useAppForm({
    defaultValues: { movementType: '', from: '', to: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: ledgerFilterSchema },
    onSubmit: ({ value }) => onApply(ledgerFilterSchema.parse(value)),
  });

  return (
    <form.AppForm>
      <form.Form className="grid items-end gap-3 border-b p-5 sm:grid-cols-4">
        <form.AppField name="movementType">{(field) => <field.FormSelect theme="panel" label="Movement" options={options} />}</form.AppField>
        <form.AppField name="from">{(field) => <field.FormField theme="panel" label="From" type="datetime-local" />}</form.AppField>
        <form.AppField name="to">{(field) => <field.FormField theme="panel" label="To" type="datetime-local" />}</form.AppField>
        <button type="submit" className={primaryClass}>Apply</button>
      </form.Form>
    </form.AppForm>
  );
}
