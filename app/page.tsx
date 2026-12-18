import { ArrowDown, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { GlassBar } from '@/components/glass-bar';
import { Preview } from './preview';
import styles from './landing.module.css';

const steps = [
  ['Kerjakan tryout awal', 'Masuk dengan Google dan pilih tryout yang dijadwalkan untukmu. Nilai pertama menjadi titik awalmu.'],
  ['Fokus pada materi yang sulit', 'Buka hasil di dasbor untuk melihat topik yang perlu kamu pelajari lagi bersama pengajar.'],
  ['Bandingkan nilai', 'Setelah tryout akhir, lihat perubahan nilaimu dan unduh laporan pribadi dalam format PDF.'],
];

export default function Landing() {
  return <div className={styles.landing}>
    <header className={`shell ${styles.header}`}>
      <GlassBar><nav aria-label="Navigasi utama">
        <Brand />
        <a className={styles.guide} href="#cara-kerja">Cara kerja</a>
        <Link className="button" href="/masuk">Masuk</Link>
      </nav></GlassBar>
    </header>
    <main>
      <section className={styles.sky}>
        <div className={`shell ${styles.hero}`}>
          <div className={styles.copy}>
            <p className="eyebrow">TRYOUT MATEMATIKA · KELAS 9</p>
            <h1>Siap hadapi<br/><span>TKA SMP.
              <svg viewBox="0 0 350 20" aria-hidden="true"><path d="M3 17 Q145 -9 345 13 Q170 5 3 20Z"/></svg>
            </span></h1>
            <p>Ukur kemampuanmu dengan tryout awal. Temukan materi yang perlu diulang, lalu bandingkan nilaimu setelah belajar.</p>
            <div className={styles.actions}>
              <Link className="button" href="/masuk">Mulai tryout <ArrowRight size={18}/></Link>
              <a href="#cara-kerja">Cara kerja <ArrowDown size={16}/></a>
            </div>
          </div>
          <Preview />
        </div>
      </section>
      <section className={`shell ${styles.steps}`} id="cara-kerja">
        <div><p className="eyebrow">CARA KERJA</p><h2>Dari tryout awal<br/>ke hasil akhir.</h2></div>
        <ol>{steps.map(([title, detail], i) => <li key={title}>
          <span aria-hidden="true">0{i+1}</span><div><h3>{title}</h3><p>{detail}</p></div>
        </li>)}</ol>
      </section>
    </main>
    <footer className={`shell ${styles.footer}`}><Brand /><span>Simulasi independen, bukan layanan resmi TKA.</span><Link href="/privasi">Privasi</Link></footer>
  </div>;
}
