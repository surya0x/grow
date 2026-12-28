import type { Metadata } from "next";
import Link from "next/link";
import { FileDown, ReceiptText } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { dayStart, invoiceText, isoDay, rupiah, shortDay, whatsappUrl } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../admin-tools.module.css";
import { markInvoiceSent, payInvoice, savePaymentInfo, voidInvoice } from "../actions";
import { invoiceFields, type InvoiceRow } from "../data";
import { ActionForm, ConfirmButton, SendInvoice } from "../forms";
import styles from "../les.module.css";

export const metadata: Metadata = { title: "Tagihan" };

const filters = { belum: "Belum dibayar", lunas: "Lunas", batal: "Dibatalkan" } as const;

export default async function Tagihan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const filter = status === "lunas" || status === "batal" ? status : "belum";
  const db = service();
  const base = db.from("invoices").select(invoiceFields);
  const query = filter === "lunas" ? base.not("paid_on", "is", null).order("paid_on", { ascending: false })
    : filter === "batal" ? base.not("voided_at", "is", null).order("voided_at", { ascending: false })
    : base.is("paid_on", null).is("voided_at", null).order("due_on");
  const [invoices, settings] = await Promise.all([
    query.limit(200).returns<InvoiceRow[]>(),
    db.from("center_settings").select("payment_info").single<{ payment_info: string }>(),
  ]);
  if (invoices.error) throw invoices.error;
  if (settings.error) throw settings.error;
  const today = isoDay(new Date());
  const { payment_info } = settings.data;
  const total = invoices.data.reduce((sum, { amount }) => sum + amount, 0);

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Tagihan</h1><p className="muted">Terbit otomatis dari paket tiap murid.</p></div>
      <nav className="switch" aria-label="Status tagihan">{Object.entries(filters).map(([key, label]) =>
        <Link key={key} href={`/admin/les/tagihan?status=${key}`} aria-current={key === filter ? "page" : undefined}>{label}</Link>)}</nav>
    </header>
    {filter === "belum" && !payment_info && <p className="notice">Isi informasi pembayaran di bawah supaya ikut terkirim bersama tagihan.</p>}
    <section className="card stack">
      {filter === "belum" && invoices.data.length > 0 && <div className={tools.headingRow}><h2>{invoices.data.length} tagihan</h2><strong>{rupiah(total)}</strong></div>}
      {invoices.data.length ? <ul className={styles.rows}>{invoices.data.map((invoice) => <li className={styles.row} key={invoice.id} id={invoice.number}>
        <div>
          <strong><Link href={`/admin/murid/${invoice.learner.id}`}>{invoice.learner.name}</Link> · {rupiah(invoice.amount)}</strong>
          <p className="muted">{invoice.number} · paket ke-{invoice.term.number}, {invoice.term.sessions} pertemuan</p>
          <p className="muted">{invoice.paid_on ? `Dibayar ${shortDay(dayStart(invoice.paid_on))}` : `Jatuh tempo ${shortDay(dayStart(invoice.due_on))}`}</p>
          {filter === "belum" && <p className={tools.actions} style={{ marginTop: 6 }}>
            {invoice.due_on < today && <span className={`${tools.chip} ${tools.chipRose}`}>Lewat jatuh tempo</span>}
            <span className={`${tools.chip} ${invoice.sent_at ? tools.chipBlue : ""}`}>{invoice.sent_at ? `Dibuka di WhatsApp ${shortDay(invoice.sent_at)}` : "Belum dikirim"}</span>
          </p>}
        </div>
        <div className={styles.end}>
          {filter === "belum" && <>
            <SendInvoice sent={markInvoiceSent.bind(null, invoice.id)}
              href={whatsappUrl(invoice.learner.guardian_phone, invoiceText({ ...invoice, sessions: invoice.term.sessions }, invoice.learner, payment_info, invoice.due_on < today))}>
              {invoice.due_on < today ? "Ingatkan" : "Kirim"}
            </SendInvoice>
            <details className={styles.pay}>
              <summary className="button">Tandai lunas</summary>
              <ActionForm action={payInvoice.bind(null, invoice.id)} submit="Simpan pembayaran" className={styles.oneLine}>
                <label className={tools.field}>Tanggal bayar<input type="date" name="on" required defaultValue={today} max={today} /></label>
              </ActionForm>
            </details>
            <ConfirmButton action={voidInvoice.bind(null, invoice.id)} question={`Batalkan tagihan ${invoice.number}?`}>Batalkan</ConfirmButton>
          </>}
          {filter !== "batal" && <a className="button secondary" href={`/admin/les/tagihan/${invoice.id}/pdf`}><FileDown size={15} />PDF</a>}
        </div>
      </li>)}</ul> : <div className="empty-log"><ReceiptText size={28} /><strong>Tidak ada tagihan di sini</strong></div>}
      {filter === "lunas" && invoices.data.length > 0 && <p className="muted">Salah menandai lunas? Batalkan catatannya di <Link href="/admin/les/keuangan">Keuangan</Link>.</p>}
    </section>
    <section className="card stack">
      <h2>Informasi pembayaran</h2>
      <ActionForm action={savePaymentInfo} submit="Simpan">
        <label className={tools.field}>Rekening atau e-wallet yang ikut tercantum di tagihan
          <textarea name="info" rows={3} maxLength={500} defaultValue={payment_info} placeholder={"BCA 1234567890\na.n. Grow Learning Center"} />
        </label>
      </ActionForm>
    </section>
  </main>;
}
