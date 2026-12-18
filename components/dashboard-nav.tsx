'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, ChartNoAxesCombined, ChevronRight, Layers, LayoutDashboard, LogOut, PanelLeft, ShieldCheck, Users } from 'lucide-react';
import { signOut } from '@/app/auth/actions';
import { Brand } from './brand';
import { GlassBar } from './glass-bar';

const pages = [
  ['/admin', 'Ringkasan', 'Ringkasan', LayoutDashboard],
  ['/admin/murid', 'Data murid', 'Murid', Users],
  ['/admin/jadwal', 'Jadwal tryout', 'Jadwal', CalendarDays],
  ['/admin/paket', 'Paket soal', 'Paket', Layers],
  ['/admin/hasil', 'Hasil murid', 'Hasil', ChartNoAxesCombined],
] as const;

export function DashboardNav({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  if (!admin && path.startsWith('/murid/tryout/')) return null;
  const logout = <form action={signOut}><button className="button secondary rail-logout"><LogOut size={14}/>Keluar</button></form>;
  if (!admin) return <header className="site-header">
    <GlassBar><nav className="shell topbar" aria-label="Navigasi akun">
      <Brand />
      <div className="nav-links">{path !== '/murid' && <Link href="/murid">Dasbor</Link>}{logout}</div>
    </nav></GlassBar>
  </header>;

  return <>
    <aside className="rail">
      <Brand />
      <p className="rail-section">Tryout TKA SMP</p>
      <nav aria-label="Navigasi admin">
        {pages.map(([href, label, shortLabel, Icon]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
          <Icon size={16}/>
          <span className="nav-label-full">{label}</span>
          <span className="nav-label-short" aria-hidden="true">{shortLabel}</span>
        </Link>)}
      </nav>
      <footer>
        <div className="rail-account">
          <span className="rail-avatar" aria-hidden="true"><ShieldCheck size={16}/></span>
          <div><strong>Admin</strong><span>Pengelola</span></div>
        </div>
        {logout}
      </footer>
    </aside>
    <header className="admin-head">
      <GlassBar><div className="crumb"><PanelLeft size={15}/>Dasbor<ChevronRight size={13}/>
        <strong>{pages.find(([href]) => href === path)?.[1]}</strong>
      </div></GlassBar>
    </header>
  </>;
}
