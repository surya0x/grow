"use client";

import { QuestionImage } from "@/components/question-image";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Clock3, CloudCheck, Flag, Grid2X2, Send } from "lucide-react";
import { finishAttempt, finishExpiredAttempt, saveAnswer } from "../actions";
import { answerStatus, type Answer, type Answers, type Exam } from "../exam-data";
import { QuestionText } from "../question-text";
import styles from "./workspace.module.css";

const formats = {
  single: "Pilihan Ganda",
  multiple: "Pilihan Ganda Kompleks (MCMA)",
  category: "Pilihan Ganda Kompleks Kategori",
};

export function ExamWorkspace({ exam, serverNow }: { exam: Exam; serverNow: number }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(exam.answers);
  const [timeLeft, setTimeLeft] = useState(Date.parse(exam.deadline_at) - serverNow);
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "retry">("saved");
  const [storageFailed, setStorageFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<Answers>({});
  const flight = useRef<Promise<boolean> | null>(null);
  const deadline = useRef(0);
  const submittingRef = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const storageKey = `grow:tryout:${exam.id}:pending`;

  function persist() {
    try {
      if (Object.keys(pending.current).length) localStorage.setItem(storageKey, JSON.stringify(pending.current));
      else localStorage.removeItem(storageKey);
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }

  function flush() {
    if (flight.current) return flight.current;
    if (!Object.keys(pending.current).length) return Promise.resolve(true);
    if (!navigator.onLine || Date.now() >= deadline.current) {
      setSaveState("retry");
      return Promise.resolve(false);
    }
    setSaveState("saving");
    flight.current = (async () => {
      try {
        while (Date.now() < deadline.current) {
          const next = Object.entries(pending.current)[0];
          if (!next) {
            setSaveState("saved");
            return true;
          }
          const [number, answer] = next;
          if (!await saveAnswer(exam.id, Number(number), answer.value, answer.flagged)) {
            await finishExpiredAttempt(exam.id);
            break;
          }
          // A newer edit to this question must not be cleared by an older save.
          if (pending.current[Number(number)] === answer) {
            delete pending.current[Number(number)];
            persist();
          }
        }
        if (!Object.keys(pending.current).length) {
          setSaveState("saved");
          return true;
        }
      } catch {
        // A failed request leaves the latest response queued for retry.
      } finally {
        flight.current = null;
      }
      setSaveState("retry");
      return false;
    })();
    return flight.current;
  }

  function expire() {
    if (submittingRef.current || !navigator.onLine) return;
    submittingRef.current = true;
    void finishExpiredAttempt(exam.id).catch(() => setMessage("Hasil belum dapat dimuat. Kami akan mencoba lagi.")).finally(() => {
      submittingRef.current = false;
    });
  }

  useEffect(() => {
    deadline.current = Date.now() + Date.parse(exam.deadline_at) - serverNow;
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        pending.current = JSON.parse(cached) as Answers;
        setAnswers({ ...exam.answers, ...pending.current });
      }
    } catch {
      setStorageFailed(true);
    }
    setReady(true);
    function sync() {
      if (Date.now() >= deadline.current) expire();
      else void flush();
    }
    function tick() {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)) * 1000;
      setTimeLeft(left);
      if (left === 0 && dialog.current?.open) dialog.current.close();
    }
    tick();
    sync();
    const clock = window.setInterval(tick, 250);
    const retry = window.setInterval(sync, 3000);
    window.addEventListener("online", sync);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(retry);
      window.removeEventListener("online", sync);
    };
    // This workspace is keyed by attempt; retry callbacks read only refs and that attempt's data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam.id]);

  const item = exam.items[index];
  const answer = answers[item.number] ?? {
    value: item.type === "category" ? item.options.map(() => -1) : [],
    flagged: false,
  };
  const expired = timeLeft <= 0;
  const locked = !ready || expired || submitting;
  const seconds = Math.max(0, Math.ceil(timeLeft / 1000));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  function change(next: Answer) {
    if (locked || submittingRef.current || Date.now() >= deadline.current) return;
    pending.current[item.number] = next;
    setAnswers((previous) => ({ ...previous, [item.number]: next }));
    persist();
    void flush();
  }

  function jump(next: number) {
    setIndex(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  async function submit() {
    if (locked || submittingRef.current || Date.now() >= deadline.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setMessage("");
    try {
      if (!await flush()) {
        setMessage("Jawaban masih belum tersimpan. Coba sambungkan kembali internet sebelum mengumpulkan.");
        return;
      }
      await finishAttempt(exam.id);
      try { localStorage.removeItem(storageKey); } catch { /* Already accepted on the server. */ }
    } catch {
      setMessage("Tryout belum dapat dikumpulkan. Silakan coba lagi.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const complete = exam.items.filter((question) => answerStatus(question, answers[question.number]) === "Terjawab").length;
  const flagged = exam.items.filter((question) => answers[question.number]?.flagged).length;

  return (
    <main className={`shell stack ${styles.exam}`}>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link href="/murid" aria-label="Kembali ke dasbor, waktu tetap berjalan"><ChevronLeft size={20}/></Link>
          <div className={styles.title}><p>Tryout · {exam.subject}</p><h1>{exam.title}</h1></div>
          <a className={styles.jump} href="#nomor" aria-label="Buka daftar soal"><Grid2X2 size={18}/></a>
          <div className={styles.timer} data-urgent={seconds <= 300}><Clock3 size={18}/><span>Sisa waktu</span><strong role="timer">{clock}</strong></div>
        </div>
        <div className={styles.progress}>
          <span>{complete}/{exam.items.length} terjawab</span>
          <progress value={complete} max={exam.items.length} aria-label="Progres pengerjaan"/>
          <div role="status" data-warning={expired || saveState === "retry"}>
            {ready && !expired && saveState === "saved" && <CloudCheck size={16}/>}
            <span className="motion-status" key={!ready ? "loading" : expired ? "expired" : saveState}>
              {!ready ? "Memuat status jawaban…" : expired ? "Waktu habis. Hanya jawaban yang diterima server tepat waktu yang dihitung. Hasil akan terbuka saat terhubung." :
                saveState === "saving" ? "Menyimpan…" : saveState === "retry" ? "Belum tersimpan. Periksa koneksi; kami akan mencoba lagi sebelum waktu habis." : "Tersimpan"}
            </span>
            {!expired && saveState === "retry" && <button type="button" className="button secondary" onClick={() => void flush()}>Coba lagi</button>}
            {storageFailed && !expired && saveState !== "saved" && <p>Penyimpanan perangkat tidak tersedia. Jangan tutup halaman sebelum jawaban tersimpan.</p>}
          </div>
        </div>
      </header>
      <div className={styles.layout}>
        <section className={`card stack ${styles.question}`} aria-labelledby="question-heading">
          <header>
            <h2 id="question-heading" ref={heading} tabIndex={-1}>Soal {item.number} <span>dari {exam.items.length}</span></h2>
            <p>{formats[item.type]} · {item.topic}</p>
          </header>
          {item.stimulus && <details open key={item.number}><summary>Bacaan atau data pendukung</summary><QuestionText text={item.stimulus} /></details>}
          <QuestionText text={item.prompt} />
          <QuestionImage item={item} />
          <fieldset disabled={locked} className={styles.options}>
            <legend>{item.type === "single" ? "Pilih satu jawaban" : item.type === "multiple" ? "Pilih semua jawaban yang benar" : "Pilih Benar atau Salah untuk setiap pernyataan"}</legend>
            {item.type === "category" ? item.options.map((option, position) => (
              <fieldset key={position} className={styles.statement}>
                <legend>{position + 1}. {option}</legend>
                {["Benar", "Salah"].map((label, value) => (
                  <label key={label}><input type="radio" name={`category-${item.number}-${position}`} checked={answer.value[position] === value} onChange={() => {
                    const next = item.options.map((_, i) => i === position ? value : answer.value[i] ?? -1);
                    change({ ...answer, value: next });
                  }} /> {label}</label>
                ))}
              </fieldset>
            )) : item.options.map((option, value) => (
              <label key={value} className={styles.choice}>
                <input type={item.type === "single" ? "radio" : "checkbox"} name={`option-${item.number}`} checked={answer.value.includes(value)} onChange={(event) => {
                  change({ ...answer, value: item.type === "single" ? [value] : event.currentTarget.checked ? [...answer.value, value] : answer.value.filter((choice) => choice !== value) });
                }} /> <b>{String.fromCharCode(65 + value)}</b><span>{option}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.controls}>
            <label className={styles.flag}><input type="checkbox" disabled={locked} checked={answer.flagged} onChange={(event) => change({ ...answer, flagged: event.currentTarget.checked })} /><Flag size={15}/>Ragu-ragu</label>
            {answer.value.some((value) => value >= 0) && <button type="button" className="button secondary" disabled={locked} onClick={() => change({ ...answer, value: item.type === "category" ? item.options.map(() => -1) : [] })}>Kosongkan jawaban</button>}
          </div>
          <div className={styles.controls}>
            <button type="button" className="button secondary" disabled={index === 0} onClick={() => jump(index - 1)}><ArrowLeft size={16}/>Sebelumnya</button>
            {index === exam.items.length - 1 ? <a className="button" href="#nomor">Tinjau soal</a> :
              <button type="button" className="button" onClick={() => jump(index + 1)}>Berikutnya<ArrowRight size={16}/></button>}
          </div>
        </section>
        <aside className={`card stack ${styles.sidebar}`} id="nomor" tabIndex={-1}>
          <nav aria-label="Nomor soal" className="stack">
            <h2><Grid2X2 size={18}/>Daftar soal</h2>
            <div className={styles.palette}>
              {exam.items.map((question, position) => {
                const status = answerStatus(question, answers[question.number]);
                const isFlagged = answers[question.number]?.flagged;
                return <button type="button" key={question.number} data-status={status} aria-current={index === position ? "step" : undefined} aria-label={`Soal ${question.number}: ${status}${isFlagged ? ", ragu-ragu" : ""}`} onClick={() => jump(position)}>
                  {question.number}
                  {isFlagged ? <Flag size={12} fill="currentColor"/> : status === "Terjawab" && <Check size={11}/>}
                </button>;
              })}
            </div>
            <div className={styles.legend}>
              <span>Kosong</span><span>Sebagian</span><span>Terjawab</span><span><Flag size={13}/>Ragu-ragu</span>
            </div>
          </nav>
          <button type="button" className="button" disabled={locked} onClick={() => { setMessage(""); dialog.current?.showModal(); }}><Send size={16}/>Kumpulkan tryout</button>
        </aside>
      </div>
      <dialog className={`card ${styles.confirm}`} aria-labelledby="confirm-title" ref={dialog} onCancel={(event) => { if (submittingRef.current) event.preventDefault(); }}>
        <div className="stack">
          <h2 id="confirm-title">Kumpulkan tryout?</h2>
          <p>{complete} terjawab · {exam.items.length - complete} kosong atau sebagian · {flagged} ragu-ragu.</p>
          <p>Jawaban tidak bisa diubah setelah dikumpulkan.</p>
          <div className={styles.controls}>
            <button type="button" className="button secondary" disabled={submitting} onClick={() => dialog.current?.close()}>Kembali</button>
            <button type="button" className="button" disabled={locked} onClick={() => void submit()}>{submitting ? "Mengumpulkan…" : "Ya, kumpulkan"}</button>
          </div>
          {!expired && message && <p className="notice" role="alert">{message}</p>}
        </div>
      </dialog>
      {expired && message && <p className="notice" role="alert">{message}</p>}
    </main>
  );
}
