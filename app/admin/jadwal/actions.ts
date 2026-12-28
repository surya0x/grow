"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ensureTryoutAccount } from "@/lib/share-link";
import { service } from "@/lib/supabase";
import { isCycleId, isMonth, parseWib } from "./dates";

const cycleErrors: Record<string, string> = {
  "Invalid cycle details": "Nama siklus dan bulan laporan harus diisi dengan benar.",
  "Invalid cycle schedule": "Periksa waktu buka dan tutup. Jadwal kedua tryout tidak boleh tumpang tindih.",
  "Invalid participants": "Daftar murid berubah. Muat ulang dan periksa peserta yang dipilih.",
  "Participant already started": "Murid yang sudah mulai mengerjakan tidak dapat dihapus. Muat ulang daftar peserta.",
  "No eligible participants": "Pilih setidaknya satu murid yang belum terdaftar di siklus lain untuk bulan dan mata pelajaran ini.",
  "Choose different packages": "Pilih dua paket yang berbeda untuk Awal dan Akhir.",
  "Packages must match by subject, duration and blueprint": "Paket Awal dan Akhir harus sama mata pelajaran, durasi, jumlah soal, serta topik dan bentuk soal pada setiap nomor.",
  "Packages share a question": "Paket Awal dan Akhir memuat soal yang sama. Pilih pasangan tanpa soal berulang.",
  "Cycle package pair and reporting scope are locked": "Tryout resmi sudah dimulai. Bulan laporan dan pasangan paket tidak dapat diubah. Muat ulang halaman untuk mengedit jadwal saja.",
  "Cycle unavailable": "Siklus tidak ditemukan. Kembali ke daftar jadwal dan pilih siklus yang tersedia.",
  "Package unavailable": "Salah satu paket sudah tidak tersedia. Pilih paket terbit lain.",
};
const duplicate = "Murid sudah terdaftar pada siklus lain untuk bulan laporan dan mata pelajaran yang sama.";

/** Gives chosen learners without an account the one their tryouts will belong to. Null when that fails. */
async function learnerAccounts(chosen: string[], all: boolean) {
  try {
    let learners = chosen;
    if (all) {
      const { data, error } = await service().from("learners").select("id").eq("active", true).is("user_id", null).returns<{ id: string }[]>();
      if (error) throw error;
      learners = data.map(({ id }) => id);
    }
    const accounts: string[] = [];
    for (let from = 0; from < learners.length; from += 10) {
      accounts.push(...await Promise.all(learners.slice(from, from + 10).map(ensureTryoutAccount)));
    }
    return accounts;
  } catch (error) {
    console.error("learner_accounts", (error as { message?: string } | null)?.message);
    return null;
  }
}

export async function saveCycle(cycleId: string | null, _previous: string, form: FormData) {
  await requireAdmin();
  if (cycleId !== null && !isCycleId(cycleId)) return cycleErrors["Cycle unavailable"];
  const rawName = form.get("name");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const month = form.get("month");
  if (!name || name.length > 120 || !isMonth(month)) return cycleErrors["Invalid cycle details"];

  const awal = form.get("awalPackage");
  const akhir = form.get("akhirPackage");
  if (typeof awal !== "string" || !awal || typeof akhir !== "string" || !akhir) return "Pilih paket untuk kedua fase.";
  if (awal === akhir) return cycleErrors["Choose different packages"];

  const awalOpen = parseWib(form.get("awalOpen"));
  const awalClose = parseWib(form.get("awalClose"));
  const akhirOpen = parseWib(form.get("akhirOpen"));
  const akhirClose = parseWib(form.get("akhirClose"));
  if (!awalOpen || !awalClose || !akhirOpen || !akhirClose) return "Isi keempat tanggal dan jam dengan waktu WIB yang valid.";
  if (awalOpen >= awalClose || awalClose > akhirOpen || akhirOpen >= akhirClose) return cycleErrors["Invalid cycle schedule"];
  const all = form.get("audience") === "all";
  const add = form.getAll("add");
  const remove = form.getAll("remove");
  const learners = form.getAll("learner");
  if (!add.every(isCycleId) || !remove.every(isCycleId) || !learners.every(isCycleId)) return cycleErrors["Invalid participants"];
  if (!cycleId && !all && !add.length && !learners.length) return cycleErrors["No eligible participants"];
  const accounts = await learnerAccounts(learners, all);
  if (!accounts) return "Murid les belum bisa ditambahkan ke tryout. Coba lagi.";

  const { data, error } = await service().rpc("save_grow_cycle", {
    p_id: cycleId, p_name: name, p_report_month: `${month}-01`,
    p_awal_package: awal, p_akhir_package: akhir,
    p_awal_open: awalOpen.toISOString(), p_awal_close: awalClose.toISOString(),
    p_akhir_open: akhirOpen.toISOString(), p_akhir_close: akhirClose.toISOString(),
    p_all_students: all, p_add: all ? [] : [...add, ...accounts], p_remove: remove,
  });
  if (error) {
    if (error.code === "23505") return duplicate;
    if (Object.hasOwn(cycleErrors, error.message)) return cycleErrors[error.message];
    console.error("save_grow_cycle", error.code);
    return "Jadwal tidak dapat disimpan. Coba lagi.";
  }
  revalidatePath("/admin/jadwal");
  revalidatePath("/admin/hasil");
  revalidatePath("/admin/murid");
  revalidatePath("/murid");
  redirect(`/admin/jadwal?bulan=${month}&siklus=${data}&status=tersimpan#tersimpan`);
}
