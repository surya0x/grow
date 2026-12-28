import { DashboardNav } from '@/components/dashboard-nav';
import { requireAdmin } from '@/lib/auth';
import { soloTutor } from './les/data';
import './dashboard.css';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="admin-space"><DashboardNav admin solo={await soloTutor()} />{children}</div>;
}
