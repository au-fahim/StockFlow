'use client';

import { environmentManager, MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError, errorMessage } from '@/libs/api';
import { notify } from '@/libs/notify';

const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        // Only a server or network problem is worth a second try, never a refused request.
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
        refetchOnWindowFocus: false,
        networkMode: 'always',
      },
      // The default waits silently while the device is offline. This shows an error, as before.
      mutations: { networkMode: 'always' },
    },
    mutationCache: new MutationCache({ onError: (error) => notify.error(errorMessage(error)) }),
  });

let browserQueryClient: QueryClient | undefined;

/** Each server request gets its own client, so one visitor never sees another visitor's data. */
const getQueryClient = () => {
  if (environmentManager.isServer()) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
};

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>;
}
