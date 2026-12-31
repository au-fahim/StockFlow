import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '../src/generated/prisma/client';
import errorHandler from '../src/app/middlewares/globalErrorHandler';
import { holdsMoney } from '../src/app/modules/payments/refund.ledger';
import { storefrontBrandingSchema } from '../src/app/modules/storefront/storefront.validation';

const money = (value: number) => new Prisma.Decimal(value);
const slide = (href: string) => ({
  name: 'Shop', logoUrl: null, faviconUrl: null, description: '', promoCards: [],
  heroSlides: [{ id: '1', title: 'Sale', subtitle: '', imageUrl: '/a.png', href, ctaLabel: 'Open' }],
  homeSections: { highlighted: [], trending: [], newArrivals: [], mostWanted: [], hotSelling: [] },
});

describe('storefront links', () => {
  it.each(['/shop', '/shop?category=a:b', 'https://example.com', 'mailto:a@b.co', '#top'])('accepts %s', (href) => {
    expect(storefrontBrandingSchema.safeParse(slide(href)).success).toBe(true);
  });
  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x'])('refuses %j', (href) => {
    expect(storefrontBrandingSchema.safeParse(slide(href)).success).toBe(false);
  });
});

describe('holdsMoney', () => {
  const payment = (status: string, refunds: [string, number][] = []) => ({ status, amount: money(100), refunds: refunds.map(([state, amount]) => ({ status: state, amount: money(amount) })) });
  it('is true for a payment with a partial or refused refund', () => {
    expect(holdsMoney(payment('PAID'))).toBe(true);
    expect(holdsMoney(payment('REFUND_PENDING', [['PENDING', 10]]))).toBe(true);
    expect(holdsMoney(payment('PAID', [['REJECTED', 100]]))).toBe(true);
  });
  it('is false for unpaid or fully refunded payments', () => {
    expect(holdsMoney(payment('PENDING'))).toBe(false);
    expect(holdsMoney(payment('REFUND_PENDING', [['APPROVED', 60], ['COMPLETED', 40]]))).toBe(false);
  });
});

describe('unreadable requests', () => {
  it.each([
    [400, 'The request could not be read'],
    [413, 'The request is too large'],
  ])('answers %i without internal details', async (code, message) => {
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    await errorHandler(Object.assign(new SyntaxError('Unexpected token'), { status: code, expose: true }), {} as never, { status } as never, () => undefined);
    expect(status).toHaveBeenCalledWith(code);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: false, message }));
  });
});
