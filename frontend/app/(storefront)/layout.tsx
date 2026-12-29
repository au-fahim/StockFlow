import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import StorefrontProviders from '@/components/providers/StorefrontProviders';

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <StorefrontProviders>
      <div className="min-h-screen flex flex-col text-ink bg-surface">
        <Navbar />
        <main id="main" className="flex-grow">{children}</main>
        <Footer />
      </div>
    </StorefrontProviders>
  );
}
