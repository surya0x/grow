import type { Metadata } from "next";
import Link from "next/link";
import { PublicFrame } from "@/components/public-frame";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return <PublicFrame title="Halaman tidak ditemukan" detail="Alamatnya salah, atau halaman ini sudah dipindahkan.">
    <Link className="button" style={{ justifySelf: "start" }} href="/">Ke beranda</Link>
  </PublicFrame>;
}
