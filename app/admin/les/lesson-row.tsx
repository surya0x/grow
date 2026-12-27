import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dayLabel, LESSON_STATUS, timeRange } from "@/lib/les";
import tools from "../admin-tools.module.css";
import { classNames, type LessonRow } from "./data";
import styles from "./les.module.css";

export function LessonLink({ lesson, showDay = false }: { lesson: LessonRow; showDay?: boolean }) {
  const waiting = lesson.status === "scheduled" && new Date(lesson.ends_at) < new Date();
  const tone = lesson.status === "done" ? tools.chipGreen : waiting ? tools.chipAmber : "";
  return <Link className={styles.row} href={`/admin/les/kelas/${lesson.id}`}>
    <div>
      <strong>{timeRange(lesson.starts_at, lesson.ends_at)} · {lesson.subject}</strong>
      <p className="muted">{showDay && `${dayLabel(lesson.starts_at)} · `}{lesson.tutor.name} · {classNames(lesson)}</p>
    </div>
    <span className={styles.end}>
      <span className={`${tools.chip} ${tone}`}>{waiting ? "Perlu laporan" : LESSON_STATUS[lesson.status]}</span>
      <ChevronRight size={16} aria-hidden="true" />
    </span>
  </Link>;
}
