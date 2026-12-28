"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle, CheckCircle2, ChevronDown, Clock3, FileText, Lock, Search, UserCheck, Users,
} from "lucide-react";
import { FORMATS } from "@/lib/results";
import styles from "../admin-tools.module.css";
import { saveCycle } from "./actions";
import type { Student } from "@/lib/students";
import { subjects } from "./dates";

/** `learner` marks a learner without a tryout account; then `id` is the learner's. */
export type Participant = Pick<Student, "id" | "name" | "selected" | "awal" | "akhir"> & { detail: string; learner?: boolean };

export type PackagePreview = {
  id: string;
  title: string;
  subject: string;
  minutes: number;
  published: boolean;
  slots: { number: number; type: keyof typeof FORMATS; topic: string }[];
};

type Details = {
  name: string; month: string;
  awalPackage: string; akhirPackage: string;
  awalOpen: string; awalClose: string; akhirOpen: string; akhirClose: string;
};

function Coverage({ label, pkg }: { label: string; pkg?: PackagePreview }) {
  if (!pkg) return <p className="muted">Pilih paket {label.toLowerCase()} untuk melihat cakupannya.</p>;
  const topics = new Map<string, number>();
  const formats = { single: 0, multiple: 0, category: 0 };
  for (const slot of pkg.slots) {
    topics.set(slot.topic, (topics.get(slot.topic) ?? 0) + 1);
    formats[slot.type]++;
  }
  return (
    <div className={styles.coverage}>
      <p><strong>{pkg.title}</strong></p>
      <div className={styles.metaRow}>
        <span>{pkg.subject}</span>
        <span><FileText size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{pkg.slots.length} soal</span>
        <span><Clock3 size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{pkg.minutes} menit</span>
      </div>
      <ul aria-label={`Bentuk soal ${label}`} className={styles.coverageList}>
        {Object.entries(FORMATS).map(([type, title]) => (
          <li key={type}>
            <span className="muted">{title}</span>
            <strong>{formats[type as keyof typeof FORMATS]}</strong>
          </li>
        ))}
      </ul>
      <details className={styles.accordion}>
        <summary>
          <span>Jumlah soal per topik ({topics.size})</span>
          <ChevronDown size={15} className={styles.accordionChevron} />
        </summary>
        <div className={styles.accordionBody}>
          <ul className={styles.coverageList}>
            {Array.from(topics, ([topic, count]) => (
              <li key={topic}><span>{topic}</span><strong>{count}</strong></li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}

const phases = [
  { label: "Awal", tag: "Fase 1", pack: "awalPackage", open: "awalOpen", close: "awalClose" },
  { label: "Akhir", tag: "Fase 2", pack: "akhirPackage", open: "akhirOpen", close: "akhirClose" },
] as const;

export function CycleEditor({ id, initial, locked, packages, students }: {
  id: string | null; initial: Details; locked: boolean; packages: PackagePreview[]; students: Participant[];
}) {
  const [values, setValues] = useState(initial);
  const [error, action, pending] = useActionState(saveCycle.bind(null, id), "");
  const change = (key: keyof Details, value: string) => setValues((state) => ({ ...state, [key]: value }));
  const awal = packages.find((pkg) => pkg.id === values.awalPackage);
  const akhir = packages.find((pkg) => pkg.id === values.akhirPackage);
  const match = awal && akhir && awal.subject === akhir.subject && awal.minutes === akhir.minutes && awal.slots.length === 30 && akhir.slots.length === 30 &&
    awal.slots.every((slot, i) => slot.number === akhir.slots[i].number && slot.topic === akhir.slots[i].topic && slot.type === akhir.slots[i].type);

  return (
    <form action={action} className="stack">
      <div className={styles.columns}>
        <label className={styles.field}>
          Nama siklus
          <input
            name="name"
            required
            maxLength={120}
            value={values.name}
            onChange={(event) => change("name", event.target.value)}
            placeholder="Contoh: Kelas persiapan sesi Desember"
          />
        </label>
        <label className={styles.field}>
          Bulan laporan
          <input
            name="month"
            type="month"
            required
            readOnly={locked}
            value={values.month}
            onChange={(event) => change("month", event.target.value)}
            aria-describedby="month-hint"
          />
        </label>
      </div>
      <p id="month-hint" className="muted">
        Bulan laporan terpisah dari tanggal tryout. Jendela Awal dan Akhir boleh berada di bulan yang berbeda.
      </p>

      {locked && (
        <p className={styles.alert}>
          <Lock size={15} />
          <span>Tryout resmi sudah dimulai. Bulan laporan dan pasangan paket terkunci; perubahan jadwal tidak mengubah batas waktu atau hasil percobaan yang sudah dimulai.</span>
        </p>
      )}

      <div className={styles.columns}>
        {phases.map(({ label, tag, pack, open, close }) => (
          <fieldset key={pack} className={styles.phase}>
            <legend>
              <span>Tryout {label}</span>
              <span className={`${styles.phaseTag} ${label === "Akhir" ? styles.phaseTagAlt : ""}`}>{tag}</span>
            </legend>
            <label className={styles.field}>
              Paket {label}
              <select name={pack} disabled={locked} required value={values[pack]} onChange={(event) => change(pack, event.target.value)}>
                <option value="">Pilih paket</option>
                {subjects.map((subject) => {
                  const options = packages.filter((pkg) => pkg.subject === subject && (pkg.published || pkg.id === initial[pack]));
                  return options.length > 0 && (
                    <optgroup key={subject} label={subject}>
                      {options.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>{pkg.title}{pkg.published ? "" : " (tidak terbit)"}</option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </label>
            {locked && <input type="hidden" name={pack} value={values[pack]} />}
            <Coverage label={label} pkg={label === "Awal" ? awal : akhir} />
            <label className={styles.field}>
              Dibuka (WIB)
              <input name={open} type="datetime-local" required value={values[open]} onChange={(event) => change(open, event.target.value)} />
            </label>
            <label className={styles.field}>
              Ditutup (WIB)
              <input name={close} type="datetime-local" required value={values[close]} onChange={(event) => change(close, event.target.value)} />
            </label>
          </fieldset>
        ))}
      </div>

      {awal && akhir && (
        <div className="stack">
          {awal.id === akhir.id ? (
            <p className={styles.alert} data-tone="error">
              <AlertCircle size={15} />
              <span>Paket Awal dan Akhir harus berbeda.</span>
            </p>
          ) : !match ? (
            <p className={styles.alert} data-tone="error">
              <AlertCircle size={15} />
              <span>Pemetaan, mata pelajaran, atau durasi kedua paket berbeda.</span>
            </p>
          ) : (
            <p className={styles.previewPill} data-tone="ok">
              <CheckCircle2 size={15} />
              <span>Pemetaan dan durasi cocok. Tetap tinjau kesetaraan tingkat kesulitan kedua paket.</span>
            </p>
          )}
          <details className={styles.accordion}>
            <summary>
              <span>Bandingkan pemetaan paket per nomor</span>
              <ChevronDown size={15} className={styles.accordionChevron} />
            </summary>
            <div className={styles.accordionBody}>
              <div className="table-wrap" role="region" aria-label="Pemetaan paket Awal dan Akhir" tabIndex={0}>
                <table className={styles.resultsTable}>
                  <thead><tr><th scope="col">No.</th><th scope="col">Awal</th><th scope="col">Akhir</th></tr></thead>
                  <tbody>
                    {Array.from({ length: Math.max(awal.slots.length, akhir.slots.length) }, (_, i) => (
                      <tr key={i}>
                        <th scope="row">{i + 1}</th>
                        {[awal.slots[i], akhir.slots[i]].map((slot, phase) => (
                          <td key={phase}>
                            {slot ? <>{slot.topic}<br /><small className="muted">{FORMATS[slot.type]}</small></> : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        </div>
      )}

      <Participants students={students} />

      {error && (
        <p className={styles.alert} data-tone="error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </p>
      )}

      <div>
        <button className="button" disabled={pending}>{pending ? "Menyimpan…" : "Simpan jadwal"}</button>
      </div>
    </form>
  );
}

function PhaseBadge({ phase, value }: { phase: "Awal" | "Akhir"; value: Student["awal"] }) {
  const label = value === "done" ? "Selesai" : value === "running" ? "Sedang mengerjakan" : "Belum mulai";
  const tone = value === "done" ? styles.chipGreen : value === "running" ? styles.chipAmber : "";
  return <span className={`${styles.chip} ${tone}`}>{phase}: {label}</span>;
}

function Participants({ students }: { students: Participant[] }) {
  const [all, setAll] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(() => new Set(students.filter((s) => s.selected).map((s) => s.id)));
  const query = search.trim().toLowerCase();
  const visible = query ? students.filter((s) => s.name.toLowerCase().includes(query) || s.detail.toLowerCase().includes(query)) : students;

  return (
    <fieldset id="peserta" className={`${styles.phase} ${styles.roster}`}>
      <legend>
        <span>Pilih peserta</span>
        <strong className={`${styles.chip} ${styles.chipBlue}`} aria-live="polite">
          {all ? "Semua murid aktif" : `${selected.size} dari ${students.length} murid dipilih`}
        </strong>
      </legend>

      <div className={styles.rosterTop}>
        <div className={styles.segmented}>
          <label>
            <input type="radio" name="audience" value="selected" checked={!all} onChange={() => setAll(false)} />
            <UserCheck size={14} />
            Murid tertentu
          </label>
          <label>
            <input type="radio" name="audience" value="all" checked={all} onChange={() => setAll(true)} />
            <Users size={14} />
            Semua murid
          </label>
        </div>
      </div>

      <p className="muted">
        {all
          ? "Semua murid saat disimpan, kecuali yang sudah mengikuti siklus lain untuk bulan dan mata pelajaran ini. Tambahkan murid baru lewat Edit jadwal."
          : "Hanya murid yang dicentang bisa melihat jadwal. Peserta yang sudah mulai tidak bisa dihapus."}
      </p>

      {!all && students.map((s) => selected.has(s.id) !== s.selected && (
        <input key={s.id} type="hidden" name={s.selected ? "remove" : s.learner ? "learner" : "add"} value={s.id} />
      ))}

      {!students.length ? (
        <div className="empty-log">
          <Users size={26} />
          <strong>Belum ada murid</strong>
          <p>Tambahkan murid les di menu Murid. Murid yang masuk dengan Google juga muncul di sini.</p>
        </div>
      ) : (
        <>
          <label className={styles.field}>
            Cari murid
            <span className={styles.searchBox}>
              <Search size={15} />
              <input
                type="search"
                placeholder="Cari nama, kelas, atau email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </span>
          </label>

          <div className={styles.rosterList}>
            {!visible.length && <p className={styles.rosterEmpty}>Tidak ada murid yang cocok.</p>}
            {visible.map((s) => {
              const started = !!s.awal || !!s.akhir;
              return (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={all || selected.has(s.id)}
                    disabled={all || started}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(s.id);
                      else next.delete(s.id);
                      setSelected(next);
                    }}
                  />
                  <span>
                    <strong>{s.name}</strong>
                    <small>{s.detail}</small>
                  </span>
                  {s.selected && (
                    <span className={styles.statusStack}>
                      <PhaseBadge phase="Awal" value={s.awal} />
                      <PhaseBadge phase="Akhir" value={s.akhir} />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </>
      )}
    </fieldset>
  );
}
