// Local only: pays an online order through the mock provider, as a real provider would.
// Usage: npm run dev:pay -- ORD-1003     (the customer must have started the payment)
import config from '../src/app/config';
import { prisma } from '../src/app/lib/prisma';
import { CURRENCY, sign, toMinor } from '../src/app/modules/payments/gateway';

async function main() {
  const orderNumber = process.argv[2];
  const secret = config.payment.mock_secret;
  if (!orderNumber || !secret) throw new Error('Give an order number and set PAYMENT_MOCK_SECRET');
  const payment = await prisma.payment.findFirst({
    where: { order: { orderNumber }, gatewayProvider: 'mock', status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  if (!payment?.gatewayReference) throw new Error('No started mock payment for this order');
  const body = JSON.stringify({
    id: `evt_${payment.id}`,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: payment.gatewayReference,
        client_reference_id: payment.id,
        payment_status: 'paid',
        amount_total: toMinor(payment.amount),
        currency: CURRENCY,
      },
    },
  });
  const url = `http://localhost:${config.port}/api/v1/payments/webhook/mock`;
  const headers = { 'Content-Type': 'application/json', 'Stripe-Signature': sign(body, secret) };
  const response = await fetch(url, { method: 'POST', headers, body });
  console.log(response.status, await response.text());
}

main().finally(() => prisma.$disconnect());
