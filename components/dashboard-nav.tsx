'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, ChartNoAxesCombined, ChevronRight, Layers, LayoutDashboard, LogOut, PanelLeft, ShieldCheck, Users } from 'lucide-react';
import { signOut } from '@/app/auth/actions';
import { Brand } from './brand';
import { GlassBar } from './glass-bar';

const pages = [
  ['/admin', 'Ringkasan', LayoutDashboard],
  ['/admin/murid', 'Data murid', Users],
  ['/admin/jadwal', 'Jadwal tryout', CalendarDays],
  ['/admin/paket', 'Paket soal', Layers],
  ['/admin/hasil', 'Hasil murid', ChartNoAxesCombined],
] as const;

export function DashboardNav({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  if (!admin && path.startsWith('/murid/tryout/')) return null;
  const logout = <form action={signOut}><button className="button secondary"><LogOut size={15}/>Keluar</button></form>;
  if (!admin) return <header className="site-header">
    <GlassBar><nav className="shell topbar" aria-label="Navigasi akun">
      <Brand />
      <div className="nav-links">{path !== '/murid' && <Link href="/murid">Dasbor</Link>}{logout}</div>
    </nav></GlassBar>
  </header>;

  return <>
    <aside className="rail">
      <Brand />
      <p>Tryout TKA SMP</p>
      <nav aria-label="Navigasi admin">
        {pages.map(([href, label, Icon]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
          <Icon size={16}/>{label}
        </Link>)}
      </nav>
      <footer><ShieldCheck size={17}/>Admin{logout}</footer>
    </aside>
    <header className="admin-head">
      <GlassBar><div className="crumb"><PanelLeft size={16}/>Dasbor<ChevronRight size={14}/>
        <strong>{pages.find(([href]) => href === path)?.[1]}</strong>
      </div></GlassBar>
    </header>
  </>;
}
