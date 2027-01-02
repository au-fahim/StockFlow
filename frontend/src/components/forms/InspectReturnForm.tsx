'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { primaryClass, secondaryClass } from '@/components/portal/ui';
import { useInspectReturn } from '@/hook/business-return.hook';
import { useAppForm } from '@/hook/form.hook';
import { inspectionSchema, type InspectionValues } from '@/schemas/return.schema';
import type { ReturnRequest } from '@/types/return.type';
import { returnItemName } from '@/utils/order';

const conditions = [{ value: 'SELLABLE', label: 'Sellable' }, { value: 'DAMAGED', label: 'Damaged' }];

export default function InspectReturnForm({ request, onClose }: { request: ReturnRequest; onClose: () => void }) {
  const inspect = useInspectReturn(request.id);
  const defaultValues: InspectionValues = { items: request.items.map((item) => ({ orderItemId: item.orderItemId, name: returnItemName(item), condition: item.condition ?? 'SELLABLE' })) };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: inspectionSchema },
    onSubmit: ({ value }) => inspect.mutate(inspectionSchema.parse(value).items, { onSuccess: onClose }),
  });

  return (
    <form.AppForm>
      <form.Form>
        <form.Field name="items" mode="array">
          {(items) => (
            <div className="space-y-3">
              {items.state.value.map((item, index) => (
                <form.AppField key={item.orderItemId} name={`items[${index}].condition`}>{(field) => <field.FormSelect theme="condition" label={item.name} native options={conditions} />}</form.AppField>
              ))}
            </div>
          )}
        </form.Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryClass} disabled={inspect.isPending}>{inspect.isPending ? 'Saving…' : 'Save inspection'}</button>
        </div>
      </form.Form>
    </form.AppForm>
  );
}
