'use client';

import { useRef } from 'react';
import { revalidateLogic } from '@tanstack/react-form';
import { Barcode } from 'lucide-react';
import { useAppForm } from '@/hook/form.hook';
import { useProductByBarcode } from '@/hook/pos.hook';
import { barcodeSchema } from '@/schemas/pos.schema';
import type { PosProduct } from '@/types/pos.type';

/** Ready for the next scan at once. A code that was not found comes back selected, so typing or scanning replaces it. */
export default function BarcodeForm({ branchId, onFound }: { branchId: string; onFound: (product: PosProduct) => void }) {
  const find = useProductByBarcode(branchId);
  const input = useRef<HTMLInputElement>(null);
  const form = useAppForm({
    defaultValues: { code: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: barcodeSchema },
    onSubmit: ({ value, formApi }) => {
      const { code } = barcodeSchema.parse(value);
      formApi.reset();
      const putBack = () => {
        if (formApi.state.values.code) return;
        formApi.setFieldValue('code', code);
        requestAnimationFrame(() => {
          if (document.activeElement === input.current) input.current?.select();
        });
      };
      void find.mutateAsync(code).then(onFound, putBack);
    },
  });

  return (
    <form.AppForm>
      <form.Form className="flex items-start gap-2 border-b px-5 py-3 sm:px-6">
        <div className="relative flex-1">
          <Barcode size={16} aria-hidden="true" className="absolute left-3 top-[13px] text-[var(--portal-muted)]" />
          <form.AppField name="code">{(field) => <field.FormField ref={input} theme="scan" label="Scan or enter barcode" maxLength={128} autoComplete="off" placeholder="Scan or enter barcode" />}</form.AppField>
        </div>
        <button type="submit" className="h-[42px] rounded-xl bg-[var(--portal-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)]">Add</button>
      </form.Form>
    </form.AppForm>
  );
}
