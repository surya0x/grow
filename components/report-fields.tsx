import { ATTENDANCE, type Attendance } from "@/lib/les";
import styles from "./report-fields.module.css";

export type ReportLearner = {
  id: string; name: string;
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
    {learners.map((learner) => <fieldset className={styles.learner} key={learner.id}>
      <legend>{learner.name}</legend>
      <input type="hidden" name="learner" value={learner.id} />
      {fixedAttendance
        ? <p className={styles.fixed}>Kehadiran: <strong>{learner.attendance && ATTENDANCE[learner.attendance]}</strong></p>
        : <div className={styles.attendance} role="radiogroup" aria-label={`Kehadiran ${learner.name}`}>
            {Object.entries(ATTENDANCE).map(([value, label]) => <label key={value}>
              <input type="radio" name={`attendance:${learner.id}`} value={value} required />
              {label}
            </label>)}
          </div>}
      <label className={styles.field}>
        Yang sudah bagus
        <textarea name={`good:${learner.id}`} rows={2} maxLength={1000} defaultValue={learner.good} placeholder="Satu hal spesifik yang sudah dikuasai" />
      </label>
      <label className={styles.field}>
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
