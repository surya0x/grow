import { requireAdmin } from "@/lib/auth";
import { dayStart, rupiah, shortDay } from "@/lib/les";
import { textDocument } from "@/lib/report";
import { service } from "@/lib/supabase";
import { isCycleId as isId } from "../../../../jadwal/dates";
import { invoiceFields, type InvoiceRow } from "../../../data";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store" };
  if (!isId(id)) return new Response("Tagihan tidak ditemukan.", { status: 404, headers });
  const db = service();
  const [found, settings] = await Promise.all([
    db.from("invoices").select(invoiceFields).eq("id", id).returns<InvoiceRow[]>().maybeSingle(),
    db.from("center_settings").select("payment_info").single<{ payment_info: string }>(),
  ]);
  if (found.error) throw found.error;
  if (settings.error) throw settings.error;
  const invoice = found.data;
  if (!invoice) return new Response("Tagihan tidak ditemukan.", { status: 404, headers });

  const { bold, write, gap, save } = await textDocument(`Tagihan ${invoice.number} | Grow Learning Center`);
  write("GROW LEARNING CENTER", 11, bold);
  write("Tagihan les", 26, bold);
  write(invoice.number);
  gap();
  write(`Murid: ${invoice.learner.name}`, 13, bold);
  if (invoice.learner.guardian_name) write(`Orang tua: ${invoice.learner.guardian_name}`);
  write(`Paket ke-${invoice.term.number}, ${invoice.term.sessions} pertemuan`);
  write(`Terbit: ${shortDay(dayStart(invoice.issued_on))}`);
  write(`Jatuh tempo: ${shortDay(dayStart(invoice.due_on))}`);
  gap();
  write(rupiah(invoice.amount), 28, bold);
  write(invoice.paid_on ? `LUNAS, dibayar ${shortDay(dayStart(invoice.paid_on))}` : invoice.voided_at ? "DIBATALKAN" : "Belum dibayar", 13, bold);
  if (!invoice.paid_on && !invoice.voided_at && settings.data.payment_info) {
    gap();
    write("Pembayaran", 13, bold);
    for (const line of settings.data.payment_info.split("\n")) write(line);
  }
  return new Response(Buffer.from(await save()), {
    headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${invoice.number}.pdf"` },
  });
}
