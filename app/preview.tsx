'use client';

import { useState } from 'react';
import { DraftingCompass } from 'lucide-react';
import styles from './landing.module.css';

export function Preview() {
  const [choice, setChoice] = useState<number>();
  const [checked, setChecked] = useState(false);
  return <form className={styles.paper} onSubmit={event => {
    event.preventDefault();
    if (checked) setChoice(undefined);
    setChecked(!checked);
  }}>
    <div className={styles.bar}><strong><DraftingCompass size={18}/>Contoh soal</strong>Matematika</div>
    <fieldset>
      <legend>Berapa panjang sisi miring segitiga ini?</legend>
      <svg className={styles.figure} viewBox="0 0 300 148" role="img" aria-label="Segitiga siku-siku dengan alas 12 cm dan tinggi 9 cm">
        <path d="M86 18V117H218Z" fill="#c6eaff" stroke="#147dcc" strokeWidth="2.5" strokeLinejoin="round"/>
        <path d="M86 103H100V117" fill="none" stroke="#147dcc" strokeWidth="2"/>
        <text x="39" y="75">9 cm</text><text x="129" y="138">12 cm</text><text x="164" y="58">?</text>
      </svg>
      <div className={styles.answers}>{[13, 15, 18, 21].map(value =>
        <label key={value}><input type="radio" name="demo" checked={choice === value} onChange={() => { setChoice(value); setChecked(false); }}/>{value} cm</label>
      )}</div>
    </fieldset>
    <div className={styles.check}>
      <output>{!checked ? 'Latihan tanpa akun' : choice === 15 ? 'Tepat! 9² + 12² = 15².' : 'Coba lagi. Gunakan rumus Pythagoras.'}</output>
      <button disabled={!choice}>{checked ? 'Ulangi' : 'Cek jawaban'}</button>
    </div>
  </form>;
}
