"use client";

import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';

interface SearchFormProps {
  className?: string;
  onSearch?: () => void;
}

function Form({ className = '', onSearch, current = '' }: SearchFormProps & { current?: string }) {
  const router = useRouter();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
    onSearch?.();
  };

  return (
    <form role="search" onSubmit={onSubmit} className={`relative ${className}`}>
      <button type="submit" aria-label="Search" className="absolute left-0 top-0 grid size-11 place-items-center rounded-full text-muted hover:text-ink">
        <Search size={17} aria-hidden="true" />
      </button>
      <input
        key={current}
        type="search"
        name="q"
        maxLength={100}
        defaultValue={current}
        placeholder="Search products"
        aria-label="Search products"
        className="w-full h-11 pl-11 pr-4 rounded-full bg-well border border-transparent text-sm text-ink placeholder:text-muted focus:outline-none focus:bg-card focus:border-line focus:ring-4 focus:ring-accent/10 transition-[background-color,border-color,box-shadow]"
      />
    </form>
  );
}

/** Shows the words of the current search while the shop is open. */
function CurrentForm(props: SearchFormProps) {
  const pathname = usePathname();
  const query = useSearchParams().get('q') ?? '';
  return <Form {...props} current={pathname === '/shop' ? query : ''} />;
}

export default function SearchForm(props: SearchFormProps) {
  return <Suspense fallback={<Form {...props} />}><CurrentForm {...props} /></Suspense>;
}
