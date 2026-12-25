import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../src/app/lib/prisma';

const testUsers = [
    { name: 'StockFlow Dev Admin One', email: 'stockflow-admin-one@example.test' },
    { name: 'StockFlow Dev Admin Two', email: 'stockflow-admin-two@example.test' },
];

const createDevTestUsers = async () => {
    if (process.env.ENVIRONMENT !== 'development') {
        throw new Error('This script can only run when ENVIRONMENT=development');
    }

    const users = [];
    for (const testUser of testUsers) {
        const passwordHash = await bcrypt.hash(randomUUID(), 10);
        const user = await prisma.user.upsert({
            where: { email: testUser.email },
            update: {
                name: testUser.name,
                passwordHash,
                status: 'ACTIVE',
                deletedAt: null,
            },
            create: {
                ...testUser,
                passwordHash,
                status: 'ACTIVE',
            },
            select: { id: true, email: true },
        });
        users.push(user);
    }

    console.log('Created or refreshed development test users:');
    for (const user of users) {
        console.log(`${user.email}: ${user.id}`);
    }
};

try {
    await createDevTestUsers();
} finally {
    await prisma.$disconnect();
}
