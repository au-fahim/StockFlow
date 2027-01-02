'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useAppForm } from '@/hook/form.hook';
import { receivingSchema, type ReceivedItem } from '@/schemas/receiving.schema';

interface ReceivedItemsFormProps {
  /** `most` is how many can still arrive. */
  lines: { itemId: string; title: string; most: number }[];
  withNotes?: boolean;
  action: string;
  dismiss?: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (items: ReceivedItem[]) => void;
}

/** Records how much of each line arrived, and how much of that is damaged. */
export default function ReceivedItemsForm({ lines, withNotes = false, action, dismiss = 'Cancel', busy, onClose, onSubmit }: ReceivedItemsFormProps) {
  const form = useAppForm({
    defaultValues: { items: lines.map((line) => ({ ...line, received: String(line.most), damaged: '0', note: '' })) },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: receivingSchema },
    onSubmit: ({ value }) => onSubmit(receivingSchema.parse(value).items),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.Field name="items" mode="array">
          {(items) => (
            <div className="space-y-3">
              {items.state.value.map((line, index) => (
                <fieldset key={line.itemId} className="rounded-xl border p-3">
                  <legend className="float-left mb-3 w-full text-sm font-semibold text-[var(--portal-ink)]">{line.title}</legend>
                  <div className={`clear-both grid gap-3 ${withNotes ? 'sm:grid-cols-3' : 'grid-cols-2'}`}>
                    <form.AppField name={`items[${index}].received`}>{(field) => <field.FormField theme="catalog" label="Received" type="number" min={0} max={line.most} step={1} />}</form.AppField>
                    <form.AppField name={`items[${index}].damaged`}>{(field) => <field.FormField theme="catalog" label="Damaged" type="number" min={0} max={line.most} step={1} />}</form.AppField>
                    {withNotes && <form.AppField name={`items[${index}].note`}>{(field) => <field.FormField theme="catalog" label="Line note" maxLength={1000} />}</form.AppField>}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
        </form.Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onClose}>{dismiss}</button>
          <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : action}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
