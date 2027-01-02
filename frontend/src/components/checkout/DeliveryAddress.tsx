import { useId } from 'react';
import { MapPin, Plus } from 'lucide-react';
import SearchSelect from '@/components/ui/SearchSelect';
import type { CustomerAddress } from '@/types/customer.type';

interface DeliveryAddressProps {
  addresses: CustomerAddress[];
  value: string;
  onChange: (addressId: string) => void;
  onAdd: () => void;
  addButton: React.Ref<HTMLButtonElement>;
}

export default function DeliveryAddress({ addresses, value, onChange, onAdd, addButton }: DeliveryAddressProps) {
  const id = useId();
  const chosen = addresses.find((address) => address.id === value);

  if (!addresses.length) {
    return (
      <button ref={addButton} type="button" onClick={onAdd} className="flex w-full items-center gap-3.5 rounded-xl border border-dashed border-ink/40 p-4 text-left transition-[border-color,background-color,scale] duration-150 ease-out-soft hover:border-accent hover:bg-accent/5 active:scale-[0.98]">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-well"><Plus size={20} aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block font-semibold">Add new address</span>
          <span className="mt-0.5 block text-sm leading-5 text-muted">You have no saved address yet. Tell us where to send your order.</span>
        </span>
      </button>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor={id} className="text-sm font-semibold">Delivery address</label>
        <button ref={addButton} type="button" onClick={onAdd} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-semibold transition-[border-color,color,scale] duration-150 ease-out-soft hover:border-accent hover:text-accent active:scale-[0.97]">
          <Plus size={16} aria-hidden="true" /> Add new address
        </button>
      </div>
      <SearchSelect id={id} value={value} onChange={onChange} placeholder="Choose an address" className="mt-2 min-h-12 w-full rounded-xl border border-line bg-card px-4 py-3 text-sm" options={addresses.map((address) => ({ value: address.id, label: `${address.label || address.recipientName} — ${address.line1}, ${address.city}` }))} />
      {chosen && (
        <div className="mt-3 flex gap-3 rounded-xl bg-well p-4 text-sm">
          <MapPin size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
          <p className="min-w-0 break-words">
            <span className="font-semibold">{chosen.recipientName}</span> · {chosen.phone}
            <span className="block text-muted">{[chosen.line1, chosen.line2, chosen.city, chosen.region, chosen.postalCode].filter(Boolean).join(', ')}</span>
          </p>
        </div>
      )}
    </>
  );
}
