import httpStatus from 'http-status';
import { Prisma, type MembershipRole } from '../../../generated/prisma/client.js';
import type { IAuthUser } from '../../middlewares/auth';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { pageMeta, pageOf } from '../../utils/paging';
import type { TAuditLogQuery, TInventoryReportQuery, TProductsReportQuery, TReportQuery } from './operations.validation';

type Scope = { businessId: string; role: MembershipRole; branchIds: string[] | null };
const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const forbidden = () => new AppError(httpStatus.FORBIDDEN, 'Not allowed for this business or branch');

const range = (query: { from?: string | undefined; to?: string | undefined }) => {
  const now = new Date();
  const start = query.from ? new Date(`${query.from}T00:00:00.000Z`) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const end = query.to ? new Date(`${query.to}T00:00:00.000Z`) : now;
  if (query.to) end.setUTCDate(end.getUTCDate() + 1);
  return { gte: start, lt: end };
};

const resolveScope = async (auth: IAuthUser, businessId: string, requestedBranchId?: string): Promise<Scope> => {
  const membership = auth.memberships.find((item) => item.businessId === businessId);
  if (!membership) throw forbidden();
  if (membership.role === 'ADMIN') {
    if (requestedBranchId) {
      const branch = await prisma.branch.findFirst({ where: { id: requestedBranchId, businessId, deletedAt: null }, select: { id: true } });
      if (!branch) throw notFound('Branch not found');
      return { businessId, role: membership.role, branchIds: [branch.id] };
    }
    return { businessId, role: membership.role, branchIds: null };
  }
  const activeBranches = await prisma.branch.findMany({
    where: { businessId, id: { in: membership.branchIds }, status: 'ACTIVE', deletedAt: null },
    select: { id: true },
  });
  const branchIds = activeBranches.map((branch) => branch.id);
  if (requestedBranchId && !branchIds.includes(requestedBranchId)) throw forbidden();
  return { businessId, role: membership.role, branchIds: requestedBranchId ? [requestedBranchId] : branchIds };
};

const branchWhere = (scope: Scope) => scope.branchIds === null ? {} : { branchId: { in: scope.branchIds } };
const completedOrderWhere = (scope: Scope, dates: { gte: Date; lt: Date }) => ({ businessId: scope.businessId, orderStatus: 'COMPLETED' as const, placedAt: dates, ...branchWhere(scope) });
const money = (value: Prisma.Decimal | null | undefined) => (value ?? new Prisma.Decimal(0)).toFixed(2);

const businessSummary = async (auth: IAuthUser, businessId: string, query: TReportQuery) => {
  const scope = await resolveScope(auth, businessId);
  if (scope.role !== 'ADMIN') throw forbidden();
  const dates = range(query);
  const where = { businessId, placedAt: dates };
  const completedWhere = { ...where, orderStatus: 'COMPLETED' as const };
  const [orders, completed, revenue, payments, branches] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.count({ where: completedWhere }),
    prisma.order.aggregate({ where: completedWhere, _sum: { grandTotal: true } }),
    prisma.payment.aggregate({ where: { businessId, status: 'PAID', paidAt: dates }, _sum: { amount: true }, _count: { id: true } }),
    prisma.branch.count({ where: { businessId, status: 'ACTIVE', deletedAt: null } }),
  ]);
  const [online, pos] = await Promise.all([
    prisma.order.count({ where: { ...completedWhere, source: 'ONLINE' } }),
    prisma.order.count({ where: { ...completedWhere, source: 'POS' } }),
  ]);
  return { from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString(), activeBranches: branches, orders, completedOrders: completed, onlineOrders: online, posOrders: pos, grossSales: money(revenue._sum.grandTotal), capturedPayments: money(payments._sum.amount), capturedPaymentCount: payments._count.id };
};

const branchSummary = async (auth: IAuthUser, businessId: string, query: TReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const branches = await prisma.branch.findMany({
    where: { businessId, status: 'ACTIVE', deletedAt: null, ...(scope.branchIds === null ? {} : { id: { in: scope.branchIds } }) },
    select: { id: true, name: true, code: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  const items = await Promise.all(branches.map(async (branch) => {
    const [count, sales, statuses, balances] = await Promise.all([
      prisma.order.count({ where: { businessId, branchId: branch.id, placedAt: dates } }),
      prisma.order.aggregate({ where: { businessId, branchId: branch.id, orderStatus: 'COMPLETED', placedAt: dates }, _sum: { grandTotal: true } }),
      prisma.order.groupBy({ by: ['orderStatus'], where: { businessId, branchId: branch.id, placedAt: dates }, _count: { id: true } }),
      prisma.inventoryBalance.findMany({ where: { branchId: branch.id }, select: { quantityOnHand: true, quantityReserved: true, quantityDamaged: true, lowStockThreshold: true } }),
    ]);
    const lowStock = balances.filter((balance) => balance.lowStockThreshold !== null && balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged <= balance.lowStockThreshold).length;
    return { ...branch, orders: count, grossSales: money(sales._sum.grandTotal), lowStockVariants: lowStock, ordersByStatus: Object.fromEntries(statuses.map((item) => [item.orderStatus, item._count.id])) };
  }));
  return { items, from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString() };
};

const salesReport = async (auth: IAuthUser, businessId: string, query: TReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const where = completedOrderWhere(scope, dates);
  const [groups, totals, branches] = await Promise.all([
    prisma.order.groupBy({ by: ['branchId', 'source'], where, _count: { id: true }, _sum: { grandTotal: true } }),
    prisma.order.aggregate({ where, _count: { id: true }, _sum: { grandTotal: true } }),
    prisma.branch.findMany({ where: { businessId, ...(scope.branchIds === null ? {} : { id: { in: scope.branchIds } }) }, select: { id: true, name: true, code: true } }),
  ]);
  const branchMap = new Map(branches.map((branch) => [branch.id, branch]));
  const total = totals._sum.grandTotal ?? new Prisma.Decimal(0);
  const count = totals._count.id;
  return { from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString(), completedOrders: count, grossSales: total.toFixed(2), averageOrderValue: count ? total.div(count).toFixed(2) : '0.00', byBranchAndSource: groups.map((item) => ({ branch: branchMap.get(item.branchId), source: item.source, orders: item._count.id, grossSales: money(item._sum.grandTotal) })) };
};

const inventoryReport = async (auth: IAuthUser, businessId: string, query: TInventoryReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const where: Prisma.InventoryBalanceWhereInput = { branch: { businessId, status: 'ACTIVE', deletedAt: null }, ...(scope.branchIds === null ? {} : { branchId: { in: scope.branchIds } }) };
  const balances = await prisma.inventoryBalance.findMany({
    where,
    include: {
      branch: { select: { id: true, name: true, code: true } },
      variant: {
        select: {
          id: true,
          variantName: true,
          product: { select: { id: true, name: true, sku: true, category: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: [{ branch: { name: 'asc' } }, { variant: { product: { name: 'asc' } } }],
  });
  const rows = balances.map((balance) => {
    const available = Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged);
    return { branch: balance.branch, product: balance.variant.product, variant: { id: balance.variant.id, name: balance.variant.variantName }, quantityOnHand: balance.quantityOnHand, quantityReserved: balance.quantityReserved, quantityDamaged: balance.quantityDamaged, quantityAvailable: available, lowStockThreshold: balance.lowStockThreshold, lowStock: balance.lowStockThreshold !== null && available <= balance.lowStockThreshold };
  }).filter((item) => query.lowStockOnly === 'false' || item.lowStock);
  return { items: rows.slice((query.page - 1) * query.limit, query.page * query.limit), pagination: { page: query.page, limit: query.limit, total: rows.length, pages: Math.ceil(rows.length / query.limit) }, summary: { trackedVariants: rows.length, lowStockVariants: rows.filter((item) => item.lowStock).length } };
};

const ordersReport = async (auth: IAuthUser, businessId: string, query: TReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const where = { businessId, placedAt: dates, ...branchWhere(scope) };
  const [total, byStatus, bySource] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ['orderStatus'], where, _count: { id: true } }),
    prisma.order.groupBy({ by: ['source'], where, _count: { id: true }, _sum: { grandTotal: true } }),
  ]);
  return { from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString(), totalOrders: total, byStatus: Object.fromEntries(byStatus.map((item) => [item.orderStatus, item._count.id])), bySource: bySource.map((item) => ({ source: item.source, count: item._count.id, orderValue: money(item._sum.grandTotal) })) };
};

const paymentsReport = async (auth: IAuthUser, businessId: string, query: TReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const groups = await prisma.payment.groupBy({
    by: ['method', 'status'],
    where: { businessId, createdAt: dates, ...(scope.branchIds === null ? {} : { order: { branchId: { in: scope.branchIds } } }) },
    _sum: { amount: true },
    _count: { id: true },
  });
  return { from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString(), items: groups.map((item) => ({ method: item.method, status: item.status, count: item._count.id, amount: money(item._sum.amount) })) };
};

const productsReport = async (auth: IAuthUser, businessId: string, query: TProductsReportQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const paging = pageOf(query);
  const sales = Prisma.sql`
      FROM order_items oi
      JOIN product_variants v ON v.id = oi.variant_id
      JOIN products p ON p.id = v.product_id
      JOIN categories c ON c.id = p.category_id
      JOIN orders o ON o.id = oi.order_id
     WHERE o.business_id = ${businessId}::uuid
       AND o.order_status = 'COMPLETED'
       AND o.placed_at >= ${dates.gte}
       AND o.placed_at < ${dates.lt}
       ${scope.branchIds === null ? Prisma.empty : Prisma.sql`AND o.branch_id = ANY(${scope.branchIds}::uuid[])`}`;
  const [count] = await prisma.$queryRaw<[{ total: bigint }]>(Prisma.sql`SELECT COUNT(DISTINCT p.id)::bigint AS total ${sales}`);
  const grouped = await prisma.$queryRaw<Array<{ productId: string; name: string; sku: string; categoryId: string; categoryName: string; unitsSold: bigint; revenue: Prisma.Decimal }>>(Prisma.sql`
    SELECT p.id AS "productId", p.name, p.sku, c.id AS "categoryId", c.name AS "categoryName",
           SUM(oi.quantity)::bigint AS "unitsSold",
           SUM(oi.unit_price * oi.quantity - oi.discount) AS revenue
      ${sales}
     GROUP BY p.id, p.name, p.sku, c.id, c.name
     ORDER BY "unitsSold" DESC, revenue DESC, p.id
     LIMIT ${paging.take} OFFSET ${paging.skip}
  `);
  const items = grouped.map((item) => ({ id: item.productId, name: item.name, sku: item.sku, category: { id: item.categoryId, name: item.categoryName }, unitsSold: Number(item.unitsSold), revenue: item.revenue.toFixed(2) }));
  return { report: { from: dates.gte.toISOString(), toExclusive: dates.lt.toISOString(), items }, meta: pageMeta(query, Number(count.total)) };
};

const listAuditLogs = async (auth: IAuthUser, businessId: string, query: TAuditLogQuery) => {
  const scope = await resolveScope(auth, businessId, query.branchId);
  const dates = range(query);
  const where: Prisma.AuditLogWhereInput = {
    businessId,
    createdAt: dates,
    ...(scope.branchIds === null ? {} : { branchId: { in: scope.branchIds } }),
    ...(query.action ? { action: { contains: query.action, mode: 'insensitive' } } : {}),
    ...(query.entityType ? { entityType: { equals: query.entityType, mode: 'insensitive' } } : {}),
    ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
  };
  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, include: { branch: { select: { id: true, name: true, code: true } }, actorUser: { select: { id: true, name: true } }, actorMember: { select: { id: true, role: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
  ]);
  return { items, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } };
};

const getAuditLog = async (auth: IAuthUser, businessId: string, id: string) => {
  const scope = await resolveScope(auth, businessId);
  const log = await prisma.auditLog.findFirst({
    where: { id, businessId, ...(scope.branchIds === null ? {} : { branchId: { in: scope.branchIds } }) },
    include: { branch: { select: { id: true, name: true, code: true } }, actorUser: { select: { id: true, name: true } }, actorMember: { select: { id: true, role: true } } },
  });
  if (!log) throw notFound('Audit log not found');
  return log;
};

export const OperationsService = { businessSummary, branchSummary, salesReport, inventoryReport, ordersReport, paymentsReport, productsReport, listAuditLogs, getAuditLog };
