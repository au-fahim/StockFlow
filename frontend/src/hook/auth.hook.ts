'use client';

import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as authApi from '@/api/auth.api';
import { forgetVisitedPages } from '@/app/actions/session';
import { ApiError } from '@/libs/api';
import { notify } from '@/libs/notify';
import { authKeys, storefrontKeys } from '@/libs/query-keys';
import type { LoginValues } from '@/schemas/auth.schema';
import type { Session, SessionStatus } from '@/types/auth.type';

const readSession = async (): Promise<Session> => {
  try {
    return { me: await authApi.getMe(), left: false };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { me: null, left: false };
    throw error;
  }
};

const sessionQuery = queryOptions({ queryKey: authKeys.session(), queryFn: readSession });

/** Call after signing in. Drops what was loaded for an earlier account, then reads the new one. */
const startSession = async (queryClient: QueryClient) => {
  await queryClient.cancelQueries({ queryKey: authKeys.session() });
  queryClient.removeQueries({ type: 'inactive' });
  const [session] = await Promise.all([
    queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 }),
    forgetVisitedPages().catch(() => undefined),
  ]);
  return session.me;
};

/** Open components hear about the sign-out first, then everything loaded for the account is dropped. */
const endSession = (queryClient: QueryClient) => {
  const signedOut: Session = { me: null, left: true };
  queryClient.setQueryData(authKeys.session(), signedOut);
  queryClient.getMutationCache().clear();
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== storefrontKeys.all[0] });
  queryClient.setQueryData(authKeys.session(), signedOut);
};

export function useSession() {
  const { data, error } = useQuery(sessionQuery);
  let status: SessionStatus = error ? 'unknown' : 'loading';
  if (data) status = data.me ? 'in' : data.left ? 'left' : 'out';
  return { status, me: data?.me ?? null, error };
}

/** True once the server has confirmed a sign-in on this page. A remembered one may have ended, and redirecting on it would loop. */
export function useConfirmedSignIn() {
  const { data, isSuccess, isFetchedAfterMount } = useQuery({ ...sessionQuery, refetchOnMount: 'always' });
  return isSuccess && isFetchedAfterMount && data.me !== null;
}

export function useSignInOptions() {
  return useQuery({ queryKey: authKeys.signInOptions(), queryFn: authApi.getSignInOptions });
}

export function useCustomerLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: LoginValues) => {
      await authApi.login(values);
      return startSession(queryClient).catch(() => null);
    },
    onSuccess: (me) => notify.success(me ? `Welcome back, ${me.name}. You are signed in.` : 'You are signed in.'),
  });
}

export function usePortalLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: LoginValues) => {
      await authApi.login(values);
      const me = await startSession(queryClient);
      if (me?.memberships.length) return;
      await authApi.logout().catch(() => undefined);
      endSession(queryClient);
      throw new Error('This account has no Admin, Manager, or Staff portal access. Use the customer sign-in instead.');
    },
  });
}

export function useLogout(onSignedOut?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      endSession(queryClient);
      onSignedOut?.();
    },
  });
}

export function useCustomerLogout() {
  const router = useRouter();
  return useLogout(() => {
    notify.success('You are signed out.');
    router.replace('/');
    router.refresh();
  });
}

export function useRegister() {
  return useMutation({ mutationFn: authApi.register });
}

export function useVerifyRegistration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: { email: string; otp: string }) => {
      await authApi.verifyRegistration(values);
      await startSession(queryClient).catch(() => null);
    },
    onSuccess: () => notify.success('Your account is ready and you are signed in.'),
  });
}

export function useResendRegistration() {
  return useMutation({
    mutationFn: authApi.resendRegistration,
    onSuccess: () => notify.info('If registration is still pending, a new code has been sent.'),
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: authApi.requestPasswordReset,
    onSuccess: () => notify.success('If an account uses this email, a six-digit code is on its way.'),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: authApi.resetPassword,
    onSuccess: () => notify.success('Your password has been changed.'),
  });
}

export function useDevices() {
  return useQuery({ queryKey: authKeys.devices(), queryFn: authApi.getDevices, staleTime: 0 });
}

export function useSignOutDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.signOutDevice,
    onSuccess: () => {
      notify.success('Device signed out.');
      return queryClient.invalidateQueries({ queryKey: authKeys.devices() });
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      notify.success('Password changed. Other devices were signed out.');
      return queryClient.invalidateQueries({ queryKey: authKeys.devices() });
    },
  });
}
