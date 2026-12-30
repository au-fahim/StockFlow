'use client';

import { api } from '@/libs/api';
import { useAction, useData } from '@/hook/useApi';
import { field, panel, small } from './ui';
import { Loading } from '@/components/ui/States';

interface Profile {
  name: string;
  email: string;
  phone: string | null;
}
interface Session {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  current: boolean;
}

export default function ProfileSettings() {
  const profile = useData<Profile>('/me/profile');
  const sessions = useData<Session[]>('/auth/sessions');
  const { run, busy } = useAction(() => {
    profile.load();
    sessions.load();
  });

  const saveProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(
      () => api('/me/profile', 'PATCH', { name: form.get('name'), phone: form.get('phone') || null }),
      'Profile saved',
    );
  };
  const changePassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    run(async () => {
      await api('/auth/change-password', 'POST', body);
      form.reset();
    }, 'Password changed. Other devices were signed out.');
  };

  if (!profile.data) return profile.error ? <p role="alert">{profile.error}</p> : <Loading label="Loading your profile…" className="py-2" />;
  return (
    <div className="space-y-6">
      <form onSubmit={saveProfile} className={`${panel} space-y-3`}>
        <h2 className="text-xl font-bold">Your details</h2>
        <p className="text-sm text-muted">{profile.data.email}</p>
        <input name="name" className={field} defaultValue={profile.data.name} aria-label="Name" required minLength={2} />
        <input name="phone" className={field} defaultValue={profile.data.phone ?? ''} aria-label="Phone" placeholder="Phone" />
        <button type="submit" className="btn btn-primary" disabled={busy}>Save</button>
      </form>
      <form onSubmit={changePassword} className={`${panel} space-y-3`}>
        <h2 className="text-xl font-bold">Change password</h2>
        <input name="currentPassword" type="password" className={field} placeholder="Current password" aria-label="Current password" required autoComplete="current-password" />
        <input name="newPassword" type="password" className={field} placeholder="New password (8+ characters)" aria-label="New password" required minLength={8} maxLength={72} autoComplete="new-password" />
        <button type="submit" className="btn btn-primary" disabled={busy}>Change password</button>
      </form>
      <section className={panel}>
        <h2 className="text-xl font-bold mb-2">Signed-in devices</h2>
        {sessions.data?.map((s) => (
          <div key={s.id} className="flex items-center gap-3 py-3 border-t border-line text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate">{s.userAgent || 'Unknown device'}</p>
              <p className="text-muted">{s.ipAddress} · {new Date(s.lastUsedAt).toLocaleString()}</p>
            </div>
            {s.current ? (
              <span className="text-green-700">This device</span>
            ) : (
              <button type="button" className={small} disabled={busy} onClick={() => run(() => api(`/auth/sessions/${s.id}`, 'DELETE'), 'Device signed out')}>
                Sign out
              </button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
