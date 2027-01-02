'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import AddressForm from '@/components/forms/AddressForm';
import ErrorState from '@/components/shared/ErrorState';
import PageButtons from '@/components/shared/PageButtons';
import { Empty, Loading } from '@/components/ui/States';
import { useAddresses, useRemoveAddress, useSetDefaultAddress } from '@/hook/customer.hook';
import { usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';
import type { CustomerAddress } from '@/types/customer.type';
import { pageOf } from '@/utils/pages';
import { panel, small } from './ui';

const PAGE_SIZE = 5;

const fullAddress = (address: CustomerAddress) =>
  [address.recipientName, address.phone, address.line1, address.line2, address.city, address.region, address.postalCode].filter(Boolean).join(', ');

export default function AddressBook() {
  const addresses = useAddresses();
  const setDefault = useSetDefaultAddress();
  const remove = useRemoveAddress();
  const [editing, setEditing] = useState<CustomerAddress | null>(null);
  const { page, goTo } = usePaging();
  const shown = addresses.data && pageOf(addresses.data, page, PAGE_SIZE);
  const busy = setDefault.isPending || remove.isPending;

  const confirmRemove = async (address: CustomerAddress) => {
    if (!(await confirmAction('Remove this address?', 'Remove', true))) return;
    remove.mutate(address.id, { onSuccess: () => setEditing((open) => (open?.id === address.id ? null : open)) });
  };

  return (
    <div className="space-y-6">
      <section data-paged className={`scroll-mt-24 ${panel}`}>
        {addresses.isPending && <Loading label="Loading your addresses…" className="py-2" />}
        {addresses.isError && !addresses.data && <ErrorState error={addresses.error} onRetry={() => void addresses.refetch()} />}
        {shown?.data.length === 0 && <Empty icon={MapPin}>No address saved yet. Add one below.</Empty>}
        {shown?.data.map((address) => (
          <div key={address.id} className="flex flex-wrap items-center gap-2 border-b border-line py-3 text-sm last:border-0">
            <p className="min-w-48 flex-1">
              <b>{address.label || address.recipientName}</b>
              {address.isDefault && <span className="ml-2 rounded-full bg-well px-2 py-0.5 text-xs">Default</span>}
              <span className="block text-muted">{fullAddress(address)}</span>
            </p>
            <button type="button" className={small} onClick={() => setEditing(address)}>Edit</button>
            {!address.isDefault && <button type="button" className={small} disabled={busy} onClick={() => setDefault.mutate(address.id)}>Make default</button>}
            <button type="button" className={small} disabled={busy} onClick={() => void confirmRemove(address)}>Remove</button>
          </div>
        ))}
        <PageButtons label="Pages of your addresses" meta={shown?.meta} onPage={goTo} />
      </section>
      <section className={panel}>
        <h2 className="mb-3 text-xl font-bold">{editing ? 'Edit address' : 'Add an address'}</h2>
        <AddressForm key={editing?.id ?? 'new'} address={editing} onDone={() => setEditing(null)} onCancel={editing ? () => setEditing(null) : undefined} />
      </section>
    </div>
  );
}
