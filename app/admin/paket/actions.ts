"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { service } from "@/lib/supabase";
import { MAX_IMPORT_BYTES, validatePackage } from "./schema";

const VALID_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function publishPackage(_previous: string, form: FormData) {
  await requireAdmin();
  if (form.get("reviewed") !== "on") return "Konfirmasi peninjauan isi dan keaslian paket sebelum menerbitkan.";
  const file = form.get("file");
  const pasted = form.get("json");
  const json = typeof pasted === "string" ? pasted : "";
  const hasFile = file instanceof File && file.size > 0;
  const hasText = json.trim() !== "";
  if (hasFile === hasText) return "Pilih tepat satu sumber: berkas JSON atau teks JSON.";
  if ((hasFile && file.size > MAX_IMPORT_BYTES) || (hasText && Buffer.byteLength(json) > MAX_IMPORT_BYTES)) {
    return "Ukuran JSON maksimal 512 KiB.";
  }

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
  redirect(`/admin/paket?terbit=${encodeURIComponent(result.id)}`);
}

export async function updatePackage(packageId: string, _previous: string, form: FormData) {
  await requireAdmin();
  if (!packageId || packageId.length > 80 || !VALID_ID.test(packageId)) {
    return "ID paket tidak valid.";
  }
  const pasted = form.get("json");
  const raw = typeof pasted === "string" ? pasted : "";
  if (!raw.trim()) return "Data paket tidak boleh kosong.";
  if (Buffer.byteLength(raw) > MAX_IMPORT_BYTES) return "Ukuran JSON maksimal 512 KiB.";

  const result = validatePackage(raw);
  if (typeof result === "string") return result;
  if (result.id !== packageId) return "ID paket tidak boleh diubah saat mengedit paket yang sudah ada.";

  const { data, error } = await service()
    .from("packages")
    .update({
      title: result.title,
      subject: result.subject,
      duration_minutes: result.duration_minutes,
      items: result.items,
    })
    .eq("id", packageId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("update grow package", error.code);
    return "Perubahan paket tidak dapat disimpan. Coba lagi.";
  }
  if (!data) return "Paket tidak ditemukan.";

  revalidatePath("/admin/paket");
  revalidatePath("/admin/jadwal");
  redirect(`/admin/paket?lihat=${encodeURIComponent(packageId)}&simpan=1`);
}

export async function togglePackagePublished(form: FormData) {
  await requireAdmin();
  const id = form.get("id");
  const next = form.get("published") === "true";
  if (typeof id !== "string" || id.length > 80 || !VALID_ID.test(id)) {
    redirect("/admin/paket?galat=invalid");
  }

  const { error } = await service()
    .from("packages")
    .update({ published: next })
    .eq("id", id);

  if (error) {
    console.error("toggle grow package", error.code);
    redirect("/admin/paket?galat=toggle");
  }
  revalidatePath("/admin/paket");
  revalidatePath("/admin/jadwal");
  redirect(`/admin/paket?${next ? "aktif" : "arsip"}=${encodeURIComponent(id)}`);
}

export async function deletePackage(form: FormData) {
  await requireAdmin();
  const id = form.get("id");
  if (typeof id !== "string" || id.length > 80 || !VALID_ID.test(id)) {
    redirect("/admin/paket?galat=invalid");
  }

  const { error } = await service()
    .from("packages")
    .delete()
    .eq("id", id);

  if (error?.code === "23503") {
    // Foreign key violation: referenced by cycles or attempts
    redirect("/admin/paket?galat=dipakai");
  }
  if (error) {
    console.error("delete grow package", error.code);
    redirect("/admin/paket?galat=hapus");
  }
  revalidatePath("/admin/paket");
  revalidatePath("/admin/jadwal");
  redirect(`/admin/paket?hapus=${encodeURIComponent(id)}`);
}
