'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useSaveBranch } from '@/hook/branch.hook';
import { useAppForm } from '@/hook/form.hook';
import { branchSchema, type BranchValues } from '@/schemas/branch.schema';
import type { Branch } from '@/types/business.type';

const optional = (label: string) => <>{label} <span className="font-normal text-[var(--portal-muted)]">(optional)</span></>;

interface BranchFormProps {
  /** The branch being edited, or null to create one. Change the `key` with it. */
  branch: Branch | null;
  onSaved: () => void;
  onCancel?: () => void;
}

export default function BranchForm({ branch, onSaved, onCancel }: BranchFormProps) {
  const save = useSaveBranch(branch);
  const defaultValues: BranchValues = {
    name: branch?.name ?? '',
    code: branch?.code ?? '',
    address: branch?.address ?? '',
    phone: branch?.phone ?? '',
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: branchSchema },
    onSubmit: ({ value }) => save.mutate(branchSchema.parse(value), { onSuccess: onSaved }),
  });

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="setup" label="Branch name" maxLength={160} autoFocus />}</form.AppField>
        <form.AppField name="code">{(field) => <field.FormField theme="setup" label="Branch code" maxLength={40} />}</form.AppField>
        <div className="sm:col-span-2">
          <form.AppField name="address">{(field) => <field.FormField theme="setup" label={optional('Address')} maxLength={500} />}</form.AppField>
        </div>
        <form.AppField name="phone">{(field) => <field.FormField theme="setup" label={optional('Phone')} type="tel" maxLength={40} />}</form.AppField>
        <div className="flex items-end gap-2 sm:col-span-2">
          <button type="submit" disabled={save.isPending} className="rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:opacity-50">
            {save.isPending ? 'Saving…' : branch ? 'Save changes' : 'Create branch'}
          </button>
          {onCancel && <button type="button" onClick={onCancel} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-text)] hover:bg-[var(--portal-canvas)]">Cancel</button>}
        </div>
      </form.Form>
    </form.AppForm>
  );
}
