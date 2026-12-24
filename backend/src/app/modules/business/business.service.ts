import httpStatus from 'http-status';
import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { removeUndefined } from '../../utils/removeUndefined';
import type {
    TAddBusinessAdminPayload,
    TBusinessId,
    TCreateBusinessPayload,
    TUpdateBusinessPayload,
} from './business.interface';

const createBusinessSlug = (name: string) =>
    name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

const createBusiness = async (payload: TCreateBusinessPayload, actorUserId: string) => {
    const baseSlug = createBusinessSlug(payload.name);

    if (!baseSlug) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            'Business name must contain at least one letter or number',
        );
    }

    try {
        return await prisma.$transaction(async (tx) => {
            let slug = baseSlug;
            let suffix = 2;

            while (await tx.business.findUnique({ where: { slug }, select: { id: true } })) {
                slug = `${baseSlug}-${suffix}`;
                suffix += 1;
            }

            const business = await tx.business.create({
                data: {
                    name: payload.name,
                    slug,
                    ...(payload.settings ? { settings: payload.settings } : {}),
                },
            });
            const member = await tx.businessMember.create({
                data: {
                    businessId: business.id,
                    userId: actorUserId,
                    role: 'ADMIN',
                    status: 'ACTIVE',
                    joinedAt: new Date(),
                },
            });

            await auditLog(tx, {
                businessId: business.id,
                actorUserId,
                actorMemberId: member.id,
                action: 'BUSINESS_CREATED',
                entityType: 'Business',
                entityId: business.id,
                metadata: { name: business.name, slug: business.slug },
            });

            return business;
        });
    } catch (error) {
        if (isUniqueConstraintError(error)) {
            throw new AppError(httpStatus.CONFLICT, 'A business with this slug already exists');
        }
        throw error;
    }
};

const getBusiness = async (businessId: TBusinessId) => {
    const business = await prisma.business.findUnique({
        where: { id: businessId },
    });

    if (!business) {
        throw new AppError(httpStatus.NOT_FOUND, 'Business not found');
    }

    return business;
};

const updateBusiness = async (
    businessId: TBusinessId,
    payload: TUpdateBusinessPayload,
    actorUserId: string,
    actorMemberId: string,
) => {
    try {
        return await prisma.$transaction(async (tx) => {
            const business = await tx.business.findUnique({
                where: { id: businessId },
                select: { id: true },
            });

            if (!business) {
                throw new AppError(httpStatus.NOT_FOUND, 'Business not found');
            }

            if (payload.slug) {
                const duplicate = await tx.business.findFirst({
                    where: { slug: payload.slug, id: { not: businessId } },
                    select: { id: true },
                });
                if (duplicate) {
                    throw new AppError(httpStatus.CONFLICT, 'A business with this slug already exists');
                }
            }

            const updated = await tx.business.update({
                where: { id: businessId },
                data: removeUndefined(payload),
            });

            await auditLog(tx, {
                businessId,
                actorUserId,
                actorMemberId,
                action: 'BUSINESS_UPDATED',
                entityType: 'Business',
                entityId: businessId,
                metadata: { updatedFields: Object.keys(payload) },
            });

            return updated;
        });
    } catch (error) {
        if (isUniqueConstraintError(error)) {
            throw new AppError(httpStatus.CONFLICT, 'A business with this slug already exists');
        }
        throw error;
    }
};

const addAdmin = async (
    businessId: TBusinessId,
    payload: TAddBusinessAdminPayload,
    actorUserId: string,
    actorMemberId: string,
) => {
    return prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
            where: { email: payload.email },
            select: { id: true, email: true },
        });

        if (!user) {
            throw new AppError(httpStatus.NOT_FOUND, 'User not found');
        }

        const existingMember = await tx.businessMember.findUnique({
            where: { businessId_userId: { businessId, userId: user.id } },
        });

        if (existingMember?.role === 'ADMIN' && existingMember.status === 'ACTIVE') {
            throw new AppError(httpStatus.CONFLICT, 'User is already an active business admin');
        }

        const now = new Date();
        const member = existingMember
            ? await tx.businessMember.update({
                  where: { id: existingMember.id },
                  data: {
                      role: 'ADMIN',
                      status: 'ACTIVE',
                      joinedAt: now,
                      deactivatedAt: null,
                      createdById: actorMemberId,
                  },
              })
            : await tx.businessMember.create({
                  data: {
                      businessId,
                      userId: user.id,
                      role: 'ADMIN',
                      status: 'ACTIVE',
                      joinedAt: now,
                      createdById: actorMemberId,
                  },
              });

        await tx.branchAssignment.updateMany({
            where: { businessMemberId: member.id, status: 'ACTIVE' },
            data: { status: 'ENDED', activeTo: now },
        });

        await auditLog(tx, {
            businessId,
            actorUserId,
            actorMemberId,
            action: 'BUSINESS_ADMIN_ADDED',
            entityType: 'BusinessMember',
            entityId: member.id,
            metadata: { email: user.email, previousRole: existingMember?.role ?? null },
        });

        return member;
    });
};

export const BusinessService = {
    createBusiness,
    getBusiness,
    updateBusiness,
    addAdmin,
};
