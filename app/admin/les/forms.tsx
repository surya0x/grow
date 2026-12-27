"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, Copy, Link2, MessageCircle } from "lucide-react";
import { shortDay, whatsappUrl } from "@/lib/les";
import tools from "../admin-tools.module.css";
import type { FormState, LinkState } from "./actions";

type Action = (previous: FormState, form: FormData) => Promise<FormState>;

export function Status({ error, saved }: FormState) {
  if (error) return <p className={tools.alert} data-tone="error" role="alert"><AlertCircle size={16} /><span>{error}</span></p>;
  if (saved) return <p className={tools.alert} data-tone="success" role="status"><CheckCircle2 size={16} /><span>{saved}</span></p>;
  return null;
}

/**
 * onSubmit keeps what was typed when the server refuses it. `action` covers a tap before hydration:
 * without it the browser would send the form as GET and put names and phone numbers in the address.
 */
export function ActionForm({ action, submit, pendingLabel = "Menyimpan…", clearOnSave = false, className = "stack", children }: {
  action: Action; submit: ReactNode; pendingLabel?: string; clearOnSave?: boolean; className?: string; children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (clearOnSave && state.saved) form.current?.reset(); }, [clearOnSave, state]);
  return <form ref={form} className={className} action={dispatch} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }}>
    {children}
    <Status {...state} />
    <button className="button" style={{ justifySelf: "start" }} disabled={pending} aria-busy={pending}>{pending ? pendingLabel : submit}</button>
  </form>;
}

export function ConfirmButton({ action, question, children }: { action: Action; question: string; children: ReactNode }) {
  const [state, dispatch, pending] = useActionState(action, {});
  return <div className="stack" style={{ gap: 8 }}>
    <button type="button" className="button secondary" style={{ justifySelf: "start" }} disabled={pending} aria-busy={pending} onClick={() => {
      if (confirm(question)) startTransition(() => dispatch(new FormData()));
    }}>{children}</button>
    <Status {...state} />
  </div>;
}

/** `message` holds {url}: the link itself is only ever known right after it is created. */
export function ShareLink({ action, label, message, phone, note }: {
  action: (previous: LinkState) => Promise<LinkState>; label: string; message: string; phone: string | null; note: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const [copied, setCopied] = useState(false);
  return <div className="stack" style={{ gap: 10 }}>
    <button type="button" className="button" style={{ justifySelf: "start" }} disabled={pending} aria-busy={pending} onClick={() => {
      setCopied(false);
      startTransition(() => dispatch());
    }}><Link2 size={15} />{pending ? "Membuat tautan…" : label}</button>
    <Status error={state.error} />
    {state.url && <>
      <label className={tools.field}>
        Tautan baru, berlaku sampai {shortDay(state.expiresAt!)}
        <input readOnly value={state.url} onFocus={(event) => event.currentTarget.select()} />
      </label>
      <div className={tools.actions}>
        <button type="button" className="button secondary" onClick={async () => {
          await navigator.clipboard.writeText(state.url!);
          setCopied(true);
        }}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Tersalin" : "Salin"}</button>
        <a className="button" target="_blank" rel="noreferrer" href={whatsappUrl(phone, message.replace("{url}", state.url))}>
          <MessageCircle size={15} />Kirim lewat WhatsApp
        </a>
      </div>
    </>}
    <p className="muted">{note}</p>
  </div>;
}
