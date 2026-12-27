import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import {
  COMPARISON_REQUIREMENT, comparisonChange, comparisonScore, dateLabel, noWeakTopics, PHASE_LABELS,
  summarize, topicHeading, topicReviewLabel, type CompletedResult, type CycleComparison,
} from "./results.ts";

function reportText(text: string, supported: Set<number>) {
  return Array.from(text.replace(/\s+/g, " ").trim(), (char) => {
    if (supported.has(char.codePointAt(0)!)) return char;
    const base = char.normalize("NFD")[0];
    return supported.has(base.codePointAt(0)!) ? base : "?";
  }).join("");
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (font.widthOfTextAtSize(line + char, size) > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** An A4 document with a wrapping text cursor. */
export async function textDocument(title: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(regular.getCharacterSet());
  const width = 595.28;
  const height = 841.89;
  const margin = 48;
  const ink = rgb(0.1, 0.16, 0.29);
  let page = pdf.addPage([width, height]);
  let y = height - margin;

  function write(text: string, size = 11, font = regular) {
    for (const line of wrap(reportText(text, supported), font, size, width - 2 * margin)) {
      if (y - size < margin) {
        page = pdf.addPage([width, height]);
        y = height - margin;
      }
      page.drawText(line, { x: margin, y: y - size, size, font, color: ink });
      y -= size + 6;
    }
  }
  return { bold, write, gap: (points = 12) => { y -= points; }, save: () => pdf.save() };
}

export async function buildReport(attempt: CompletedResult, comparison: CycleComparison | null = null) {
  const summary = summarize(attempt.result);
  const { bold, write, gap, save } = await textDocument("Laporan Hasil Tryout | Grow TKA SMP");

  write("GROW TKA SMP", 11, bold);
  write("Laporan Hasil Tryout", 26, bold);
  write(`SMP/MTs Kelas 9 · ${attempt.subject}`);
  if (attempt.phase) write(PHASE_LABELS[attempt.phase]);
  write(attempt.title, 16, bold);
  write(`Selesai: ${dateLabel(attempt.finished_at)}`);
  gap();
  write(`${summary.score} / 100`, 30, bold);
  write("Skor latihan");
  if (comparison) {
    gap();
    write(`Perbandingan Awal dan Akhir · ${attempt.subject}`, 16, bold);
    write(`Awal: ${comparisonScore(comparison.awal)}   |   Akhir: ${comparisonScore(comparison.akhir)}`);
    write(`Perubahan skor latihan: ${comparisonChange(comparison.change)}`);
    if (comparison.change === null) write(COMPARISON_REQUIREMENT);
  }
  gap();
  write(topicHeading(summary), 16, bold);
  if (summary.weakTopics.length === 0) write(noWeakTopics(summary.hasAnswered));
  for (const topic of summary.weakTopics) write(`• ${topic.name}: ${topicReviewLabel(topic)}`);
  gap();
  write("Skor ini untuk latihan, bukan skor resmi TKA.");
  return save();
}
