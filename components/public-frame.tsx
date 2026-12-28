import { Brand } from "./brand";
import styles from "./public-frame.module.css";

export function PublicFrame({ title, detail, children }: { title: string; detail: string; children?: React.ReactNode }) {
  return <div className={styles.scene}>
    <header><Brand /></header>
    <main className="stack">
      <div><h1>{title}</h1><p className="muted">{detail}</p></div>
      {children}
    </main>
  </div>;
}

export function DeadLink() {
  return <PublicFrame title="Tautan tidak berlaku" detail="Tautan ini sudah dimatikan, diganti, atau kedaluwarsa. Minta tautan baru ke pengelola Grow." />;
}
