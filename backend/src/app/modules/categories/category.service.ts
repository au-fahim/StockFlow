import httpStatus from 'http-status';
import type { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { slugFromName } from '../../utils/slug';
import type { TCategoryListQuery, TCreateCategoryPayload, TUpdateCategoryPayload } from './category.interface';

type CategoryId = string;
type CategoryRecord = Awaited<ReturnType<typeof prisma.category.findMany>>[number];
type CategoryTreeNode = CategoryRecord & { children: CategoryTreeNode[] };

const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Category not found');

const assertParentIsValid = async (
    tx: Prisma.TransactionClient,
    businessId: string,
    parentId: string | null,
    categoryId?: CategoryId,
) => {
    if (!parentId) {
        return;
    }

    let ancestor = await tx.category.findFirst({
        where: { id: parentId, businessId, deletedAt: null },
        select: { id: true, parentId: true },
    });
    if (!ancestor) {
        throw new AppError(httpStatus.NOT_FOUND, 'Parent category not found');
    }

    const visited = new Set<string>();
    while (ancestor) {
        if (ancestor.id === categoryId) {
            throw new AppError(httpStatus.BAD_REQUEST, 'A category cannot be its own ancestor');
        }
        if (visited.has(ancestor.id)) {
            break;
        }
        visited.add(ancestor.id);

        if (!ancestor.parentId) {
            break;
        }
        ancestor = await tx.category.findFirst({
            where: { id: ancestor.parentId, businessId, deletedAt: null },
            select: { id: true, parentId: true },
        });
    }
};

const createCategory = async (
    businessId: string,
    payload: TCreateCategoryPayload,
    actorUserId: string,
    actorMemberId: string,
) => {
    const slug = slugFromName(payload.name);
    if (!slug) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Category name must contain a letter or number');
    }

    return prisma.$transaction(async (tx) => {
        await assertParentIsValid(tx, businessId, payload.parentId ?? null);

        const duplicate = await tx.category.findFirst({
            where: { businessId, slug },
            select: { id: true },
        });
        if (duplicate) {
            throw new AppError(httpStatus.CONFLICT, 'A category with this slug already exists');
        }

        const category = await tx.category.create({
            data: {
                businessId,
                name: payload.name,
                slug,
                parentId: payload.parentId ?? null,
                status: 'ACTIVE',
            },
        });

        await auditLog(tx, {
            businessId,
            actorUserId,
            actorMemberId,
            action: 'CATEGORY_CREATED',
            entityType: 'Category',
            entityId: category.id,
            metadata: { name: category.name, slug: category.slug, parentId: category.parentId },
        });

        return category;
    });
};

const listCategories = async (businessId: string, query: TCategoryListQuery) => {
    const categories = await prisma.category.findMany({
        where: {
            businessId,
            deletedAt: null,
            ...(query.status ? { status: query.status } : {}),
            ...(query.search
                ? {
                      OR: [
                          { name: { contains: query.search, mode: 'insensitive' } },
                          { slug: { contains: query.search, mode: 'insensitive' } },
                      ],
                  }
                : {}),
        },
        orderBy: { name: 'asc' },
    });

    if (query.tree !== 'true') {
        return categories;
    }

    const nodes = new Map<string, CategoryTreeNode>();
    for (const category of categories) {
        nodes.set(category.id, { ...category, children: [] });
    }

    const roots: CategoryTreeNode[] = [];
    for (const category of categories) {
        const node = nodes.get(category.id);
        if (!node) {
            continue;
        }

        const parent = category.parentId ? nodes.get(category.parentId) : undefined;
        if (parent) {
            parent.children.push(node);
        } else {
            roots.push(node);
        }
    }

    return roots;
};

const getCategory = async (businessId: string, categoryId: CategoryId) => {
    const category = await prisma.category.findFirst({
        where: { id: categoryId, businessId, deletedAt: null },
    });
    if (!category) {
        throw notFound();
    }
    return category;
};

const updateCategory = async (
    businessId: string,
    categoryId: CategoryId,
    payload: TUpdateCategoryPayload,
    actorUserId: string,
    actorMemberId: string,
) =>
    prisma.$transaction(async (tx) => {
        const existing = await tx.category.findFirst({
            where: { id: categoryId, businessId, deletedAt: null },
        });
        if (!existing) {
            throw notFound();
        }

        if (Object.hasOwn(payload, 'parentId')) {
            await assertParentIsValid(tx, businessId, payload.parentId ?? null, categoryId);
        }

        const data: Prisma.CategoryUpdateInput = {};
        if (payload.name !== undefined) {
            data.name = payload.name;
        }
        if (payload.status !== undefined) {
            data.status = payload.status;
        }
        if (Object.hasOwn(payload, 'parentId')) {
            data.parent = payload.parentId
                ? { connect: { id: payload.parentId } }
                : { disconnect: true };
        }

        const updated = await tx.category.update({
            where: { id: categoryId, businessId },
            data,
        });

        await auditLog(tx, {
            businessId,
            actorUserId,
            actorMemberId,
            action: 'CATEGORY_UPDATED',
            entityType: 'Category',
            entityId: categoryId,
            metadata: { updatedFields: Object.keys(payload) },
        });

        return updated;
    });

const deleteCategory = async (
    businessId: string,
    categoryId: CategoryId,
    actorUserId: string,
    actorMemberId: string,
) =>
    prisma.$transaction(async (tx) => {
        const category = await tx.category.findFirst({
            where: { id: categoryId, businessId, deletedAt: null },
        });
        if (!category) {
            throw notFound();
        }

        const [subcategories, products] = await Promise.all([
            tx.category.count({
                where: { businessId, parentId: categoryId, deletedAt: null },
            }),
            tx.product.count({
                where: { businessId, categoryId, deletedAt: null },
            }),
        ]);
        if (subcategories > 0 || products > 0) {
            throw new AppError(
                httpStatus.CONFLICT,
                'Category has active subcategories or products and cannot be deleted',
            );
        }

        const deletedSlugBase = `${category.slug}-deleted-${category.id.slice(0, 8)}`;
        let deletedSlug = deletedSlugBase;
        let suffix = 2;
        while (
            await tx.category.findFirst({
                where: { businessId, slug: deletedSlug },
                select: { id: true },
            })
        ) {
            deletedSlug = `${deletedSlugBase}-${suffix}`;
            suffix += 1;
        }

        const deletedAt = new Date();
        const deletedCategory = await tx.category.update({
            where: { id: categoryId, businessId },
            data: { slug: deletedSlug, deletedAt },
        });

        await auditLog(tx, {
            businessId,
            actorUserId,
            actorMemberId,
            action: 'CATEGORY_DELETED',
            entityType: 'Category',
            entityId: categoryId,
            metadata: { previousSlug: category.slug, deletedSlug },
        });

        return deletedCategory;
    });

export const CategoryService = {
    createCategory,
    listCategories,
    getCategory,
    updateCategory,
    deleteCategory,
};
