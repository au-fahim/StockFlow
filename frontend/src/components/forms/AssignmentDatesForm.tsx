'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, toLocalInput } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { useUpdateAssignment } from '@/hook/member.hook';
import { assignmentDatesSchema } from '@/schemas/member.schema';
import type { BranchAssignment } from '@/types/member.type';

export default function AssignmentDatesForm({ assignment, onSaved }: { assignment: BranchAssignment; onSaved: () => void }) {
  const update = useUpdateAssignment(assignment.id);
  const form = useAppForm({
    defaultValues: { activeFrom: toLocalInput(assignment.activeFrom), activeTo: toLocalInput(assignment.activeTo) },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: assignmentDatesSchema },
    onSubmit: ({ value }) => update.mutate(assignmentDatesSchema.parse(value), { onSuccess: onSaved }),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-4">
        <form.AppField name="activeFrom">{(field) => <field.FormField theme="panel" label="Active from" type="datetime-local" />}</form.AppField>
        <form.AppField name="activeTo">{(field) => <field.FormField theme="panel" label="Active until (empty = ongoing)" type="datetime-local" />}</form.AppField>
        <button type="submit" className={primaryClass} disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save dates'}</button>
      </form.Form>
    </form.AppForm>
  );
}
