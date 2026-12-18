"use client";

import { useActionState, useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import {
  AlertCircle, ArrowRight, CheckCircle2, Code2, Download, FileSpreadsheet,
  PenSquare, UploadCloud, X,
} from "lucide-react";
import { subjects } from "../jadwal/dates";
import styles from "../admin-tools.module.css";
import { publishPackage } from "./actions";
import { ImportForm } from "./import-form";
import { TemplateGuide } from "./template-guide";
import {
  TEMPLATE_HEADERS, buildCsvTemplate, buildTemplateRows, createEmptyDraftItems,
  parseCsv, parseSpreadsheetRows, slugifyPackageId, validateDraftPackage,
  type DraftItem, type PackageBlueprint, type PackageMeta, type Subject,
} from "./spreadsheet";
import { VisualBuilder } from "./visual-builder";

type StudioTab = "excel" | "visual" | "json";
const DRAFT_KEY = "grow_admin_package_draft_v1";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KiB`;
}

export function PackageStudio({
  blueprints,
  jsonTemplate,
  clearDraft,
}: {
  blueprints: PackageBlueprint[];
  jsonTemplate: string;
  clearDraft?: boolean;
}) {
  const [tab, setTab] = useState<StudioTab>("excel");

  // Shared metadata & visual draft
  const [meta, setMeta] = useState<PackageMeta>({
    id: "",
    title: "",
    subject: subjects[0],
    duration_minutes: 75,
  });
  const [idEdited, setIdEdited] = useState(false);
  const [visualItems, setVisualItems] = useState<DraftItem[]>(() => createEmptyDraftItems());
  const [savedNote, setSavedNote] = useState("");
  const [hydrated, setHydrated] = useState(false);

  // Excel/CSV tab state
  const [excelState, excelAction, excelPending] = useActionState(publishPackage, "");
  const [templateBpId, setTemplateBpId] = useState("");
  const [downloadingXlsx, setDownloadingXlsx] = useState(false);
  const [excelFile, setExcelFile] = useState<{ name: string; size: number } | null>(null);
  const [excelItems, setExcelItems] = useState<DraftItem[]>([]);
  const [excelRowErrors, setExcelRowErrors] = useState<string[]>([]);
  const [excelDragging, setExcelDragging] = useState(false);
  const [excelReviewed, setExcelReviewed] = useState(false);
  const [excelLocalError, setExcelLocalError] = useState("");
  const excelInputRef = useRef<HTMLInputElement>(null);

  // Load / clear saved visual draft on mount
  useEffect(() => {
    try {
      if (clearDraft) {
        window.localStorage.removeItem(DRAFT_KEY);
      } else {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { meta?: PackageMeta; items?: DraftItem[]; idEdited?: boolean };
          if (parsed.meta) setMeta(parsed.meta);
          if (typeof parsed.idEdited === "boolean") setIdEdited(parsed.idEdited);
          if (Array.isArray(parsed.items) && parsed.items.length === 30) {
            setVisualItems(parsed.items);
            setSavedNote("Draf dipulihkan dari browser");
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, [clearDraft]);

  // Autosave visual draft
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ meta, items: visualItems, idEdited }));
        setSavedNote("Draf tersimpan otomatis");
      } catch {
        // Ignore quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [hydrated, meta, visualItems, idEdited]);

  function updateMeta(patch: Partial<PackageMeta>, manualId = false) {
    setMeta((prev) => {
      const next = { ...prev, ...patch };
      if (manualId) {
        setIdEdited(true);
      } else if (patch.title !== undefined && !idEdited) {
        next.id = slugifyPackageId(patch.title);
      }
      return next;
    });
    setExcelLocalError("");
  }

  function applyBlueprintToVisual(blueprintId: string) {
    const bp = blueprints.find((b) => b.id === blueprintId);
    if (!bp) return;
    setVisualItems((prev) =>
      bp.slots.map((slot, i) => ({
        ...(prev[i] ?? createEmptyDraftItems(bp)[i]),
        number: i + 1,
        type: slot.type,
        topic: slot.topic,
        key: slot.type === "category"
          ? (prev[i]?.options ?? ["", "", ""]).map((_, k) => (prev[i]?.key[k] === 1 ? 1 : 0))
          : slot.type === "single"
            ? [0]
            : [0, 1],
      })),
    );
    updateMeta({ subject: bp.subject as Subject, duration_minutes: bp.duration_minutes });
  }

  function resetVisualDraft() {
    setVisualItems(createEmptyDraftItems());
    setMeta({ id: "", title: "", subject: subjects[0], duration_minutes: 75 });
    setIdEdited(false);
    setSavedNote("Draf dikosongkan");
    try { window.localStorage.removeItem(DRAFT_KEY); } catch {}
  }

  async function downloadExcelTemplate() {
    setDownloadingXlsx(true);
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const bp = blueprints.find((b) => b.id === templateBpId);
      const rows = buildTemplateRows(bp);
      const headerRow = TEMPLATE_HEADERS.map((h) => ({
        value: h,
        fontWeight: "bold" as const,
        backgroundColor: "#EDF2FF",
        color: "#1B3280",
      }));
      const dataRows = rows.map((r) => [
        { value: r.nomor, type: Number },
        { value: r.bentuk, type: String },
        { value: r.topik, type: String },
        { value: r.stimulus, type: String },
        { value: r.pertanyaan, type: String },
        { value: r.opsi_a, type: String },
        { value: r.opsi_b, type: String },
        { value: r.opsi_c, type: String },
        { value: r.opsi_d, type: String },
        { value: r.opsi_e, type: String },
        { value: r.kunci, type: String },
        { value: r.pembahasan, type: String },
      ]);
      const guideRows = [
        [{ value: "Panduan Pengisian Paket Soal Grow TKA", fontWeight: "bold" as const }],
        [{ value: "1. Isi tepat 30 baris soal (nomor 1 sampai 30) pada sheet Soal. Jangan hapus baris judul kolom di baris pertama." }],
        [{ value: "2. Kolom bentuk diisi: Pilihan Ganda, PG Kompleks, atau Kategori (ketiganya harus ada dalam satu paket)." }],
        [{ value: "3. Kolom opsi_a sampai opsi_e: isi minimal 2 opsi (kosongkan kolom opsi yang tidak dipakai)." }],
        [{ value: "4. Kolom kunci — Pilihan Ganda: huruf tunggal (misal A). PG Kompleks: pisahkan koma (misal A, C). Kategori: Benar/Salah sesuai urutan pernyataan (misal Benar, Salah, Benar)." }],
        [{ value: "5. Kolom stimulus bersifat opsional (kosongkan jika soal tidak memerlukan bacaan/tabel). Kolom pembahasan wajib diisi." }],
      ];
      const fileSlug = bp ? `templat-pasangan-${bp.id}.xlsx` : "templat-paket-soal-grow.xlsx";
      await writeXlsxFile([
        {
          sheet: "Soal",
          data: [headerRow, ...dataRows],
          columns: [
            { width: 8 }, { width: 16 }, { width: 26 }, { width: 30 }, { width: 42 },
            { width: 22 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 18 },
            { width: 20 }, { width: 38 },
          ],
        },
        {
          sheet: "Panduan",
          data: guideRows,
          columns: [{ width: 105 }],
        },
      ]).toFile(fileSlug);
    } finally {
      setDownloadingXlsx(false);
    }
  }

  function downloadCsvTemplate() {
    const bp = blueprints.find((b) => b.id === templateBpId);
    const csv = buildCsvTemplate(bp);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = bp ? `templat-pasangan-${bp.id}.csv` : "templat-paket-soal-grow.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function processSpreadsheetFile(file: File | null) {
    setExcelLocalError("");
    if (!file) {
      setExcelFile(null);
      setExcelItems([]);
      setExcelRowErrors([]);
      return;
    }
    setExcelFile({ name: file.name, size: file.size });
    const lower = file.name.toLowerCase();
    try {
      let rows: unknown[][];
      if (lower.endsWith(".xlsx")) {
        const { readSheet } = await import("read-excel-file/browser");
        rows = await readSheet(file);
      } else if (lower.endsWith(".csv") || file.type.includes("csv") || file.type === "text/plain") {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        rows = parseCsv(text);
      } else {
        setExcelItems([]);
        setExcelRowErrors(["Format berkas tidak didukung. Gunakan file Excel (.xlsx) atau CSV (.csv)."]);
        return;
      }
      const parsed = parseSpreadsheetRows(rows);
      setExcelItems(parsed.items);
      setExcelRowErrors(parsed.errors);
      if (!meta.title.trim()) {
        const guessed = file.name.replace(/\.(xlsx|csv)$/i, "").replace(/[-_]+/g, " ").trim();
        if (guessed) updateMeta({ title: guessed });
      }
    } catch {
      setExcelItems([]);
      setExcelRowErrors(["Berkas tidak dapat dibaca. Pastikan file .xlsx tidak rusak atau simpan CSV dengan pengodean UTF-8."]);
    }
  }

  function clearExcelFile() {
    if (excelInputRef.current) excelInputRef.current.value = "";
    setExcelFile(null);
    setExcelItems([]);
    setExcelRowErrors([]);
    setExcelLocalError("");
  }

  function handleExcelDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setExcelDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void processSpreadsheetFile(file);
  }

  function openExcelInVisual() {
    if (!excelItems.length) return;
    const padded = Array.from({ length: 30 }, (_, i) => excelItems[i] ?? createEmptyDraftItems()[i]);
    setVisualItems(padded.map((it, i) => ({ ...it, number: i + 1 })));
    setSavedNote("Dimuat dari berkas spreadsheet");
    setTab("visual");
  }

  const excelCheck = excelItems.length === 30 ? validateDraftPackage(meta, excelItems) : null;
  const excelReady = excelRowErrors.length === 0 && excelCheck !== null && typeof excelCheck.result !== "string";

  function handleExcelSubmit(event: FormEvent<HTMLFormElement>) {
    if (!excelFile) {
      event.preventDefault();
      setExcelLocalError("Unggah berkas Excel (.xlsx) atau CSV terlebih dahulu.");
      return;
    }
    if (excelRowErrors.length > 0) {
      event.preventDefault();
      setExcelLocalError("Perbaiki kesalahan pada berkas spreadsheet atau klik 'Tinjau & edit di Form Visual'.");
      return;
    }
    if (!excelCheck || typeof excelCheck.result === "string") {
      event.preventDefault();
      setExcelLocalError(typeof excelCheck?.result === "string" ? excelCheck.result : "Lengkapi info paket dan 30 soal.");
      return;
    }
    setExcelLocalError("");
  }

  return (
    <div className="stack">
      <div className={styles.headingRow}>
        <div className={styles.segmented} role="tablist" aria-label="Cara membuat paket soal">
          <button type="button" role="tab" aria-selected={tab === "excel"} onClick={() => setTab("excel")}>
            <FileSpreadsheet size={15} />
            Excel / CSV
          </button>
          <button type="button" role="tab" aria-selected={tab === "visual"} onClick={() => setTab("visual")}>
            <PenSquare size={15} />
            Form Visual
          </button>
          <button type="button" role="tab" aria-selected={tab === "json"} onClick={() => setTab("json")}>
            <Code2 size={15} />
            JSON (Lanjutan)
          </button>
        </div>
        <span className={styles.chip}>30 soal · 3 bentuk</span>
      </div>

      {tab === "excel" && (
        <form action={excelAction} onSubmit={handleExcelSubmit} className="stack">
          <input type="hidden" name="json" value={excelCheck?.raw ?? ""} />

          {/* Step 1: Download template */}
          <div className={styles.templateBox}>
            <div className={styles.headingRow}>
              <div>
                <strong>1. Unduh templat siap pakai</strong>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                  Buka di Microsoft Excel atau Google Sheets. Tulis kunci dengan huruf <code>A</code>, <code>A, C</code>, atau <code>Benar, Salah</code> — tanpa kode teknis.
                </p>
              </div>
            </div>

            <div className={styles.inline}>
              {blueprints.length > 0 && (
                <label className={styles.field} style={{ flex: "1 1 16rem" }}>
                  Ikuti pemetaan paket acuan (opsional)
                  <select
                    value={templateBpId}
                    onChange={(e) => {
                      setTemplateBpId(e.target.value);
                      const bp = blueprints.find((b) => b.id === e.target.value);
                      if (bp) updateMeta({ subject: bp.subject as Subject, duration_minutes: bp.duration_minutes });
                    }}
                  >
                    <option value="">Templat standar (dengan contoh pengisian)</option>
                    {blueprints.map((bp) => (
                      <option key={bp.id} value={bp.id}>
                        Ikuti topik &amp; bentuk: {bp.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className={styles.actions}>
                <button
                  type="button"
                  className="button secondary"
                  disabled={downloadingXlsx}
                  onClick={() => void downloadExcelTemplate()}
                >
                  <Download size={14} />
                  {downloadingXlsx ? "Menyiapkan…" : "Unduh Excel (.xlsx)"}
                </button>
                <button type="button" className="button secondary" onClick={downloadCsvTemplate}>
                  <Download size={14} />
                  Unduh CSV
                </button>
              </div>
            </div>

            <div className={styles.metaRow}>
              <span className={styles.chip}>Pilihan Ganda → <strong>A</strong></span>
              <span className={styles.chip}>PG Kompleks → <strong>A, C</strong></span>
              <span className={styles.chip}>Kategori → <strong>Benar, Salah, Benar</strong></span>
            </div>
          </div>

          {/* Step 2: Package info */}
          <div className="stack" style={{ gap: 10 }}>
            <strong style={{ fontSize: 13.5 }}>2. Lengkapi info paket &amp; unggah berkas</strong>
            <div className={styles.metaGrid}>
              <label className={styles.field}>
                Judul paket
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="Contoh: Matematika — Paket 03"
                  value={meta.title}
                  onChange={(e) => updateMeta({ title: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Mata pelajaran
                <select
                  value={meta.subject}
                  onChange={(e) => updateMeta({ subject: e.target.value as Subject })}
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
                  onChange={(e) => updateMeta({ duration_minutes: Math.max(1, Math.min(180, Number(e.target.value) || 75)) })}
                />
              </label>
            </div>
            <label className={styles.field} style={{ maxWidth: 360 }}>
              ID paket {!idEdited && <span className="muted" style={{ fontWeight: 450 }}>(otomatis dari judul)</span>}
              <input
                type="text"
                required
                maxLength={80}
                placeholder="matematika-paket-03"
                value={meta.id}
                onChange={(e) => updateMeta({ id: e.target.value }, true)}
              />
            </label>
          </div>

          {/* Step 2b: Dropzone */}
          {!excelFile ? (
            <div
              className={styles.dropzone}
              data-drag={excelDragging}
              onDragOver={(e) => { e.preventDefault(); setExcelDragging(true); }}
              onDragLeave={() => setExcelDragging(false)}
              onDrop={handleExcelDrop}
            >
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                aria-label="Unggah berkas Excel atau CSV paket soal"
                onChange={(e) => void processSpreadsheetFile(e.target.files?.[0] ?? null)}
              />
              <span className={styles.dropIcon} aria-hidden="true">
                <FileSpreadsheet size={21} />
              </span>
              <p className={styles.dropTitle}>
                Tarik berkas <code>.xlsx</code> atau <code>.csv</code> ke sini, atau <span>pilih dari perangkat</span>
              </p>
              <p className={styles.dropMeta}>
                Mendukung Microsoft Excel (.xlsx) dan Google Sheets / CSV (.csv) berisi 30 soal.
              </p>
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              <div className={styles.fileCard} data-valid={excelReady ? "true" : "false"}>
                <span className={styles.fileIcon} aria-hidden="true">
                  <FileSpreadsheet size={18} />
                </span>
                <div className={styles.fileInfo}>
                  <strong>{excelFile.name}</strong>
                  <span>
                    {formatBytes(excelFile.size)} · {excelItems.length} baris soal terbaca
                  </span>
                </div>
                {excelItems.length > 0 && (
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={openExcelInVisual}
                  >
                    Tinjau di Form Visual
                    <ArrowRight size={13} />
                  </button>
                )}
                <button
                  type="button"
                  className={styles.fileRemove}
                  onClick={clearExcelFile}
                  aria-label="Hapus berkas terpilih"
                >
                  <X size={16} />
                </button>
              </div>

              {excelReady ? (
                <p className={styles.previewPill} data-tone="ok" role="status">
                  <CheckCircle2 size={15} />
                  <span>
                    Siap diterbitkan: <strong>{meta.title}</strong> ({meta.subject} · 30 soal · {meta.duration_minutes} menit).
                  </span>
                </p>
              ) : (
                <div className={styles.errorList} role="status">
                  <div className={styles.actions} style={{ fontWeight: 650, marginBottom: 4 }}>
                    <AlertCircle size={15} />
                    <span>Perlu diperbaiki sebelum terbit:</span>
                  </div>
                  <ul>
                    {(excelRowErrors.length > 0
                      ? excelRowErrors.slice(0, 6)
                      : [typeof excelCheck?.result === "string" ? excelCheck.result : "Lengkapi info paket di atas."]
                    ).map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                  {excelRowErrors.length > 6 && (
                    <p style={{ fontSize: 12, marginTop: 4 }}>…dan {excelRowErrors.length - 6} catatan lainnya.</p>
                  )}
                  {excelItems.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <button type="button" className={styles.ghostBtn} onClick={openExcelInVisual}>
                        Perbaiki langsung di Form Visual
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <label className={styles.checkCard}>
            <input
              name="reviewed"
              type="checkbox"
              required
              checked={excelReviewed}
              onChange={(e) => setExcelReviewed(e.target.checked)}
            />
            <span>
              Saya telah meninjau keaslian dan hak pakai soal, kelengkapan stimulus, cakupan topik, kunci jawaban, pembahasan, serta kesetaraan tingkat kesulitannya.
            </span>
          </label>

          {(excelLocalError || excelState) && (
            <p className={styles.alert} data-tone="error" role="alert">
              <AlertCircle size={16} />
              <span>{excelLocalError || excelState}</span>
            </p>
          )}

          <div>
            <button className="button" disabled={excelPending}>
              <UploadCloud size={15} />
              {excelPending ? "Menerbitkan…" : "Terbitkan paket baru"}
            </button>
          </div>
        </form>
      )}

      {tab === "visual" && (
        <VisualBuilder
          meta={meta}
          idEdited={idEdited}
          items={visualItems}
          blueprints={blueprints}
          savedNote={savedNote}
          onMetaChange={updateMeta}
          onItemsChange={setVisualItems}
          onApplyBlueprint={applyBlueprintToVisual}
          onResetDraft={resetVisualDraft}
        />
      )}

      {tab === "json" && (
        <div className="stack">
          <TemplateGuide template={jsonTemplate} />
          <ImportForm />
        </div>
      )}
    </div>
  );
}
