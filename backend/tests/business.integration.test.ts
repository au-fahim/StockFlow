import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import app from '../src/app';
import { prisma } from '../src/app/lib/prisma';
import config from '../src/app/config';

config.environment = 'development';

type ApiResponse = {
    message?: string;
    data?: { id?: string };
};

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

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
});

test('supports multiple admins and enforces business membership roles', async () => {
    const passwordHash = await bcrypt.hash(randomUUID(), 10);
    const adminOne = await prisma.user.upsert({
        where: { email: 'stockflow-admin-one@example.test' },
        update: { status: 'ACTIVE', deletedAt: null },
        create: {
            name: 'StockFlow Dev Admin One',
            email: 'stockflow-admin-one@example.test',
            passwordHash,
            status: 'ACTIVE',
        },
    });
    const adminTwo = await prisma.user.upsert({
        where: { email: 'stockflow-admin-two@example.test' },
        update: { status: 'ACTIVE', deletedAt: null },
        create: {
            name: 'StockFlow Dev Admin Two',
            email: 'stockflow-admin-two@example.test',
            passwordHash,
            status: 'ACTIVE',
        },
    });
    const nonMember = await prisma.user.create({
        data: {
            name: 'StockFlow Test Non-member',
            email: `stockflow-non-member-${randomUUID()}@example.test`,
            passwordHash,
            status: 'ACTIVE',
        },
    });

    let businessId: string | undefined;
    try {
        const createResponse = await fetch(baseUrl, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-user-id': adminOne.id,
            },
            body: JSON.stringify({ name: `Admin rules ${randomUUID()}` }),
        });
        if (createResponse.status !== 201) {
            assert.fail(`Business creation returned ${createResponse.status}: ${await createResponse.text()}`);
        }
        const created = (await createResponse.json()) as ApiResponse;
        assert.ok(created.data?.id);
        businessId = created.data.id;

        const owner = await prisma.businessMember.findUniqueOrThrow({
            where: { businessId_userId: { businessId, userId: adminOne.id } },
        });
        const staff = await prisma.businessMember.create({
            data: {
                businessId,
                userId: adminTwo.id,
                role: 'STAFF',
                status: 'ACTIVE',
                joinedAt: new Date(),
            },
        });
        const branch = await prisma.branch.create({
            data: { businessId, name: 'Test Branch', code: `T-${randomUUID()}` },
        });
        await prisma.branchAssignment.create({
            data: {
                businessId,
                businessMemberId: staff.id,
                branchId: branch.id,
                status: 'ACTIVE',
                activeFrom: new Date(),
                assignedById: owner.id,
            },
        });

        const nonAdminUpdate = await fetch(`${baseUrl}/${businessId}`, {
            method: 'PATCH',
            headers: {
                'content-type': 'application/json',
                'x-user-id': adminTwo.id,
            },
            body: JSON.stringify({ name: 'Unauthorized update' }),
        });
        assert.equal(nonAdminUpdate.status, 403);

        const nonAdminAddAdmin = await fetch(`${baseUrl}/${businessId}/admins`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-user-id': adminTwo.id,
            },
            body: JSON.stringify({ email: `missing-${randomUUID()}@example.test` }),
        });
        assert.equal(nonAdminAddAdmin.status, 403);

        const nonMemberRead = await fetch(`${baseUrl}/${businessId}`, {
            headers: { 'x-user-id': nonMember.id },
        });
        assert.equal(nonMemberRead.status, 403);

        const promoteResponse = await fetch(`${baseUrl}/${businessId}/admins`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-user-id': adminOne.id,
            },
            body: JSON.stringify({ email: adminTwo.email }),
        });
        assert.equal(promoteResponse.status, 201);

        const admins = await prisma.businessMember.findMany({
            where: { businessId, role: 'ADMIN', status: 'ACTIVE' },
        });
        assert.equal(admins.length, 2);

        const endedAssignment = await prisma.branchAssignment.findFirstOrThrow({
            where: { businessMemberId: staff.id },
        });
        assert.equal(endedAssignment.status, 'ENDED');
        assert.ok(endedAssignment.activeTo);

        const secondAdminRead = await fetch(`${baseUrl}/${businessId}`, {
            headers: { 'x-user-id': adminTwo.id },
        });
        assert.equal(secondAdminRead.status, 200);

        const auditEntries = await prisma.auditLog.count({ where: { businessId } });
        assert.equal(auditEntries, 2);
    } finally {
        if (businessId) {
            await prisma.business.delete({ where: { id: businessId } });
        }
        await prisma.user.delete({ where: { id: nonMember.id } });
    }
});
