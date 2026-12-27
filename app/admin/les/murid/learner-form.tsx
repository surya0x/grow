import { ActionForm } from "../forms";
import { saveLearner } from "../actions";
import tools from "../../admin-tools.module.css";
import styles from "../les.module.css";

export type LearnerValues = {
  id: string; user_id: string | null; name: string; level: string; guardian_name: string; guardian_phone: string | null;
  package_sessions: number; package_price: number; bill_at: "start" | "end"; active: boolean;
};

export function LearnerForm({ learner, accounts }: { learner?: LearnerValues; accounts: { id: string; name: string; email: string }[] }) {
  return <ActionForm action={saveLearner.bind(null, learner?.id ?? null)} submit={learner ? "Simpan perubahan" : "Tambah murid"}>
    <div className={styles.fields}>
      <label className={tools.field}>Nama murid<input name="name" required maxLength={120} defaultValue={learner?.name} /></label>
      <label className={tools.field}>Kelas atau jenjang<input name="level" maxLength={60} defaultValue={learner?.level} placeholder="SMP kelas 9" /></label>
      <label className={tools.field}>Nama orang tua (opsional)<input name="guardianName" maxLength={120} defaultValue={learner?.guardian_name} placeholder="Bu Rina" /></label>
      <label className={tools.field}>WhatsApp orang tua (opsional)<input name="guardianPhone" type="tel" defaultValue={learner?.guardian_phone ?? ""} placeholder="0812…" /></label>
    </div>
    <div className={styles.fields}>
      <label className={tools.field}>Pertemuan per paket<input name="sessions" type="number" min={1} max={100} required defaultValue={learner?.package_sessions ?? 8} /></label>
      <label className={tools.field}>Harga paket (Rp)<input name="price" inputMode="numeric" required defaultValue={learner?.package_price} placeholder="600.000" /></label>
      <label className={tools.field}>Tagihan terbit<select name="billAt" defaultValue={learner?.bill_at ?? "end"}>
        <option value="end">Saat kuota habis</option><option value="start">Di awal paket</option>
      </select></label>
      <label className={tools.field}>Akun tryout (opsional)<select name="user" defaultValue={learner?.user_id ?? ""}>
        <option value="">Tidak dihubungkan</option>
        {accounts.map(({ id, name, email }) => <option key={id} value={id}>{name} · {email}</option>)}
      </select></label>
    </div>
    {learner && <>
      <label className={tools.check}><input type="checkbox" name="active" defaultChecked={learner.active} />Murid aktif</label>
      <p className="muted">Harga dan jumlah pertemuan baru berlaku untuk paket berikutnya bila paket sekarang sudah terpakai atau ditagih.</p>
    </>}
  </ActionForm>;
}
