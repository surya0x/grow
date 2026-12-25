"use client";

import { QuestionImage } from "@/components/question-image";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, X } from "lucide-react";
import { FORMATS, type QuestionFormat } from "@/lib/results";
import styles from "../admin-tools.module.css";

export type DetailedQuestion = {
  number: number;
  type: QuestionFormat;
  topic: string;
  imageId?: string;
  prompt: string;
  stimulus?: string;
  options: string[];
  key: number[];
  value: number[];
  explanation: string;
  status: "correct" | "wrong" | "empty";
};

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
const STATUS_LABEL = { correct: "Benar", wrong: "Salah", empty: "Kosong" } as const;

function clockDuration(seconds: number | null) {
  if (seconds === null) return null;
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h}:${pad(m)}:${pad(sec)}`;
}

function tierLabel(points: number) {
  if (points >= 80) return { label: "Sangat baik", tone: "good" as const };
  if (points >= 60) return { label: "Baik", tone: "blue" as const };
  if (points >= 40) return { label: "Perlu latihan", tone: "warn" as const };
  return { label: "Perlu pendampingan", tone: "low" as const };
}

export function ScoreQuestionHero({
  eyebrow,
  title,
  scorePoints,
  correct,
  wrong,
  empty,
  durationSeconds,
  items,
}: {
  eyebrow: string;
  title: string;
  scorePoints: number;
  correct: number;
  wrong: number;
  empty: number;
  durationSeconds: number | null;
  items: DetailedQuestion[];
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const active = selectedIndex !== null ? items[selectedIndex] : null;
  const tier = tierLabel(scorePoints);
  const clock = clockDuration(durationSeconds);

  return (
    <section className={`card stack ${styles.heroResult}`} aria-labelledby="detail-skor">
      <div className={styles.heroTop}>
        <div className={styles.heroScoreBlock}>
          <p className={styles.heroEyebrow}>{eyebrow}</p>
          <p className={styles.heroTitle}>{title}</p>
          <div className={styles.heroScoreRow}>
            <strong id="detail-skor" className={styles.heroScore}>{scorePoints}</strong>
            <span className={styles.heroOutOf}>/ 100</span>
          </div>
          <p className={styles.heroTier} data-tone={tier.tone}>{tier.label}</p>
        </div>

        <dl className={styles.heroCounts}>
          <div>
            <dd className={styles.valCorrect}>{correct}</dd>
            <dt>Benar</dt>
          </div>
          <div>
            <dd className={styles.valWrong}>{wrong}</dd>
            <dt>Salah</dt>
          </div>
          <div>
            <dd className={styles.valEmpty}>{empty}</dd>
            <dt>Kosong</dt>
          </div>
        </dl>
      </div>

      {/* 1..30 numbered question map */}
      <div className="stack" style={{ gap: 10 }}>
        <div className={styles.qMap} role="list" aria-label="Peta status jawaban per nomor soal">
          {items.map((item, idx) => {
            const label = STATUS_LABEL[item.status];
            const isSelected = selectedIndex === idx;
            return (
              <button
                key={item.number}
                type="button"
                className={styles.qDot}
                data-status={item.status}
                data-selected={isSelected ? "true" : undefined}
                aria-pressed={isSelected}
                aria-label={`Soal ${item.number}, ${label} (${item.topic})`}
                title={`Soal ${item.number} · ${item.topic} · ${FORMATS[item.type]} · ${label}`}
                onClick={() => setSelectedIndex(isSelected ? null : idx)}
              >
                {item.number}
              </button>
            );
          })}
        </div>

        <div className={styles.qLegendRow}>
          <div className={styles.qLegend}>
            <span><i className={styles.legendDot} data-status="correct" />Benar</span>
            <span><i className={styles.legendDot} data-status="wrong" />Salah</span>
            <span><i className={styles.legendDot} data-status="empty" />Kosong / belum lengkap</span>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>Klik nomor soal untuk melihat jawaban murid, kunci, dan pembahasan</span>
        </div>

        <p className={styles.heroFootnote}>
          {items.length} soal{clock ? `, waktu ${clock}` : ""}. Skor = jumlah benar dibagi jumlah soal. PG kompleks dan kategori bernilai 1 hanya jika semua bagian tepat.
        </p>
      </div>

      {/* Selected question inspector */}
      {active && selectedIndex !== null && (
        <div className={styles.qInspector} role="region" aria-label={`Detail Soal ${active.number}`}>
          <div className={styles.headingRow}>
            <div className={styles.actions}>
              <span className={styles.qBadge}>Soal {active.number}</span>
              <span
                className={`${styles.chip} ${
                  active.status === "correct"
                    ? styles.chipGreen
                    : active.status === "wrong"
                      ? styles.chipRose
                      : ""
                }`}
              >
                {STATUS_LABEL[active.status]}
              </span>
              <span className={`${styles.chip} ${styles.chipBlue}`}>{FORMATS[active.type]}</span>
              <span className={styles.chip}>{active.topic}</span>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.ghostBtn}
                disabled={selectedIndex === 0}
                onClick={() => setSelectedIndex(Math.max(0, selectedIndex - 1))}
              >
                <ChevronLeft size={14} />
                Sebelumnya
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                disabled={selectedIndex === items.length - 1}
                onClick={() => setSelectedIndex(Math.min(items.length - 1, selectedIndex + 1))}
              >
                Berikutnya
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                className={styles.fileRemove}
                aria-label="Tutup detail soal"
                onClick={() => setSelectedIndex(null)}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {active.stimulus && (
            <div className={styles.qStimulus}>
              <strong>Stimulus / Bacaan</strong>
              <p>{active.stimulus}</p>
            </div>
          )}

          <p className={styles.qPrompt}>{active.prompt}</p>
          <QuestionImage item={active} />

          <ul className={styles.qOptions}>
            {active.options.map((opt, i) => {
              const letter = LETTERS[i] ?? String(i + 1);
              if (active.type === "category") {
                const keyVal = active.key[i];
                const studentVal = active.value[i];
                const answered = studentVal === 0 || studentVal === 1;
                const matched = answered && studentVal === keyVal;
                return (
                  <li key={i} className={styles.qOptRow} data-state={matched ? "correct" : answered ? "wrong" : "empty"}>
                    <span className={styles.optLetter}>{i + 1}</span>
                    <span className={styles.qOptText}>{opt}</span>
                    <span className={styles.qOptMeta}>
                      <span className={styles.chip}>
                        Murid: <strong>{studentVal === 0 ? "Benar" : studentVal === 1 ? "Salah" : "Kosong"}</strong>
                      </span>
                      <span className={`${styles.chip} ${styles.chipGreen}`}>
                        Kunci: <strong>{keyVal === 0 ? "Benar" : "Salah"}</strong>
                      </span>
                    </span>
                  </li>
                );
              }
              const isKey = active.key.includes(i);
              const isPicked = active.value.includes(i);
              const state = isKey && isPicked ? "correct" : isPicked && !isKey ? "wrong" : isKey ? "missed" : "neutral";
              return (
                <li key={i} className={styles.qOptRow} data-state={state}>
                  <span className={styles.optLetter}>{letter}</span>
                  <span className={styles.qOptText}>{opt}</span>
                  <span className={styles.qOptMeta}>
                    {isPicked && (
                      <span className={`${styles.chip} ${isKey ? styles.chipGreen : styles.chipRose}`}>
                        {isKey ? <Check size={12} /> : <X size={12} />}
                        Jawaban murid
                      </span>
                    )}
                    {isKey && !isPicked && (
                      <span className={`${styles.chip} ${styles.chipGreen}`}>
                        <Check size={12} />
                        Kunci jawaban
                      </span>
                    )}
                    {!isKey && !isPicked && active.value.length === 0 && i === 0 && (
                      <span className={styles.chip}><Minus size={12} />Tidak dijawab</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className={styles.qExplanation}>
            <strong>Pembahasan</strong>
            <p>{active.explanation}</p>
          </div>
        </div>
      )}
    </section>
  );
}
