'use client';

import ChangePasswordForm from '@/components/forms/ChangePasswordForm';
import ProfileForm from '@/components/forms/ProfileForm';
import ErrorState from '@/components/shared/ErrorState';
import { Loading } from '@/components/ui/States';
import { useProfile } from '@/hook/customer.hook';
import SignedInDevices from './SignedInDevices';
import { panel } from './ui';

export default function ProfileSettings() {
  const profile = useProfile();
  return (
    <div className="space-y-6">
      {profile.isPending && <Loading label="Loading your profile…" className={panel} />}
      {profile.isError && !profile.data && <ErrorState error={profile.error} onRetry={() => void profile.refetch()} className={panel} />}
      {profile.data && <ProfileForm profile={profile.data} />}
      <ChangePasswordForm />
      <SignedInDevices />
    </div>
  );
}
