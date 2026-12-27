import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addDays, dayStart, isoDay, rupiah, shortDay } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { currentMonth, isMonth, monthLabel } from "../../jadwal/dates";
import { addCashEntry, voidCashEntry } from "../actions";
import { ActionForm, ConfirmButton } from "../forms";
import styles from "../les.module.css";

export const metadata: Metadata = { title: "Keuangan" };

type Entry = {
  id: string; direction: "in" | "out"; amount: number; category: string; note: string; happened_on: string;
  invoice_id: string | null; payroll_id: string | null; voided_at: string | null;
};

export default async function Keuangan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { bulan } = await searchParams;
  const month = isMonth(bulan) ? bulan : currentMonth();
  const next = addDays(`${month}-28`, 4).slice(0, 7);
  const today = isoDay(new Date());
  const db = service();
  const [months, entries] = await Promise.all([
    db.rpc("cash_months", { p_month: `${month}-01` }),
    db.from("cash_entries").select("id,direction,amount,category,note,happened_on,invoice_id,payroll_id,voided_at")
      .gte("happened_on", `${month}-01`).lt("happened_on", `${next}-01`)
      .order("happened_on", { ascending: false }).order("created_at", { ascending: false }).limit(500).returns<Entry[]>(),
  ]);
  if (months.error) throw months.error;
  if (entries.error) throw entries.error;
  const history = months.data as { month: string; cash_in: number; cash_out: number }[];
  const { cash_in, cash_out } = history.at(-1)!;
  const top = Math.max(1, ...history.flatMap((row) => [row.cash_in, row.cash_out]));

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Keuangan</h1><p className="muted">Uang yang benar-benar masuk dan keluar pada {monthLabel(month)}.</p></div>
      <form className={styles.oneLine}><label className={tools.field}>Bulan<input type="month" name="bulan" required defaultValue={month} /></label><button className="button secondary">Tampilkan</button></form>
    </header>
    <dl className={`${tools.counts} ${tools.counts3}`}>
      <div><dt>Kas masuk</dt><dd>{rupiah(cash_in)}</dd></div>
      <div><dt>Kas keluar</dt><dd>{rupiah(cash_out)}</dd></div>
      <div><dt>Selisih</dt><dd>{cash_in < cash_out && "−"}{rupiah(Math.abs(cash_in - cash_out))}</dd></div>
    </dl>
    <section className="card stack">
      <h2>Enam bulan terakhir</h2>
      <div className={styles.bars}>{history.map((row) => <div key={row.month}>
        <div className={styles.pair} role="img" aria-label={`${monthLabel(row.month.slice(0, 7))}: masuk ${rupiah(row.cash_in)}, keluar ${rupiah(row.cash_out)}`}>
          <span style={{ height: `${100 * row.cash_in / top}%` }} /><span style={{ height: `${100 * row.cash_out / top}%` }} />
        </div>
        {monthLabel(row.month.slice(0, 7)).slice(0, 3)}
      </div>)}</div>
      <p className="muted">Hijau kas masuk, merah kas keluar.</p>
    </section>
    <div className={styles.split}>
      <section className="card stack">
        <h2>Catatan {monthLabel(month)}</h2>
        {entries.data.length ? <ul className={styles.rows}>{entries.data.map((entry) => <li className={styles.row} key={entry.id}>
          <div className={entry.voided_at ? styles.void : undefined}>
            <strong>{entry.direction === "in" ? "+" : "−"}{rupiah(entry.amount)} · {entry.category}</strong>
            <p className="muted">{shortDay(dayStart(entry.happened_on))}{entry.note && ` · ${entry.note}`}</p>
          </div>
          {entry.voided_at ? <span className={tools.chip}>Dibatalkan</span>
            : <ConfirmButton action={voidCashEntry.bind(null, entry.id)} question={entry.invoice_id ? "Batalkan pembayaran ini? Tagihannya kembali belum dibayar." : entry.payroll_id ? "Batalkan pembayaran honor ini? Sesinya kembali belum dibayar." : "Batalkan catatan ini?"}>Batalkan</ConfirmButton>}
        </li>)}</ul> : <div className="empty-log"><Wallet size={28} /><strong>Belum ada catatan bulan ini</strong></div>}
      </section>
      <section className="card stack">
        <h2>Tambah catatan</h2>
        <ActionForm action={addCashEntry} submit="Simpan catatan" clearOnSave>
          <div className={tools.segmented}>
            <label><input type="radio" name="direction" value="out" defaultChecked />Keluar</label>
            <label><input type="radio" name="direction" value="in" />Masuk</label>
          </div>
          <label className={tools.field}>Jumlah (Rp)<input name="amount" inputMode="numeric" required placeholder="150.000" /></label>
          <label className={tools.field}>Kategori<input name="category" required maxLength={60} list="kategori" /></label>
          <datalist id="kategori">{["Sewa tempat", "Alat tulis", "Fotokopi", "Internet", "Promosi"].map((name) => <option key={name} value={name} />)}</datalist>
          <label className={tools.field}>Tanggal<input name="on" type="date" required defaultValue={today} /></label>
          <label className={tools.field}>Keterangan (opsional)<input name="note" maxLength={300} /></label>
          <p className="muted">Biaya les dan honor tutor tercatat sendiri saat ditandai lunas.</p>
        </ActionForm>
      </section>
    </div>
  </main>;
}
