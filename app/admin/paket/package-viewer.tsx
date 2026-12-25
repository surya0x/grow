"use client";

import { QuestionImage } from "@/components/question-image";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive, ArchiveRestore, BookOpen, CheckCircle2, Eye, EyeOff, Layers, PencilLine, Search, Trash2,
} from "lucide-react";
import { QuestionText } from "@/app/murid/tryout/question-text";
import { classifyCompetency, FORMATS, type QuestionFormat } from "@/lib/results";
import styles from "../admin-tools.module.css";
import { deletePackage, togglePackagePublished } from "./actions";
import { OPTION_LETTERS, TYPE_LABELS, type DraftItem } from "./spreadsheet";

export type FullPackage = {
  id: string;
  title: string;
  subject: string;
  duration_minutes: number;
  question_count: number;
  published: boolean;
  items: DraftItem[];
};

export function DeletePackageButton({ id, title, canDelete }: { id: string; title: string; canDelete: boolean }) {
  const [confirming, setConfirming] = useState(false);

  if (!canDelete) return null;
  if (!confirming) {
    return (
      <button
        type="button"
        className="button secondary"
        onClick={() => setConfirming(true)}
        aria-label={`Hapus paket ${title}`}
      >
        <Trash2 size={14} />
        Hapus
      </button>
    );
  }
  return (
    <form action={deletePackage} className={styles.actions} style={{ display: "inline-flex" }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={`button ${styles.dangerBtn}`}>
        <Trash2 size={14} />
        Ya, hapus
      </button>
      <button type="button" className="button secondary" onClick={() => setConfirming(false)}>
        Batal
      </button>
    </form>
  );
}

export function PackageViewer({
  pkg,
  usageCount,
}: {
  pkg: FullPackage;
  usageCount: { cycles: number; attempts: number };
}) {
  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("semua");
  const [typeFilter, setTypeFilter] = useState<"semua" | QuestionFormat>("semua");
  const [showAnswers, setShowAnswers] = useState(true);

  const enriched = useMemo(() => {
    return pkg.items.map((item) => ({
      ...item,
      spec: classifyCompetency(item.topic, pkg.subject),
    }));
  }, [pkg.items, pkg.subject]);

  const domainCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of enriched) {
      map.set(it.spec.domain, (map.get(it.spec.domain) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [enriched]);

  const formatCounts = useMemo(() => {
    const counts: Record<QuestionFormat, number> = { single: 0, multiple: 0, category: 0 };
    for (const it of enriched) counts[it.type]++;
    return counts;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((it) => {
      if (domainFilter !== "semua" && it.spec.domain !== domainFilter) return false;
      if (typeFilter !== "semua" && it.type !== typeFilter) return false;
      if (!q) return true;
      return (
        String(it.number) === q ||
        it.topic.toLowerCase().includes(q) ||
        it.spec.domain.toLowerCase().includes(q) ||
        it.spec.subelement.toLowerCase().includes(q) ||
        it.prompt.toLowerCase().includes(q) ||
        (it.stimulus?.toLowerCase().includes(q) ?? false) ||
        it.options.some((o) => o.toLowerCase().includes(q))
      );
    });
  }, [enriched, domainFilter, typeFilter, query]);

  const canDelete = usageCount.cycles === 0 && usageCount.attempts === 0;

  return (
    <div className="stack">
      {/* Package summary & management bar */}
      <section className="card stack" aria-label="Ringkasan paket soal">
        <div className={styles.headingRow}>
          <div className={styles.actions}>
            <span className={`${styles.chip} ${styles.chipBlue}`}>{pkg.subject}</span>
            <span className={`${styles.chip} ${pkg.published ? styles.chipGreen : styles.chipAmber}`}>
              {pkg.published ? "Aktif / Terbit" : "Diarsipkan"}
            </span>
            <code className={styles.monoId}>{pkg.id}</code>
          </div>
          <div className={styles.actions}>
            <Link href={`/admin/paket?edit=${encodeURIComponent(pkg.id)}`} className="button">
              <PencilLine size={15} />
              Edit paket
            </Link>
            <form action={togglePackagePublished} style={{ display: "inline-flex" }}>
              <input type="hidden" name="id" value={pkg.id} />
              <input type="hidden" name="published" value={pkg.published ? "false" : "true"} />
              <button type="submit" className="button secondary">
                {pkg.published ? <Archive size={15} /> : <ArchiveRestore size={15} />}
                {pkg.published ? "Arsipkan" : "Aktifkan lagi"}
              </button>
            </form>
            <DeletePackageButton id={pkg.id} title={pkg.title} canDelete={canDelete} />
          </div>
        </div>

        <dl className={styles.counts}>
          <div><dt>Total soal</dt><dd>{pkg.items.length}</dd></div>
          <div><dt>Pilihan Ganda</dt><dd>{formatCounts.single}</dd></div>
          <div><dt>PG Kompleks</dt><dd>{formatCounts.multiple}</dd></div>
          <div><dt>PG Kategori</dt><dd>{formatCounts.category}</dd></div>
        </dl>

        <div className={styles.actions}>
          {domainCounts.map(([domain, count]) => (
            <span key={domain} className={styles.chip}>
              <Layers size={12} />
              {domain}: <strong>{count} soal</strong>
            </span>
          ))}
        </div>

        {!canDelete && (
          <p className="muted" style={{ fontSize: 12.5 }}>
            Paket ini dipakai pada {usageCount.cycles} jadwal dan {usageCount.attempts} percobaan murid sehingga tidak bisa dihapus permanen (gunakan <strong>Arsipkan</strong> bila tidak ingin muncul pada jadwal baru).
          </p>
        )}
      </section>

      {/* Filter & Jump controls */}
      <section className="card stack" aria-label="Filter dan navigasi soal">
        <div className={styles.viewerFilters}>
          <label className={styles.field}>
            Cari soal / topik
            <span className={styles.searchBox}>
              <Search size={15} />
              <input
                type="search"
                placeholder="Nomor, topik, atau kata kunci..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </span>
          </label>
          <label className={styles.field}>
            Elemen materi
            <select value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
              <option value="semua">Semua elemen ({pkg.items.length})</option>
              {domainCounts.map(([domain, count]) => (
                <option key={domain} value={domain}>{domain} ({count})</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Bentuk soal
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as "semua" | QuestionFormat)}>
              <option value="semua">Semua bentuk</option>
              <option value="single">{FORMATS.single} ({formatCounts.single})</option>
              <option value="multiple">{FORMATS.multiple} ({formatCounts.multiple})</option>
              <option value="category">{FORMATS.category} ({formatCounts.category})</option>
            </select>
          </label>
        </div>

        <div className={styles.headingRow}>
          <span className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>
            Menampilkan {filtered.length} dari {pkg.items.length} soal
          </span>
          <button
            type="button"
            className="button secondary"
            onClick={() => setShowAnswers((prev) => !prev)}
          >
            {showAnswers ? <EyeOff size={15} /> : <Eye size={15} />}
            {showAnswers ? "Sembunyikan kunci & pembahasan" : "Tampilkan kunci & pembahasan"}
          </button>
        </div>

        <div className={styles.qStrip} aria-label="Lompat cepat ke nomor soal">
          {enriched.map((it) => {
            const visible = filtered.some((f) => f.number === it.number);
            return (
              <a
                key={it.number}
                href={`#soal-${it.number}`}
                className={styles.qPill}
                data-complete={visible ? "true" : undefined}
                style={visible ? undefined : { opacity: 0.42, pointerEvents: "none" }}
                title={`Soal #${it.number} — ${it.topic}`}
              >
                {it.number}
              </a>
            );
          })}
        </div>
      </section>

      {/* Full Question Cards */}
      {filtered.length === 0 ? (
        <section className="card empty-log">
          <BookOpen size={28} />
          <strong>Tidak ada soal yang cocok dengan filter</strong>
          <p>Ubah kata kunci pencarian atau pilih elemen materi lainnya.</p>
        </section>
      ) : (
        <div className="stack">
          {filtered.map((item) => (
            <article key={item.number} id={`soal-${item.number}`} className={`card stack ${styles.questionCard}`}>
              <header className={styles.headingRow}>
                <div className={styles.actions}>
                  <span className={styles.qBadge}>Soal #{item.number}</span>
                  <span className={`${styles.chip} ${styles.chipBlue}`}>{TYPE_LABELS[item.type]}</span>
                  <span className={styles.chip}>{item.spec.domain} · {item.spec.subelement}</span>
                </div>
                <div className={styles.actions}>
                  <span className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>{item.topic}</span>
                  <Link
                    href={`/admin/paket?edit=${encodeURIComponent(pkg.id)}&soal=${item.number}`}
                    className={styles.ghostBtn}
                    title={`Edit soal #${item.number}`}
                  >
                    <PencilLine size={13} />
                    Edit
                  </Link>
                </div>
              </header>

              {item.stimulus && (
                <div className={styles.qStimulus}>
                  <strong>Stimulus / Bacaan</strong>
                  <QuestionText text={item.stimulus} />
                </div>
              )}

              <div className={styles.qPrompt}>
                <QuestionText text={item.prompt} />
                <QuestionImage item={item} />
              </div>

              <ul className={styles.qOptions} aria-label={`Opsi soal ${item.number}`}>
                {item.options.map((opt, idx) => {
                  if (item.type === "category") {
                    const isTrue = item.key[idx] === 0;
                    return (
                      <li
                        key={idx}
                        className={styles.qOptRow}
                        data-state={showAnswers ? (isTrue ? "correct" : "wrong") : undefined}
                      >
                        <span className={styles.optLetter}>{idx + 1}</span>
                        <span className={styles.qOptText}><QuestionText text={opt} /></span>
                        {showAnswers && (
                          <span className={styles.qOptMeta}>
                            <span className={`${styles.chip} ${isTrue ? styles.chipGreen : styles.chipRose}`}>
                              {isTrue ? "Benar" : "Salah"}
                            </span>
                          </span>
                        )}
                      </li>
                    );
                  }
                  const isKey = item.key.includes(idx);
                  return (
                    <li
                      key={idx}
                      className={styles.qOptRow}
                      data-state={showAnswers && isKey ? "correct" : undefined}
                    >
                      <span
                        className={styles.optLetter}
                        style={showAnswers && isKey ? { background: "var(--leaf-bright)" } : undefined}
                      >
                        {OPTION_LETTERS[idx] ?? idx + 1}
                      </span>
                      <span className={styles.qOptText}><QuestionText text={opt} /></span>
                      {showAnswers && isKey && (
                        <span className={styles.qOptMeta}>
                          <span className={`${styles.chip} ${styles.chipGreen}`}>
                            <CheckCircle2 size={12} />
                            Kunci
                          </span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              {showAnswers && (
                <div className={styles.qExplanation}>
                  <strong>Pembahasan</strong>
                  <QuestionText text={item.explanation} />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
