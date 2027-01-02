import { Tabs } from '@base-ui/react/tabs';
import CategoriesPanel from '@/components/portal/CategoriesPanel';
import ProductsPanel from '@/components/portal/ProductsPanel';

const tabs = [
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
];

export default function CatalogPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Admin workspace</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Catalog</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage business categories and product records. New products begin as drafts until you publish them.</p>
      </div>
      <Tabs.Root defaultValue="products">
        <Tabs.List aria-label="Catalog" className="mb-5 flex gap-2 border-b">
          {tabs.map(({ id, label }) => (
            <Tabs.Tab key={id} value={id} className="border-b-2 border-transparent px-4 py-3 text-sm font-semibold text-[var(--portal-muted)] data-active:border-[var(--portal-green)] data-active:text-[var(--portal-ink)]">{label}</Tabs.Tab>
          ))}
        </Tabs.List>
        {/* A product that is being typed stays there while a category is added. */}
        <Tabs.Panel value="products" keepMounted><ProductsPanel /></Tabs.Panel>
        <Tabs.Panel value="categories"><CategoriesPanel /></Tabs.Panel>
      </Tabs.Root>
    </div>
  );
}
