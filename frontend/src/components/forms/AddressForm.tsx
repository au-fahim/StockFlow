'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { panel, small } from '@/components/account/ui';
import { useCreateAddress, useUpdateAddress } from '@/hook/customer.hook';
import { useAppForm } from '@/hook/form.hook';
import { addressSchema, editAddressSchema, type AddressValues } from '@/schemas/customer.schema';
import type { CustomerAddress } from '@/types/customer.type';

const fields: { name: keyof AddressValues; label: string; autoComplete?: string; type?: 'tel'; wide?: boolean }[] = [
  { name: 'label', label: 'Label, such as Home (optional)' },
  { name: 'recipientName', label: 'Recipient name', autoComplete: 'name' },
  { name: 'phone', label: 'Phone, digits only', autoComplete: 'tel', type: 'tel' },
  { name: 'city', label: 'City', autoComplete: 'address-level2' },
  { name: 'line1', label: 'Road, house, area', autoComplete: 'address-line1', wide: true },
  { name: 'line2', label: 'More address details (optional)', autoComplete: 'address-line2', wide: true },
  { name: 'region', label: 'Region (optional)', autoComplete: 'address-level1' },
  { name: 'postalCode', label: 'Postal code (optional)', autoComplete: 'postal-code' },
];

interface AddressFormProps {
  /** The address being edited, or null to add one. Change the `key` with it. */
  address: CustomerAddress | null;
  onDone: () => void;
}

export default function AddressForm({ address, onDone }: AddressFormProps) {
  const create = useCreateAddress();
  const update = useUpdateAddress();
  const busy = create.isPending || update.isPending;
  const defaultValues: AddressValues = {
    label: address?.label ?? '',
    recipientName: address?.recipientName ?? '',
    phone: address?.phone ?? '',
    city: address?.city ?? '',
    line1: address?.line1 ?? '',
    line2: address?.line2 ?? '',
    region: address?.region ?? '',
    postalCode: address?.postalCode ?? '',
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: editAddressSchema(address) },
    onSubmit: ({ value, formApi }) => {
      const values = addressSchema.parse(value);
      const onSuccess = () => {
        formApi.reset();
        onDone();
      };
      if (address) update.mutate({ id: address.id, values }, { onSuccess });
      else create.mutate(values, { onSuccess });
    },
  });

  return (
    <form.AppForm>
      <form.Form className={`${panel} grid gap-3 sm:grid-cols-2`}>
        <h2 className="text-xl font-bold sm:col-span-2">{address ? 'Edit address' : 'Add an address'}</h2>
        {fields.map(({ name, wide, ...input }) => (
          <div key={name} className={wide ? 'sm:col-span-2' : ''}>
            <form.AppField name={name}>{(field) => <field.FormField theme="compact" className="text-sm" {...input} />}</form.AppField>
          </div>
        ))}
        <button type="submit" className="btn btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Saving…' : address ? 'Save address' : 'Add address'}</button>
        {address && <button type="button" className={`${small} sm:col-span-2`} onClick={onDone}>Cancel editing</button>}
      </form.Form>
    </form.AppForm>
  );
}
