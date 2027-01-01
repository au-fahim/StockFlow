'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { reasonSchema } from '@/schemas/shared';

export interface ReasonFormProps {
  label?: string;
  /** Says what happens, such as "Reject transfer". */
  action?: string;
  dismiss?: string;
  /** For decisions with their own limits, together with `maxLength`. */
  schema?: typeof reasonSchema;
  maxLength?: number;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}

export default function ReasonForm({ label = 'Reason', action = 'Confirm', dismiss = 'Cancel', schema = reasonSchema, maxLength = 1000, busy, onCancel, onSubmit }: ReasonFormProps) {
  const form = useAppForm({
    defaultValues: { reason: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => onSubmit(schema.parse(value).reason),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="reason">{(field) => <field.FormTextarea theme="panel" label={label} maxLength={maxLength} />}</form.AppField>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onCancel}>{dismiss}</button>
          <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : action}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
