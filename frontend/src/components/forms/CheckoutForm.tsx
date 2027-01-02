'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { revalidateLogic, useSelector } from '@tanstack/react-form';
import { Banknote, ChevronRight, CircleAlert, CircleCheck, Lock, Store, Truck } from 'lucide-react';
import { FaCcMastercard, FaCcStripe, FaCcVisa } from 'react-icons/fa6';
import { providerInfo } from '@/components/account/PayOnline';
import AddressDialog from '@/components/checkout/AddressDialog';
import ChoiceCard from '@/components/checkout/ChoiceCard';
import DeliveryAddress from '@/components/checkout/DeliveryAddress';
import type { PlacedSummary } from '@/components/checkout/OrderPlaced';
import OrderSummary from '@/components/checkout/OrderSummary';
import ErrorState from '@/components/shared/ErrorState';
import SearchSelect from '@/components/ui/SearchSelect';
import { OUT_OF_STOCK, useCheckoutQuote, useCheckoutSignIn, usePickupBranches, usePlaceOrder } from '@/hook/checkout.hook';
import { useAppForm } from '@/hook/form.hook';
import { usePayProviders, useStartPayment } from '@/hook/payment.hook';
import { errorMessage } from '@/libs/api';
import { useCart } from '@/providers/CartContext';
import { checkoutSchema, type CheckoutValues } from '@/schemas/checkout.schema';
import type { CustomerAddress } from '@/types/customer.type';
import type { StoreBranch } from '@/types/storefront.type';

const legend = 'text-xl font-semibold';
const alertBox = 'rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700';
const logos = { stripe: <><FaCcVisa /><FaCcMastercard /><FaCcStripe /></>, sslcommerz: null };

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
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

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

  const checking = request !== null && check.isPending;
  const note = checking
    ? 'Checking prices and stock…'
    : quote?.valid
      ? values.payWith === 'CASH' ? 'Nothing to pay now.' : 'Next, you go to the payment page.'
      : choice.success ? '' : pickup ? 'Choose a branch to see your total.' : `${addresses.length ? 'Choose' : 'Add'} an address to see your total.`;
  return (
    <>
      <form.AppForm>
        <form.Form className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-8">
          <div className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-7">
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-sm text-muted">
                <li><Link href="/cart" className="text-accent underline-offset-4 hover:underline">Bag</Link></li>
                <li aria-hidden="true"><ChevronRight size={14} /></li>
                <li aria-current="page" className="font-semibold text-ink">Checkout</li>
              </ol>
            </nav>
            {brokenCart && <p role="alert" className={`mt-5 ${alertBox}`}>Your bag contains an item that is no longer available. Remove it and add it again from the shop.</p>}
            <div className="mt-7">
              <fieldset disabled={busy} className="min-w-0">
                <legend className={legend}>How would you like to get it?</legend>
                <form.AppField name="fulfillment">
                  {() => (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <ChoiceCard value="PICKUP" icon={Store} title="Pickup" note="Collect it from a branch." />
                      <ChoiceCard value="DELIVERY" icon={Truck} title="Delivery" note="Sent to your address." />
                    </div>
                  )}
                </form.AppField>
                <div className="mt-5">
                  {pickup ? (
                    <form.AppField name="branchId">
                      {(field) => (
                        <label className="block text-sm font-semibold">Pickup branch
                          <SearchSelect required value={field.state.value} onChange={field.handleChange} placeholder="Choose a branch" className="mt-2 min-h-12 w-full rounded-xl border border-line bg-card px-4 py-3 font-normal" options={branches.map((branch) => ({ value: branch.id, label: branch.address ? `${branch.name} — ${branch.address}` : branch.name }))} />
                        </label>
                      )}
                    </form.AppField>
                  ) : (
                    <form.AppField name="addressId">
                      {(field) => <DeliveryAddress addresses={addresses} value={field.state.value} onChange={field.handleChange} onAdd={() => setAdding(true)} addButton={addButton} />}
                    </form.AppField>
                  )}
                  {quote?.valid && (
                    <p className="mt-3 flex items-start gap-2 text-sm text-success">
                      <CircleCheck size={18} className="mt-px shrink-0" aria-hidden="true" />
                      {pickup ? `Everything in your bag is in stock at ${quote.branch.name}.` : 'We deliver to this address, and everything is in stock.'}
                    </p>
                  )}
                  {outOfStock && (
                    <div className={`mt-3 flex gap-3 ${alertBox}`}>
                      <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p role="alert">{OUT_OF_STOCK}.{unavailable.length > 0 && <span className="block">{unavailable.map((item) => `${item.productName}: ${item.quantityAvailable} left`).join(', ')}</span>}</p>
                        {stocked && <p className="mt-2 text-ink">{stocked.length ? `Everything in your bag is available at: ${stocked.map((branch) => branch.name).join(', ')}.` : 'No single branch has everything in your bag. Remove a product and order it separately.'}</p>}
                      </div>
                    </div>
                  )}
                  {check.isError && !outOfStock && !signedOut && <ErrorState error={check.error} onRetry={() => void check.refetch()} className={`mt-3 ${alertBox}`} />}
                </div>
              </fieldset>
            </div>
            <div className="mt-10">
              <fieldset disabled={busy} className="min-w-0">
                <legend className={legend}>How would you like to pay?</legend>
                <form.AppField name="payWith">
                  {() => (
                    <div className="mt-4 grid gap-3">
                      <ChoiceCard value="CASH" icon={Banknote} title={pickup ? 'Pay at pickup' : 'Cash on delivery'} note={pickup ? 'Pay when you collect your order.' : 'Pay when your order arrives.'} />
                      {providers.data?.map((provider) => {
                        const { label, note: about, icon } = providerInfo[provider];
                        return <ChoiceCard key={provider} value={provider} icon={icon} title={label} note={about} logos={logos[provider]} />;
                      })}
                    </div>
                  )}
                </form.AppField>
              </fieldset>
              {providers.isError && !providers.data && <ErrorState error={providers.error} message="The ways to pay online could not be loaded. You can still pay with cash." onRetry={() => void providers.refetch()} className="mt-4" />}
            </div>
          </div>
          <OrderSummary cartItems={cartItems} quote={quote} checking={checking} delivery={!pickup} note={note}>
            <button type="submit" disabled={busy || !quote?.valid} className="btn btn-primary mt-6 w-full"><Lock size={16} aria-hidden="true" />{busy ? 'Placing order…' : values.payWith === 'CASH' ? 'Place order' : 'Place order and pay'}</button>
          </OrderSummary>
        </form.Form>
      </form.AppForm>
      <AddressDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(address) => {
          form.setFieldValue('addressId', address.id);
          setAdding(false);
        }}
        opener={addButton}
      />
    </>
  );
}
