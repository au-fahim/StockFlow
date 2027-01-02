'use client';

import ErrorState from '@/components/shared/ErrorState';
import PageButtons from '@/components/shared/PageButtons';
import { Loading } from '@/components/ui/States';
import { useDevices, useSignOutDevice } from '@/hook/auth.hook';
import { usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';
import { pageOf } from '@/utils/pages';
import { panel, small } from './ui';

const PAGE_SIZE = 5;

export default function SignedInDevices() {
  const devices = useDevices();
  const signOut = useSignOutDevice();
  const { page, goTo } = usePaging();
  const shown = devices.data && pageOf(devices.data, page, PAGE_SIZE);

  const confirmSignOut = async (sessionId: string) => {
    if (await confirmAction('Sign out this device? It will need the password to sign in again.', 'Sign out', true)) signOut.mutate(sessionId);
  };

  return (
    <section data-paged className={`scroll-mt-24 ${panel}`}>
      <h2 className="text-xl font-bold mb-2">Signed-in devices</h2>
      {devices.isPending && <Loading label="Loading your devices…" rows={2} className="py-2" />}
      {devices.isError && !devices.data && <ErrorState error={devices.error} onRetry={() => void devices.refetch()} />}
      {shown?.data.map((device) => (
        <div key={device.id} className="flex items-center gap-3 py-3 border-t border-line text-sm">
          <div className="min-w-0 flex-1">
            <p className="truncate">{device.userAgent || 'Unknown device'}</p>
            <p className="text-muted">{device.ipAddress} · {new Date(device.lastUsedAt).toLocaleString()}</p>
          </div>
          {device.current ? (
            <span className="text-green-700">This device</span>
          ) : (
            <button type="button" className={small} disabled={signOut.isPending} onClick={() => void confirmSignOut(device.id)}>Sign out</button>
          )}
        </div>
      ))}
      <PageButtons label="Pages of your devices" meta={shown?.meta} onPage={goTo} />
    </section>
  );
}
