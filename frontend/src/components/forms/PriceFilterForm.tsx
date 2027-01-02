'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { priceFilterSchema, type PriceFilterValues } from '@/schemas/storefront.schema';

interface PriceFilterFormProps {
  /** The prices in use. Change the `key` with them. */
  applied: PriceFilterValues;
  onApply: (range: PriceFilterValues) => void;
}

export default function PriceFilterForm({ applied, onApply }: PriceFilterFormProps) {
  const form = useAppForm({
    defaultValues: applied,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: priceFilterSchema },
    onSubmit: ({ value }) => {
      const { min, max } = priceFilterSchema.parse(value);
      onApply(min && max && Number(min) > Number(max) ? { min: max, max: min } : { min, max });
    },
  });
  const input = { theme: 'filter', type: 'number', inputMode: 'decimal', min: 0, max: 99999999, step: 'any' } as const;

  return (
    <form.AppForm>
      <form.Form>
        <fieldset>
          <legend className="mb-2 font-semibold">Price (৳)</legend>
          <div className="grid grid-cols-2 gap-3">
            <form.AppField name="min">{(field) => <field.FormField {...input} label="From" />}</form.AppField>
            <form.AppField name="max">{(field) => <field.FormField {...input} label="To" />}</form.AppField>
          </div>
          <button type="submit" className="btn btn-outline mt-3 h-10 w-full text-sm">Apply price</button>
        </fieldset>
      </form.Form>
    </form.AppForm>
  );
}
