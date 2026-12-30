import AdminOnly from '@/components/portal/AdminOnly';

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  return <AdminOnly>{children}</AdminOnly>;
}
