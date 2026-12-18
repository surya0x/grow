import Link from 'next/link';
import { Brand } from './brand';
import { ArrowLeft } from 'lucide-react';
import { GlassBar } from './glass-bar';
import styles from './auth-frame.module.css';

export function AuthFrame({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) {
  return <div className={styles.scene}>
    <header className="shell"><GlassBar><nav><Brand /><Link href="/"><ArrowLeft size={16}/> Beranda</Link></nav></GlassBar></header>
    <main className={styles.center}>
      <section className="stack motion-enter">
        <p className="eyebrow">GROW · TRYOUT TKA SMP</p>
        <h1>{title}</h1>
        <p className="muted">{detail}</p>
        {children}
      </section>
    </main>
  </div>;
}
