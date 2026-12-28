// Adds clearly labelled storefront demo products to the configured demo business.
// Safe to rerun: only products with SF-DEMO-* SKUs are created or updated.
import { Prisma } from '../src/generated/prisma/client';
import { prisma } from '../src/app/lib/prisma';

const businessSlug = process.env.DEMO_STORE_SLUG?.trim() || process.env.STORE_BUSINESS_SLUG?.trim();
const products = [
  { name: 'Studio Wireless Headphones', sku: 'SF-DEMO-ELEC-001', category: 'consumer-electronics', price: '3890.00', image: '/demo-products/white-headphones.png', description: 'Comfortable over-ear sound for work, study, and everyday listening.' },
  { name: 'Precision Wireless Gaming Mouse', sku: 'SF-DEMO-ELEC-002', category: 'consumer-electronics', price: '2490.00', image: '/demo-products/gaming-mouse.png', description: 'A responsive everyday mouse with a comfortable ergonomic shape.' },
  { name: 'Wireless Game Controller', sku: 'SF-DEMO-ELEC-003', category: 'consumer-electronics', price: '4290.00', image: '/demo-products/wireless-controller.png', description: 'A versatile controller for relaxed gaming at home.' },
  { name: 'Everyday Cotton T-Shirt', sku: 'SF-DEMO-FASH-001', category: 'fashion-apparel', price: '1250.00', image: '/demo-products/cotton-tee.png', description: 'A soft, easy-to-style cotton tee for daily wear.' },
  { name: 'Canvas Utility Cap', sku: 'SF-DEMO-FASH-002', category: 'fashion-apparel', price: '980.00', image: '/demo-products/canvas-cap.png', description: 'A lightweight cap with a timeless everyday fit.' },
  { name: 'Court Street Sneakers', sku: 'SF-DEMO-FASH-003', category: 'fashion-apparel', price: '3250.00', image: '/demo-products/red-sneakers.png', description: 'A casual sneaker made for comfortable everyday outfits.' },
  { name: 'Botanical Skin Care Set', sku: 'SF-DEMO-BEAU-001', category: 'beauty-personal-care', price: '1790.00', image: '/demo-products/skincare-set.png', description: 'A simple demo skin care set for a daily routine.' },
  { name: 'Family Pantry Starter Basket', sku: 'SF-DEMO-GROC-001', category: 'food-groceries', price: '1450.00', image: '/demo-products/grocery-basket.png', description: 'A sample grocery basket for the StockFlow demo catalog.' },
] as const;

const main = async () => {
  const include = {
    branches: { where: { status: 'ACTIVE', deletedAt: null }, orderBy: { createdAt: 'asc' as const } },
    categories: { where: { status: 'ACTIVE', deletedAt: null } },
    members: { where: { role: 'ADMIN' as const, status: 'ACTIVE' as const }, orderBy: { joinedAt: 'asc' as const }, take: 1 },
  };
  const business = businessSlug
    ? await prisma.business.findUnique({ where: { slug: businessSlug }, include })
    : await prisma.business.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'asc' }, include });
  if (!business) throw new Error(businessSlug ? `Demo business '${businessSlug}' was not found.` : 'No active business was found for demo seeding.');
  let branch = business.branches[0];
  const admin = business.members[0];
  if (!admin) throw new Error(`Business '${businessSlug}' needs an active admin membership before demo catalog seeding.`);
  if (!branch) {
    const usedCodes = new Set((await prisma.branch.findMany({ where: { businessId: business.id }, select: { code: true } })).map(({ code }) => code));
    let code = 'DEMO-01';
    let suffix = 1;
    while (usedCodes.has(code)) code = `DEMO-${String(++suffix).padStart(2, '0')}`;
    branch = await prisma.branch.create({ data: { businessId: business.id, name: 'Demo Store', code, status: 'ACTIVE' } });
  }

  const categories = new Map(business.categories.map((category) => [category.slug, category]));
  const categoryNames: Record<string, string> = {
    'consumer-electronics': 'Consumer Electronics',
    'fashion-apparel': 'Fashion & Apparel',
    'beauty-personal-care': 'Beauty & Personal Care',
    'food-groceries': 'Food & Groceries',
  };
  for (const [slug, name] of Object.entries(categoryNames)) {
    if (!categories.has(slug)) {
      const category = await prisma.category.create({ data: { businessId: business.id, name, slug, status: 'ACTIVE' } });
      categories.set(slug, category);
    }
  }

  const productIds: Record<string, string> = {};
  for (const item of products) {
    const category = categories.get(item.category);
    if (!category) throw new Error(`Required demo category '${item.category}' is unavailable.`);
    const slug = item.sku.toLowerCase().replaceAll('_', '-');
    const existing = await prisma.product.findFirst({ where: { businessId: business.id, sku: item.sku } });
    const product = existing
      ? await prisma.product.update({ where: { id: existing.id }, data: { name: item.name, slug, description: item.description, categoryId: category.id, status: 'PUBLISHED', deletedAt: null } })
      : await prisma.product.create({ data: { businessId: business.id, categoryId: category.id, name: item.name, slug, sku: item.sku, description: item.description, status: 'PUBLISHED', createdById: admin.id } });
    productIds[item.sku] = product.id;

    const barcode = `${item.sku}-01`;
    let variant = await prisma.productVariant.findFirst({ where: { businessId: business.id, barcode } });
    variant = variant
      ? await prisma.productVariant.update({ where: { id: variant.id }, data: { productId: product.id, variantName: 'Standard', basePrice: item.price, status: 'ACTIVE', deletedAt: null } })
      : await prisma.productVariant.create({ data: { businessId: business.id, productId: product.id, variantName: 'Standard', barcode, basePrice: item.price, status: 'ACTIVE' } });

    const currentImage = await prisma.productImage.findFirst({ where: { productId: product.id }, orderBy: { sortOrder: 'asc' } });
    if (currentImage) await prisma.productImage.update({ where: { id: currentImage.id }, data: { variantId: variant.id, url: item.image, sortOrder: 0 } });
    else await prisma.productImage.create({ data: { productId: product.id, variantId: variant.id, url: item.image, sortOrder: 0 } });

    await prisma.branchProduct.upsert({
      where: { branchId_productId: { branchId: branch.id, productId: product.id } },
      create: { branchId: branch.id, productId: product.id, status: 'ACTIVE', isAvailable: true, updatedById: admin.id },
      update: { status: 'ACTIVE', isAvailable: true, updatedById: admin.id },
    });
    await prisma.inventoryBalance.upsert({
      where: { branchId_variantId: { branchId: branch.id, variantId: variant.id } },
      create: { branchId: branch.id, variantId: variant.id, quantityOnHand: 12 },
      update: {},
    });
  }

  const productIdsBySku = Object.fromEntries(products.map((item) => [item.sku, productIds[item.sku]]));
  const currentSettings = business.settings && typeof business.settings === 'object' && !Array.isArray(business.settings)
    ? business.settings as Record<string, unknown>
    : {};
  const currentStorefront = currentSettings.storefront && typeof currentSettings.storefront === 'object' && !Array.isArray(currentSettings.storefront)
    ? currentSettings.storefront as Record<string, unknown>
    : {};
  const demoStorefront = {
    ...currentStorefront,
    name: typeof currentStorefront.name === 'string' && currentStorefront.name.trim() ? currentStorefront.name : 'StockFlow Market',
    description: 'Discover everyday essentials across fashion, technology, beauty, and groceries. Demo catalog and prices are for presentation only.',
    heroSlides: [{ id: 'sf-demo-hero-01', title: 'Everyday finds, all in one place', subtitle: 'Explore a curated demo collection across the categories you love.', imageUrl: '/demo-products/apparel-hero.png', href: '/shop', ctaLabel: 'Explore the collection' }],
    promoCards: [{ id: 'sf-demo-promo-01', title: 'A little tech inspiration', subtitle: 'Explore accessories picked for work and play.', imageUrl: '/demo-products/earbuds-promo.png', href: '/shop', ctaLabel: 'Shop electronics' }],
    homeSections: {
      highlighted: [productIdsBySku['SF-DEMO-ELEC-001'], productIdsBySku['SF-DEMO-FASH-001'], productIdsBySku['SF-DEMO-BEAU-001'], productIdsBySku['SF-DEMO-GROC-001']],
      trending: [productIdsBySku['SF-DEMO-ELEC-002'], productIdsBySku['SF-DEMO-FASH-003'], productIdsBySku['SF-DEMO-ELEC-003'], productIdsBySku['SF-DEMO-FASH-002']],
      newArrivals: [productIdsBySku['SF-DEMO-FASH-003'], productIdsBySku['SF-DEMO-ELEC-003'], productIdsBySku['SF-DEMO-BEAU-001']],
      mostWanted: [productIdsBySku['SF-DEMO-ELEC-001'], productIdsBySku['SF-DEMO-FASH-003'], productIdsBySku['SF-DEMO-GROC-001']],
      hotSelling: [productIdsBySku['SF-DEMO-FASH-001'], productIdsBySku['SF-DEMO-ELEC-002'], productIdsBySku['SF-DEMO-BEAU-001']],
    },
  };
  await prisma.business.update({
    where: { id: business.id },
    data: { settings: { ...currentSettings, storefront: demoStorefront } as Prisma.InputJsonObject },
  });
  console.log(`Seeded ${products.length} demo products for '${business.slug}' at '${branch.name}'. Re-run safely updates only SF-DEMO-* rows.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});
