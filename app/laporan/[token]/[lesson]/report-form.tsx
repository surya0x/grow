"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { ReportFields, type ReportLearner } from "@/components/report-fields";
import { sendReport } from "../actions";

/** Storage can be blocked or full. The form works without it, so a failure only loses the draft. */
function draft(key: string, value?: string | null) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch { /* no draft */ }
  return null;
}

export function ReportForm({ token, lesson, learners, home, left }: {
  token: string; lesson: string; learners: ReportLearner[]; home: string; left: number;
}) {
  const [state, dispatch, pending] = useActionState(sendReport.bind(null, token, lesson), {});
  const form = useRef<HTMLFormElement>(null);
  // Kept in this tab only: a reload or a stray back button must not cost a tutor what they typed.
  const key = `grow:laporan:${lesson}`;

  useEffect(() => {
    const saved = draft(key);
    if (!saved || !form.current) return;
    for (const [name, value] of new URLSearchParams(saved)) {
      const field = form.current.elements.namedItem(name);
      if (field instanceof RadioNodeList || field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = value;
    }
  }, [key]);
  useEffect(() => { if (state.sent) draft(key, null); }, [key, state.sent]);

  if (state.sent) return <>
    <p className="notice" role="status">Laporan terkirim. Terima kasih!</p>
    <Link className="button" href={home}>{left > 0 ? `Isi ${left} laporan lagi` : "Lihat jadwal Anda"}</Link>
  </>;
  // `action` covers a tap before hydration; onSubmit keeps the text if sending fails.
  return <form ref={form} className="stack" action={dispatch} onChange={(event) => {
    const fields = [...new FormData(event.currentTarget)].filter(([name, value]) => typeof value === "string" && /^(topic|attendance:|good:|practice:|homework:)/.test(name));
    draft(key, new URLSearchParams(fields as [string, string][]).toString());
  }} onSubmit={(event) => {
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
