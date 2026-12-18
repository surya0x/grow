"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./dashboard.module.css";

function twoDigits(value: number) {
  return String(value).padStart(2, "0");
}

export function OpeningCountdown({ remainingMs }: { remainingMs: number }) {
  const router = useRouter();
  const [seconds, setSeconds] = useState(Math.ceil(remainingMs / 1000));

  useEffect(() => {
    // Anchor the server's remaining duration to the local clock, not its time zone or clock offset.
    const deadline = Date.now() + remainingMs;
    let timer: number;
    function tick() {
      const left = deadline - Date.now();
      setSeconds(Math.max(0, Math.ceil(left / 1000)));
      if (left <= 0) {
        router.refresh();
        return;
      }
      timer = window.setTimeout(tick, left % 1000 || 1000);
    }
    timer = window.setTimeout(tick, remainingMs % 1000 || 1000);
    return () => window.clearTimeout(timer);
  }, [remainingMs, router]);

  const days = Math.floor(seconds / 86400);
  const clock = `${twoDigits(Math.floor(seconds / 3600) % 24)}:${twoDigits(Math.floor(seconds / 60) % 60)}:${twoDigits(seconds % 60)}`;
  return (
    <p className={styles.countdown} role="timer">
      {seconds > 0 ? <>Dibuka dalam <strong>{days > 0 && `${days} hari `}{clock}</strong></> : "Memperbarui jadwal…"}
    </p>
  );
}
