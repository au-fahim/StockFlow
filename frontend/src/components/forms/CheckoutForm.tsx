'use client';

import Link from 'next/link';
import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { providerInfo } from '@/components/account/PayOnline';
import type { PlacedSummary } from '@/components/checkout/OrderPlaced';
import OrderSummary from '@/components/checkout/OrderSummary';
import ErrorState from '@/components/shared/ErrorState';
import SearchSelect from '@/components/ui/SearchSelect';
import { OUT_OF_STOCK, useCheckoutQuote, useCheckoutSignIn, usePickupBranches, usePlaceOrder } from '@/hook/checkout.hook';
import { useAppForm } from '@/hook/form.hook';
import { usePayProviders, useStartPayment } from '@/hook/payment.hook';
import { errorMessage } from '@/libs/api';
import { useFieldContext } from '@/libs/form-context';
import { useCart } from '@/providers/CartContext';
import { checkoutSchema, type CheckoutValues } from '@/schemas/checkout.schema';
import type { CustomerAddress } from '@/types/customer.type';
import type { StoreBranch } from '@/types/storefront.type';

const box = 'rounded-2xl border border-line bg-card p-5';
const alertBox = 'mt-5 rounded-xl border border-red-200 bg-card p-4 text-sm text-red-700';
const select = 'mt-2 w-full rounded-xl border border-line bg-card p-3';

function Choice({ value, children }: { value: string; children: React.ReactNode }) {
  const field = useFieldContext<string>();
  const chosen = useSelector(field.store, (state) => state.value);
  return (
    <label className="flex gap-3 py-2 text-sm">
      <input type="radio" name={field.name} checked={chosen === value} onChange={() => field.handleChange(value)} />
      <span>{children}</span>
    </label>
  );
}

interface CheckoutFormProps {
  branches: StoreBranch[];
  addresses: CustomerAddress[];
  onPlaced: (order: PlacedSummary) => void;
}

export default function CheckoutForm({ branches, addresses, onPlaced }: CheckoutFormProps) {
  const { cartItems, clearCart } = useCart();
  const providers = usePayProviders();
  const place = usePlaceOrder();
  const pay = useStartPayment();

  const defaultValues: CheckoutValues = {
    fulfillment: 'PICKUP',
    branchId: branches.length === 1 ? branches[0].id : '',
    addressId: (addresses.find((address) => address.isDefault) ?? addresses[0])?.id ?? '',
    payWith: 'CASH',
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: checkoutSchema },
    onSubmit: ({ value }) => submitOrder(value),
  });
  const values = useSelector(form.store, (state) => state.values);
  const busy = useSelector(form.store, (state) => state.isSubmitting);
  const pickup = values.fulfillment === 'PICKUP';

  const items = cartItems.flatMap(({ variantId, quantity }) => (variantId ? [{ variantId, quantity }] : []));
  const brokenCart = items.length < cartItems.length;
  const choice = checkoutSchema.safeParse(values);
  const request = choice.success && !brokenCart ? { ...choice.data, items } : null;
  const check = useCheckoutQuote(request);
  const quote = check.isError ? undefined : check.data;
  const signedOut = useCheckoutSignIn(check.error ?? place.error);

  const unavailable = quote?.items.filter((item) => !item.available) ?? [];
  const outOfStock = pickup && (unavailable.length > 0 || (check.isError && errorMessage(check.error) === OUT_OF_STOCK));
  const { data: stocked } = usePickupBranches(items, outOfStock);

  const submitOrder = async ({ payWith }: CheckoutValues) => {
    if (!request || !quote?.valid) return;
    try {
      const { id, orderNumber } = await place.mutateAsync({ request, branchId: quote.branch.id });
      const opened = payWith !== 'CASH' && (await pay.mutateAsync({ orderId: id, provider: payWith }).then(() => true, () => false));
      clearCart();
      onPlaced({ id, orderNumber, branchName: quote.branch.name, pickup, payment: payWith === 'CASH' ? 'CASH' : opened ? 'LEAVING' : 'UNPAID' });
    } catch {
      // The reason is already shown, and the bag stays as it was.
    }
  };

  const online = providers.data ?? [];
  return (
    <>
      <p className="mt-3 text-sm text-muted">{pickup ? 'Choose your branch, and we check its prices and stock.' : 'Choose your address. We send your order from a branch that has everything in stock.'}</p>
      {brokenCart && <p role="alert" className={alertBox}>Your bag contains an item that is no longer available. Remove it and add it again from the shop.</p>}
      {check.isError && !outOfStock && !signedOut && <ErrorState error={check.error} onRetry={() => void check.refetch()} className={alertBox} />}
      <form.AppForm>
        <form.Form>
          <fieldset disabled={busy} className={`mt-8 ${box}`}>
            <legend className="px-1 font-semibold">How would you like to get it?</legend>
            <form.AppField name="fulfillment">
              {() => (
                <>
                  <Choice value="PICKUP">Pick up from a branch{!online.length && ' (pay at pickup)'}</Choice>
                  <Choice value="DELIVERY">Delivery{!online.length && ' (cash on delivery)'}</Choice>
                </>
              )}
            </form.AppField>
            {!pickup && !addresses.length && <p className="mt-3 text-sm text-muted">Add an address in <Link className="underline" href="/dashboard/user/addresses">your account</Link> before choosing delivery.</p>}
            {!pickup && addresses.length > 0 && (
              <form.AppField name="addressId">
                {(field) => (
                  <label className="mt-3 block text-sm font-medium">Delivery address
                    <SearchSelect value={field.state.value} onChange={field.handleChange} placeholder="Choose an address" className={select} options={addresses.map((address) => ({ value: address.id, label: `${address.label || address.recipientName} — ${address.line1}, ${address.city}` }))} />
                  </label>
                )}
              </form.AppField>
            )}
            {pickup && (
              <div className="mt-3 text-sm">
                <form.AppField name="branchId">
                  {(field) => (
                    <label className="block font-medium">Pickup branch
                      <SearchSelect required value={field.state.value} onChange={field.handleChange} placeholder="Choose a branch" className={`${select} font-normal`} options={branches.map((branch) => ({ value: branch.id, label: branch.address ? `${branch.name} — ${branch.address}` : branch.name }))} />
                      {!field.state.value && <span className="mt-2 block font-normal text-muted">Choose a branch to continue.</span>}
                    </label>
                  )}
                </form.AppField>
                {outOfStock && <p role="alert" className="mt-3 text-red-700">{OUT_OF_STOCK}.{unavailable.length > 0 && <span className="block">{unavailable.map((item) => `${item.productName}: ${item.quantityAvailable} left`).join(', ')}</span>}</p>}
                {outOfStock && stocked && <p className="mt-2 text-muted">{stocked.length ? `Everything in your bag is available at: ${stocked.map((branch) => branch.name).join(', ')}.` : 'No single branch has everything in your bag. Remove a product and order it separately.'}</p>}
              </div>
            )}
          </fieldset>
          {providers.isError && !providers.data && <ErrorState error={providers.error} message="The ways to pay online could not be loaded. You can still pay with cash." onRetry={() => void providers.refetch()} className={`mt-5 ${box}`} />}
          {online.length > 0 && (
            <fieldset disabled={busy} className={`mt-5 ${box}`}>
              <legend className="px-1 font-semibold">How would you like to pay?</legend>
              <form.AppField name="payWith">
                {() => (
                  <>
                    <Choice value="CASH">{pickup ? 'Pay at pickup' : 'Cash on delivery'}</Choice>
                    {online.map((provider) => <Choice key={provider} value={provider}>{providerInfo[provider].label}<span className="block text-muted">{providerInfo[provider].note}</span></Choice>)}
                  </>
                )}
              </form.AppField>
            </fieldset>
          )}
          <OrderSummary cartItems={cartItems} quote={quote} checking={request !== null && check.isPending} delivery={!pickup}>
            <button type="submit" disabled={busy || !quote?.valid} className="btn btn-primary mt-5 h-12 w-full disabled:opacity-50">{busy ? 'Placing order…' : values.payWith === 'CASH' ? 'Place order' : 'Place order and pay'}</button>
          </OrderSummary>
        </form.Form>
      </form.AppForm>
    </>
  );
}
