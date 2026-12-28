import { localWib } from "../../jadwal/dates";
import tools from "../../admin-tools.module.css";
import { scheduleLessons, updateLesson } from "../actions";
import type { ActiveLearner, ActiveTutor } from "../data";
import { ActionForm, LearnerPicker } from "../forms";
import styles from "../les.module.css";

export type LessonValues = {
  tutor?: string; subject?: string; starts?: Date; minutes?: number;
  learners?: string[]; mode?: "offline" | "online"; place?: string;
};

/** Without `lesson` it books new classes. `following` counts the later open classes of the same series. */
export function LessonForm({ lesson, values, tutors, learners, following = 0 }: {
  lesson?: string; values: LessonValues; tutors: ActiveTutor[]; learners: ActiveLearner[]; following?: number;
}) {
  const subjects = [...new Set(tutors.flatMap(({ subjects }) => subjects.split(",").map((name) => name.trim()).filter(Boolean)))];
  return <ActionForm action={lesson ? updateLesson.bind(null, lesson) : scheduleLessons} submit={lesson ? "Simpan perubahan" : "Simpan jadwal"}>
    <div className={styles.fields}>
      {tutors.length === 1 ? <input type="hidden" name="tutor" value={tutors[0].id} />
        : <label className={tools.field}>Tutor<select name="tutor" required defaultValue={values.tutor ?? ""}>
          <option value="" disabled>Pilih tutor</option>
          {tutors.map(({ id, name, subjects }) => <option key={id} value={id}>{name}{subjects && ` · ${subjects}`}</option>)}
        </select></label>}
      <label className={tools.field}>Mata pelajaran<input name="subject" required maxLength={80} list="mapel" defaultValue={values.subject} /></label>
      <datalist id="mapel">{subjects.map((name) => <option key={name} value={name} />)}</datalist>
      <label className={tools.field}>Mulai (WIB)<input name="starts" type="datetime-local" required defaultValue={values.starts && localWib(values.starts)} /></label>
      <label className={tools.field}>Durasi (menit)<input name="minutes" type="number" min={15} max={480} step={5} required defaultValue={values.minutes ?? 90} /></label>
      {!lesson && <label className={tools.field}>Ulangi berapa minggu<input name="weeks" type="number" min={1} max={26} required defaultValue={1} /></label>}
    </div>
    <LearnerPicker learners={learners} selected={values.learners} />
    <div className={styles.fields}>
      <label className={tools.field}>Cara belajar<select name="mode" defaultValue={values.mode ?? "offline"}><option value="offline">Tatap muka</option><option value="online">Online</option></select></label>
      <label className={tools.field}>Tempat, atau tautan Zoom / Google Meet<input name="place" maxLength={500} defaultValue={values.place} /></label>
    </div>
    {following > 0 && <div className={tools.segmented}>
      <label><input type="radio" name="scope" value="one" defaultChecked />Sesi ini saja</label>
      <label><input type="radio" name="scope" value="following" />Sesi ini dan {following} berikutnya</label>
    </div>}
    <p className="muted">{lesson
      ? following > 0 ? "Bila berlaku untuk sesi berikutnya, semuanya bergeser dengan selisih waktu yang sama. Bila satu saja bentrok, tidak ada yang berubah." : "Jadwal yang bentrok akan ditolak."
      : "Pilih satu murid untuk privat, atau beberapa untuk grup. Bila satu tanggal saja bentrok, tidak ada jadwal yang disimpan."}</p>
  </ActionForm>;
}
