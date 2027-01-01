'use client';

import PaymentActions from '@/components/portal/PaymentActions';
import { Badge, Card, DataTable, dateTime, label, money, tableState } from '@/components/portal/ui';
import type { useBusinessOrderPayments } from '@/hook/business-order.hook';
import type { OrderStatus } from '@/types/order.type';
import { providerName } from '@/utils/order';

const columns = ['Method', 'Amount', 'Status', 'Paid at', 'Refunds', 'Actions'];

interface OrderPaymentsProps {
  payments: ReturnType<typeof useBusinessOrderPayments>;
  orderStatus: OrderStatus;
}

export default function OrderPayments({ payments, orderStatus }: OrderPaymentsProps) {
  return (
    <Card title="Payments" description={payments.data && `Overall: ${label(payments.data.paymentStatus)}`}>
      <DataTable
        {...tableState(payments)}
        columns={columns}
        empty="No payment recorded."
        rows={(payments.data?.items ?? []).map((payment) => ({
          key: payment.id,
          cells: [
            `${label(payment.method)}${payment.provider ? ` · ${providerName(payment.provider)}` : ''}`,
            money(payment.amount),
            <Badge key="status" value={payment.status} />,
            dateTime(payment.paidAt),
            payment.refunds.map((refund) => `${money(refund.amount)} (${label(refund.status)})`).join(', ') || '—',
            <PaymentActions key="actions" payment={payment} orderStatus={orderStatus} />,
          ],
        }))}
      />
    </Card>
  );
}
