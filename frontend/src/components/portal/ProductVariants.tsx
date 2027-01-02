'use client';

import { useState } from 'react';
import VariantForm from '@/components/forms/VariantForm';
import { actionClass, Badge, Card, DataTable, Modal, money } from '@/components/portal/ui';
import { useArchiveVariant } from '@/hook/product.hook';
import { confirmAction } from '@/libs/confirm';
import type { Product, ProductVariant } from '@/types/product.type';
import { formatAttributes } from '@/utils/attributes';

export default function ProductVariants({ product }: { product: Product }) {
  const archive = useArchiveVariant(product.id);
  const [editing, setEditing] = useState<ProductVariant | 'new' | null>(null);
  const variant = editing === 'new' ? null : editing;

  const confirmArchive = async ({ id, variantName }: ProductVariant) => {
    if (await confirmAction(`Archive the variant “${variantName}”? It can no longer be sold.`, 'Archive', true)) archive.mutate(id);
  };

  return (
    <Card title="Variants" description="Each variant has its own price, barcode and stock." actions={<button type="button" className={actionClass} onClick={() => setEditing('new')}>Add variant</button>}>
      <DataTable
        columns={['Variant', 'Attributes', 'Barcode', 'Price', 'Cost', 'Status', 'Actions']}
        empty="No variants."
        pageSize={20}
        rows={product.variants.map((item) => ({
          key: item.id,
          cells: [
            <span key="name" className="font-semibold">{item.variantName}</span>,
            formatAttributes(item.attributes) || '—',
            item.barcode ?? '—',
            money(item.basePrice),
            item.costPrice === null ? '—' : money(item.costPrice),
            <Badge key="status" value={item.status} />,
            item.status !== 'ACTIVE' ? '—' : (
              <div key="actions" className="flex gap-1.5">
                <button type="button" className={actionClass} onClick={() => setEditing(item)}>Edit</button>
                <button type="button" className={actionClass} disabled={archive.isPending} onClick={() => void confirmArchive(item)}>Archive</button>
              </div>
            ),
          ],
        }))}
      />
      {editing && (
        <Modal title={variant ? 'Edit variant' : 'Add variant'} onClose={() => setEditing(null)}>
          <VariantForm productId={product.id} variant={variant} onSaved={() => setEditing(null)} />
        </Modal>
      )}
    </Card>
  );
}
