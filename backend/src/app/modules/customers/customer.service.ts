import status from 'http-status';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { removeUndefined } from '../../utils/removeUndefined';
import { storeBusiness } from '../../utils/store';
import type { TAddress, TUpdateAddress, TUpdateProfile } from './customer.interface';

/** Every query below starts from the signed-in user's own profile (ownership check). */
const ownProfile = async (userId: string) => {
  const business = await storeBusiness();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return prisma.customerProfile.upsert({
    where: { businessId_userId: { businessId: business.id, userId } },
    create: { businessId: business.id, userId, name: user.name, phone: user.phone },
    update: {},
  });
};

const getProfile = async (userId: string) => {
  const profile = await ownProfile(userId);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return { id: profile.id, name: profile.name, phone: profile.phone, email: user.email };
};

const updateProfile = async (userId: string, payload: TUpdateProfile) => {
  const profile = await ownProfile(userId);
  const data = removeUndefined(payload);
  await prisma.$transaction([
    prisma.customerProfile.update({ where: { id: profile.id }, data }),
    prisma.user.update({ where: { id: userId }, data }),
  ]);
  return getProfile(userId);
};

const listAddresses = async (userId: string) => {
  const profile = await ownProfile(userId);
  return prisma.customerAddress.findMany({
    where: { customerId: profile.id },
    orderBy: [{ isDefault: 'desc' }, { id: 'asc' }],
  });
};

const ownAddress = async (userId: string, addressId: string) => {
  const profile = await ownProfile(userId);
  const address = await prisma.customerAddress.findFirst({
    where: { id: addressId, customerId: profile.id },
  });
  if (!address) throw new AppError(status.NOT_FOUND, 'Address not found');
  return address;
};

const createAddress = async (userId: string, payload: TAddress) => {
  const profile = await ownProfile(userId);
  const first = !(await prisma.customerAddress.count({ where: { customerId: profile.id } }));
  return prisma.customerAddress.create({
    data: { ...removeUndefined(payload), customerId: profile.id, isDefault: first },
  });
};

const updateAddress = async (userId: string, addressId: string, payload: TUpdateAddress) => {
  await ownAddress(userId, addressId);
  return prisma.customerAddress.update({
    where: { id: addressId },
    data: removeUndefined(payload),
  });
};

const setDefault = async (userId: string, addressId: string) => {
  const address = await ownAddress(userId, addressId);
  await prisma.$transaction([
    prisma.customerAddress.updateMany({
      where: { customerId: address.customerId },
      data: { isDefault: false },
    }),
    prisma.customerAddress.update({ where: { id: addressId }, data: { isDefault: true } }),
  ]);
};

const deleteAddress = async (userId: string, addressId: string) => {
  const address = await ownAddress(userId, addressId);
  await prisma.customerAddress.delete({ where: { id: addressId } });
  if (!address.isDefault) return;
  const next = await prisma.customerAddress.findFirst({
    where: { customerId: address.customerId },
  });
  if (next) {
    await prisma.customerAddress.update({ where: { id: next.id }, data: { isDefault: true } });
  }
};

export const CustomerService = {
  ownProfile,
  getProfile,
  updateProfile,
  listAddresses,
  ownAddress,
  createAddress,
  updateAddress,
  setDefault,
  deleteAddress,
};
