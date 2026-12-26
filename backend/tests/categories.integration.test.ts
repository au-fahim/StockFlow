import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import app from '../src/app';
import { prisma } from '../src/app/lib/prisma';
import { redis } from '../src/app/lib/redis';
import config from '../src/app/config';

config.environment = 'development';

type CategoryDto = {
    id: string;
    businessId: string;
    parentId: string | null;
    name: string;
    slug: string;
    status: 'ACTIVE' | 'INACTIVE';
    deletedAt: string | null;
    children?: CategoryDto[];
};

type ApiResponse = {
    message?: string;
    data?: { id: string } | CategoryDto | CategoryDto[];
};

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

const login = async (email: string) => {
    const response = await fetch(`${baseUrl.replace(/\/businesses$/, '')}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: 'StockFlow-Test-Password-123!' }),
    });
    assert.equal(response.status, 200);
    const cookies = response.headers.getSetCookie();
    const refreshCookie = cookies.find((cookie) => cookie.startsWith('refreshToken='));
    assert.ok(refreshCookie);
    return {
        cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '),
        sessionId: refreshCookie.split('=')[1]?.split('.')[0] ?? '',
    };
};

const request = async (
    path: string,
    cookie: string,
    method = 'GET',
    body?: Record<string, unknown>,
) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            cookie,
            ...(body ? { 'content-type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return {
        status: response.status,
        body: (await response.json()) as ApiResponse,
    };
};

const responseId = (response: ApiResponse) => {
    const data = response.data;
    if (!data || Array.isArray(data) || typeof data !== 'object' || !('id' in data)) {
        throw new Error('Expected response data to contain an id');
    }
    return data.id;
};

const categoryFrom = (response: ApiResponse) => {
    const data = response.data;
    if (!data || Array.isArray(data) || !('slug' in data)) {
        throw new Error('Expected a category response');
    }
    return data as CategoryDto;
};

const categoriesFrom = (response: ApiResponse) => {
    if (!Array.isArray(response.data)) {
        throw new Error('Expected a category list response');
    }
    return response.data as CategoryDto[];
};

before(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api/v1/businesses`;
});

after(async () => {
    await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
    });
    await prisma.$disconnect();
    await redis.quit();
});

test('scopes categories, validates hierarchy, filters results, and soft-deletes safely', async () => {
    const passwordHash = await bcrypt.hash('StockFlow-Test-Password-123!', 10);
    const admin = await prisma.user.upsert({
        where: { email: 'stockflow-admin-one@example.test' },
        update: { status: 'ACTIVE', deletedAt: null, passwordHash },
        create: {
            name: 'StockFlow Dev Admin One',
            email: 'stockflow-admin-one@example.test',
            passwordHash,
            status: 'ACTIVE',
        },
    });
    const nonMember = await prisma.user.create({
        data: {
            name: 'StockFlow Category Test Non-member',
            email: `stockflow-category-non-member-${randomUUID()}@example.test`,
            passwordHash,
            status: 'ACTIVE',
        },
    });

    const businessIds: string[] = [];
    const sessionIds: string[] = [];
    try {
        const adminAuth = await login(admin.email);
        const nonMemberAuth = await login(nonMember.email);
        sessionIds.push(adminAuth.sessionId, nonMemberAuth.sessionId);

        // Business provisioning is handled by bootstrap/registration. This test
        // exercises categories, so create its business fixtures directly instead
        // of calling the removed public POST /businesses endpoint.
        const businessOne = await prisma.business.create({
            data: {
                name: `Category rules one ${randomUUID()}`,
                slug: `category-rules-one-${randomUUID()}`,
            },
        });
        const businessId = businessOne.id;
        businessIds.push(businessId);
        await prisma.businessMember.create({
            data: {
                businessId,
                userId: admin.id,
                role: 'ADMIN',
                status: 'ACTIVE',
                joinedAt: new Date(),
            },
        });

        const businessTwo = await prisma.business.create({
            data: {
                name: `Category rules two ${randomUUID()}`,
                slug: `category-rules-two-${randomUUID()}`,
            },
        });
        const otherBusinessId = businessTwo.id;
        businessIds.push(otherBusinessId);
        await prisma.businessMember.create({
            data: {
                businessId: otherBusinessId,
                userId: admin.id,
                role: 'ADMIN',
                status: 'ACTIVE',
                joinedAt: new Date(),
            },
        });

        const unauthenticatedRead = await request(`/${businessId}/categories`, '');
        assert.equal(unauthenticatedRead.status, 401);

        const rootName = `Catalog Root ${randomUUID().slice(0, 8)}`;
        const rootResponse = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: rootName },
        );
        assert.equal(rootResponse.status, 201);
        const root = categoryFrom(rootResponse.body);

        const duplicateCategory = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: rootName },
        );
        assert.equal(duplicateCategory.status, 409);

        const childName = `Catalog Child ${randomUUID().slice(0, 8)}`;
        const childResponse = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: childName, parentId: root.id },
        );
        assert.equal(childResponse.status, 201);
        const child = categoryFrom(childResponse.body);

        const otherCategoryResponse = await request(
            `/${otherBusinessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: `Foreign category ${randomUUID()}` },
        );
        assert.equal(otherCategoryResponse.status, 201);
        const otherCategoryId = responseId(otherCategoryResponse.body);

        const crossBusinessRead = await request(
            `/${businessId}/categories/${otherCategoryId}`,
            adminAuth.cookie,
        );
        assert.equal(crossBusinessRead.status, 404);

        const crossBusinessUpdate = await request(
            `/${businessId}/categories/${otherCategoryId}`,
            adminAuth.cookie,
            'PATCH',
            { name: 'Cross-business update' },
        );
        assert.equal(crossBusinessUpdate.status, 404);

        const foreignParent = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: 'Invalid foreign parent', parentId: otherCategoryId },
        );
        assert.equal(foreignParent.status, 404);

        const cycleAttempt = await request(
            `/${businessId}/categories/${root.id}`,
            adminAuth.cookie,
            'PATCH',
            { parentId: child.id },
        );
        assert.equal(cycleAttempt.status, 400);

        const nonMemberRead = await request(
            `/${businessId}/categories`,
            nonMemberAuth.cookie,
        );
        assert.equal(nonMemberRead.status, 403);

        const treeResponse = await request(`/${businessId}/categories?tree=true`, adminAuth.cookie);
        assert.equal(treeResponse.status, 200);
        const roots = categoriesFrom(treeResponse.body);
        const treeRoot = roots.find((category) => category.id === root.id);
        assert.ok(treeRoot);
        assert.equal(treeRoot.children?.[0]?.id, child.id);

        const renamedName = `Renamed Root ${randomUUID().slice(0, 8)}`;
        const renamedResponse = await request(
            `/${businessId}/categories/${root.id}`,
            adminAuth.cookie,
            'PATCH',
            { name: renamedName },
        );
        assert.equal(renamedResponse.status, 200);
        assert.equal(categoryFrom(renamedResponse.body).slug, root.slug);

        const inactiveResponse = await request(
            `/${businessId}/categories/${child.id}`,
            adminAuth.cookie,
            'PATCH',
            { status: 'INACTIVE' },
        );
        assert.equal(inactiveResponse.status, 200);

        const activeFilter = await request(
            `/${businessId}/categories?search=${encodeURIComponent(renamedName)}&status=ACTIVE`,
            adminAuth.cookie,
        );
        assert.deepEqual(categoriesFrom(activeFilter.body).map((category) => category.id), [root.id]);

        const inactiveFilter = await request(
            `/${businessId}/categories?status=INACTIVE`,
            adminAuth.cookie,
        );
        assert.deepEqual(categoriesFrom(inactiveFilter.body).map((category) => category.id), [child.id]);

        const blockedByChild = await request(
            `/${businessId}/categories/${root.id}`,
            adminAuth.cookie,
            'DELETE',
        );
        assert.equal(blockedByChild.status, 409);

        const ownerMember = await prisma.businessMember.findUniqueOrThrow({
            where: { businessId_userId: { businessId, userId: admin.id } },
        });
        const productCategoryName = `Product blocker ${randomUUID().slice(0, 8)}`;
        const productCategoryResponse = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: productCategoryName },
        );
        assert.equal(productCategoryResponse.status, 201);
        const productCategory = categoryFrom(productCategoryResponse.body);
        const product = await prisma.product.create({
            data: {
                businessId,
                categoryId: productCategory.id,
                name: 'Category delete blocker',
                slug: `category-delete-blocker-${randomUUID()}`,
                sku: `CATEGORY-${randomUUID()}`,
                status: 'DRAFT',
                createdById: ownerMember.id,
            },
        });

        const blockedByProduct = await request(
            `/${businessId}/categories/${productCategory.id}`,
            adminAuth.cookie,
            'DELETE',
        );
        assert.equal(blockedByProduct.status, 409);

        await prisma.product.update({
            where: { id: product.id },
            data: { deletedAt: new Date() },
        });
        const deleteResponse = await request(
            `/${businessId}/categories/${productCategory.id}`,
            adminAuth.cookie,
            'DELETE',
        );
        assert.equal(deleteResponse.status, 200);

        const deleted = await prisma.category.findFirstOrThrow({
            where: { businessId, id: productCategory.id },
        });
        assert.ok(deleted.deletedAt);
        assert.notEqual(deleted.slug, productCategory.slug);

        const deletedRead = await request(
            `/${businessId}/categories/${productCategory.id}`,
            adminAuth.cookie,
        );
        assert.equal(deletedRead.status, 404);
        const listAfterDelete = await request(`/${businessId}/categories`, adminAuth.cookie);
        assert.equal(
            categoriesFrom(listAfterDelete.body).some((category) => category.id === productCategory.id),
            false,
        );

        const deletedParent = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: 'Under a deleted parent', parentId: productCategory.id },
        );
        assert.equal(deletedParent.status, 404);

        const recreated = await request(
            `/${businessId}/categories`,
            adminAuth.cookie,
            'POST',
            { name: productCategoryName },
        );
        assert.equal(recreated.status, 201);
        assert.equal(categoryFrom(recreated.body).slug, productCategory.slug);

        const auditCount = await prisma.auditLog.count({
            where: { businessId, entityType: 'Category' },
        });
        assert.ok(auditCount >= 7);
    } finally {
        await prisma.session.deleteMany({ where: { id: { in: sessionIds } } });
        for (const businessId of businessIds) {
            await prisma.business.delete({ where: { id: businessId } });
        }
        await prisma.user.delete({ where: { id: nonMember.id } });
    }
});
