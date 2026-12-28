import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";
import { dayLabel, LESSON_STATUS, reminderText, timeRange, whatsappUrl } from "@/lib/les";
import tools from "../admin-tools.module.css";
import { classNames, type LessonRow } from "./data";
import styles from "./les.module.css";

/** One WhatsApp reminder per family. */
export function Reminders({ lesson }: { lesson: LessonRow }) {
  return <div className={tools.actions}>{lesson.lesson_learners.map(({ learner }) => <a key={learner.id} className="button secondary" target="_blank" rel="noreferrer"
    href={whatsappUrl(learner.guardian_phone, reminderText(learner, { ...lesson, tutor: lesson.tutor.name }))}>
    <MessageCircle size={15} />Ingatkan {learner.name}
  </a>)}</div>;
}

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
