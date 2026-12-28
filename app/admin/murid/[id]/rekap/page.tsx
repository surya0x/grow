import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Link2Off } from "lucide-react";
import { RecapBody } from "@/components/recap-body";
import { requireAdmin } from "@/lib/auth";
import { recapText, shortDay } from "@/lib/les";
import { service } from "@/lib/supabase";
import tools from "../../../admin-tools.module.css";
import { isCycleId as isId } from "../../../jadwal/dates";
import { approveRecap, createRecapLink, revokeRecapLink } from "../../../les/actions";
import { pendingRecaps } from "../../../les/data";
import { ActionForm, ConfirmButton, ShareLink } from "../../../les/forms";
import styles from "../../../les/les.module.css";
import { recapStatus, type RecapState } from "../recap-status";

export const metadata: Metadata = { title: "Periksa rekap" };

/** Lets an admin work through the queue without going back to the list. */
async function NextRecap({ current }: { current: string }) {
  const pending = await pendingRecaps();
  const next = pending[(pending.findIndex(({ id }) => id === current) + 1) % pending.length];
  if (!next || next.id === current) return null;
  return <Link className="button secondary" style={{ justifySelf: "start" }} href={`/admin/murid/${next.id}/rekap`}>
    Berikutnya: {next.name} ({pending.length} menunggu)<ArrowRight size={16} />
  </Link>;
}

export default async function PeriksaRekap({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isId(id)) notFound();
  const db = service();
  const [learner, state, link] = await Promise.all([
    db.from("learners").select("name,guardian_name,guardian_phone").eq("id", id)
      .returns<{ name: string; guardian_name: string; guardian_phone: string | null }[]>().maybeSingle(),
    db.rpc("recap_state", { p_learner: id }),
    db.rpc("learner_link_expiry", { p_learner: id }),
  ]);
  for (const { error } of [learner, state, link]) if (error) throw error;
  if (!learner.data || !state.data) notFound();
  const recap = state.data as RecapState;
  const status = recapStatus(recap);

  return <main className="shell stack">
    <header className="overview-head">
      <div><h1>Rekap {learner.data.name}</h1><p className="muted">{status.detail}</p></div>
      <Link className="button secondary" href={`/admin/murid/${id}`}><ArrowLeft size={16} />Profil murid</Link>
    </header>
    <div className={styles.split}>
      <div className="card stack"><RecapBody content={recap.draft} approved={recap.approved} /></div>
      <div className="stack">
        <section className="card stack">
          <h2>1. Setujui isinya</h2>
          <p><span className={`${tools.chip} ${status.pending ? tools.chipAmber : tools.chipGreen}`}>{status.label}</span></p>
          {status.pending
            ? <ActionForm key={recap.version} action={approveRecap.bind(null, id, recap.version)} submit={<><Check size={16} />Setujui rekap</>} pendingLabel="Menyimpan…">
                <p className="muted">Yang disetujui persis seperti di halaman ini. Laporan atau nilai yang masuk sesudahnya menunggu persetujuan lagi.</p>
              </ActionForm>
            : <p className="muted">Tidak ada yang perlu diperiksa.</p>}
        </section>
        <section className="card stack">
          <h2>2. Kirim ke orang tua</h2>
          {recap.approved
            ? <ShareLink action={createRecapLink.bind(null, id)} live={Boolean(link.data)} label={link.data ? "Kirim tautan baru" : "Kirim lewat WhatsApp"} phone={learner.data.guardian_phone}
                message={recapText(learner.data, "{url}")}
                note={link.data
                  ? `Tautan yang sudah dikirim berlaku sampai ${shortDay(link.data as string)} dan selalu menampilkan versi terakhir yang disetujui, jadi tidak perlu dikirim ulang. Tautan baru akan mematikannya.`
                  : "Jadwal dan sisa pertemuan ikut tampil dan selalu terbaru. Tagihan dan murid lain tidak ditampilkan."} />
            : <p className="muted">Tautan bisa dibuat setelah rekap disetujui.</p>}
          {link.data && <ConfirmButton action={revokeRecapLink.bind(null, id)} question="Matikan tautan rekap ini? Orang tua tidak bisa membukanya lagi."><Link2Off size={15} />Matikan tautan</ConfirmButton>}
        </section>
        <Suspense fallback={null}><NextRecap current={id} /></Suspense>
      </div>
    </div>
  </main>;
}
