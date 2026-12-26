import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { CommerceService } from './commerce.service';
import { addCartItemSchema, addWishlistItemSchema, cartItemIdSchema, checkoutSchema, updateCartItemSchema } from './commerce.validation';

const userId = (req: Request) => currentUser(req).userId;
const getCart = catchAsync(async (req, res) => send(res, { message: 'Cart retrieved successfully', data: await CommerceService.getCart(userId(req)) }));
const addCartItem = catchAsync(async (req, res) => send(res, { status: httpStatus.CREATED, message: 'Cart item added successfully', data: await CommerceService.addCartItem(userId(req), addCartItemSchema.parse(req.body)) }));
const updateCartItem = catchAsync(async (req, res) => send(res, { message: 'Cart item updated successfully', data: await CommerceService.updateCartItem(userId(req), cartItemIdSchema.parse(req.params.itemId), updateCartItemSchema.parse(req.body).quantity) }));
const removeCartItem = catchAsync(async (req, res) => send(res, { message: 'Cart item removed successfully', data: await CommerceService.removeCartItem(userId(req), cartItemIdSchema.parse(req.params.itemId)) }));
const clearCart = catchAsync(async (req, res) => send(res, { message: 'Cart cleared successfully', data: await CommerceService.clearCart(userId(req)) }));
const getWishlist = catchAsync(async (req, res) => send(res, { message: 'Wishlist retrieved successfully', data: await CommerceService.getWishlist(userId(req)) }));
const addWishlistItem = catchAsync(async (req, res) => send(res, { status: httpStatus.CREATED, message: 'Wishlist item added successfully', data: await CommerceService.addWishlistItem(userId(req), addWishlistItemSchema.parse(req.body).variantId) }));
const removeWishlistItem = catchAsync(async (req, res) => send(res, { message: 'Wishlist item removed successfully', data: await CommerceService.removeWishlistItem(userId(req), cartItemIdSchema.parse(req.params.itemId)) }));
const quoteCheckout = catchAsync(async (req, res) => send(res, { message: 'Checkout quote retrieved successfully', data: await CommerceService.quoteCheckout(userId(req), checkoutSchema.parse(req.body)) }));
const checkout = catchAsync(async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key')?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    return send(res, { status: httpStatus.BAD_REQUEST, success: false, message: 'Idempotency-Key header must contain 8 to 200 characters' });
  }
  send(res, { status: httpStatus.CREATED, message: 'Checkout completed successfully', data: await CommerceService.checkout(userId(req), checkoutSchema.parse(req.body), idempotencyKey) });
});

export const CommerceController = { getCart, addCartItem, updateCartItem, removeCartItem, clearCart, getWishlist, addWishlistItem, removeWishlistItem, quoteCheckout, checkout };
