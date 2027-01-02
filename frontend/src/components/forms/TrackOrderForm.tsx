'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { useFindOrder } from '@/hook/order.hook';
import { isSignedOut } from '@/libs/api';
import { trackOrderSchema, type TrackOrderValues } from '@/schemas/order.schema';

const defaultValues: TrackOrderValues = { orderNumber: '' };

export default function TrackOrderForm() {
  const router = useRouter();
  const find = useFindOrder();
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: trackOrderSchema },
    onSubmit: ({ value }) =>
      find.mutate(trackOrderSchema.parse(value).orderNumber, {
        onSuccess: (order) => { if (order) router.push(`/dashboard/user/orders/${order.id}`); },
      }),
  });

  return (
    <div className="max-w-md">
      <form.AppForm>
        <form.Form className="space-y-4">
          <form.AppField name="orderNumber">{(field) => <field.FormField label="Order number" hideLabel placeholder="Order number, such as WEB-…" className="rounded-none text-sm" />}</form.AppField>
          <button type="submit" disabled={find.isPending} className="btn btn-dark w-full">{find.isPending ? 'Looking…' : 'Track order'}</button>
        </form.Form>
      </form.AppForm>
      {find.data === null && <p role="alert" className="mt-6 bg-well p-4 text-sm">We could not find that number among your latest orders. Check it and try again.</p>}
      {isSignedOut(find.error) && <p role="alert" className="mt-6 bg-well p-4 text-sm"><Link href="/login?next=%2Ftrack-order" className="underline">Sign in</Link> with the account you ordered from to see its status.</p>}
    </div>
  );
}
