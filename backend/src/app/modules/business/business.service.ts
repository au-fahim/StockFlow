import httpStatus from 'http-status';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import type {
    TBusinessId,
    TCreateBusinessPayload,
    TUpdateBusinessPayload,
} from './business.interface';
import { removeUndefined } from '../../utils/removeUndefined';

const createBusinessSlug = (name: string) =>
    name
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

const createBusiness = async (payload: TCreateBusinessPayload) => {
    const baseSlug = createBusinessSlug(payload.name);

    if (!baseSlug) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            'Business name must contain at least one letter or number',
        );
    }

    let slug = baseSlug;
    let suffix = 2;

    while (await prisma.business.findUnique({ where: { slug } })) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
    }

    return prisma.business.create({
        data: {
            name: payload.name.trim(),
            slug,
            ...(payload.settings ? { settings: payload.settings } : {}),
        },
    });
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
) => {
    await getBusiness(businessId);

    const data = removeUndefined(payload)

    return prisma.business.update({
        where: { id: businessId },
        data
    });
};

export const BusinessService = { createBusiness, getBusiness, updateBusiness };
