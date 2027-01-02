'use client';

import { useParams } from 'next/navigation';
import ProductDetailsForm from '@/components/forms/ProductDetailsForm';
import ProductImages from '@/components/portal/ProductImages';
import ProductVariants from '@/components/portal/ProductVariants';
import { actionClass, Badge, Card, PageHeader } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useBusinessCategories } from '@/hook/category.hook';
import { useProduct, useTogglePublished } from '@/hook/product.hook';

export default function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const product = useProduct(productId);
  const categories = useBusinessCategories();
  const toggle = useTogglePublished();
  const { data } = product;

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader eyebrow="Catalog" title={data?.name ?? 'Product'} back={{ href: '/portal/admin/catalog', label: 'Back to catalog' }}>
        {data && <Badge value={data.status} />}
        {data && <button type="button" className={actionClass} disabled={toggle.isPending} onClick={() => toggle.mutate(data)}>{data.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button>}
      </PageHeader>
      {product.isPending && <Loading label="Loading product…" />}
      {!data && product.error && <ErrorState error={product.error} onRetry={() => void product.refetch()} className="text-[var(--portal-danger)]" />}
      {data && (
        <>
          <Card title="Details">
            {categories.isPending && <Loading label="Loading details…" />}
            {!categories.data && categories.error && <ErrorState error={categories.error} message="Your categories could not be loaded." onRetry={() => void categories.refetch()} className="p-5 text-[var(--portal-danger)]" />}
            {categories.data && <ProductDetailsForm product={data} categories={categories.data} />}
          </Card>
          <ProductVariants product={data} />
          <ProductImages product={data} />
        </>
      )}
    </div>
  );
}
