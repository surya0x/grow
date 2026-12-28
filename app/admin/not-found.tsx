import Link from "next/link";
import { SearchX } from "lucide-react";

export default function AdminNotFound() {
  return <main className="shell stack">
    <section className="card empty-log">
      <SearchX size={28} /><strong>Data tidak ditemukan</strong>
      <p>Mungkin alamatnya salah atau datanya sudah tidak ada.</p>
      <Link href="/admin/les">Ke Hari ini</Link>
    </section>
  </main>;
}
