"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, Copy, MessageCircle, Search } from "lucide-react";
import { rupiahAmount, shortDay, thousands, whatsappUrl } from "@/lib/les";
import tools from "../admin-tools.module.css";
import type { FormState, LinkState } from "./actions";
import styles from "./les.module.css";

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

/**
 * One tap creates the link and opens the chat. `message` holds {url}: the address is only known right after it is made.
 * The tab opens before the request, because browsers block one that opens after waiting.
 * `live` is false once the page knows of no working link, so a revoked address leaves the screen.
 */
export function ShareLink({ action, label = "Kirim lewat WhatsApp", message, phone, note, copy = true, live = true }: {
  action: () => Promise<LinkState>; label?: string; message: string; phone: string | null; note?: string; copy?: boolean; live?: boolean;
}) {
  const [link, setLink] = useState<LinkState>({});
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const current = live ? link.url : undefined;
  const chat = current && whatsappUrl(phone, message.replace("{url}", current));

  function create(then: (url: string) => unknown, failed?: () => void) {
    setCopied(false);
    start(async () => {
      let next: LinkState;
      try { next = await action(); } catch { next = { error: "Tautan belum dibuat. Periksa koneksi lalu coba lagi." }; }
      setLink(next);
      if (next.url) await then(next.url);
      else failed?.();
    });
  }
  // A refusal is fine: the address is on screen to copy by hand.
  const copyUrl = (url: string) => navigator.clipboard.writeText(url).then(() => setCopied(true), () => {});

  return <div className="stack" style={{ gap: 10 }}>
    <div className={tools.actions}>
      {chat
        ? <a className="button" target="_blank" rel="noreferrer" href={chat}><MessageCircle size={15} />Buka WhatsApp</a>
        : <button type="button" className="button" disabled={pending} aria-busy={pending} onClick={() => {
            const tab = window.open("", "_blank");
            if (tab) tab.opener = null;
            create((url) => { if (tab) tab.location.href = whatsappUrl(phone, message.replace("{url}", url)); }, () => tab?.close());
          }}><MessageCircle size={15} />{pending ? "Menyiapkan…" : label}</button>}
      {copy && <button type="button" className="button secondary" disabled={pending} onClick={() => current ? copyUrl(current) : create(copyUrl)}>
        {copied && current ? <><Check size={15} />Tersalin</> : <><Copy size={15} />Salin tautan</>}
      </button>}
    </div>
    <Status error={link.error} />
    {copy && current && <label className={tools.field}>
      Tautan baru, berlaku sampai {shortDay(link.expiresAt!)}
      <input readOnly value={current} onFocus={(event) => event.currentTarget.select()} />
    </label>}
    {note && <p className="muted">{note}</p>}
  </div>;
}

/** Shows 600.000 once the field is left; the server accepts it with or without the dots. */
export function MoneyInput({ name, value, placeholder }: { name: string; value?: number; placeholder: string }) {
  return <input name={name} inputMode="numeric" required defaultValue={value === undefined ? undefined : thousands(value)} placeholder={placeholder}
    onBlur={(event) => {
      const amount = rupiahAmount(event.currentTarget.value);
      if (amount !== null) event.currentTarget.value = thousands(amount);
    }} />;
}

/** Ticked students stay in the form while the search hides them. */
export function LearnerPicker({ learners, selected = [] }: { learners: { id: string; name: string; level: string }[]; selected?: string[] }) {
  const [term, setTerm] = useState("");
  const [count, setCount] = useState(selected.length);
  const query = term.trim().toLowerCase();
  const matches = learners.filter(({ name, level }) => `${name} ${level}`.toLowerCase().includes(query));
  const shown = new Set(matches.map(({ id }) => id));
  return <div className="stack" style={{ gap: 6 }}>
    <div className={tools.headingRow}><strong id="pilih-murid">Murid</strong><span className="muted" role="status">{count} dipilih</span></div>
    {learners.length > 8 && <label className={`${tools.field} ${tools.searchBox}`}><Search size={15} aria-hidden="true" />
      <input type="search" value={term} onChange={(event) => setTerm(event.target.value)} aria-label="Cari murid" placeholder="Cari nama atau kelas"
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
    </label>}
    <div className={styles.picker} role="group" aria-labelledby="pilih-murid"
      onChange={(event) => setCount(event.currentTarget.querySelectorAll(":checked").length)}>
      {learners.map(({ id, name, level }) => <label key={id} hidden={!shown.has(id)}>
        <input type="checkbox" name="learner" value={id} defaultChecked={selected.includes(id)} />{name}{level && <span className="muted">{level}</span>}
      </label>)}
      {!matches.length && <p className={styles.free}>Tidak ada murid dengan nama itu.</p>}
    </div>
  </div>;
}

/** Remembers that the message was opened, so the list shows who was already told. */
export function SendInvoice({ href, sent, children }: { href: string; sent: () => Promise<void>; children: ReactNode }) {
  return <a className="button secondary" target="_blank" rel="noreferrer" href={href} onClick={() => startTransition(sent)}><MessageCircle size={15} />{children}</a>;
}
