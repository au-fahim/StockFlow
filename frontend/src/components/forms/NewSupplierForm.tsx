'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { Plus } from 'lucide-react';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useCreateSupplier } from '@/hook/procurement.hook';
import { newSupplierSchema } from '@/schemas/procurement.schema';
import type { Supplier } from '@/types/procurement.type';
import { resetAfterSave } from '@/utils/reset-form';

/** The supplier page has the address and notes. */
export default function NewSupplierForm({ onCreated }: { onCreated: (supplier: Supplier) => void }) {
  const create = useCreateSupplier();
  const form = useAppForm({
    defaultValues: { name: '', contactName: '', email: '', phone: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: newSupplierSchema },
    onSubmit: ({ value, formApi }) =>
      create.mutate(newSupplierSchema.parse(value), {
        onSuccess: (supplier) => {
          resetAfterSave(formApi, value);
          onCreated(supplier);
        },
      }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-3 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="catalog" label="Supplier name" maxLength={200} />}</form.AppField>
        <form.AppField name="contactName">{(field) => <field.FormField theme="catalog" label="Contact name" maxLength={200} />}</form.AppField>
        <form.AppField name="email">{(field) => <field.FormField theme="catalog" label="Email" type="email" maxLength={320} />}</form.AppField>
        <form.AppField name="phone">{(field) => <field.FormField theme="catalog" label="Phone" maxLength={40} />}</form.AppField>
        <button type="submit" disabled={create.isPending} className={primaryClass}><Plus size={15} aria-hidden="true" />{create.isPending ? 'Adding…' : 'Add supplier'}</button>
      </form.Form>
    </form.AppForm>
  );
}
