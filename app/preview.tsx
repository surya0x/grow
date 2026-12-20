'use client';

import { useState } from 'react';
import { DraftingCompass } from 'lucide-react';
import styles from './landing.module.css';

export function Preview() {
  const [choice, setChoice] = useState<number>();
  const [checked, setChecked] = useState(false);
  const isRight = checked && choice === 15;
  const isWrong = checked && choice !== undefined && choice !== 15;

  return (
    <form
      className={styles.paper}
      onSubmit={event => {
        event.preventDefault();
        if (checked) setChoice(undefined);
        setChecked(!checked);
      }}
    >
      {/* Retro Neobrutalist Browser Chrome */}
      <div className={styles.winBar}>
        <span className={styles.winDots} aria-hidden="true">
          <i /><i /><i />
        </span>
        <span className={styles.winTitle}>01 / contoh-soal.tka</span>
        <span className={styles.winBadge}>Matematika</span>
      </div>

      <div className={styles.paperBody}>
        <div className={styles.bar}>
          <strong><DraftingCompass size={17} />Contoh soal interaktif</strong>
          <span>Pythagoras</span>
        </div>
        <fieldset>
          <legend>Berapa panjang sisi miring segitiga ini?</legend>
          <svg
            className={styles.figure}
            viewBox="0 0 300 148"
            role="img"
            aria-label="Segitiga siku-siku dengan alas 12 cm dan tinggi 9 cm"
          >
            <path d="M86 18V117H218Z" fill="#7fd0f7" stroke="#0b3866" strokeWidth="3" strokeLinejoin="round" />
            <path d="M86 101H102V117" fill="#ffd659" stroke="#0b3866" strokeWidth="2.5" />
            <text x="34" y="74">9 cm</text>
            <text x="128" y="138">12 cm</text>
            <text x="166" y="58">?</text>
          </svg>
          <div className={styles.answers}>
            {[13, 15, 18, 21].map(value => (
              <label key={value}>
                <input
                  type="radio"
                  name="demo"
                  checked={choice === value}
                  onChange={() => { setChoice(value); setChecked(false); }}
                />
                {value} cm
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.check}>
          <output data-state={isRight ? 'ok' : isWrong ? 'err' : undefined}>
            {!checked
              ? 'Latihan tanpa akun'
              : choice === 15
                ? 'Tepat! 9² + 12² = 15².'
                : 'Coba lagi. Gunakan rumus Pythagoras.'}
          </output>
          <button disabled={!choice}>{checked ? 'Ulangi' : 'Cek jawaban'}</button>
        </div>
      </div>
    </form>
  );
}
