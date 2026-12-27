import DashboardNav from '@/components/dashboard/DashboardNav';
import AccountHeader from '@/components/account/AccountHeader';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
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
