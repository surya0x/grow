import type { LessonRow } from "../data";
import type { LessonValues } from "./lesson-form";

export const lessonValues = (lesson: LessonRow) => ({
  tutor: lesson.tutor.id, subject: lesson.subject, starts: new Date(lesson.starts_at),
  minutes: (Date.parse(lesson.ends_at) - Date.parse(lesson.starts_at)) / 60_000,
  learners: lesson.lesson_learners.map(({ learner }) => learner.id),
  mode: lesson.mode, place: lesson.meeting_url ?? lesson.place,
}) satisfies LessonValues;
