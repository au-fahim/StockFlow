'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as customerApi from '@/api/customer.api';
import { notify } from '@/libs/notify';
import { authKeys, customerKeys } from '@/libs/query-keys';
import type { AddressInput } from '@/schemas/customer.schema';

export function useProfile() {
  return useQuery({ queryKey: customerKeys.profile(), queryFn: customerApi.getProfile });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: customerApi.updateProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(customerKeys.profile(), profile);
      notify.success('Profile saved.');
      // The account header shows the name from the session.
      return queryClient.invalidateQueries({ queryKey: authKeys.session() });
    },
  });
}

export function useAddresses() {
  return useQuery({ queryKey: customerKeys.addresses(), queryFn: customerApi.getAddresses });
}

const useAddressMutation = <Variables, Data>(mutationFn: (variables: Variables) => Promise<Data>, success: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      notify.success(success);
      return queryClient.invalidateQueries({ queryKey: customerKeys.addresses() });
    },
  });
};

export const useCreateAddress = () => useAddressMutation(customerApi.createAddress, 'Address added.');

export const useUpdateAddress = () =>
  useAddressMutation(({ id, values }: { id: string; values: AddressInput }) => customerApi.updateAddress(id, values), 'Address updated.');

export const useSetDefaultAddress = () => useAddressMutation(customerApi.setDefaultAddress, 'Default address changed.');

export const useRemoveAddress = () => useAddressMutation(customerApi.removeAddress, 'Address removed.');

export function useCards() {
  return useQuery({ queryKey: customerKeys.cards(), queryFn: customerApi.getCards });
}

export function useRemoveCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: customerApi.removeCard,
    onSuccess: () => {
      notify.success('Card removed.');
      return queryClient.invalidateQueries({ queryKey: customerKeys.cards() });
    },
  });
}

export function useWishlist(enabled = true) {
  return useQuery({ queryKey: customerKeys.wishlist(), queryFn: customerApi.getWishlist, enabled });
}

export function useAddToWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: customerApi.addWishlistItem,
    meta: { handles401: true },
    onSuccess: () => {
      notify.success('Saved to your wishlist.');
      return queryClient.invalidateQueries({ queryKey: customerKeys.wishlist() });
    },
  });
}

export function useRemoveFromWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: customerApi.removeWishlistItem,
    onSuccess: () => {
      notify.success('Removed from your wishlist.');
      return queryClient.invalidateQueries({ queryKey: customerKeys.wishlist() });
    },
  });
}
