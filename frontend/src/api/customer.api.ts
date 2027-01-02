import { api } from '@/libs/api';
import type { AddressInput, ProfileInput } from '@/schemas/customer.schema';
import type { CustomerAddress, Profile, SavedCard, Wishlist } from '@/types/customer.type';

export const getProfile = () => api<Profile>('/me/profile');

export const updateProfile = (values: ProfileInput) => api<Profile>('/me/profile', 'PATCH', values);

export const getAddresses = () => api<CustomerAddress[]>('/me/addresses');

export const createAddress = (values: AddressInput) => api<CustomerAddress>('/me/addresses', 'POST', values);

export const updateAddress = (addressId: string, values: AddressInput) => api<CustomerAddress>(`/me/addresses/${addressId}`, 'PATCH', values);

export const setDefaultAddress = (addressId: string) => api(`/me/addresses/${addressId}/set-default`, 'POST');

export const removeAddress = (addressId: string) => api(`/me/addresses/${addressId}`, 'DELETE');

export const getCards = () => api<SavedCard[]>('/me/cards');

export const removeCard = (cardId: string) => api(`/me/cards/${cardId}`, 'DELETE');

export const getWishlist = () => api<Wishlist>('/wishlist');

export const addWishlistItem = (variantId: string) => api('/wishlist/items', 'POST', { variantId });

export const removeWishlistItem = (itemId: string) => api(`/wishlist/items/${itemId}`, 'DELETE');
