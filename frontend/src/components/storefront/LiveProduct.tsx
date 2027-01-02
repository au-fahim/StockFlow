'use client';

import Link from 'next/link';
import { ProductLoading } from '@/components/ui/States';
import { useProduct, useRetryShop } from '@/hook/storefront.hook';
import { ApiError, errorMessage } from '@/libs/api';
import ProductView from './ProductView';

export default function LiveProduct({ slug }: { slug: string }) {
  const { data: product, error, isPending } = useProduct(slug);
  const retry = useRetryShop();
  if (isPending) return <ProductLoading />;
  if (product?.branches.length) return <ProductView key={product.id} product={product} />;

  const gone = product || (error instanceof ApiError && error.status === 404);
  return (
    <div className="container mx-auto max-w-4xl px-4 py-20 text-center">
      <h1 className="font-display text-3xl">Product unavailable</h1>
      <p role="alert" className="mt-3 text-sm text-muted">{product ? 'This product is not available at any branch.' : errorMessage(error)}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!gone && <button type="button" onClick={retry} className="btn btn-primary">Try again</button>}
        <Link href="/shop" className={`btn ${gone ? 'btn-primary' : 'btn-outline'}`}>Back to shop</Link>
      </div>
    </div>
  );
}
