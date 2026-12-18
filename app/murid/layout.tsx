import { DashboardNav } from '@/components/dashboard-nav';
import { requireStudent } from '@/lib/auth';

export default async function MuridLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  return <><DashboardNav />{children}</>;
}
