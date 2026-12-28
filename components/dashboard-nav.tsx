'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, CalendarClock, CalendarDays, ChartNoAxesCombined, ChevronRight, GraduationCap, House, Layers, LayoutDashboard, LogOut, Menu, ReceiptText, ShieldCheck, Users, Wallet } from 'lucide-react';
import { signOut } from '@/app/auth/actions';
import { Brand } from './brand';
import { GlassBar } from './glass-bar';

const sections = [
  ['Operasional les', [
    ['/admin/les', 'Hari ini', 'Hari ini', House],
    ['/admin/les/kelas', 'Jadwal kelas', 'Kelas', CalendarClock],
    ['/admin/murid', 'Murid', 'Murid', Users],
    ['/admin/les/tagihan', 'Tagihan', 'Tagihan', ReceiptText],
    ['/admin/les/tutor', 'Tutor', 'Tutor', GraduationCap],
    ['/admin/les/keuangan', 'Keuangan', 'Kas', Wallet],
    ['/admin/les/gaji', 'Honor tutor', 'Honor', Banknote],
  ]],
  ['Tryout TKA SMP', [
    ['/admin', 'Ringkasan', 'Ringkasan', LayoutDashboard],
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

/** `solo` hides tutor pay while the center has one tutor; the page stays reachable from the tutor's profile. */
export function DashboardNav({ admin = false, solo = false }: { admin?: boolean; solo?: boolean }) {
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
  const section = sections.find(([, links]) => links.some((link) => link === active)) ?? sections[0];
  const current = (href: string) => active?.[0] === href ? 'page' as const : undefined;
  const groups = sections.map(([title, links]) => <div className="rail-group" key={title}>
    <p className="rail-section">{title}</p>
    <div>{links.filter(([href]) => !solo || href !== '/admin/les/gaji').map(([href, label, , Icon]) => <Link key={href} href={href} aria-current={current(href)}><Icon size={16}/>{label}</Link>)}</div>
  </div>);
  return <>
    <aside className="rail">
      <Brand />
      <nav aria-label="Navigasi admin">{groups}</nav>
      <footer>
        <div className="rail-account">
          <span className="rail-avatar" aria-hidden="true"><ShieldCheck size={16}/></span>
          <div><strong>Admin</strong><span>Pengelola</span></div>
        </div>
        {logout}
      </footer>
    </aside>
    <header className="admin-head">
      <GlassBar><div className="crumb">{section[0]}<ChevronRight size={13}/>
        <strong>{active?.[1]}</strong>
      </div></GlassBar>
    </header>
    {/* Phones: the four busiest pages of the current section, everything else one tap further. */}
    <nav className="tabbar" aria-label="Navigasi cepat">
      {section[1].slice(0, 4).map(([href, label, shortLabel, Icon]) => <Link key={href} href={href} aria-label={label} aria-current={current(href)}><Icon size={20}/>{shortLabel}</Link>)}
      <button type="button" popoverTarget="menu-admin"><Menu size={20}/>Menu</button>
    </nav>
    <div id="menu-admin" className="menu-sheet" popover="auto" onClick={(event) => {
      if ((event.target as Element).closest('a')) event.currentTarget.hidePopover();
    }}><nav aria-label="Semua menu">{groups}</nav></div>
  </>;
}
