"use client";

import { useActionState, useRef, useState, type DragEvent, type FormEvent } from "react";
import {
  AlertCircle, CheckCircle2, Code2, FileJson, Trash2, UploadCloud, X,
} from "lucide-react";
import styles from "../admin-tools.module.css";
import { publishPackage } from "./actions";
import { MAX_IMPORT_BYTES, validatePackage } from "./schema";

type Mode = "file" | "paste";
type Preview =
  | { ok: true; title: string; subject: string; minutes: number; count: number }
  | { ok: false; message: string }
  | null;

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KiB`;
}

function inspectJson(raw: string): Preview {
  if (!raw.trim()) return null;
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES) {
    return { ok: false, message: "Ukuran JSON maksimal 512 KiB." };
  }
  const parsed = validatePackage(raw);
  if (typeof parsed === "string") return { ok: false, message: parsed };
  return {
    ok: true,
    title: parsed.title,
    subject: parsed.subject,
    minutes: parsed.duration_minutes,
    count: parsed.items.length,
  };
}

export function ImportForm() {
  const [state, action, pending] = useActionState(publishPackage, "");
  const [mode, setMode] = useState<Mode>("file");
  const [json, setJson] = useState("");
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const [preview, setPreview] = useState<Preview>(null);
  const [dragging, setDragging] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [localError, setLocalError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileObject(file: File | null) {
    setLocalError("");
    if (!file) {
      setSelectedFile(null);
      setPreview(null);
      return;
    }
    setSelectedFile({ name: file.name, size: file.size });
    if (file.size > MAX_IMPORT_BYTES) {
      setPreview({ ok: false, message: "Ukuran JSON maksimal 512 KiB." });
      return;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      setPreview(inspectJson(text));
    } catch {
      setPreview({ ok: false, message: "Berkas tidak bisa dibaca. Simpan berkas JSON dengan pengodean UTF-8." });
    }
  }

  function clearFile() {
    if (fileRef.current) fileRef.current.value = "";
    setSelectedFile(null);
    setPreview(null);
    setLocalError("");
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setLocalError("");
    setPreview(null);
    if (next === "paste") {
      if (fileRef.current) fileRef.current.value = "";
      setSelectedFile(null);
      if (json.trim()) setPreview(inspectJson(json));
    } else {
      setJson("");
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file || !fileRef.current) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileRef.current.files = transfer.files;
    void handleFileObject(file);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const file = new FormData(event.currentTarget).get("file");
    const size = file instanceof File ? file.size : 0;
    const hasFile = size > 0;
    const hasText = json.trim() !== "";
    const error =
      !hasFile && !hasText
        ? mode === "file"
          ? "Pilih berkas JSON terlebih dahulu sebelum menerbitkan."
          : "Tempel kode JSON paket soal terlebih dahulu."
        : hasFile && hasText
          ? "Pilih tepat satu sumber: berkas JSON atau teks JSON."
          : size > MAX_IMPORT_BYTES || new TextEncoder().encode(json).length > MAX_IMPORT_BYTES
            ? "Ukuran JSON maksimal 512 KiB."
            : "";
    setLocalError(error);
    if (error) event.preventDefault();
  }

  const pasteBytes = new TextEncoder().encode(json).length;

  return (
    <form action={action} onSubmit={handleSubmit} className="stack">
      <div className={styles.headingRow}>
        <div className={styles.segmented} role="tablist" aria-label="Sumber impor paket">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "file"}
            onClick={() => switchMode("file")}
          >
            <UploadCloud size={15} />
            Unggah berkas JSON
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "paste"}
            onClick={() => switchMode("paste")}
          >
            <Code2 size={15} />
            Tempel kode JSON
          </button>
        </div>
        <span className="muted" id="json-hint">UTF-8 · Maks. 512 KiB</span>
      </div>

      {mode === "file" ? (
        <div className="stack">
          <div
            className={styles.dropzone}
            data-drag={dragging}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            style={selectedFile ? { display: "none" } : undefined}
          >
            <input
              ref={fileRef}
              name="file"
              type="file"
              accept=".json,application/json"
              aria-label="Unggah berkas JSON paket soal"
              aria-describedby="json-hint"
              onChange={(event) => void handleFileObject(event.target.files?.[0] ?? null)}
            />
            <span className={styles.dropIcon} aria-hidden="true">
              <UploadCloud size={21} />
            </span>
            <p className={styles.dropTitle}>
              Tarik berkas <code>.json</code> ke sini atau <span>pilih dari perangkat</span>
            </p>
            <p className={styles.dropMeta}>
              Gunakan format templat resmi (30 soal lengkap dengan topik, kunci, dan pembahasan).
            </p>
          </div>

          {selectedFile && (
            <div className={styles.fileCard} data-valid={preview ? String(preview.ok) : undefined}>
              <span className={styles.fileIcon} aria-hidden="true">
                <FileJson size={18} />
              </span>
              <div className={styles.fileInfo}>
                <strong>{selectedFile.name}</strong>
                <span>
                  {formatBytes(selectedFile.size)}
                  {preview?.ok && ` · ${preview.title} (${preview.subject}, ${preview.count} soal, ${preview.minutes} menit)`}
                </span>
              </div>
              <button
                type="button"
                className={styles.fileRemove}
                onClick={clearFile}
                aria-label="Hapus berkas terpilih"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {preview && !preview.ok && (
            <p className={styles.previewPill} data-tone="warn" role="status">
              <AlertCircle size={15} />
              {preview.message}
            </p>
          )}
          {preview?.ok && (
            <p className={styles.previewPill} data-tone="ok" role="status">
              <CheckCircle2 size={15} />
              Struktur valid dan siap diterbitkan: <strong>{preview.title}</strong> ({preview.count} soal · {preview.minutes} menit).
            </p>
          )}
        </div>
      ) : (
        <div className="stack">
          <div className={styles.editorShell}>
            <div className={styles.editorBar}>
              <span>Kode JSON paket ({formatBytes(pasteBytes)} / 512 KiB)</span>
              <div className={styles.editorBarActions}>
                {json && (
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={() => { setJson(""); setPreview(null); setLocalError(""); }}
                  >
                    <Trash2 size={13} />
                    Bersihkan
                  </button>
                )}
              </div>
            </div>
            <textarea
              name="json"
              className={styles.codeArea}
              rows={10}
              spellCheck={false}
              aria-label="Tempel kode JSON paket soal"
              aria-describedby="json-hint"
              placeholder='{\n  "id": "matematika-smp-03",\n  "title": "Matematika — Paket 03",\n  ...\n}'
              value={json}
              onChange={(event) => {
                const next = event.target.value;
                setJson(next);
                setLocalError("");
                setPreview(inspectJson(next));
              }}
            />
          </div>
          {preview && (
            <p className={styles.previewPill} data-tone={preview.ok ? "ok" : "warn"} role="status">
              {preview.ok ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              {preview.ok
                ? <>Struktur valid: <strong>{preview.title}</strong> ({preview.subject} · {preview.count} soal · {preview.minutes} menit).</>
                : preview.message}
            </p>
          )}
        </div>
      )}

      <label className={styles.checkCard}>
        <input
          name="reviewed"
          type="checkbox"
          required
          checked={reviewed}
          onChange={(event) => setReviewed(event.target.checked)}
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
    </form>
  );
}
