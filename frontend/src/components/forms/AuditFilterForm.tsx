'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { auditFilterSchema } from '@/schemas/report.schema';
import type { AuditSearch } from '@/types/audit.type';

export default function AuditFilterForm({ onSearch }: { onSearch: (search: AuditSearch) => void }) {
  const form = useAppForm({
    defaultValues: { from: '', to: '', action: '', entityType: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: auditFilterSchema },
    onSubmit: ({ value }) => onSearch(auditFilterSchema.parse(value)),
  });

  return (
    <form.AppForm>
      <form.Form className="grid items-end gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <form.AppField name="from">{(field) => <field.FormField theme="panel" label="From" type="date" />}</form.AppField>
        <form.AppField name="to">{(field) => <field.FormField theme="panel" label="To" type="date" />}</form.AppField>
        <form.AppField name="action">{(field) => <field.FormField theme="panel" label="Action contains" maxLength={100} placeholder="ORDER" />}</form.AppField>
        <form.AppField name="entityType">{(field) => <field.FormField theme="panel" label="Record type" maxLength={100} placeholder="Product" />}</form.AppField>
        <button type="submit" className={primaryClass}>Search</button>
      </form.Form>
    </form.AppForm>
  );
}
