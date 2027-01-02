'use client';

import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { label, primaryClass, toLocalInput } from '@/components/portal/ui';
import { useSaveDeliveryPolicy } from '@/hook/delivery.hook';
import { useAppForm } from '@/hook/form.hook';
import { deliveryPolicySchema, type DeliveryPolicyValues } from '@/schemas/delivery.schema';
import type { Branch } from '@/types/business.type';
import type { DeliveryPolicy } from '@/types/delivery.type';

const areas = [
  { value: 'ALL', label: 'Everywhere' },
  { value: 'REGION', label: 'Region' },
  { value: 'CITY', label: 'City' },
  { value: 'POSTAL_CODE', label: 'Postal code' },
];

interface DeliveryPolicyFormProps {
  /** The policy being edited, or null to add one. */
  policy: DeliveryPolicy | null;
  /** The branch the page works on, or null for the whole business. */
  branchId: string | null;
  branches: Branch[];
  onSaved: () => void;
}

export default function DeliveryPolicyForm({ policy, branchId, branches, onSaved }: DeliveryPolicyFormProps) {
  const save = useSaveDeliveryPolicy(branchId, policy);
  const defaultValues: DeliveryPolicyValues = {
    name: policy?.name ?? '',
    fee: policy?.fee ?? '',
    areaType: policy?.areaType ?? 'ALL',
    areaValue: policy?.areaValue ?? '',
    branchId: '',
    startsAt: toLocalInput(policy?.startsAt),
    endsAt: toLocalInput(policy?.endsAt),
    isActive: policy?.isActive ?? true,
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: deliveryPolicySchema },
    onSubmit: ({ value }) => save.mutate(deliveryPolicySchema.parse(value), { onSuccess: onSaved }),
  });
  const areaType = useSelector(form.store, (state) => state.values.areaType);

  return (
    <form.AppForm>
      <form.Form className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name">{(field) => <field.FormField theme="panel" label="Name" maxLength={100} />}</form.AppField>
        <form.AppField name="fee">{(field) => <field.FormField theme="panel" label="Fee" type="number" min={0} step="0.01" />}</form.AppField>
        <form.AppField name="areaType">{(field) => <field.FormSelect theme="panel" label="Area type" options={areas} />}</form.AppField>
        {areaType !== 'ALL' && <form.AppField name="areaValue">{(field) => <field.FormField theme="panel" label={`${label(areaType)} name`} maxLength={100} />}</form.AppField>}
        {!policy && !branchId && (
          <form.AppField name="branchId">
            {(field) => <field.FormSelect theme="panel" label="Applies to" options={[{ value: '', label: 'Whole business' }, ...branches.map(({ id, name }) => ({ value: id, label: name }))]} />}
          </form.AppField>
        )}
        <form.AppField name="startsAt">{(field) => <field.FormField theme="panel" label="Starts (optional)" type="datetime-local" />}</form.AppField>
        <form.AppField name="endsAt">{(field) => <field.FormField theme="panel" label="Ends (optional)" type="datetime-local" />}</form.AppField>
        <form.Field name="isActive">
          {(field) => (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name={field.name} checked={field.state.value} onChange={(event) => field.handleChange(event.target.checked)} onBlur={field.handleBlur} className="size-4 accent-[var(--portal-green)]" />
              Active
            </label>
          )}
        </form.Field>
        <button type="submit" className={primaryClass} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save policy'}</button>
      </form.Form>
    </form.AppForm>
  );
}
