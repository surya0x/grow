import { ArrowDown, ArrowRight, CalendarDays, MessageCircle, MessageSquareText, NotebookPen } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { GlassBar } from '@/components/glass-bar';
import { whatsappUrl } from '@/lib/les';
import { Preview } from './preview';
import styles from './landing.module.css';

export const metadata: Metadata = {
  title: { absolute: 'Grow Learning Center | Les privat Surabaya dan kelas online' },
  description: 'Les privat ke rumah di Surabaya dan kelas online untuk SD–SMP: calistung, mapel sekolah, persiapan TKA, English, matematika, dan mengaji.',
};

const contactUrl = whatsappUrl('6289509450737', 'Halo Grow, saya mau tanya tentang les untuk anak saya.');

const programs = [
  { title: 'Calistung', detail: 'Baca, tulis, dan hitung', tone: 'gold' },
  { title: 'Mapel sekolah', detail: 'Semua mata pelajaran SD–SMP', tone: 'sky' },
  { title: 'Intensif TKA', detail: 'Jenjang SD dan SMP', tone: 'leaf' },
  { title: 'English', detail: 'Starter, lalu Level 1–6', tone: 'leaf' },
  { title: 'Matematika', detail: 'Memahami konsep dan latihan soal', tone: 'gold' },
  { title: 'Al-Qur’an', detail: 'Belajar mengaji', tone: 'sky' },
] as const;

const steps = [
  {
    num: '01',
    tag: 'JADWAL',
    tone: 'sky',
    Icon: CalendarDays,
    title: 'Jadwal disepakati',
    detail: 'Hari, jam, dan jumlah pertemuan ditentukan di awal, jadi keluarga tahu kapan anak belajar.',
  },
  {
    num: '02',
    tag: 'BELAJAR',
    tone: 'gold',
    Icon: NotebookPen,
    title: 'Tutor mencatat tiap sesi',
    detail: 'Materi hari itu, hal yang sudah dikuasai, bagian yang masih sulit, dan latihan untuk di rumah.',
  },
  {
    num: '03',
    tag: 'KABAR',
    tone: 'leaf',
    Icon: MessageSquareText,
    title: 'Orang tua membaca rekapnya',
    detail: 'Cukup buka tautan pribadi dari Grow. Tidak perlu membuat akun atau memasang aplikasi.',
  },
] as const;

const tickerItems = [
  'LES PRIVAT SURABAYA',
  'KELAS ONLINE',
  'SD DAN SMP',
  'REKAP UNTUK ORANG TUA',
  'TRYOUT TKA SMP',
  'GROW LEARNING CENTER',
];

const stats = [
  { value: '30', label: 'SOAL PER PAKET', tone: 'paper' },
  { value: '3', label: 'BENTUK SOAL TKA', tone: 'sky' },
  { value: '4', label: 'ELEMEN KOMPETENSI', tone: 'leaf' },
  { value: 'PDF', label: 'LAPORAN ANALISIS', tone: 'paper' },
] as const;

/** What a parent sees, with made-up content. */
function RecapSample() {
  return (
    <figure className={`${styles.paper} ${styles.recap}`}>
      <figcaption className={styles.winBar}>
        <span className={styles.winDots} aria-hidden="true"><i /><i /><i /></span>
        <span className={styles.winTitle}>rekap-belajar</span>
        <span className={styles.winBadge}>Contoh</span>
      </figcaption>
      <div className={styles.paperBody}>
        <div className={styles.recapQuota}>
          <p><strong>5 dari 8</strong> pertemuan terpakai</p>
          <div aria-hidden="true"><span /></div>
        </div>
        <div className={styles.recapReport}>
          <p className={styles.recapTitle}>Matematika: Persamaan linear</p>
          <p className={styles.recapMeta}>Selasa, 16.00 WIB · Hadir</p>
          <dl>
            <div data-tone="leaf"><dt>Yang sudah bagus</dt><dd>Lancar memindahkan ruas.</dd></div>
            <div data-tone="gold"><dt>Yang perlu dilatih</dt><dd>Mengubah soal cerita menjadi persamaan.</dd></div>
            <div data-tone="sky"><dt>Latihan di rumah</dt><dd>Tiga soal cerita, dibahas di sesi berikutnya.</dd></div>
          </dl>
        </div>
      </div>
    </figure>
  );
}

export default function Landing() {
  return (
    <div className={styles.landing}>
      <header className={`shell ${styles.header}`}>
        <GlassBar>
          <nav aria-label="Navigasi utama">
            <Brand />
            <a className={styles.guide} href="#program">Program</a>
            <a className={styles.guide} href="#les">Cara belajar</a>
            <a className={styles.guide} href="#tryout">Tryout</a>
            <Link className="button" href="/masuk">
              Masuk <ArrowRight size={15} />
            </Link>
          </nav>
        </GlassBar>
      </header>

      <main>
        <section className={styles.sky}>
          <div className={`shell ${styles.hero}`}>
            <div className={styles.copy}>
              <p className="eyebrow">LES PRIVAT SURABAYA · KELAS ONLINE</p>
              <h1>
                Belajar <span className={styles.hlSky}>terarah,</span>{' '}
                hasilnya <span className={styles.hlGold}>terlihat.</span>
              </h1>
              <p className={styles.lead}>
                Dari calistung sampai persiapan TKA SMP. Tutor mencatat perkembangan anak tiap selesai les, dan orang tua bisa membacanya dari HP.
              </p>
              <div className={styles.actions}>
                <a className="button" href={contactUrl} target="_blank" rel="noreferrer">
                  <MessageCircle size={18} /> Tanya jadwal les
                </a>
                <a className="button secondary" href="#program">
                  Lihat program <ArrowDown size={16} />
                </a>
              </div>
            </div>
            <RecapSample />
          </div>
        </section>

        {/* Signature Neobrutalist Navy Ticker Banner */}
        <div className={styles.ticker} aria-hidden="true">
          <div className={styles.tickerTrack}>
            {[0, 1].map((dup) => (
              <div key={dup} className={styles.tickerGroup}>
                {tickerItems.map((item, idx) => (
                  <span key={`${dup}-${item}`} className={styles.tickerItem}>
                    {item}
                    <i className={styles.tickerStar} data-color={idx % 3 === 0 ? 'gold' : idx % 3 === 1 ? 'sky' : 'leaf'}>✦</i>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className={`shell ${styles.programs}`} id="program">
          <p className="eyebrow">PROGRAM</p>
          <h2>Pilih yang anak butuhkan.</h2>
          <ul>
            {programs.map(({ title, detail, tone }) => (
              <li key={title} data-tone={tone}><h3>{title}</h3><p>{detail}</p></li>
            ))}
          </ul>
          <div className={styles.formats}>
            <dl>
              <div><dt>Privat ke rumah</dt><dd>Satu tutor untuk satu anak, 75 atau 90 menit. Khusus Surabaya.</dd></div>
              <div><dt>Kelas online</dt><dd>Bisa diikuti dari seluruh Indonesia.</dd></div>
            </dl>
            <a className="button" href={contactUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={18} /> Tanya jadwal les
            </a>
          </div>
        </section>

        {/* Folder-Tab Neobrutalist Steps */}
        <section className={`shell ${styles.stepsSection}`} id="les">
          <div className={styles.stepsHead}>
            <div>
              <p className="eyebrow">CARA BELAJAR</p>
              <h2>Anak belajar,<br />orang tua tahu.</h2>
            </div>
            <span className={styles.bigOutline} aria-hidden="true">03</span>
          </div>

          <ol className={styles.folderGrid}>
            {steps.map(({ num, tag, tone, Icon, title, detail }) => (
              <li key={title} className={styles.folderWrap} data-tone={tone}>
                <span className={styles.folderTab}>{tag}</span>
                <div className={styles.folderCard}>
                  <div className={styles.folderTop}>
                    <span className={styles.folderIcon} aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <span className={styles.folderNum}>{num}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.tryout} id="tryout">
          <div className={`shell ${styles.tryoutGrid}`}>
            <Preview />
            <div className={styles.copy}>
              <p className="eyebrow">TRYOUT MATEMATIKA · KELAS 9</p>
              <h2>Siap hadapi TKA SMP.</h2>
              <p className={styles.lead}>
                Kerjakan <strong>tryout awal</strong>, pelajari lagi topik yang masih sulit, lalu bandingkan nilainya di <strong>tryout akhir</strong>.
              </p>
              <div className={styles.actions}>
                <Link className="button" href="/masuk">
                  Mulai tryout <ArrowRight size={18} />
                </Link>
              </div>
              <p className={styles.trustText}>Gratis untuk murid terdaftar Grow Learning Center.</p>
            </div>
          </div>
        </section>

        {/* Signature Grow Gold Stats Strip */}
        <section className={styles.statsBand} aria-label="Ringkasan fitur tryout">
          <div className={`shell ${styles.statsGrid}`}>
            {stats.map((stat) => (
              <div key={stat.label} className={styles.statCard} data-tone={stat.tone}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footerWrap}>
        <div className={`shell ${styles.footer}`}>
          <Brand />
          <nav className={styles.footerLinks} aria-label="Kontak dan informasi">
            <a href={contactUrl} target="_blank" rel="noreferrer" className={styles.footerLink}>WhatsApp 0895-0945-0737</a>
            <a href="https://www.instagram.com/grow.learningcenter/" target="_blank" rel="noreferrer" className={styles.footerLink}>Instagram</a>
            <a href="https://www.tiktok.com/@growlearningcenter" target="_blank" rel="noreferrer" className={styles.footerLink}>TikTok</a>
            <Link href="/privasi" className={styles.footerLink}>Privasi</Link>
          </nav>
          <p>Tryout Grow adalah simulasi independen, bukan layanan resmi TKA.</p>
        </div>
      </footer>
    </div>
  );
}
