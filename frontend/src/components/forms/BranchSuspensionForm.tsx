'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass, toLocalInput } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { branchSuspensionSchema, type BranchSuspensionInput } from '@/schemas/member.schema';

interface BranchSuspensionFormProps {
  branches: { id: string; name: string }[];
  /** Managers must set an end time; it is optional for Admins. */
  requireEnd: boolean;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (values: BranchSuspensionInput) => void;
}

export default function BranchSuspensionForm({ branches, requireEnd, busy, onCancel, onSubmit }: BranchSuspensionFormProps) {
  const schema = branchSuspensionSchema(requireEnd);
  const form = useAppForm({
    defaultValues: { branchId: branches[0]?.id ?? '', endsAt: '', reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => onSubmit(schema.parse(value)),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4">
        <form.AppField name="branchId">{(field) => <field.FormSelect theme="panel" label="Branch" options={branches.map(({ id, name }) => ({ value: id, label: name }))} />}</form.AppField>
        <form.AppField name="endsAt">{(field) => <field.FormField theme="panel" label={requireEnd ? 'Ends at' : 'Ends at (optional)'} type="datetime-local" min={toLocalInput(new Date().toISOString())} />}</form.AppField>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="panel" label="Reason" maxLength={1000} />}</form.AppField>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={secondaryClass}>Cancel</button>
          <button type="submit" disabled={busy} className={primaryClass}>{busy ? 'Saving…' : 'Suspend at branch'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
