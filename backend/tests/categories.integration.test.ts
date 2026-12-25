import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import app from '../src/app';
import { prisma } from '../src/app/lib/prisma';
import config from '../src/app/config';
import { loadAuth } from '../src/app/middlewares/auth';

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
const testPassword = 'StockFlow-Test-Password-123!';

const login = async (email: string) => {
    const response = await fetch(`${baseUrl.replace('/businesses', '/auth/login')}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: testPassword }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith('accessToken='));
    await response.arrayBuffer();
    assert.ok(cookie, 'Login should set an access token cookie');
    return cookie.split(';', 1)[0];
};

const request = async (
    path: string,
    accessCookie: string,
    method = 'GET',
    body?: Record<string, unknown>,
) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            cookie: accessCookie,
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
    server.closeAllConnections();
    server.close();
    await prisma.$disconnect();
});

test('scopes categories, validates hierarchy, filters results, and soft-deletes safely', async () => {
    const passwordHash = await bcrypt.hash(testPassword, 10);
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
    const adminCookie = await login(admin.email);
    const nonMemberCookie = await login(nonMember.email);

    const businessIds: string[] = [];
    try {
        const businessOneResponse = await request(
            '',
            adminCookie,
            'POST',
            { name: `Category rules one ${randomUUID()}` },
        );
        assert.equal(businessOneResponse.status, 201);
        const businessId = responseId(businessOneResponse.body);
        businessIds.push(businessId);

        const businessTwoResponse = await request(
            '',
            adminCookie,
            'POST',
            { name: `Category rules two ${randomUUID()}` },
        );
        assert.equal(businessTwoResponse.status, 201);
        const otherBusinessId = responseId(businessTwoResponse.body);
        businessIds.push(otherBusinessId);

        const adminToken = adminCookie.slice('accessToken='.length);
        assert.equal((await loadAuth(adminToken, businessId)).membership?.businessId, businessId);
        assert.equal((await loadAuth(adminToken, otherBusinessId)).membership?.businessId, otherBusinessId);

        const rootName = `Catalog Root ${randomUUID().slice(0, 8)}`;
        const rootResponse = await request(
            `/${businessId}/categories`,
            adminCookie,
            'POST',
            { name: rootName },
        );
        assert.equal(rootResponse.status, 201);
        const root = categoryFrom(rootResponse.body);

        const duplicateCategory = await request(
            `/${businessId}/categories`,
            adminCookie,
            'POST',
            { name: rootName },
        );
        assert.equal(duplicateCategory.status, 409);

        const childName = `Catalog Child ${randomUUID().slice(0, 8)}`;
        const childResponse = await request(
            `/${businessId}/categories`,
            adminCookie,
            'POST',
            { name: childName, parentId: root.id },
        );
        assert.equal(childResponse.status, 201);
        const child = categoryFrom(childResponse.body);

        const otherCategoryResponse = await request(
            `/${otherBusinessId}/categories`,
            adminCookie,
            'POST',
            { name: `Foreign category ${randomUUID()}` },
        );
        assert.equal(otherCategoryResponse.status, 201);
        const otherCategoryId = responseId(otherCategoryResponse.body);

        const crossBusinessRead = await request(
            `/${businessId}/categories/${otherCategoryId}`,
            adminCookie,
        );
        assert.equal(crossBusinessRead.status, 404);

        const crossBusinessUpdate = await request(
            `/${businessId}/categories/${otherCategoryId}`,
            adminCookie,
            'PATCH',
            { name: 'Cross-business update' },
        );
        assert.equal(crossBusinessUpdate.status, 404);

        const foreignParent = await request(
            `/${businessId}/categories`,
            adminCookie,
            'POST',
            { name: 'Invalid foreign parent', parentId: otherCategoryId },
        );
        assert.equal(foreignParent.status, 404);

        const cycleAttempt = await request(
            `/${businessId}/categories/${root.id}`,
            adminCookie,
            'PATCH',
            { parentId: child.id },
        );
        assert.equal(cycleAttempt.status, 400);

        const nonMemberRead = await request(
            `/${businessId}/categories`,
            nonMemberCookie,
        );
        assert.equal(nonMemberRead.status, 403);

        const treeResponse = await request(`/${businessId}/categories?tree=true`, adminCookie);
        assert.equal(treeResponse.status, 200);
        const roots = categoriesFrom(treeResponse.body);
        const treeRoot = roots.find((category) => category.id === root.id);
        assert.ok(treeRoot);
        assert.equal(treeRoot.children?.[0]?.id, child.id);

        const renamedName = `Renamed Root ${randomUUID().slice(0, 8)}`;
        const renamedResponse = await request(
            `/${businessId}/categories/${root.id}`,
            adminCookie,
            'PATCH',
            { name: renamedName },
        );
        assert.equal(renamedResponse.status, 200);
        assert.equal(categoryFrom(renamedResponse.body).slug, root.slug);

        const inactiveResponse = await request(
            `/${businessId}/categories/${child.id}`,
            adminCookie,
            'PATCH',
            { status: 'INACTIVE' },
        );
        assert.equal(inactiveResponse.status, 200);

        const activeFilter = await request(
            `/${businessId}/categories?search=${encodeURIComponent(renamedName)}&status=ACTIVE`,
            adminCookie,
        );
        assert.deepEqual(categoriesFrom(activeFilter.body).map((category) => category.id), [root.id]);

        const inactiveFilter = await request(
            `/${businessId}/categories?status=INACTIVE`,
            adminCookie,
        );
        assert.deepEqual(categoriesFrom(inactiveFilter.body).map((category) => category.id), [child.id]);

        const blockedByChild = await request(
            `/${businessId}/categories/${root.id}`,
            adminCookie,
            'DELETE',
        );
        assert.equal(blockedByChild.status, 409);

        const ownerMember = await prisma.businessMember.findUniqueOrThrow({
            where: { businessId_userId: { businessId, userId: admin.id } },
        });
        const productCategoryName = `Product blocker ${randomUUID().slice(0, 8)}`;
        const productCategoryResponse = await request(
            `/${businessId}/categories`,
            adminCookie,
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
            adminCookie,
            'DELETE',
        );
        assert.equal(blockedByProduct.status, 409);

        await prisma.product.update({
            where: { id: product.id },
            data: { deletedAt: new Date() },
        });
        const deleteResponse = await request(
            `/${businessId}/categories/${productCategory.id}`,
            adminCookie,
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
            adminCookie,
        );
        assert.equal(deletedRead.status, 404);
        const listAfterDelete = await request(`/${businessId}/categories`, adminCookie);
        assert.equal(
            categoriesFrom(listAfterDelete.body).some((category) => category.id === productCategory.id),
            false,
        );

        const deletedParent = await request(
            `/${businessId}/categories`,
            adminCookie,
            'POST',
            { name: 'Under a deleted parent', parentId: productCategory.id },
        );
        assert.equal(deletedParent.status, 404);

        const recreated = await request(
            `/${businessId}/categories`,
            adminCookie,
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
        for (const businessId of businessIds) {
            await prisma.business.delete({ where: { id: businessId } });
        }
        await prisma.user.delete({ where: { id: nonMember.id } });
    }
});
