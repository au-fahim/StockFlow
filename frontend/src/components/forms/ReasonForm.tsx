'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { reasonSchema } from '@/schemas/shared';

interface ReasonFormProps {
  action?: string;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}

export default function ReasonForm({ action = 'Confirm', busy, onCancel, onSubmit }: ReasonFormProps) {
  const form = useAppForm({
    defaultValues: { reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: reasonSchema },
    onSubmit: ({ value }) => onSubmit(reasonSchema.parse(value).reason),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="panel" label="Reason" maxLength={1000} />}</form.AppField>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onCancel}>Cancel</button>
          <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : action}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
