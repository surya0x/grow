"use client";

import { CircleAlert } from "lucide-react";

/** Inside the admin layout, so the menu stays usable. */
export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return <main className="shell stack">
    <section className="card empty-log" role="alert">
      <CircleAlert size={28} /><strong>Data belum bisa dimuat</strong>
      <p>Periksa koneksi internet, lalu coba lagi.</p>
      <button type="button" className="button" onClick={() => retry()}>Coba lagi</button>
    </section>
  </main>;
}
