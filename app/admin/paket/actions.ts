"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { service } from "@/lib/supabase";
import { MAX_IMPORT_BYTES, validatePackage } from "./schema";

export async function publishPackage(_previous: string, form: FormData) {
  await requireAdmin();
  if (form.get("reviewed") !== "on") return "Konfirmasi peninjauan isi dan keaslian paket sebelum menerbitkan.";
  const file = form.get("file");
  const pasted = form.get("json");
  const json = typeof pasted === "string" ? pasted : "";
  const hasFile = file instanceof File && file.size > 0;
  const hasText = json.trim() !== "";
  if (hasFile === hasText) return "Pilih tepat satu sumber: berkas JSON atau teks JSON.";
  if ((hasFile && file.size > MAX_IMPORT_BYTES) || (hasText && Buffer.byteLength(json) > MAX_IMPORT_BYTES)) return "Ukuran JSON maksimal 512 KiB.";

  let raw: string;
  if (hasFile) {
    try {
      raw = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      return "Berkas tidak bisa dibaca. Simpan berkas JSON dengan pengodean UTF-8.";
    }
  } else {
    raw = json;
  }
  const result = validatePackage(raw);
  if (typeof result === "string") return result;

  const { error } = await service().from("packages").insert({ ...result, published: true });
  if (error?.code === "23505") return "ID paket sudah digunakan. Gunakan ID versi baru; paket terbit tidak ditimpa.";
  if (error) {
    console.error("publish grow package", error.code);
    return "Paket tidak dapat diterbitkan. Coba lagi.";
  }
  revalidatePath("/admin/paket");
  revalidatePath("/admin/jadwal");
  redirect(`/admin/paket?terbit=${result.id}`);
}
