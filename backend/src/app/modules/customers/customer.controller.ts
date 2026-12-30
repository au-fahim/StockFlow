import type { Request } from 'express';
import status from 'http-status';
import z from 'zod';
import { currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { CustomerService } from './customer.service';

const me = (req: Request) => currentUser(req).userId;
const addressId = (req: Request) => z.uuid().parse(req.params.addressId);

const getProfile = catchAsync(async (req, res) => {
  send(res, { message: 'Profile', data: await CustomerService.getProfile(me(req)) });
});
const updateProfile = catchAsync(async (req, res) => {
  send(res, {
    message: 'Profile updated',
    data: await CustomerService.updateProfile(me(req), req.body),
  });
});
const listAddresses = catchAsync(async (req, res) => {
  send(res, { message: 'Addresses', data: await CustomerService.listAddresses(me(req)) });
});
const getAddress = catchAsync(async (req, res) => {
  send(res, {
    message: 'Address',
    data: await CustomerService.ownAddress(me(req), addressId(req)),
  });
});
const createAddress = catchAsync(async (req, res) => {
  send(res, {
    status: status.CREATED,
    message: 'Address added',
    data: await CustomerService.createAddress(me(req), req.body),
  });
});
const updateAddress = catchAsync(async (req, res) => {
  send(res, {
    message: 'Address updated',
    data: await CustomerService.updateAddress(me(req), addressId(req), req.body),
  });
});
const setDefault = catchAsync(async (req, res) => {
  await CustomerService.setDefault(me(req), addressId(req));
  send(res, { message: 'Default address changed' });
});
const deleteAddress = catchAsync(async (req, res) => {
  await CustomerService.deleteAddress(me(req), addressId(req));
  send(res, { message: 'Address removed' });
});

export const CustomerController = {
  getProfile,
  updateProfile,
  listAddresses,
  getAddress,
  createAddress,
  updateAddress,
  setDefault,
  deleteAddress,
};
