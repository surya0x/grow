"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { QuestionImage } from "@/components/question-image";
import { MAX_IMAGE_BYTES } from "@/lib/question-image";
import { uploadQuestionImage } from "./actions";
import styles from "../admin-tools.module.css";

export function QuestionImageField({ item, uploading, setUploading, onChange }: {
  item: { number: number; imageId?: string };
  uploading: boolean;
  setUploading: (busy: boolean) => void;
  onChange: (id?: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  async function upload(file: File) {
    if (file.size > MAX_IMAGE_BYTES) return setError("Ukuran gambar maksimal 3 MB.");
    setError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.set("image", file);
      const result = await uploadQuestionImage(form);
      if (result.id !== undefined && input.current) onChange(result.id);
      else if (result.error) setError(result.error);
    } catch {
      setError("Gagal mengunggah gambar. Silakan coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <QuestionImage item={item} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <input hidden type="file" ref={input} accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }} />
        <button type="button" className="button secondary" onClick={() => input.current?.click()}>
          <ImagePlus size={16} />
          {uploading ? "Mengunggah..." : item.imageId ? "Ganti gambar" : "Tambah gambar soal"}
        </button>
        {item.imageId && (
          <button type="button" className={styles.ghostBtn} onClick={() => { setError(""); onChange(); }}>
            Hapus gambar
          </button>
        )}
        <small>JPG, PNG, atau WebP hingga 3 MB</small>
      </div>
      {error && <span role="alert" className={styles.alert} data-tone="error">{error}</span>}
    </div>
  );
}
