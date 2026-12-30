import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { auditLog } from './auditLog';
import { slugFromName } from './slug';

const BOOTSTRAP_LOCK_KEY = 724_618_302_115;
const BOOTSTRAP_MESSAGE =
  'No business exists. Set BUSINESS_NAME, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (minimum 8 characters) to create the first business.';

const bootstrapSchema = z.object({
  BUSINESS_NAME: z.string().trim().min(1),
  ADMIN_NAME: z.string().trim().min(1),
  ADMIN_EMAIL: z.email().trim().toLowerCase(),
  ADMIN_PASSWORD: z.string().min(8),
});

/** Creates the single business and its first admin once, only when no business exists. */
export const ensureBusiness = async () => {
  if (await prisma.business.findFirst({ select: { id: true } })) return;

  const parsed = bootstrapSchema.safeParse({
    BUSINESS_NAME: process.env.BUSINESS_NAME,
    ADMIN_NAME: process.env.ADMIN_NAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) throw new Error(BOOTSTRAP_MESSAGE);

  const { BUSINESS_NAME: name, ADMIN_NAME: adminName, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } =
    parsed.data;
  const slug = slugFromName(name);
  if (!slug) throw new Error('BUSINESS_NAME must contain at least one letter or number');

  await prisma.$transaction(async (tx) => {
    // Serializes concurrent boots so two instances cannot both create a business.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${BOOTSTRAP_LOCK_KEY}::bigint)`;
    if (await tx.business.findFirst({ select: { id: true } })) return;

    const business = await tx.business.create({ data: { name, slug } });
    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await tx.user.upsert({
      where: { email },
      update: {},
      create: { name: adminName, email, passwordHash, status: 'ACTIVE' },
    });
    const member = await tx.businessMember.create({
      data: {
        businessId: business.id,
        userId: admin.id,
        role: 'ADMIN',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    await auditLog(tx, {
      businessId: business.id,
      actorUserId: admin.id,
      actorMemberId: member.id,
      action: 'BUSINESS_CREATED',
      entityType: 'Business',
      entityId: business.id,
      metadata: { name: business.name, slug: business.slug },
    });
  });
};
