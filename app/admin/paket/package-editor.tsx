"use client";

import { QuestionImageField } from "./question-image-field";

import { useActionState, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Code2, PenSquare, Plus, Save, Trash2,
} from "lucide-react";
import { subjects } from "../jadwal/dates";
import styles from "../admin-tools.module.css";
import { updatePackage } from "./actions";
import { validatePackage } from "./schema";
import {
  draftToPackageObject, OPTION_LETTERS, QUESTION_COUNT, validateDraftItem, validateDraftPackage,
  type DraftItem, type PackageMeta, type QuestionType, type Subject,
} from "./spreadsheet";
import type { FullPackage } from "./package-viewer";

export function PackageEditor({
  pkg,
  usageCount,
  initialQuestion = 1,
}: {
  pkg: FullPackage;
  usageCount: { cycles: number; attempts: number };
  initialQuestion?: number;
}) {
  const [mode, setMode] = useState<"visual" | "json">("visual");
  const [meta, setMeta] = useState<PackageMeta>({
    id: pkg.id,
    title: pkg.title,
    subject: (subjects.includes(pkg.subject as Subject) ? pkg.subject : subjects[0]) as Subject,
    duration_minutes: pkg.duration_minutes,
  });
  const [items, setItems] = useState<DraftItem[]>(() =>
    pkg.items.map((it, idx) => ({
      number: idx + 1,
      type: it.type,
      topic: it.topic,
      stimulus: it.stimulus ?? "",
      imageId: it.imageId,
      prompt: it.prompt,
      options: [...it.options],
      key: [...it.key],
      explanation: it.explanation,
    })),
  );
  const [uploading, setUploading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => {
    const idx = Math.floor(initialQuestion) - 1;
    return idx >= 0 && idx < pkg.items.length ? idx : 0;
  });
  const [localError, setLocalError] = useState("");
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(
      {
        id: pkg.id,
        title: pkg.title,
        subject: pkg.subject,
        duration_minutes: pkg.duration_minutes,
        items: pkg.items.map((it) => ({
          number: it.number,
          type: it.type,
          topic: it.topic,
          ...(it.stimulus ? { stimulus: it.stimulus } : {}),
          imageId: it.imageId,
          prompt: it.prompt,
          options: it.options,
          key: it.key,
          explanation: it.explanation,
        })),
      },
      null,
      2,
    ),
  );

  const boundUpdate = updatePackage.bind(null, pkg.id);
  const [serverError, formAction, pending] = useActionState(boundUpdate, "");

  const itemStatus = useMemo(() => items.map((item) => validateDraftItem(item)), [items]);
  const completedCount = itemStatus.filter((err) => err === null).length;
  const visualCheck = useMemo(() => validateDraftPackage(meta, items), [meta, items]);
  const jsonCheck = useMemo(() => {
    if (mode !== "json") return null;
    const res = validatePackage(jsonText);
    if (typeof res === "string") return res;
    if (res.id !== pkg.id) return `ID paket harus tetap "${pkg.id}".`;
    return res;
  }, [mode, jsonText, pkg.id]);

  const currentItem = items[activeIndex];
  const currentError = itemStatus[activeIndex];

  function updateItem(patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === activeIndex ? { ...it, ...patch } : it)));
    setLocalError("");
  }

  function changeItemType(nextType: QuestionType) {
    if (nextType === currentItem.type) return;
    if (nextType === "category") {
      const opts = currentItem.options.length >= 2 ? currentItem.options.slice(0, 5) : ["", "", ""];
      updateItem({ type: "category", options: opts, key: opts.map(() => 0) });
    } else {
      const opts = currentItem.options.length >= 2 ? currentItem.options : ["", "", "", ""];
      updateItem({ type: nextType, options: opts, key: [0] });
    }
  }

  function updateOption(optIndex: number, value: string) {
    updateItem({ options: currentItem.options.map((o, i) => (i === optIndex ? value : o)) });
  }

  function addOption() {
    if (currentItem.options.length >= 10) return;
    const nextOptions = [...currentItem.options, ""];
    const nextKey = currentItem.type === "category" ? [...currentItem.key, 0] : currentItem.key;
    updateItem({ options: nextOptions, key: nextKey });
  }

  function removeOption(optIndex: number) {
    if (currentItem.options.length <= 2) return;
    const nextOptions = currentItem.options.filter((_, i) => i !== optIndex);
    let nextKey: number[];
    if (currentItem.type === "category") {
      nextKey = currentItem.key.filter((_, i) => i !== optIndex);
    } else {
      nextKey = currentItem.key
        .filter((k) => k !== optIndex)
        .map((k) => (k > optIndex ? k - 1 : k));
      if (!nextKey.length) nextKey = [0];
    }
    updateItem({ options: nextOptions, key: nextKey });
  }

  function toggleChoiceKey(optIndex: number) {
    if (currentItem.type === "single") {
      updateItem({ key: [optIndex] });
    } else if (currentItem.type === "multiple") {
      const exists = currentItem.key.includes(optIndex);
      const next = exists
        ? currentItem.key.filter((k) => k !== optIndex)
        : [...currentItem.key, optIndex].sort((a, b) => a - b);
      updateItem({ key: next });
    }
  }

  function setCategoryKey(optIndex: number, val: 0 | 1) {
    const next = currentItem.options.map((_, i) => (i === optIndex ? val : (currentItem.key[i] ?? 0)));
    updateItem({ key: next });
  }

  function switchMode(next: "visual" | "json") {
    if (next === mode) return;
    if (next === "json") {
      setJsonText(JSON.stringify(draftToPackageObject(meta, items), null, 2));
    } else {
      const parsed = validatePackage(jsonText);
      if (typeof parsed === "string") {
        setLocalError(`Perbaiki JSON terlebih dahulu sebelum kembali ke Form Visual: ${parsed}`);
        return;
      }
      if (parsed.id !== pkg.id) {
        setLocalError(`ID paket di JSON harus tetap "${pkg.id}".`);
        return;
      }
      setMeta({
        id: parsed.id,
        title: parsed.title,
        subject: parsed.subject,
        duration_minutes: parsed.duration_minutes,
      });
      setItems(
        parsed.items.map((it, idx) => ({
          number: idx + 1,
          type: it.type,
          topic: it.topic,
          stimulus: it.stimulus ?? "",
          imageId: it.imageId,
          prompt: it.prompt,
          options: [...it.options],
          key: [...it.key],
          explanation: it.explanation,
        })),
      );
    }
    setLocalError("");
    setMode(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (mode === "visual") {
      if (typeof visualCheck.result === "string") {
        event.preventDefault();
        setLocalError(visualCheck.result);
        const firstIncomplete = itemStatus.findIndex((e) => e !== null);
        if (firstIncomplete !== -1) setActiveIndex(firstIncomplete);
        return;
      }
    } else if (typeof jsonCheck === "string") {
      event.preventDefault();
      setLocalError(jsonCheck);
      return;
    }
    setLocalError("");
  }

  const payload = mode === "visual" ? visualCheck.raw : jsonText;

  return (
    <form action={formAction} onSubmit={handleSubmit} className="stack">
      <fieldset disabled={uploading || pending} style={{ display: "contents" }}>
      <input type="hidden" name="json" value={payload} />

      {(usageCount.cycles > 0 || usageCount.attempts > 0) && (
        <p className={styles.alert}>
          <AlertCircle size={16} />
          <span>
            Paket ini sudah digunakan di {usageCount.cycles} jadwal dan {usageCount.attempts} percobaan murid. Perubahan soal/kunci hanya berlaku untuk jadwal baru di masa depan; hasil murid dan jadwal aktif yang sudah berjalan tetap terjaga (snapshot).
          </span>
        </p>
      )}

      <div className={styles.headingRow}>
        <div className={styles.segmented} role="tablist" aria-label="Mode edit paket">
          <button type="button" role="tab" aria-selected={mode === "visual"} onClick={() => switchMode("visual")}>
            <PenSquare size={15} />
            Form Visual
          </button>
          <button type="button" role="tab" aria-selected={mode === "json"} onClick={() => switchMode("json")}>
            <Code2 size={15} />
            JSON
          </button>
        </div>
        <span className={`${styles.chip} ${completedCount === QUESTION_COUNT ? styles.chipGreen : styles.chipBlue}`}>
          {completedCount} / {QUESTION_COUNT} soal valid
        </span>
      </div>

      {mode === "visual" ? (
        <>
          <div className={styles.metaGrid}>
            <label className={styles.field}>
              Judul paket
              <input
                type="text"
                maxLength={120}
                required
                value={meta.title}
                onChange={(e) => setMeta((prev) => ({ ...prev, title: e.target.value }))}
              />
            </label>
            <label className={styles.field}>
              Mata pelajaran
              <select
                value={meta.subject}
                onChange={(e) => setMeta((prev) => ({ ...prev, subject: e.target.value as Subject }))}
              >
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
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
                onChange={(e) => setMeta((prev) => ({ ...prev, duration_minutes: Number(e.target.value) || 75 }))}
              />
            </label>
          </div>

          <div className={styles.builderNav}>
            <div className={styles.headingRow}>
              <strong style={{ fontSize: 13 }}>Pilih nomor soal untuk diedit</strong>
              <code className={styles.monoId}>ID tetap: {pkg.id}</code>
            </div>
            <div className={styles.qStrip} role="tablist" aria-label="Nomor soal">
              {items.map((it, i) => (
                <button
                  key={it.number}
                  type="button"
                  role="tab"
                  aria-selected={i === activeIndex}
                  data-complete={itemStatus[i] === null ? "true" : undefined}
                  className={styles.qPill}
                  onClick={() => setActiveIndex(i)}
                >
                  {it.number}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.qEditor}>
            <div className={styles.headingRow}>
              <div className={styles.actions}>
                <span className={styles.qBadge}>Soal #{currentItem.number}</span>
                {currentError === null ? (
                  <span className={`${styles.chip} ${styles.chipGreen}`}>
                    <CheckCircle2 size={12} /> Lengkap
                  </span>
                ) : (
                  <span className={styles.chip}>{currentError}</span>
                )}
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft size={14} /> Sebelumnya
                </button>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  disabled={activeIndex === QUESTION_COUNT - 1}
                  onClick={() => setActiveIndex((i) => Math.min(QUESTION_COUNT - 1, i + 1))}
                >
                  Berikutnya <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className={styles.columns}>
              <label className={styles.field}>
                Bentuk soal
                <select value={currentItem.type} onChange={(e) => changeItemType(e.target.value as QuestionType)}>
                  <option value="single">Pilihan Ganda (1 jawaban benar)</option>
                  <option value="multiple">PG Kompleks / MCMA (lebih dari 1 benar)</option>
                  <option value="category">PG Kompleks Kategori (Benar / Salah tiap pernyataan)</option>
                </select>
              </label>
              <label className={styles.field}>
                Topik / submateri
                <input
                  type="text"
                  maxLength={120}
                  value={currentItem.topic}
                  onChange={(e) => updateItem({ topic: e.target.value })}
                />
              </label>
            </div>

            <label className={styles.field}>
              Stimulus / bacaan / tabel (opsional)
              <textarea
                rows={3}
                value={currentItem.stimulus}
                onChange={(e) => updateItem({ stimulus: e.target.value })}
              />
            </label>

            <label className={styles.field}>
              Pertanyaan
              <textarea
                rows={3}
                value={currentItem.prompt}
                onChange={(e) => updateItem({ prompt: e.target.value })}
              />
            </label>

            <QuestionImageField key={activeIndex} item={currentItem} uploading={uploading}
              setUploading={setUploading} onChange={(imageId) => updateItem({ imageId })} />

            <div className="stack" style={{ gap: 8 }}>
              <div className={styles.headingRow}>
                <strong style={{ fontSize: 13 }}>
                  {currentItem.type === "category" ? "Pernyataan & kunci Benar/Salah" : "Pilihan jawaban & kunci"}
                </strong>
                {currentItem.options.length < 10 && (
                  <button type="button" className={styles.ghostBtn} onClick={addOption}>
                    <Plus size={13} /> Tambah opsi
                  </button>
                )}
              </div>

              <div className={styles.optionList}>
                {currentItem.options.map((opt, idx) => {
                  const isCorrectChoice = currentItem.type !== "category" && currentItem.key.includes(idx);
                  const catVal = (currentItem.key[idx] ?? 0) as 0 | 1;
                  return (
                    <div key={idx} className={styles.optionRow} data-key={isCorrectChoice ? "true" : undefined}>
                      {currentItem.type !== "category" ? (
                        <label className={styles.keyPicker} title="Tandai sebagai kunci jawaban">
                          <input
                            type={currentItem.type === "single" ? "radio" : "checkbox"}
                            name={`edit-key-${currentItem.number}`}
                            checked={isCorrectChoice}
                            onChange={() => toggleChoiceKey(idx)}
                          />
                          <span className={styles.optLetter}>{OPTION_LETTERS[idx] ?? idx + 1}</span>
                        </label>
                      ) : (
                        <span className={styles.optLetter}>{idx + 1}</span>
                      )}

                      <input
                        type="text"
                        className={styles.optInput}
                        value={opt}
                        onChange={(e) => updateOption(idx, e.target.value)}
                      />

                      {currentItem.type === "category" && (
                        <div className={styles.boolToggle} role="group" aria-label={`Kunci pernyataan ${idx + 1}`}>
                          <button type="button" data-active={catVal === 0 ? "true" : undefined} onClick={() => setCategoryKey(idx, 0)}>
                            Benar
                          </button>
                          <button type="button" data-active={catVal === 1 ? "true" : undefined} onClick={() => setCategoryKey(idx, 1)}>
                            Salah
                          </button>
                        </div>
                      )}

                      {currentItem.options.length > 2 && (
                        <button
                          type="button"
                          className={styles.fileRemove}
                          onClick={() => removeOption(idx)}
                          aria-label={`Hapus opsi ${idx + 1}`}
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
                rows={3}
                value={currentItem.explanation}
                onChange={(e) => updateItem({ explanation: e.target.value })}
              />
            </label>
          </div>
        </>
      ) : (
        <div className={styles.editorShell}>
          <div className={styles.editorBar}>
            <span>JSON Paket ({pkg.id})</span>
            <span className="muted">ID paket tidak boleh diubah</span>
          </div>
          <textarea
            rows={20}
            className={styles.codeArea}
            value={jsonText}
            onChange={(e) => { setJsonText(e.target.value); setLocalError(""); }}
            spellCheck={false}
          />
        </div>
      )}

      {(localError || serverError) && (
        <p className={styles.alert} data-tone="error" role="alert">
          <AlertCircle size={16} />
          <span>{localError || serverError}</span>
        </p>
      )}

      <div className={styles.actions}>
        <button type="submit" className="button" disabled={pending}>
          <Save size={15} />
          {pending ? "Menyimpan perubahan…" : "Simpan perubahan paket"}
        </button>
        <Link href={`/admin/paket?lihat=${encodeURIComponent(pkg.id)}`} className="button secondary">
          Batal
        </Link>
      </div>
      </fieldset>
    </form>
  );
}
