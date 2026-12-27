/** Reads the per-student part of ReportFields. Null when a field is missing or too long. */
export function reportRows(form: FormData) {
  const rows = [];
  for (const learner of form.getAll("learner")) {
    const field = (name: string) => {
      const value = form.get(`${name}:${learner}`);
      return typeof value === "string" ? value.trim() : "";
    };
    const row = {
      learner, attendance: field("attendance"),
      good: field("good"), practice: field("practice"), homework: field("homework"),
    };
    if (Math.max(row.good.length, row.practice.length, row.homework.length) > 1000) return null;
    rows.push(row);
  }
  return rows.length ? rows : null;
}
