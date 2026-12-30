import httpStatus from 'http-status';
import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { slugFromName } from '../../utils/slug';
import type {
    TCreateImagePayload,
    TCreateProductPayload,
    TCreateVariantPayload,
    TProductListQuery,
    TUpdateImagePayload,
    TUpdateProductPayload,
    TUpdateVariantPayload,
} from './product.validation';

const notFound = (entity: string) => new AppError(httpStatus.NOT_FOUND, `${entity} not found`);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const ensureCategory = async (tx: Prisma.TransactionClient, businessId: string, categoryId: string) => {
    const category = await tx.category.findFirst({
        where: { id: categoryId, businessId, deletedAt: null, status: 'ACTIVE' },
        select: { id: true },
    });
    if (!category) throw new AppError(httpStatus.BAD_REQUEST, 'An active category in this business is required');
};

const ensureProduct = async (tx: Prisma.TransactionClient, businessId: string, productId: string) => {
    const product = await tx.product.findFirst({ where: { id: productId, businessId, deletedAt: null } });
    if (!product) throw notFound('Product');
    return product;
};

const ensureVariant = async (tx: Prisma.TransactionClient, businessId: string, productId: string, variantId: string) => {
    const variant = await tx.productVariant.findFirst({
        where: { id: variantId, productId, businessId, deletedAt: null },
    });
    if (!variant) throw notFound('Variant');
    return variant;
};

const jsonField = (value: Record<string, unknown> | null | undefined) =>
    value === undefined ? {} : { attributes: value === null ? Prisma.DbNull : value as Prisma.InputJsonValue };

const createProduct = async (
    businessId: string,
    actorUserId: string,
    actorMemberId: string,
    payload: TCreateProductPayload,
) => {
    const slug = slugFromName(payload.name);
    if (!slug) throw new AppError(httpStatus.BAD_REQUEST, 'Product name must contain a letter or number');

    return prisma.$transaction(async (tx) => {
        await ensureCategory(tx, businessId, payload.categoryId);
        if (await tx.product.findFirst({ where: { businessId, OR: [{ slug }, { sku: payload.sku }] }, select: { id: true } })) {
            throw conflict('A product with this slug or SKU already exists in this business');
        }
        const barcodes = payload.variants.map((variant) => variant.barcode).filter((value): value is string => Boolean(value));
        if (new Set(barcodes).size !== barcodes.length || (barcodes.length && await tx.productVariant.findFirst({
            where: { businessId, barcode: { in: barcodes }, deletedAt: null }, select: { id: true },
        }))) throw conflict('A variant barcode already exists in this business');

        const product = await tx.product.create({
            data: {
                businessId,
                categoryId: payload.categoryId,
                name: payload.name,
                slug,
                sku: payload.sku,
                description: payload.description ?? null,
                status: payload.status ?? 'DRAFT',
                createdById: actorMemberId,
                ...(payload.images?.length ? { images: { create: payload.images.map((image) => ({
                    url: image.url,
                    sortOrder: image.sortOrder ?? 0,
                })) } } : {}),
            },
            include: { variants: true, images: true },
        });
        await tx.productVariant.createMany({ data: payload.variants.map((variant) => ({
            businessId,
            productId: product.id,
            variantName: variant.variantName,
            ...jsonField(variant.attributes),
            barcode: variant.barcode ?? null,
            basePrice: variant.basePrice,
            costPrice: variant.costPrice ?? null,
            status: 'ACTIVE',
        })) });
        const withVariants = await tx.product.findUniqueOrThrow({ where: { id: product.id }, include: { variants: true, images: true } });
        await auditLog(tx, {
            businessId, actorUserId, actorMemberId, action: 'PRODUCT_CREATED', entityType: 'Product', entityId: product.id,
            metadata: { name: product.name, sku: product.sku, slug: product.slug },
        });
        return withVariants;
    });
};

const listProducts = async (businessId: string, query: TProductListQuery) => {
    const where: Prisma.ProductWhereInput = {
        businessId,
        deletedAt: null,
        ...(query.status ? { status: query.status } : {}),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.search ? { OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { sku: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
        ] } : {}),
    };
    const [total, products] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany({
            where,
            include: { category: true, variants: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } }, images: { orderBy: { sortOrder: 'asc' } } },
            orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit,
        }),
    ]);
    return { items: products, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } };
};

const getProduct = async (businessId: string, productId: string) => {
    const product = await prisma.product.findFirst({
        where: { id: productId, businessId, deletedAt: null },
        include: { category: true, variants: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } }, images: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!product) throw notFound('Product');
    return product;
};

const listBranchAvailability = async (businessId: string, productId: string) => {
    await getProduct(businessId, productId);
    const branches = await prisma.branch.findMany({
        where: { businessId, status: 'ACTIVE', deletedAt: null },
        orderBy: [{ name: 'asc' }, { code: 'asc' }],
        select: {
            id: true,
            name: true,
            code: true,
            branchProducts: {
                where: { productId },
                select: { status: true, isAvailable: true },
            },
        },
    });
    return branches.map((branch) => {
        const setting = branch.branchProducts[0];
        return {
            branchId: branch.id,
            branchName: branch.name,
            branchCode: branch.code,
            isAvailable: setting?.status === 'ACTIVE' && setting.isAvailable,
            status: setting?.status ?? null,
        };
    });
};

const setBranchAvailability = async (
    businessId: string,
    productId: string,
    branchId: string,
    actorUserId: string,
    actorMemberId: string,
    isAvailable: boolean,
) => prisma.$transaction(async (tx) => {
    const product = await ensureProduct(tx, businessId, productId);
    const branch = await tx.branch.findFirst({
        where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null },
        select: { id: true, name: true },
    });
    if (!branch) throw notFound('Active branch');
    if (isAvailable && product.status !== 'PUBLISHED') {
        throw new AppError(httpStatus.BAD_REQUEST, 'Publish this product before making it available at a branch');
    }

    const setting = await tx.branchProduct.upsert({
        where: { branchId_productId: { branchId, productId } },
        create: {
            branchId,
            productId,
            isAvailable,
            status: isAvailable ? 'ACTIVE' : 'INACTIVE',
            updatedById: actorMemberId,
        },
        update: {
            isAvailable,
            status: isAvailable ? 'ACTIVE' : 'INACTIVE',
            updatedById: actorMemberId,
        },
    });
    await auditLog(tx, {
        businessId,
        branchId,
        actorUserId,
        actorMemberId,
        action: isAvailable ? 'PRODUCT_ENABLED_FOR_BRANCH' : 'PRODUCT_DISABLED_FOR_BRANCH',
        entityType: 'BranchProduct',
        entityId: setting.id,
        metadata: { productId, branchName: branch.name, isAvailable },
    });
    return {
        branchId,
        branchName: branch.name,
        isAvailable: setting.status === 'ACTIVE' && setting.isAvailable,
        status: setting.status,
    };
});

const updateProduct = async (businessId: string, productId: string, actorUserId: string, actorMemberId: string, payload: TUpdateProductPayload) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        if (payload.categoryId) await ensureCategory(tx, businessId, payload.categoryId);
        const slug = payload.name === undefined ? undefined : slugFromName(payload.name);
        if (slug === '') throw new AppError(httpStatus.BAD_REQUEST, 'Product name must contain a letter or number');
        if ((slug || payload.sku) && await tx.product.findFirst({
            where: { businessId, id: { not: productId }, OR: [ ...(slug ? [{ slug }] : []), ...(payload.sku ? [{ sku: payload.sku }] : []) ] }, select: { id: true },
        })) throw conflict('A product with this slug or SKU already exists in this business');
        const updated = await tx.product.update({ where: { id: productId, businessId }, data: {
            ...(payload.categoryId ? { category: { connect: { id: payload.categoryId } } } : {}),
            ...(payload.name !== undefined ? { name: payload.name } : {}),
            ...(payload.sku !== undefined ? { sku: payload.sku } : {}),
            ...(payload.description !== undefined ? { description: payload.description } : {}),
            ...(payload.status !== undefined ? { status: payload.status } : {}),
            ...(slug ? { slug } : {}),
        }, include: { variants: true, images: true } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_UPDATED', entityType: 'Product', entityId: productId, metadata: { updatedFields: Object.keys(payload) } });
        return updated;
    });

const archiveProduct = async (businessId: string, productId: string, actorUserId: string, actorMemberId: string) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        const updated = await tx.product.update({ where: { id: productId, businessId }, data: { status: 'ARCHIVED', deletedAt: new Date() } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_ARCHIVED', entityType: 'Product', entityId: productId });
        return updated;
    });

const listVariants = async (businessId: string, productId: string) => {
    const product = await prisma.product.findFirst({ where: { id: productId, businessId, deletedAt: null }, select: { id: true } });
    if (!product) throw notFound('Product');
    return prisma.productVariant.findMany({ where: { businessId, productId, deletedAt: null }, include: { images: { orderBy: { sortOrder: 'asc' } } }, orderBy: { createdAt: 'asc' } });
};

const getVariant = async (businessId: string, productId: string, variantId: string) => {
    const variant = await prisma.productVariant.findFirst({ where: { id: variantId, productId, businessId, deletedAt: null }, include: { images: { orderBy: { sortOrder: 'asc' } } } });
    if (!variant) throw notFound('Variant');
    return variant;
};

const createVariant = async (businessId: string, productId: string, actorUserId: string, actorMemberId: string, payload: TCreateVariantPayload) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        if (payload.barcode && await tx.productVariant.findFirst({ where: { businessId, barcode: payload.barcode, deletedAt: null }, select: { id: true } })) throw conflict('A variant with this barcode already exists in this business');
        const variant = await tx.productVariant.create({ data: { businessId, productId, variantName: payload.variantName, ...jsonField(payload.attributes), barcode: payload.barcode ?? null, basePrice: payload.basePrice, costPrice: payload.costPrice ?? null, status: 'ACTIVE' } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_VARIANT_CREATED', entityType: 'ProductVariant', entityId: variant.id });
        return variant;
    });

const updateVariant = async (businessId: string, productId: string, variantId: string, actorUserId: string, actorMemberId: string, payload: TUpdateVariantPayload) =>
    prisma.$transaction(async (tx) => {
        await ensureVariant(tx, businessId, productId, variantId);
        if (payload.barcode && await tx.productVariant.findFirst({ where: { businessId, barcode: payload.barcode, id: { not: variantId }, deletedAt: null }, select: { id: true } })) throw conflict('A variant with this barcode already exists in this business');
        const data: Prisma.ProductVariantUpdateInput = {
            ...(payload.variantName !== undefined ? { variantName: payload.variantName } : {}),
            ...(payload.barcode !== undefined ? { barcode: payload.barcode } : {}),
            ...(payload.basePrice !== undefined ? { basePrice: payload.basePrice } : {}),
            ...(payload.costPrice !== undefined ? { costPrice: payload.costPrice } : {}),
            ...jsonField(payload.attributes),
        };
        const variant = await tx.productVariant.update({ where: { id: variantId }, data });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_VARIANT_UPDATED', entityType: 'ProductVariant', entityId: variantId, metadata: { updatedFields: Object.keys(payload) } });
        return variant;
    });

const archiveVariant = async (businessId: string, productId: string, variantId: string, actorUserId: string, actorMemberId: string) =>
    prisma.$transaction(async (tx) => {
        await ensureVariant(tx, businessId, productId, variantId);
        const variant = await tx.productVariant.update({ where: { id: variantId }, data: { status: 'INACTIVE', deletedAt: new Date() } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_VARIANT_ARCHIVED', entityType: 'ProductVariant', entityId: variantId });
        return variant;
    });

const listImages = async (businessId: string, productId: string) => {
    const product = await prisma.product.findFirst({ where: { id: productId, businessId, deletedAt: null }, select: { id: true } });
    if (!product) throw notFound('Product');
    return prisma.productImage.findMany({ where: { productId }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
};

const createImage = async (businessId: string, productId: string, actorUserId: string, actorMemberId: string, payload: TCreateImagePayload) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        if (payload.variantId) await ensureVariant(tx, businessId, productId, payload.variantId);
        const image = await tx.productImage.create({ data: { productId, variantId: payload.variantId ?? null, url: payload.url, sortOrder: payload.sortOrder ?? 0 } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_IMAGE_CREATED', entityType: 'ProductImage', entityId: image.id });
        return image;
    });

const updateImage = async (businessId: string, productId: string, imageId: string, actorUserId: string, actorMemberId: string, payload: TUpdateImagePayload) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        const existing = await tx.productImage.findFirst({ where: { id: imageId, productId } });
        if (!existing) throw notFound('Image');
        if (payload.variantId) await ensureVariant(tx, businessId, productId, payload.variantId);
        const image = await tx.productImage.update({ where: { id: imageId }, data: {
            ...(payload.url !== undefined ? { url: payload.url } : {}),
            ...(payload.sortOrder !== undefined ? { sortOrder: payload.sortOrder } : {}),
            ...(payload.variantId !== undefined ? (payload.variantId ? { variant: { connect: { id: payload.variantId } } } : { variant: { disconnect: true } }) : {}),
        } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_IMAGE_UPDATED', entityType: 'ProductImage', entityId: imageId, metadata: { updatedFields: Object.keys(payload) } });
        return image;
    });

const deleteImage = async (businessId: string, productId: string, imageId: string, actorUserId: string, actorMemberId: string) =>
    prisma.$transaction(async (tx) => {
        await ensureProduct(tx, businessId, productId);
        const existing = await tx.productImage.findFirst({ where: { id: imageId, productId }, select: { id: true } });
        if (!existing) throw notFound('Image');
        await tx.productImage.delete({ where: { id: imageId } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'PRODUCT_IMAGE_DELETED', entityType: 'ProductImage', entityId: imageId });
    });

export const ProductService = {
    createProduct, listProducts, getProduct, updateProduct, archiveProduct, listBranchAvailability, setBranchAvailability,
    listVariants, getVariant, createVariant, updateVariant, archiveVariant,
    listImages, createImage, updateImage, deleteImage,
};
