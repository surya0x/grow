import Link from "next/link";
import { notFound } from "next/navigation";
import tools from "../admin-tools.module.css";

export const PAGE_SIZE = 20;

export function pageNumber(value: string | string[] | undefined) {
  const page = Number(value ?? 1);
  if (Array.isArray(value) || !Number.isInteger(page) || page < 1 || page > 100_000_000) notFound();
  return page;
}

export function Pagination({ page, total, label, href }: { page: number; total: number; label: string; href: (page: number) => string }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  return <nav className={tools.headingRow} aria-label={label}>
    {page > 1 && <Link className="button secondary" href={href(page - 1)}>Sebelumnya</Link>}
    <span className="muted">Halaman {page} dari {pages}</span>
    {page < pages && <Link className="button secondary" href={href(page + 1)}>Berikutnya</Link>}
  </nav>;
}
