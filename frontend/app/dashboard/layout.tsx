'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import DashboardNav from '@/components/dashboard/DashboardNav';
import AccountHeader from '@/components/account/AccountHeader';
import { DashboardProvider } from '@/components/dashboard/DashboardContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <DashboardProvider>
      <div className="min-h-screen pt-8 pb-16 bg-surface flex flex-col md:flex-row container mx-auto px-4 sm:px-6">
        {/* Mobile menu trigger */}
        <div className="md:hidden flex items-center justify-between mb-6 pb-4 border-b border-line">
          <span className="font-display text-xl text-ink">Dashboard</span>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="dashboard-sidebar"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-line bg-white text-sm font-medium hover:bg-well transition-colors"
          >
            {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>

        <aside
          id="dashboard-sidebar"
          className={`${
            mobileOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 flex-shrink-0 md:pr-8 md:border-r border-line md:mr-8 mb-8 md:mb-0`}
        >
          <div className="md:sticky md:top-28">
            <AccountHeader />
            <DashboardNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </aside>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </DashboardProvider>
  );
}
