"use client";

import { PublicFrame } from "@/components/public-frame";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <PublicFrame title="Halaman belum bisa dibuka" detail="Periksa koneksi internet, lalu coba lagi. Bila masih gagal, hubungi pengelola Grow.">
    <button type="button" className="button" style={{ justifySelf: "start" }} onClick={() => retry()}>Coba lagi</button>
  </PublicFrame>;
}
