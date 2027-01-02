'use client';

import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { UsersRound } from 'lucide-react';
import { useAppForm } from '@/hook/form.hook';
import { useAssignMember } from '@/hook/member.hook';
import { assignMemberSchema } from '@/schemas/member.schema';
import type { BusinessMember } from '@/types/member.type';
import { resetAfterSave } from '@/utils/reset-form';

interface AssignMemberFormProps {
  branchId: string;
  /** Managers and Staff who do not work at the branch yet. */
  members: BusinessMember[];
}

export default function AssignMemberForm({ branchId, members }: AssignMemberFormProps) {
  const assign = useAssignMember(branchId);
  const form = useAppForm({
    defaultValues: { memberId: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: assignMemberSchema },
    onSubmit: ({ value, formApi }) => assign.mutate(value.memberId, { onSuccess: () => resetAfterSave(formApi, value) }),
  });
  const chosen = useSelector(form.store, (state) => state.values.memberId);

  return (
    <form.AppForm>
      <form.Form className="flex flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          <form.AppField name="memberId">
            {(field) => (
              <field.FormSelect
                theme="setup"
                label="Team member"
                hideLabel
                placeholder="Choose a team member"
                className="mt-0! font-normal!"
                options={members.map(({ id, role, user }) => ({ value: id, label: `${user.name} · ${user.email} · ${role === 'MANAGER' ? 'Manager' : 'Staff'}` }))}
              />
            )}
          </form.AppField>
        </div>
        <button type="submit" disabled={assign.isPending || !chosen} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:opacity-50">
          <UsersRound size={16} aria-hidden="true" />
          {assign.isPending ? 'Assigning…' : 'Assign to branch'}
        </button>
      </form.Form>
    </form.AppForm>
  );
}
