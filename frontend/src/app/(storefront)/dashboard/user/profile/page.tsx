import type { Metadata } from 'next';
import ProfileSettings from '@/components/account/ProfileSettings';

export const metadata: Metadata = { title: "Profile Settings" };

export default function ProfilePage() {
  return (
    <div>
      <h1 className="font-display text-4xl mb-8">Profile Settings</h1>
      <ProfileSettings />
    </div>
  );
}
