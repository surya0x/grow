"use client";

import { QuestionImageField } from "./question-image-field";

import { useActionState, useState, type FormEvent } from "react";
import {
  AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, FileText, Plus, RotateCcw, Sparkles, Trash2, UploadCloud,
} from "lucide-react";
import { subjects } from "../jadwal/dates";
import styles from "../admin-tools.module.css";
import { publishPackage } from "./actions";
import {
  OPTION_LETTERS, QUESTION_COUNT, TYPE_LABELS, createEmptyDraftItem,
  validateDraftItem, validateDraftPackage,
  type DraftItem, type PackageBlueprint, type PackageMeta, type QuestionType, type Subject,
} from "./spreadsheet";

const TYPES: QuestionType[] = ["single", "multiple", "category"];

type Props = {
  meta: PackageMeta;
  idEdited: boolean;
  items: DraftItem[];
  blueprints: PackageBlueprint[];
  savedNote: string;
  onMetaChange: (patch: Partial<PackageMeta>, manualId?: boolean) => void;
  onItemsChange: (items: DraftItem[]) => void;
  onApplyBlueprint: (blueprintId: string) => void;
  onResetDraft: () => void;
};

export function VisualBuilder({
  meta,
  idEdited,
  items,
  blueprints,
  savedNote,
  onMetaChange,
  onItemsChange,
  onApplyBlueprint,
  onResetDraft,
}: Props) {
  const [state, action, pending] = useActionState(publishPackage, "");
  const [uploading, setUploading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showStimulus, setShowStimulus] = useState<Record<number, boolean>>({});
  const [reviewed, setReviewed] = useState(false);
  const [localError, setLocalError] = useState("");
  const [selectedBlueprint, setSelectedBlueprint] = useState("");

  const current = items[activeIndex] ?? items[0];
  const itemErrors = items.map(validateDraftItem);
  const completedCount = itemErrors.filter((err) => err === null).length;
  const firstIncomplete = itemErrors.findIndex((err) => err !== null);
  const currentError = itemErrors[activeIndex];
  const stimulusVisible = Boolean(current.stimulus.trim() || showStimulus[activeIndex]);

  const topicSuggestions = Array.from(
    new Set([
      ...blueprints.flatMap((bp) => bp.slots.map((s) => s.topic)),
      ...items.map((it) => it.topic.trim()),
    ].filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "id"));

  function updateItem(patch: Partial<DraftItem>) {
    const next = items.map((item, idx) => (idx === activeIndex ? { ...item, ...patch } : item));
    onItemsChange(next);
    setLocalError("");
  }

  function switchType(nextType: QuestionType) {
    if (nextType === current.type) return;
    const nextOptions = current.options.length >= 2 ? [...current.options] : ["", "", "", ""];
    let nextKey: number[];
    if (nextType === "single") {
      nextKey = [0];
    } else if (nextType === "multiple") {
      nextKey = nextOptions.length >= 2 ? [0, 1] : [0];
    } else {
      nextKey = nextOptions.map(() => 0);
    }
    updateItem({ type: nextType, options: nextOptions, key: nextKey });
  }

  function updateOption(optIndex: number, text: string) {
    const nextOptions = current.options.map((o, i) => (i === optIndex ? text : o));
    updateItem({ options: nextOptions });
  }

  function addOption() {
    if (current.options.length >= 10) return;
    const nextOptions = [...current.options, ""];
    const nextKey = current.type === "category" ? [...current.key, 0] : current.key;
    updateItem({ options: nextOptions, key: nextKey });
  }

  function removeOption(optIndex: number) {
    if (current.options.length <= 2) return;
    const nextOptions = current.options.filter((_, i) => i !== optIndex);
    let nextKey: number[];
    if (current.type === "category") {
      nextKey = current.key.filter((_, i) => i !== optIndex);
    } else {
      nextKey = current.key
        .filter((k) => k !== optIndex)
        .map((k) => (k > optIndex ? k - 1 : k));
      if (nextKey.length === 0) nextKey = [0];
    }
    updateItem({ options: nextOptions, key: nextKey });
  }

  function toggleKey(optIndex: number) {
    if (current.type === "single") {
      updateItem({ key: [optIndex] });
      return;
    }
    if (current.type === "multiple") {
      const exists = current.key.includes(optIndex);
      const next = exists ? current.key.filter((k) => k !== optIndex) : [...current.key, optIndex].sort((a, b) => a - b);
      updateItem({ key: next });
    }
  }

  function setCategoryKey(optIndex: number, value: 0 | 1) {
    const nextKey = current.options.map((_, i) => (i === optIndex ? value : (current.key[i] ?? 0)));
    updateItem({ key: nextKey });
  }

  const { raw: generatedJson, result: validation } = validateDraftPackage(meta, items);
  const packageReady = typeof validation !== "string";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (typeof validation === "string") {
      event.preventDefault();
      setLocalError(validation);
      if (firstIncomplete >= 0) setActiveIndex(firstIncomplete);
      return;
    }
    setLocalError("");
  }

  return (
    <form action={action} onSubmit={handleSubmit} className="stack">
      <fieldset disabled={uploading || pending} style={{ display: "contents" }}>
      <input type="hidden" name="json" value={generatedJson} />

      {/* Package metadata + optional blueprint copier */}
      <div className={styles.metaGrid}>
        <label className={styles.field}>
          Judul paket
          <input
            type="text"
            required
            maxLength={120}
            placeholder="Contoh: Matematika — Paket 03"
            value={meta.title}
            onChange={(e) => onMetaChange({ title: e.target.value })}
          />
        </label>
        <label className={styles.field}>
          Mata pelajaran
          <select
            value={meta.subject}
            onChange={(e) => onMetaChange({ subject: e.target.value as Subject })}
          >
            {subjects.map((subject) => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Durasi (menit)
          <input
            type="number"
            min={1}
            max={180}
            required
            value={meta.duration_minutes}
            onChange={(e) => onMetaChange({ duration_minutes: Math.max(1, Math.min(180, Number(e.target.value) || 75)) })}
          />
        </label>
      </div>

      <div className={styles.metaSecondary}>
        <label className={styles.field}>
          ID paket {!idEdited && <span className="muted" style={{ fontWeight: 450 }}>(otomatis dari judul)</span>}
          <input
            type="text"
            required
            maxLength={80}
            placeholder="matematika-paket-03"
            value={meta.id}
            onChange={(e) => onMetaChange({ id: e.target.value }, true)}
          />
        </label>
        {blueprints.length > 0 && (
          <label className={styles.field}>
            Salin pemetaan topik &amp; bentuk dari paket acuan (opsional)
            <select
              value={selectedBlueprint}
              onChange={(e) => {
                setSelectedBlueprint(e.target.value);
                if (e.target.value) onApplyBlueprint(e.target.value);
              }}
            >
              <option value="">Isi manual (tanpa paket acuan)</option>
              {blueprints.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {bp.title} ({bp.subject} · {bp.duration_minutes} menit)
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Question 1-30 navigator strip */}
      <div className={styles.builderNav}>
        <div className={styles.headingRow}>
          <div className={styles.actions}>
            <strong>Daftar 30 soal</strong>
            <span className={`${styles.chip} ${completedCount === QUESTION_COUNT ? styles.chipGreen : styles.chipBlue}`}>
              {completedCount} / {QUESTION_COUNT} lengkap
            </span>
            {savedNote && <span className="muted" style={{ fontSize: 12 }}>{savedNote}</span>}
          </div>
          <div className={styles.actions}>
            {firstIncomplete >= 0 && firstIncomplete !== activeIndex && (
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setActiveIndex(firstIncomplete)}
              >
                <Sparkles size={13} />
                Ke soal #{firstIncomplete + 1} belum lengkap
              </button>
            )}
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => {
                onResetDraft();
                setSelectedBlueprint("");
                setActiveIndex(0);
              }}
            >
              <RotateCcw size={13} />
              Reset draf
            </button>
          </div>
        </div>

        <div className={styles.qStrip} role="tablist" aria-label="Navigasi nomor soal">
          {items.map((item, idx) => {
            const complete = itemErrors[idx] === null;
            return (
              <button
                key={item.number}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                className={styles.qPill}
                data-complete={complete ? "true" : "false"}
                aria-label={`Soal ${item.number}, ${complete ? "lengkap" : "belum lengkap"}`}
                onClick={() => setActiveIndex(idx)}
              >
                {item.number}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active question editor card */}
      <div className={styles.qEditor}>
        <div className={styles.headingRow}>
          <div className={styles.actions}>
            <span className={styles.qBadge}>Soal {current.number} / {QUESTION_COUNT}</span>
            {currentError ? (
              <span className={styles.chip}>{currentError}</span>
            ) : (
              <span className={`${styles.chip} ${styles.chipGreen}`}>
                <Check size={12} />
                Lengkap
              </span>
            )}
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.ghostBtn}
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={14} />
              Sebelumnya
            </button>
            <button
              type="button"
              className={styles.ghostBtn}
              disabled={activeIndex === QUESTION_COUNT - 1}
              onClick={() => setActiveIndex((i) => Math.min(QUESTION_COUNT - 1, i + 1))}
            >
              Berikutnya
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className={styles.columns}>
          <div className={styles.field}>
            <span>Bentuk soal</span>
            <div className={styles.segmented} role="radiogroup" aria-label="Bentuk soal">
              {TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={current.type === type}
                  aria-selected={current.type === type}
                  onClick={() => switchType(type)}
                >
                  {TYPE_LABELS[type]}
                </button>
              ))}
            </div>
          </div>

          <label className={styles.field}>
            Topik / Materi
            <input
              type="text"
              list="grow-topic-list"
              maxLength={120}
              placeholder="Contoh: Pecahan dan persentase"
              value={current.topic}
              onChange={(e) => updateItem({ topic: e.target.value })}
            />
          </label>
          <datalist id="grow-topic-list">
            {topicSuggestions.map((topic) => (
              <option key={topic} value={topic} />
            ))}
          </datalist>
        </div>

        {stimulusVisible ? (
          <div className={styles.field}>
            <div className={styles.headingRow}>
              <span>Stimulus / Bacaan (opsional)</span>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => {
                  updateItem({ stimulus: "" });
                  setShowStimulus((prev) => ({ ...prev, [activeIndex]: false }));
                }}
              >
                Hapus stimulus
              </button>
            </div>
            <textarea
              rows={3}
              placeholder="Tulis teks bacaan, cerita, atau data pendukung soal ini..."
              value={current.stimulus}
              onChange={(e) => updateItem({ stimulus: e.target.value })}
            />
          </div>
        ) : (
          <div>
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => setShowStimulus((prev) => ({ ...prev, [activeIndex]: true }))}
            >
              <FileText size={13} />
              + Tambah stimulus / bacaan (opsional)
            </button>
          </div>
        )}

        <label className={styles.field}>
          Pertanyaan
          <textarea
            rows={3}
            placeholder="Tulis pertanyaan soal di sini..."
            value={current.prompt}
            onChange={(e) => updateItem({ prompt: e.target.value })}
          />
        </label>

        <QuestionImageField key={activeIndex} item={current} uploading={uploading}
          setUploading={setUploading} onChange={(imageId) => updateItem({ imageId })} />

        {/* Options & interactive answer key picker */}
        <div className="stack" style={{ gap: 8 }}>
          <div className={styles.headingRow}>
            <span style={{ fontSize: 13, fontWeight: 620 }}>
              {current.type === "category"
                ? "Pernyataan & Kunci (pilih Benar atau Salah)"
                : current.type === "multiple"
                  ? "Pilihan jawaban (centang semua yang benar)"
                  : "Pilihan jawaban (pilih 1 kunci yang benar)"}
            </span>
            {current.options.length < 10 && (
              <button type="button" className={styles.ghostBtn} onClick={addOption}>
                <Plus size={13} />
                Tambah {current.type === "category" ? "pernyataan" : "opsi"}
              </button>
            )}
          </div>

          <div className={styles.optionList}>
            {current.options.map((optText, optIdx) => {
              const letter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);
              const isSelectedKey = current.type !== "category" && current.key.includes(optIdx);
              const catVal = current.key[optIdx] ?? 0;

              return (
                <div
                  key={optIdx}
                  className={styles.optionRow}
                  data-key={isSelectedKey ? "true" : undefined}
                >
                  {current.type !== "category" ? (
                    <label className={styles.keyPicker} title="Tandai sebagai kunci jawaban">
                      <input
                        type={current.type === "single" ? "radio" : "checkbox"}
                        name={`visual-key-${activeIndex}`}
                        checked={isSelectedKey}
                        onChange={() => toggleKey(optIdx)}
                      />
                      <span className={styles.optLetter}>{letter}</span>
                    </label>
                  ) : (
                    <span className={styles.optLetter}>{optIdx + 1}</span>
                  )}

                  <input
                    type="text"
                    className={styles.optInput}
                    placeholder={current.type === "category" ? `Pernyataan ${optIdx + 1}` : `Teks pilihan ${letter}`}
                    value={optText}
                    onChange={(e) => updateOption(optIdx, e.target.value)}
                  />

                  {current.type === "category" ? (
                    <div className={styles.boolToggle} role="group" aria-label={`Kunci pernyataan ${optIdx + 1}`}>
                      <button
                        type="button"
                        data-active={catVal === 0 ? "true" : undefined}
                        onClick={() => setCategoryKey(optIdx, 0)}
                      >
                        Benar
                      </button>
                      <button
                        type="button"
                        data-active={catVal === 1 ? "true" : undefined}
                        onClick={() => setCategoryKey(optIdx, 1)}
                      >
                        Salah
                      </button>
                    </div>
                  ) : (
                    isSelectedKey && <span className={`${styles.chip} ${styles.chipGreen}`}>Kunci</span>
                  )}

                  {current.options.length > 2 && (
                    <button
                      type="button"
                      className={styles.fileRemove}
                      onClick={() => removeOption(optIdx)}
                      aria-label={`Hapus opsi ${letter}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <label className={styles.field}>
          Pembahasan
          <textarea
            rows={2}
            placeholder="Jelaskan langkah singkat menuju jawaban yang benar..."
            value={current.explanation}
            onChange={(e) => updateItem({ explanation: e.target.value })}
          />
        </label>
      </div>

      {/* Overall readiness banner */}
      {packageReady ? (
        <p className={styles.previewPill} data-tone="ok" role="status">
          <CheckCircle2 size={15} />
          <span>Semua 30 soal valid dan ketiga bentuk soal tercakup. Siap diterbitkan!</span>
        </p>
      ) : (
        <p className={styles.previewPill} role="status">
          <AlertCircle size={15} />
          <span>{typeof validation === "string" ? validation : "Lengkapi seluruh 30 soal sebelum menerbitkan."}</span>
        </p>
      )}

      <label className={styles.checkCard}>
        <input
          name="reviewed"
          type="checkbox"
          required
          checked={reviewed}
          onChange={(e) => setReviewed(e.target.checked)}
        />
        <span>
          Saya telah meninjau keaslian dan hak pakai soal, kelengkapan stimulus, cakupan topik, kunci jawaban, pembahasan, serta kesetaraan tingkat kesulitannya.
        </span>
      </label>

      {(localError || state) && (
        <p className={styles.alert} data-tone="error" role="alert">
          <AlertCircle size={16} />
          <span>{localError || state}</span>
        </p>
      )}

      <div>
        <button className="button" disabled={pending}>
          <UploadCloud size={15} />
          {pending ? "Menerbitkan…" : "Terbitkan paket baru"}
        </button>
      </div>
      </fieldset>
    </form>
  );
}

export { createEmptyDraftItem };
