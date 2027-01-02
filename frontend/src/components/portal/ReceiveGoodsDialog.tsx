'use client';

import ReceivedItemsForm from '@/components/forms/ReceivedItemsForm';
import { Modal } from '@/components/portal/ui';
import { useSubmitGoodsReceipt } from '@/hook/procurement.hook';
import type { GoodsReceipt } from '@/types/procurement.type';

export default function ReceiveGoodsDialog({ receipt, onClose }: { receipt: GoodsReceipt; onClose: () => void }) {
  const submit = useSubmitGoodsReceipt(receipt.id);

  return (
    <Modal title="Record received goods" description="Enter received quantity and any damaged quantity for each purchase order line." size="max-w-2xl" keepOpen onClose={onClose}>
      <ReceivedItemsForm
        lines={receipt.items.map(({ id, expectedQty, variant }) => ({ itemId: id, title: `${variant.product.name} · ${variant.variantName} · expected ${expectedQty}`, most: expectedQty }))}
        withNotes
        action="Submit receipt"
        dismiss="Close"
        busy={submit.isPending}
        onClose={onClose}
        onSubmit={(items) => submit.mutate(items, { onSuccess: onClose })}
      />
    </Modal>
  );
}
