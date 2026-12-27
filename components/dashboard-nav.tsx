'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, CalendarClock, CalendarDays, ChartNoAxesCombined, ChevronRight, GraduationCap, House, Layers, LayoutDashboard, LogOut, PanelLeft, ReceiptText, ShieldCheck, UserRound, Users, Wallet } from 'lucide-react';
import { signOut } from '@/app/auth/actions';
import { Brand } from './brand';
import { GlassBar } from './glass-bar';

const sections = [
  ['Operasional les', [
    ['/admin/les', 'Hari ini', 'Hari ini', House],
    ['/admin/les/kelas', 'Jadwal kelas', 'Kelas', CalendarClock],
    ['/admin/les/murid', 'Murid les', 'Murid', UserRound],
    ['/admin/les/tutor', 'Tutor', 'Tutor', GraduationCap],
    ['/admin/les/tagihan', 'Tagihan', 'Tagihan', ReceiptText],
    ['/admin/les/keuangan', 'Keuangan', 'Kas', Wallet],
    ['/admin/les/gaji', 'Honor tutor', 'Honor', Banknote],
  ]],
  ['Tryout TKA SMP', [
    ['/admin', 'Ringkasan', 'Ringkasan', LayoutDashboard],
    ['/admin/murid', 'Akun murid', 'Akun', Users],
    ['/admin/jadwal', 'Jadwal tryout', 'Jadwal', CalendarDays],
    ['/admin/paket', 'Paket soal', 'Paket', Layers],
    ['/admin/hasil', 'Hasil murid', 'Hasil', ChartNoAxesCombined],
  ]],
] as const;
const pages = sections.flatMap(([, links]) => [...links]);

/** The page itself, or the closest list a detail page belongs to. */
const activePage = (path: string) => pages
  .filter(([href]) => path === href || path.startsWith(`${href}/`))
  .sort(([a], [b]) => b.length - a.length)[0];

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

  const active = activePage(path);
  const other = path.startsWith('/admin/les')
    ? { href: '/admin', label: 'Buka tryout' }
    : { href: '/admin/les', label: 'Buka operasional les' };
  return <>
    <aside className="rail">
      <Brand />
      <nav aria-label="Navigasi admin">
        {sections.map(([title, links]) => <div className="rail-group" key={title} data-current={links.some((link) => link === active) ? '' : undefined}>
          <p className="rail-section">{title}</p>
          <div>{links.map(([href, label, shortLabel, Icon]) => <Link key={href} href={href} aria-current={active?.[0] === href ? 'page' : undefined}>
            <Icon size={16}/>
            <span className="nav-label-full">{label}</span>
            <span className="nav-label-short" aria-hidden="true">{shortLabel}</span>
          </Link>)}</div>
        </div>)}
      </nav>
      <p className="rail-switch"><Link href={other.href}>{other.label}</Link></p>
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
        <strong>{active?.[1]}</strong>
      </div></GlassBar>
    </header>
  </>;
}
