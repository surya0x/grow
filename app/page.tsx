import { ArrowDown, ArrowRight, BarChart3, ClipboardCheck, Target } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { GlassBar } from '@/components/glass-bar';
import { Preview } from './preview';
import styles from './landing.module.css';

const steps = [
  {
    num: '01',
    tag: 'FASE AWAL',
    tone: 'sky',
    Icon: ClipboardCheck,
    title: 'Kerjakan tryout awal',
    detail: 'Masuk dengan Google dan pilih tryout yang dijadwalkan untukmu. Nilai pertama menjadi titik awalmu.',
  },
  {
    num: '02',
    tag: 'EVALUASI',
    tone: 'gold',
    Icon: Target,
    title: 'Fokus pada materi yang sulit',
    detail: 'Buka hasil di dasbor untuk melihat sub-elemen dan topik yang perlu kamu pelajari lagi bersama pengajar.',
  },
  {
    num: '03',
    tag: 'FASE AKHIR',
    tone: 'leaf',
    Icon: BarChart3,
    title: 'Bandingkan nilai & cetak PDF',
    detail: 'Setelah tryout akhir, pantau kenaikan skor latihanmu dan unduh laporan analisis pribadi dalam format PDF.',
  },
] as const;

const tickerItems = [
  'TRYOUT TKA SMP',
  'MATEMATIKA KELAS 9',
  '30 SOAL · 3 BENTUK',
  'PEMETAAN KOMPETENSI',
  'LAPORAN PDF INSTAN',
  'GROW LEARNING CENTER',
];

const stats = [
  { value: '30', label: 'SOAL PER PAKET', tone: 'paper' },
  { value: '3', label: 'BENTUK SOAL TKA', tone: 'sky' },
  { value: '4', label: 'ELEMEN KOMPETENSI', tone: 'leaf' },
  { value: 'PDF', label: 'LAPORAN ANALISIS', tone: 'paper' },
] as const;

export default function Landing() {
  return (
    <div className={styles.landing}>
      <header className={`shell ${styles.header}`}>
        <GlassBar>
          <nav aria-label="Navigasi utama">
            <Brand />
            <a className={styles.guide} href="#cara-kerja">Cara kerja</a>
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
              <p className="eyebrow">TRYOUT MATEMATIKA · KELAS 9</p>
              <h1>
                Siap hadapi{' '}
                <span className={styles.hlSky}>TKA</span>{' '}
                <span className={styles.hlGold}>SMP.</span>
              </h1>
              <p className={styles.lead}>
                Ukur kemampuanmu lewat <strong>tryout awal</strong>, temukan materi yang perlu diulang, lalu buktikan perkembangan nilaimu di <strong>tryout akhir</strong>.
              </p>
              <div className={styles.actions}>
                <Link className="button" href="/masuk">
                  Mulai tryout <ArrowRight size={18} />
                </Link>
                <a className="button secondary" href="#cara-kerja">
                  Cara kerja <ArrowDown size={16} />
                </a>
              </div>
              <div className={styles.trustRow}>
                <span className={styles.sticker}>100% Sesuai Kisi-kisi TKA</span>
                <span className={styles.trustText}>Gratis untuk murid terdaftar Grow Learning Center</span>
              </div>
            </div>
            <Preview />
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

        {/* Folder-Tab Neobrutalist Steps */}
        <section className={`shell ${styles.stepsSection}`} id="cara-kerja">
          <div className={styles.stepsHead}>
            <div>
              <p className="eyebrow">CARA KERJA</p>
              <h2>Dari tryout awal<br />ke hasil akhir.</h2>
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
          <span>Simulasi independen, bukan layanan resmi TKA.</span>
          <Link href="/privasi" className={styles.footerLink}>Privasi</Link>
        </div>
      </footer>
    </div>
  );
}
