'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useUpdateSupplier } from '@/hook/procurement.hook';
import { supplierSchema, type SupplierValues } from '@/schemas/procurement.schema';
import type { Supplier } from '@/types/procurement.type';
import { resetAfterSave } from '@/utils/reset-form';

export default function SupplierForm({ supplier }: { supplier: Supplier }) {
  const save = useUpdateSupplier(supplier.id);
  const defaultValues: SupplierValues = {
    name: supplier.name,
    contactName: supplier.contactName ?? '',
    email: supplier.email ?? '',
    phone: supplier.phone ?? '',
    address: supplier.address ?? '',
    notes: supplier.notes ?? '',
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: supplierSchema },
    onSubmit: ({ value, formApi }) => save.mutate(supplierSchema.parse(value), { onSuccess: () => resetAfterSave(formApi, value) }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 p-5 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="panel" label="Name" maxLength={200} />}</form.AppField>
        <form.AppField name="contactName">{(field) => <field.FormField theme="panel" label="Contact person" maxLength={200} />}</form.AppField>
        <form.AppField name="email">{(field) => <field.FormField theme="panel" label="Email" type="email" maxLength={320} />}</form.AppField>
        <form.AppField name="phone">{(field) => <field.FormField theme="panel" label="Phone" maxLength={40} />}</form.AppField>
        <form.AppField name="address">{(field) => <field.FormTextarea theme="panel" label="Address" maxLength={1000} />}</form.AppField>
        <form.AppField name="notes">{(field) => <field.FormTextarea theme="panel" label="Notes" maxLength={2000} />}</form.AppField>
        <div><button type="submit" className={primaryClass} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save supplier'}</button></div>
      </form.Form>
    </form.AppForm>
  );
}
