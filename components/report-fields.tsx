"use client";

import { CheckCheck } from "lucide-react";
import { ATTENDANCE, type Attendance } from "@/lib/les";
import styles from "./report-fields.module.css";

export type ReportLearner = {
  id: string; name: string; focus?: string[];
  attendance?: Attendance | null; good?: string; practice?: string; homework?: string;
};

/** The same five questions for tutors and admins. Attendance is fixed once it has moved quota and money. */
export function ReportFields({ learners, topic = "", fixedAttendance = false }: {
  learners: ReportLearner[]; topic?: string; fixedAttendance?: boolean;
}) {
  return <>
    <label className={styles.field}>
      Materi hari ini
      <input name="topic" required maxLength={500} defaultValue={topic} placeholder="Contoh: pecahan campuran" />
    </label>
    {!fixedAttendance && learners.length > 1 && <button type="button" className="button secondary" style={{ justifySelf: "start" }} onClick={(event) => {
      for (const input of event.currentTarget.form!.querySelectorAll<HTMLInputElement>('input[value="present"]')) input.click();
    }}><CheckCheck size={16} />Semua hadir</button>}
    {learners.map((learner) => <fieldset className={styles.learner} key={learner.id}>
      <legend>{learner.name}</legend>
      <input type="hidden" name="learner" value={learner.id} />
      {learner.focus && learner.focus.length > 0 && <p className={styles.focus}><strong>Perlu dilatih menurut tryout terakhir:</strong> {learner.focus.join(", ")}</p>}
      {fixedAttendance
        ? <p className={styles.fixed}>Kehadiran: <strong>{learner.attendance && ATTENDANCE[learner.attendance]}</strong></p>
        : <div className={styles.attendance} role="radiogroup" aria-label={`Kehadiran ${learner.name}`}>
            {Object.entries(ATTENDANCE).map(([value, label]) => <label key={value}>
              <input type="radio" name={`attendance:${learner.id}`} value={value} required />
              {label}
            </label>)}
          </div>}
      <label className={`${styles.field} ${styles.observed}`}>
        Yang sudah bagus
        <textarea name={`good:${learner.id}`} rows={2} maxLength={1000} defaultValue={learner.good} placeholder="Satu hal spesifik yang sudah dikuasai" />
      </label>
      <label className={`${styles.field} ${styles.observed}`}>
        Yang perlu dilatih
        <textarea name={`practice:${learner.id}`} rows={2} maxLength={1000} defaultValue={learner.practice} placeholder="Satu hal yang masih sulit" />
      </label>
      <label className={styles.field}>
        Latihan di rumah
        <textarea name={`homework:${learner.id}`} rows={2} maxLength={1000} defaultValue={learner.homework} placeholder="Tugas singkat atau saran untuk orang tua" />
      </label>
    </fieldset>)}
  </>;
}
