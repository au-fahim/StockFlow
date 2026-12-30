import type { Metadata } from 'next';
import AddressBook from '@/components/account/AddressBook';

export const metadata: Metadata = { title: "Saved Addresses" };

export default function AddressesPage() {
  return (
    <div>
      <h1 className="font-display text-4xl mb-8">Saved Addresses</h1>
      <AddressBook />
    </div>
  );
}
