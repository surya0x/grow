"use client";

import { startTransition, useActionState } from "react";
import { ReportFields, type ReportLearner } from "@/components/report-fields";
import { sendReport } from "./actions";

export function ReportForm({ token, learners }: { token: string; learners: ReportLearner[] }) {
  const [state, dispatch, pending] = useActionState(sendReport.bind(null, token), {});
  if (state.sent) return <p className="notice" role="status">Laporan terkirim. Terima kasih! Halaman ini boleh ditutup.</p>;
  // `action` covers a tap before hydration; onSubmit keeps the text if sending fails.
  return <form className="stack" action={dispatch} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }}>
    <ReportFields learners={learners} />
    {state.error && <p className="notice" role="alert">{state.error}</p>}
    <button className="button" disabled={pending} aria-busy={pending}>{pending ? "Mengirim…" : "Kirim laporan"}</button>
    <p className="muted">Periksa dulu sebelum mengirim. Setelah terkirim, perubahan hanya bisa dilakukan pengelola.</p>
  </form>;
}
