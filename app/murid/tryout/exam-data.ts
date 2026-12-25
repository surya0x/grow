export type ExamItem = {
  number: number;
  type: "single" | "multiple" | "category";
  topic: string;
  imageId?: string;
  prompt: string;
  stimulus?: string;
  options: string[];
};

export type Answer = { value: number[]; flagged: boolean };
export type Answers = Record<number, Answer>;

export type Exam = {
  id: string;
  title: string;
  subject: string;
  started_at: string;
  deadline_at: string;
  finished_at: string | null;
  answers: Answers;
  items: ExamItem[];
};

export function validAttemptId(id: string) {
  return typeof id === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
}

export function answerStatus(item: ExamItem, answer?: Answer) {
  if (!answer || !answer.value.some((choice) => choice >= 0)) return "Kosong";
  if (item.type === "category" &&
      (answer.value.length !== item.options.length || answer.value.includes(-1))) return "Sebagian";
  return "Terjawab";
}
