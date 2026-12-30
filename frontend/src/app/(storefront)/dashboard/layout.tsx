import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import DashboardNav from '@/components/dashboard/DashboardNav';
import AccountHeader from '@/components/account/AccountHeader';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  if (!cookieStore.has('accessToken') && !cookieStore.has('refreshToken')) {
    redirect('/login?next=%2Fdashboard%2Fuser');
  }

  return (
    <div className="min-h-screen pt-12 pb-12 bg-surface flex flex-col md:flex-row container mx-auto px-6">
      <aside className="w-full md:w-64 flex-shrink-0 md:pr-8 md:border-r border-line md:mr-8 mb-8 md:mb-0">
        <div className="md:sticky md:top-32">
          <AccountHeader />
          <DashboardNav />
        </div>
      </aside>

      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
