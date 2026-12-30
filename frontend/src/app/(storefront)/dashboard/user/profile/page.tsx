import type { Metadata } from 'next';
import NewsletterForm from '@/components/forms/NewsletterForm';
import ProfileSettings from '@/components/account/ProfileSettings';

export const metadata: Metadata = { title: "Profile Settings" };

export default function ProfilePage() {
  return (
    <div>
      <h1 className="font-display text-4xl mb-8">Profile Settings</h1>
      <ProfileSettings />
      <section id="newsletter" className="mt-10 scroll-mt-32">
        <h2 className="text-xl font-bold mb-2">Newsletter preferences</h2>
        <p className="text-muted text-sm mb-4">Get new arrivals and exclusive offers in your inbox.</p>
        <div className="max-w-sm bg-ink rounded-2xl p-6">
          <NewsletterForm />
        </div>
      </section>
    </div>
  );
}
