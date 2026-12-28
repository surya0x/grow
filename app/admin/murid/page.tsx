import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Search, UserPlus, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { similarName } from "@/lib/les";
import { loadStudents, type Student } from "@/lib/students";
import tools from "../admin-tools.module.css";
import { learnerOverviews, type LearnerOverview } from "../les/data";
import styles from "./directory.module.css";
import { PAGE_SIZE, pageNumber, Pagination } from "./pagination";

export const metadata: Metadata = { title: "Murid" };

type Person = { id: string; name: string; detail: string; learner?: LearnerOverview; account?: Student; similar: boolean };
const FILTERS = { semua: "Semua", les: "Les", tryout: "Tryout" } as const;
type Filter = keyof typeof FILTERS;

/** One row per child: a learner with its linked account, or an account nobody has linked. */
function mergePeople(learners: LearnerOverview[], accounts: Student[]): Person[] {
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const linked = new Set(learners.map(({ user_id }) => user_id));
  const loose = accounts.filter(({ id }) => !linked.has(id));
  const unlinked = learners.filter(({ user_id }) => !user_id);
  return [
    ...learners.map((learner) => {
      const account = learner.user_id ? byId.get(learner.user_id) : undefined;
      return {
        id: learner.id, name: learner.name, learner, account,
        detail: [learner.level, learner.guardian_name, account?.email].filter(Boolean).join(" · ") || "Tanpa keterangan",
        similar: !learner.user_id && loose.some(({ name }) => similarName(name, learner.name)),
      };
    }),
    ...loose.map((account) => ({
      id: account.id, name: account.name, detail: account.email || "Tautan pribadi", account,
      similar: unlinked.some(({ name }) => similarName(name, account.name)),
    })),
  ].sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export default async function DaftarMurid({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const filter: Filter = typeof params.jenis === "string" && Object.hasOwn(FILTERS, params.jenis) ? params.jenis as Filter : "semua";
  const page = pageNumber(params.halaman);
  const [learners, accounts] = await Promise.all([learnerOverviews(), loadStudents()]);
  const people = mergePeople(learners, accounts);

  const term = q.toLowerCase();
  const matches = people.filter(({ name, detail, learner, account }) =>
    (filter === "semua" || (filter === "les" ? learner : account))
    && (!term || name.toLowerCase().includes(term) || detail.toLowerCase().includes(term)));
  const from = (page - 1) * PAGE_SIZE;
  if (page > 1 && from >= matches.length) notFound();
  const href = (next: { jenis?: Filter; halaman?: number }) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    const jenis = next.jenis ?? filter;
    if (jenis !== "semua") query.set("jenis", jenis);
    if (next.halaman && next.halaman > 1) query.set("halaman", String(next.halaman));
    return `/admin/murid${query.size ? `?${query}` : ""}`;
  };

  return <main className={`shell stack ${styles.directory}`}>
    <header className="overview-head">
      <div><h1>Murid</h1><p className="muted">Les dan tryout dalam satu daftar.</p></div>
      <div className={tools.actions}>
        <nav className="switch" aria-label="Jenis murid">{(Object.keys(FILTERS) as Filter[]).map((key) =>
          <Link key={key} href={href({ jenis: key })} aria-current={key === filter ? "page" : undefined}>{FILTERS[key]}</Link>)}</nav>
        <Link className="button" href="/admin/murid/baru"><UserPlus size={16} />Tambah murid</Link>
      </div>
    </header>
    <section className="card stack" aria-label="Daftar murid">
      <form action="/admin/murid" role="search" className={styles.search}>
        {filter !== "semua" && <input type="hidden" name="jenis" value={filter}/>}
        <input type="search" name="q" key={q} defaultValue={q} aria-label="Cari murid" placeholder="Cari nama, email, atau orang tua"/>
        <button className="button"><Search size={16}/>Cari</button>
        {q && <Link href={filter === "semua" ? "/admin/murid" : `/admin/murid?jenis=${filter}`} className="button secondary">Hapus pencarian</Link>}
      </form>
      {matches.length === 0 ? <div className="empty-log">
        <Users size={28}/><strong>{q ? "Murid tidak ditemukan" : "Belum ada murid"}</strong>
        <p>{q ? "Coba nama atau email lain." : "Akun tryout muncul setelah murid masuk dengan Google."}</p>
        {!q && <Link href="/admin/murid/baru">Tambahkan murid les pertama</Link>}
      </div> : <>
        <ul className={styles.rows}>
          {matches.slice(from, from + PAGE_SIZE).map(({ id, name, detail, learner, account, similar }) => <li key={id}>
            <Link className={styles.student} prefetch={false} href={`/admin/murid/${id}`}>
              <div>
                <strong>{name}</strong><p className="muted">{detail}</p>
                <p className={styles.tags}>
                  {learner && <span className={`${tools.chip} ${tools.chipGreen}`}>{learner.active ? "Les" : "Les nonaktif"}</span>}
                  {account && <span className={`${tools.chip} ${tools.chipBlue}`}>Tryout</span>}
                  {learner && learner.unpaid > 0 && <span className={`${tools.chip} ${tools.chipAmber}`}>{learner.unpaid} belum dibayar</span>}
                  {similar && <span className={`${tools.chip} ${tools.chipAmber}`}>Mungkin tercatat dua kali</span>}
                </p>
              </div>
              <dl>
                <div><dt>Pertemuan</dt><dd>{learner?.active ? `${learner.used} / ${learner.sessions}` : "—"}</dd></div>
                <div><dt>Skor tryout</dt><dd>{account?.latest == null ? "—" : `${account.latest} / 100`}</dd></div>
              </dl>
              <ChevronRight size={17} aria-hidden="true"/>
            </Link>
          </li>)}
        </ul>
        <Pagination page={page} total={matches.length} label="Halaman daftar murid" href={(halaman) => href({ halaman })}/>
      </>}
    </section>
  </main>;
}
