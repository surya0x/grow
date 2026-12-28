import { WEEKDAYS } from "@/lib/les";
import tools from "../../admin-tools.module.css";
import { saveTutor } from "../actions";
import { ActionForm, MoneyInput } from "../forms";
import styles from "../les.module.css";

export type TutorValues = {
  id: string; name: string; subjects: string; phone: string | null; session_fee: number; active: boolean;
  tutor_hours: { weekday: number; opens: string; closes: string }[];
};

export function TutorForm({ tutor }: { tutor?: TutorValues }) {
  return <ActionForm action={saveTutor.bind(null, tutor?.id ?? null)} submit={tutor ? "Simpan perubahan" : "Tambah tutor"}>
    <div className={styles.fields}>
      <label className={tools.field}>Nama tutor<input name="name" required maxLength={120} defaultValue={tutor?.name} /></label>
      <label className={tools.field}>Mata pelajaran<input name="subjects" maxLength={200} defaultValue={tutor?.subjects} placeholder="Matematika, Fisika" /></label>
      <label className={tools.field}>WhatsApp (opsional)<input name="phone" type="tel" defaultValue={tutor?.phone ?? ""} placeholder="0812…" /></label>
      <label className={tools.field}>Honor per sesi (Rp)<MoneyInput name="fee" value={tutor?.session_fee} placeholder="100.000" /></label>
    </div>
    <fieldset className={tools.phase}>
      <legend>Jam tersedia</legend>
      <p className="muted">Kosongkan semua bila tutor bisa kapan saja. Hari yang kosong dianggap libur.</p>
      <div className={styles.hours}>{WEEKDAYS.map((day, index) => {
        const hours = tutor?.tutor_hours.find(({ weekday }) => weekday === index + 1);
        return <div key={day}>{day}
          <span className={tools.field}><input type="time" name={`opens${index + 1}`} aria-label={`${day} mulai`} defaultValue={hours?.opens.slice(0, 5)} /></span>
          <span className={tools.field}><input type="time" name={`closes${index + 1}`} aria-label={`${day} selesai`} defaultValue={hours?.closes.slice(0, 5)} /></span>
        </div>;
      })}</div>
    </fieldset>
    {tutor && <>
      <label className={tools.check}><input type="checkbox" name="active" defaultChecked={tutor.active} />Tutor aktif</label>
      <p className="muted">Mengganti nomor WhatsApp atau menonaktifkan tutor mematikan tautan yang sudah dikirim.</p>
    </>}
  </ActionForm>;
}
