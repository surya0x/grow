"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, FileCode2 } from "lucide-react";
import styles from "../admin-tools.module.css";

export function TemplateGuide({ template }: { template: string }) {
  const [copied, setCopied] = useState(false);

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(template);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <details className={styles.accordion}>
      <summary>
        <span className={styles.accordionSummaryLabel}>
          <FileCode2 size={16} />
          Templat dan aturan penulisan JSON
        </span>
        <ChevronDown size={16} className={styles.accordionChevron} />
      </summary>
      <div className={styles.accordionBody}>
        <p>
          Isi <code>items</code> dengan tepat <strong>30 soal</strong> bernomor 1–30 urut tanpa lompatan.{" "}
          <code>subject</code> harus <strong>Matematika</strong> atau <strong>Bahasa Indonesia</strong>, dan{" "}
          <code>duration_minutes</code> antara 1–180 menit.
        </p>
        <ul className={styles.ruleGrid}>
          <li>
            <code>single</code>
            <span>Tepat satu indeks opsi mulai dari 0, misalnya <code>[0]</code> untuk A.</span>
          </li>
          <li>
            <code>multiple</code>
            <span>Satu atau beberapa indeks benar yang unik, misalnya <code>[0, 2]</code>.</span>
          </li>
          <li>
            <code>category</code>
            <span>Satu kunci per pernyataan sesuai urutan opsi (<code>0</code> = Benar, <code>1</code> = Salah).</span>
          </li>
        </ul>
        <p className="muted">
          Gunakan ketiga bentuk soal, lengkapi <code>explanation</code> di setiap soal, dan hapus <code>stimulus</code> bila tidak diperlukan.
          Untuk paket pasangan, samakan topik serta bentuk soal pada setiap nomor dari paket acuan dengan soal yang berbeda.
        </p>
        <div className={styles.templateWrap}>
          <div className={styles.templateHead}>
            <span>Contoh struktur paket JSON</span>
            <button type="button" className={styles.ghostBtn} onClick={copyTemplate}>
              {copied ? <><Check size={13} />Tersalin</> : <><Copy size={13} />Salin templat</>}
            </button>
          </div>
          <pre className={styles.template}><code>{template}</code></pre>
        </div>
      </div>
    </details>
  );
}
