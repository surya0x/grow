import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, MessageCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { dayStart, isoDay, payrollText, rupiah, shortDay, whatsappUrl } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { currentMonth, isMonth, monthLabel } from "../../jadwal/dates";
import { payTutor } from "../actions";
import { ActionForm } from "../forms";
import styles from "../les.module.css";

export const metadata: Metadata = { title: "Honor tutor" };

type Due = { tutor_id: string; name: string; phone: string | null; lessons: number; amount: number };
type Paid = { id: string; lessons: number; amount: number; paid_on: string; tutor: { name: string; phone: string | null } };

export default async function Gaji({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { bulan } = await searchParams;
  const month = isMonth(bulan) ? bulan : currentMonth();
  const today = isoDay(new Date());
  const db = service();
  const [due, paid] = await Promise.all([
    db.rpc("payroll_due", { p_month: `${month}-01` }),
    db.from("payrolls").select("id,lessons,amount,paid_on,tutor:tutors(name,phone)").eq("month", `${month}-01`).is("voided_at", null)
      .order("paid_on", { ascending: false }).returns<Paid[]>(),
  ]);
  if (due.error) throw due.error;
  if (paid.error) throw paid.error;
  const rows = due.data as Due[];

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Honor tutor</h1><p className="muted">Dihitung dari sesi yang sudah punya laporan pada {monthLabel(month)}.</p></div>
      <form className={styles.oneLine}><label className={tools.field}>Bulan<input type="month" name="bulan" required defaultValue={month} /></label><button className="button secondary">Tampilkan</button></form>
    </header>
    <section className="card stack">
      <div className={tools.headingRow}><h2>Belum dibayar</h2><strong>{rupiah(rows.reduce((sum, { amount }) => sum + amount, 0))}</strong></div>
      {rows.length ? <ul className={styles.rows}>{rows.map((row) => <li className={styles.row} key={row.tutor_id}>
        <div><strong>{row.name} · {rupiah(row.amount)}</strong><p className="muted">{row.lessons} sesi · <Link href={`/admin/les/tutor/${row.tutor_id}`}>lihat tutor</Link></p></div>
        <ActionForm key={row.amount} action={payTutor.bind(null, row.tutor_id, month, row.amount)} submit="Tandai dibayar" className={styles.oneLine}>
          <label className={tools.field}>Tanggal bayar<input type="date" name="on" required defaultValue={today} max={today} /></label>
        </ActionForm>
      </li>)}</ul> : <div className="empty-log"><Banknote size={28} /><strong>Tidak ada honor yang perlu dibayar</strong></div>}
      <p className="muted">Honor mengikuti tarif tutor saat laporan diisi. Sesi yang semua muridnya izin tidak dihitung.</p>
    </section>
    {paid.data.length > 0 && <section className="card stack">
      <h2>Sudah dibayar</h2>
      <ul className={styles.rows}>{paid.data.map((row) => <li className={styles.row} key={row.id}>
        <div><strong>{row.tutor.name} · {rupiah(row.amount)}</strong><p className="muted">{row.lessons} sesi · {shortDay(dayStart(row.paid_on))}</p></div>
        <a className="button secondary" target="_blank" rel="noreferrer" href={whatsappUrl(row.tutor.phone, payrollText(row.tutor.name, monthLabel(month), row.lessons, row.amount))}><MessageCircle size={15} />Kabari tutor</a>
      </li>)}</ul>
      <p className="muted">Salah bayar? Batalkan catatannya di <Link href={`/admin/les/keuangan?bulan=${month}`}>Keuangan</Link>.</p>
    </section>}
  </main>;
}
