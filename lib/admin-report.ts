import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import {
  COMPARISON_REQUIREMENT, comparisonChange, comparisonScore, competencyBreakdown, countStatuses,
  dateLabel, describeAttempt, formatDuration, noWeakTopics, PHASE_LABELS, summarize, topicBreakdown,
  type CycleComparison, type CyclePhase, type DescriptiveInsight, type DomainCompetencyGroup,
  type FormatStat, type ResultAnalysis, type ResultItem,
} from "./results.ts";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = 28;
const BOTTOM_LIMIT = 52;

const C = {
  navy: rgb(0.082, 0.145, 0.275),
  ink: rgb(0.118, 0.161, 0.231),
  muted: rgb(0.353, 0.416, 0.506),
  blue: rgb(0.145, 0.388, 0.922),
  blueSoft: rgb(0.933, 0.957, 1),
  surface: rgb(0.973, 0.98, 0.988),
  white: rgb(1, 1, 1),
  border: rgb(0.867, 0.898, 0.937),
  green: rgb(0.086, 0.639, 0.29),
  greenSoft: rgb(0.863, 0.988, 0.906),
  red: rgb(0.863, 0.149, 0.149),
  redSoft: rgb(0.996, 0.886, 0.886),
  amber: rgb(0.851, 0.467, 0.024),
  amberSoft: rgb(0.996, 0.953, 0.78),
  gray: rgb(0.451, 0.51, 0.588),
  graySoft: rgb(0.945, 0.961, 0.976),
};

const CHAR_MAP: Record<string, string> = {
  "≤": "<=",
  "≥": ">=",
  "≠": "!=",
  "→": "->",
  "←": "<-",
  "↔": "<->",
  "×": "x",
  "÷": ":",
  "±": "+/-",
  "²": "^2",
  "³": "^3",
  "√": "akar ",
  "π": "pi",
  "…": "...",
  "–": "-",
  "—": "-",
  "−": "-",
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
};

function cleanText(raw: string, supported: Set<number>): string {
  let out = "";
  const normalized = raw.replace(/\s+/g, " ").trim();
  for (const ch of normalized) {
    if (CHAR_MAP[ch]) {
      out += CHAR_MAP[ch];
      continue;
    }
    const code = ch.codePointAt(0);
    if (code !== undefined && supported.has(code)) {
      out += ch;
      continue;
    }
    const base = ch.normalize("NFD")[0];
    const baseCode = base?.codePointAt(0);
    out += baseCode !== undefined && supported.has(baseCode) ? base : "";
  }
  return out;
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number, supported: Set<number>): string[] {
  const safe = cleanText(text, supported);
  if (!safe) return [];
  const lines: string[] = [];
  let line = "";
  for (const word of safe.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const ch of word) {
      if (font.widthOfTextAtSize(line + ch, size) > maxWidth) {
        if (line) lines.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

const pctFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function formatPdfPercent(value: number): string {
  return `${pctFmt.format(Number.isFinite(value) ? value : 0)}%`;
}

export function pdfFilenameSlug(raw: string, fallback = "laporan"): string {
  const slug = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || fallback;
}

function masteryColors(pct: number): { fg: RGB; bg: RGB } {
  if (pct >= 75) return { fg: C.green, bg: C.greenSoft };
  if (pct >= 50) return { fg: C.amber, bg: C.amberSoft };
  return { fg: C.red, bg: C.redSoft };
}

function statusLabel(points: number): string {
  if (points >= 80) return "Sangat baik";
  if (points >= 60) return "Baik";
  if (points >= 40) return "Perlu latihan lanjutan";
  return "Perlu pendampingan intensif";
}

class PdfBuilder {
  pdf: PDFDocument;
  regular: PDFFont;
  bold: PDFFont;
  supported: Set<number>;
  page: PDFPage;
  y: number;
  runningHeader: string;

  constructor(pdf: PDFDocument, regular: PDFFont, bold: PDFFont, runningHeader: string) {
    this.pdf = pdf;
    this.regular = regular;
    this.bold = bold;
    this.supported = new Set(regular.getCharacterSet());
    this.runningHeader = runningHeader;
    this.page = pdf.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
    // Subtle running header on continuation pages
    const label = cleanText(this.runningHeader, this.supported);
    this.page.drawText(label, { x: MARGIN, y: PAGE_H - 26, size: 8, font: this.bold, color: C.muted });
    this.page.drawLine({
      start: { x: MARGIN, y: PAGE_H - 31 },
      end: { x: PAGE_W - MARGIN, y: PAGE_H - 31 },
      thickness: 0.5,
      color: C.border,
    });
    this.y = PAGE_H - 46;
  }

  ensure(heightNeeded: number) {
    if (this.y - heightNeeded < BOTTOM_LIMIT) {
      this.newPage();
    }
  }

  wrap(text: string, size: number, maxWidth: number, bold = false): string[] {
    return wrapLines(text, bold ? this.bold : this.regular, size, maxWidth, this.supported);
  }

  drawBanner(eyebrow: string, title: string, subtitle: string) {
    const titleLines = this.wrap(title, 18, CONTENT_W - 28, true);
    const subLines = subtitle ? this.wrap(subtitle, 9.5, CONTENT_W - 28, false) : [];
    const boxH = 26 + titleLines.length * 22 + subLines.length * 13 + 12;
    this.ensure(boxH + 10);

    const top = this.y;
    this.page.drawRectangle({
      x: MARGIN,
      y: top - boxH,
      width: CONTENT_W,
      height: boxH,
      color: C.navy,
    });
    // Blue accent bar on left
    this.page.drawRectangle({
      x: MARGIN,
      y: top - boxH,
      width: 5,
      height: boxH,
      color: C.blue,
    });

    let curY = top - 18;
    this.page.drawText(cleanText(eyebrow.toUpperCase(), this.supported), {
      x: MARGIN + 16,
      y: curY,
      size: 8.5,
      font: this.bold,
      color: rgb(0.67, 0.81, 1),
    });
    curY -= 20;
    for (const line of titleLines) {
      this.page.drawText(line, { x: MARGIN + 16, y: curY, size: 18, font: this.bold, color: C.white });
      curY -= 22;
    }
    curY += 4;
    for (const line of subLines) {
      this.page.drawText(line, { x: MARGIN + 16, y: curY, size: 9.5, font: this.regular, color: rgb(0.84, 0.89, 0.96) });
      curY -= 13;
    }

    this.y = top - boxH - 14;
  }

  drawSectionTitle(title: string, badge?: string) {
    this.ensure(28);
    this.page.drawRectangle({
      x: MARGIN,
      y: this.y - 14,
      width: 3.5,
      height: 14,
      color: C.blue,
    });
    this.page.drawText(cleanText(title, this.supported), {
      x: MARGIN + 10,
      y: this.y - 11.5,
      size: 12,
      font: this.bold,
      color: C.navy,
    });
    if (badge) {
      const safeBadge = cleanText(badge, this.supported);
      const bw = this.bold.widthOfTextAtSize(safeBadge, 8) + 12;
      this.page.drawRectangle({
        x: PAGE_W - MARGIN - bw,
        y: this.y - 14,
        width: bw,
        height: 15,
        color: C.blueSoft,
      });
      this.page.drawText(safeBadge, {
        x: PAGE_W - MARGIN - bw + 6,
        y: this.y - 9.5,
        size: 8,
        font: this.bold,
        color: C.blue,
      });
    }
    this.y -= 22;
  }

  drawMetaGrid(pairs: [string, string][]) {
    const cols = 2;
    const colW = (CONTENT_W - 12) / cols;
    const rows = Math.ceil(pairs.length / cols);
    const rowH = 26;
    const boxH = rows * rowH + 14;
    this.ensure(boxH + 8);

    const top = this.y;
    this.page.drawRectangle({
      x: MARGIN,
      y: top - boxH,
      width: CONTENT_W,
      height: boxH,
      color: C.surface,
      borderColor: C.border,
      borderWidth: 0.75,
    });

    pairs.forEach(([label, value], i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = MARGIN + 12 + col * (colW + 12);
      const y = top - 16 - row * rowH;
      this.page.drawText(cleanText(label.toUpperCase(), this.supported), {
        x,
        y,
        size: 7.5,
        font: this.bold,
        color: C.muted,
      });
      const valLine = this.wrap(value, 9.5, colW - 16, true)[0] ?? "-";
      this.page.drawText(valLine, {
        x,
        y: y - 11,
        size: 9.5,
        font: this.bold,
        color: C.ink,
      });
    });

    this.y = top - boxH - 14;
  }

  drawKpiRow(cards: { label: string; value: string; note?: string; accent?: RGB }[]) {
    const gap = 8;
    const cardW = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
    const cardH = 58;
    this.ensure(cardH + 10);

    const top = this.y;
    cards.forEach((card, i) => {
      const x = MARGIN + i * (cardW + gap);
      this.page.drawRectangle({
        x,
        y: top - cardH,
        width: cardW,
        height: cardH,
        color: C.white,
        borderColor: C.border,
        borderWidth: 0.75,
      });
      this.page.drawRectangle({
        x,
        y: top - 3,
        width: cardW,
        height: 3,
        color: card.accent ?? C.blue,
      });
      this.page.drawText(cleanText(card.label.toUpperCase(), this.supported), {
        x: x + 9,
        y: top - 16,
        size: 7.5,
        font: this.bold,
        color: C.muted,
      });
      this.page.drawText(cleanText(card.value, this.supported), {
        x: x + 9,
        y: top - 35,
        size: 15,
        font: this.bold,
        color: card.accent ?? C.navy,
      });
      if (card.note) {
        const noteLine = this.wrap(card.note, 7.5, cardW - 16, false)[0] ?? "";
        this.page.drawText(noteLine, {
          x: x + 9,
          y: top - 49,
          size: 7.5,
          font: this.regular,
          color: C.muted,
        });
      }
    });

    this.y = top - cardH - 14;
  }

  drawQuestionMap(items: ResultItem[], scorePoints: number, correct: number, wrong: number, empty: number) {
    const perRow = 15;
    const rows = Math.max(1, Math.ceil(items.length / perRow));
    const mapH = rows * 28;
    const boxH = 68 + mapH + 24;
    this.ensure(boxH + 10);

    const top = this.y;
    this.page.drawRectangle({
      x: MARGIN,
      y: top - boxH,
      width: CONTENT_W,
      height: boxH,
      color: C.surface,
      borderColor: C.border,
      borderWidth: 0.75,
    });

    // Left: big score + category label
    this.page.drawText(`${scorePoints}`, {
      x: MARGIN + 16,
      y: top - 38,
      size: 32,
      font: this.bold,
      color: C.navy,
    });
    const scoreW = this.bold.widthOfTextAtSize(`${scorePoints}`, 32);
    this.page.drawText("/ 100", {
      x: MARGIN + 20 + scoreW,
      y: top - 35,
      size: 13,
      font: this.bold,
      color: C.muted,
    });
    const badgeColor = masteryColors(scorePoints);
    this.page.drawText(cleanText(statusLabel(scorePoints), this.supported), {
      x: MARGIN + 16,
      y: top - 54,
      size: 9.5,
      font: this.bold,
      color: badgeColor.fg,
    });

    // Right: Benar / Salah / Kosong counters
    const stats: [string, number, RGB][] = [
      ["Benar", correct, C.green],
      ["Salah", wrong, C.red],
      ["Kosong", empty, C.gray],
    ];
    stats.forEach(([label, count, color], idx) => {
      const sx = PAGE_W - MARGIN - 185 + idx * 62;
      this.page.drawText(`${count}`, { x: sx, y: top - 32, size: 18, font: this.bold, color });
      this.page.drawText(label, { x: sx, y: top - 46, size: 8.5, font: this.regular, color: C.muted });
    });

    // Divider line
    this.page.drawLine({
      start: { x: MARGIN + 14, y: top - 64 },
      end: { x: PAGE_W - MARGIN - 14, y: top - 64 },
      thickness: 0.6,
      color: C.border,
    });

    // Color-coded question number circles (1..30)
    const circleR = 10.5;
    const stepX = (CONTENT_W - 28 - circleR * 2) / Math.max(1, perRow - 1);
    items.forEach((item, idx) => {
      const row = Math.floor(idx / perRow);
      const col = idx % perRow;
      const cx = MARGIN + 14 + circleR + col * stepX;
      const cy = top - 82 - row * 28;
      const fill = item.status === "correct" ? C.green : item.status === "wrong" ? C.red : C.gray;
      this.page.drawCircle({ x: cx, y: cy, size: circleR, color: fill });
      const numStr = `${item.number ?? idx + 1}`;
      const nw = this.bold.widthOfTextAtSize(numStr, 8.5);
      this.page.drawText(numStr, { x: cx - nw / 2, y: cy - 3, size: 8.5, font: this.bold, color: C.white });
    });

    // Legend
    const legY = top - boxH + 9;
    const legend: [string, RGB][] = [["Hijau: Benar", C.green], ["Merah: Salah", C.red], ["Abu-abu: Kosong", C.gray]];
    let lx = MARGIN + 16;
    for (const [text, color] of legend) {
      this.page.drawCircle({ x: lx + 3.5, y: legY + 3, size: 3.5, color });
      this.page.drawText(text, { x: lx + 10, y: legY, size: 8, font: this.regular, color: C.muted });
      lx += this.regular.widthOfTextAtSize(text, 8) + 26;
    }

    this.y = top - boxH - 14;
  }

  drawFormatBars(formatStats: FormatStat[]) {
    if (!formatStats.length) return;
    this.drawSectionTitle("Akurasi per bentuk soal");
    for (const f of formatStats) {
      this.ensure(26);
      const rightText = cleanText(`${f.correct}/${f.total} benar (${formatPdfPercent(f.accuracy)})`, this.supported);
      this.page.drawText(cleanText(f.label, this.supported), {
        x: MARGIN,
        y: this.y - 9,
        size: 9.5,
        font: this.bold,
        color: C.ink,
      });
      const rw = this.bold.widthOfTextAtSize(rightText, 9);
      this.page.drawText(rightText, {
        x: PAGE_W - MARGIN - rw,
        y: this.y - 9,
        size: 9,
        font: this.bold,
        color: masteryColors(f.accuracy).fg,
      });

      const barY = this.y - 19;
      const barH = 6;
      this.page.drawRectangle({ x: MARGIN, y: barY, width: CONTENT_W, height: barH, color: C.graySoft });
      const correctW = f.total ? (CONTENT_W * f.correct) / f.total : 0;
      const wrongW = f.total ? (CONTENT_W * f.wrong) / f.total : 0;
      if (correctW > 0) {
        this.page.drawRectangle({ x: MARGIN, y: barY, width: correctW, height: barH, color: C.green });
      }
      if (wrongW > 0) {
        this.page.drawRectangle({ x: MARGIN + correctW, y: barY, width: wrongW, height: barH, color: C.red });
      }
      this.y -= 26;
    }
    this.y -= 6;
  }

  drawDescriptive(title: string, narrative: DescriptiveInsight, durationSeconds: number | null) {
    this.drawSectionTitle(title, durationSeconds !== null ? `Durasi ${formatDuration(durationSeconds)}` : undefined);

    // Headline box
    const headLines = this.wrap(narrative.headline, 10, CONTENT_W - 24, true);
    const headH = headLines.length * 14 + 16;
    this.ensure(headH + 8);
    const top = this.y;
    this.page.drawRectangle({
      x: MARGIN,
      y: top - headH,
      width: CONTENT_W,
      height: headH,
      color: C.blueSoft,
      borderColor: rgb(0.75, 0.85, 0.99),
      borderWidth: 0.75,
    });
    let cy = top - 17;
    for (const line of headLines) {
      this.page.drawText(line, { x: MARGIN + 12, y: cy, size: 10, font: this.bold, color: C.navy });
      cy -= 14;
    }
    this.y = top - headH - 10;

    // Bullet lists: Temuan Utama + Rekomendasi Pengajar
    const sections: [string, string[]][] = [
      ["TEMUAN UTAMA", narrative.findings],
      ["REKOMENDASI PENGAJAR", narrative.recommendations],
    ];
    for (const [heading, bullets] of sections) {
      if (!bullets.length) continue;
      this.ensure(24);
      this.page.drawText(heading, { x: MARGIN, y: this.y - 9, size: 8.5, font: this.bold, color: C.muted });
      this.y -= 16;
      for (const bullet of bullets) {
        const lines = this.wrap(bullet, 9.2, CONTENT_W - 14, false);
        this.ensure(lines.length * 13 + 4);
        this.page.drawText("-", { x: MARGIN + 3, y: this.y - 9, size: 9.2, font: this.bold, color: C.blue });
        for (const line of lines) {
          this.page.drawText(line, { x: MARGIN + 13, y: this.y - 9, size: 9.2, font: this.regular, color: C.ink });
          this.y -= 13;
        }
        this.y -= 2;
      }
      this.y -= 6;
    }
  }

  drawCompetencyTable(title: string, groups: DomainCompetencyGroup[], showQuestionStatus = false) {
    if (!groups.length) return;
    this.drawSectionTitle(title, `${groups.length} elemen utama`);

    const colSub = 132;
    const colNo = 66;
    const colAcc = 64;
    const colDesc = CONTENT_W - colSub - colNo - colAcc;

    const drawTableHead = () => {
      this.ensure(22);
      const top = this.y;
      this.page.drawRectangle({ x: MARGIN, y: top - 19, width: CONTENT_W, height: 19, color: C.navy });
      const cols: [string, number][] = [
        ["Sub-elemen / Kompetensi", MARGIN + 6],
        ["No. Soal", MARGIN + colSub + 6],
        ["Capaian", MARGIN + colSub + colNo + 6],
        ["Analisis Deskriptif", MARGIN + colSub + colNo + colAcc + 6],
      ];
      for (const [label, x] of cols) {
        this.page.drawText(label, { x, y: top - 13, size: 8, font: this.bold, color: C.white });
      }
      this.y = top - 19;
    };

    for (const group of groups) {
      // Domain group banner + table header kept together with first row
      this.ensure(72);
      const gTop = this.y;
      const tone = masteryColors(group.accuracy);
      this.page.drawRectangle({
        x: MARGIN,
        y: gTop - 22,
        width: CONTENT_W,
        height: 22,
        color: C.surface,
        borderColor: C.border,
        borderWidth: 0.75,
      });
      this.page.drawText(cleanText(group.domain.toUpperCase(), this.supported), {
        x: MARGIN + 8,
        y: gTop - 14.5,
        size: 9.5,
        font: this.bold,
        color: C.navy,
      });
      const statStr = group.total > 0
        ? cleanText(`${formatPdfPercent(group.accuracy)} (${group.correct}/${group.total} benar)`, this.supported)
        : "Belum diujikan (0 soal)";
      const sw = this.bold.widthOfTextAtSize(statStr, 8.5);
      this.page.drawText(statStr, {
        x: PAGE_W - MARGIN - 8 - sw,
        y: gTop - 14.5,
        size: 8.5,
        font: this.bold,
        color: group.total > 0 ? tone.fg : C.muted,
      });
      this.y = gTop - 22;
      drawTableHead();

      for (const item of group.subelements) {
        const subLines = this.wrap(item.subelement, 8.5, colSub - 12, true);
        const compLines = item.competency ? this.wrap(item.competency, 7.6, colSub - 12, false) : [];
        const noText = showQuestionStatus && item.questions.length
          ? item.questions.map((q) => `#${q.number}(${q.status === "correct" ? "B" : q.status === "wrong" ? "S" : "K"})`).join(", ")
          : item.questionNumbers.length
            ? item.questionNumbers.map((n) => `#${n}`).join(", ")
            : "-";
        const noLines = this.wrap(noText, 7.8, colNo - 10, false);
        const descLines = this.wrap(item.analysisText, 8.2, colDesc - 12, false);

        const leftH = subLines.length * 11 + compLines.length * 10;
        const midH = noLines.length * 10.5;
        const rightH = descLines.length * 11;
        const rowH = Math.max(26, Math.max(leftH, midH, rightH) + 12);

        if (this.y - rowH < BOTTOM_LIMIT) {
          this.newPage();
          drawTableHead();
        }

        const rTop = this.y;
        this.page.drawRectangle({
          x: MARGIN,
          y: rTop - rowH,
          width: CONTENT_W,
          height: rowH,
          color: C.white,
          borderColor: C.border,
          borderWidth: 0.5,
        });

        // Vertical column separators
        for (const vx of [MARGIN + colSub, MARGIN + colSub + colNo, MARGIN + colSub + colNo + colAcc]) {
          this.page.drawLine({
            start: { x: vx, y: rTop },
            end: { x: vx, y: rTop - rowH },
            thickness: 0.4,
            color: C.border,
          });
        }

        // Col 1: sub-element + competency
        let ly = rTop - 12;
        for (const l of subLines) {
          this.page.drawText(l, { x: MARGIN + 6, y: ly, size: 8.5, font: this.bold, color: C.ink });
          ly -= 11;
        }
        for (const l of compLines) {
          this.page.drawText(l, { x: MARGIN + 6, y: ly, size: 7.6, font: this.regular, color: C.muted });
          ly -= 10;
        }

        // Col 2: question numbers
        let ny = rTop - 12;
        for (const l of noLines) {
          this.page.drawText(l, { x: MARGIN + colSub + 5, y: ny, size: 7.8, font: this.regular, color: C.ink });
          ny -= 10.5;
        }

        // Col 3: accuracy + status
        if (item.total === 0) {
          this.page.drawText("-", {
            x: MARGIN + colSub + colNo + 6,
            y: rTop - 13,
            size: 9.5,
            font: this.bold,
            color: C.muted,
          });
          this.page.drawText("Belum diujikan", {
            x: MARGIN + colSub + colNo + 6,
            y: rTop - 24,
            size: 7.5,
            font: this.regular,
            color: C.muted,
          });
        } else {
          const rowTone = masteryColors(item.accuracy);
          this.page.drawText(formatPdfPercent(item.accuracy), {
            x: MARGIN + colSub + colNo + 6,
            y: rTop - 13,
            size: 9.5,
            font: this.bold,
            color: rowTone.fg,
          });
          this.page.drawText(cleanText(`${item.correct}/${item.total} benar`, this.supported), {
            x: MARGIN + colSub + colNo + 6,
            y: rTop - 24,
            size: 7.5,
            font: this.regular,
            color: C.muted,
          });
        }

        // Col 4: descriptive analysis
        let dy = rTop - 12;
        for (const l of descLines) {
          this.page.drawText(l, { x: MARGIN + colSub + colNo + colAcc + 6, y: dy, size: 8.2, font: this.regular, color: C.ink });
          dy -= 11;
        }

        this.y = rTop - rowH;
      }
      this.y -= 10;
    }
  }

  drawSimpleTable(title: string, headers: { label: string; width: number }[], rows: string[][]) {
    if (!rows.length) return;
    this.drawSectionTitle(title, `${rows.length} baris`);

    const drawHead = () => {
      this.ensure(22);
      const top = this.y;
      this.page.drawRectangle({ x: MARGIN, y: top - 19, width: CONTENT_W, height: 19, color: C.navy });
      let x = MARGIN;
      for (const h of headers) {
        this.page.drawText(cleanText(h.label, this.supported), { x: x + 6, y: top - 13, size: 8, font: this.bold, color: C.white });
        x += h.width;
      }
      this.y = top - 19;
    };

    drawHead();

    rows.forEach((cells, rowIdx) => {
      const wrappedCols = cells.map((cell, i) => this.wrap(cell, 8.2, headers[i].width - 12, i === 1));
      const maxLines = Math.max(1, ...wrappedCols.map((l) => l.length));
      const rowH = maxLines * 11 + 10;
      if (this.y - rowH < BOTTOM_LIMIT) {
        this.newPage();
        drawHead();
      }
      const rTop = this.y;
      this.page.drawRectangle({
        x: MARGIN,
        y: rTop - rowH,
        width: CONTENT_W,
        height: rowH,
        color: rowIdx % 2 === 0 ? C.white : C.surface,
        borderColor: C.border,
        borderWidth: 0.45,
      });
      let x = MARGIN;
      wrappedCols.forEach((lines, i) => {
        let cy = rTop - 12;
        for (const l of lines) {
          this.page.drawText(l, { x: x + 6, y: cy, size: 8.2, font: i === 1 ? this.bold : this.regular, color: C.ink });
          cy -= 11;
        }
        x += headers[i].width;
      });
      this.y = rTop - rowH;
    });
    this.y -= 12;
  }

  stampFooters() {
    const pages = this.pdf.getPages();
    const total = pages.length;
    pages.forEach((p, idx) => {
      p.drawLine({
        start: { x: MARGIN, y: FOOTER_Y + 11 },
        end: { x: PAGE_W - MARGIN, y: FOOTER_Y + 11 },
        thickness: 0.5,
        color: C.border,
      });
      p.drawText("Grow Learning Center - Laporan latihan TKA SMP (bukan skor resmi TKA)", {
        x: MARGIN,
        y: FOOTER_Y,
        size: 7.5,
        font: this.regular,
        color: C.muted,
      });
      const num = `Halaman ${idx + 1} dari ${total}`;
      const nw = this.regular.widthOfTextAtSize(num, 7.5);
      p.drawText(num, { x: PAGE_W - MARGIN - nw, y: FOOTER_Y, size: 7.5, font: this.regular, color: C.muted });
    });
  }
}

export type AdminAttemptPdfInput = {
  studentName: string;
  studentEmail?: string | null;
  cycleName?: string | null;
  attempt: {
    id: string;
    user_id: string;
    title: string;
    subject: string;
    phase: CyclePhase | null;
    started_at: string;
    finished_at: string;
    finish_reason: "manual" | "expired" | null;
    result: ResultItem[];
  };
  comparison: CycleComparison | null;
};

export async function buildAdminAttemptReport(input: AdminAttemptPdfInput): Promise<Uint8Array> {
  const { studentName, studentEmail, cycleName, attempt, comparison } = input;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Laporan Hasil Tryout - ${studentName} | Grow TKA SMP`);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const summary = summarize(attempt.result);
  const counts = countStatuses(attempt.result);
  const topics = topicBreakdown(attempt.result, attempt.subject);
  const competencies = competencyBreakdown(attempt.result, attempt.subject);
  const insight = describeAttempt(attempt, studentName, comparison);

  const phaseText = attempt.phase ? PHASE_LABELS[attempt.phase] : "Tryout";
  const b = new PdfBuilder(pdf, regular, bold, `Grow TKA SMP - ${studentName} (${attempt.title})`);

  b.drawBanner(
    "Grow Learning Center - Laporan Hasil Murid",
    studentName,
    `${attempt.title} | ${attempt.subject} | ${phaseText}${cycleName ? ` | ${cycleName}` : ""}`,
  );

  b.drawMetaGrid([
    ["Nama Murid", studentName],
    ["Email", studentEmail || "-"],
    ["Paket & Tahap", `${attempt.title} (${phaseText})`],
    ["Tanggal Selesai", dateLabel(attempt.finished_at)],
    ["Status Selesai", attempt.finish_reason === "expired" ? "Waktu habis" : "Dikumpulkan"],
    ["Durasi Pengerjaan", insight.durationSeconds !== null ? formatDuration(insight.durationSeconds) : "-"],
  ]);

  b.drawQuestionMap(attempt.result, summary.score, counts.correct, counts.wrong, counts.empty);

  if (comparison) {
    b.drawSectionTitle(`Perbandingan Awal & Akhir (${attempt.subject})`);
    b.drawKpiRow([
      { label: "Tryout Awal", value: comparisonScore(comparison.awal), accent: C.blue },
      { label: "Tryout Akhir", value: comparisonScore(comparison.akhir), accent: C.navy },
      {
        label: "Perubahan",
        value: comparisonChange(comparison.change),
        note: comparison.change === null ? COMPARISON_REQUIREMENT : undefined,
        accent: comparison.change === null ? C.gray : comparison.change >= 0 ? C.green : C.red,
      },
    ]);
  }

  b.drawFormatBars(insight.formatStats);
  b.drawDescriptive("Analisis deskriptif murid", insight.narrative, insight.durationSeconds);
  b.drawCompetencyTable("Pemetaan & analisis kompetensi TKA SMP", competencies, true);

  const weakTopics = topics.filter((t) => t.review > 0);
  if (weakTopics.length > 0) {
    b.drawSimpleTable(
      "Topik yang perlu diulang",
      [
        { label: "No", width: 32 },
        { label: "Topik / Sub-materi", width: 283 },
        { label: "Benar", width: 65 },
        { label: "Salah/Kosong", width: 75 },
        { label: "Akurasi", width: 60 },
      ],
      weakTopics.map((t, idx) => [
        `${idx + 1}`,
        t.name,
        `${t.correct}/${t.total}`,
        `${t.review}`,
        formatPdfPercent(t.accuracy),
      ]),
    );
  } else {
    b.drawSectionTitle("Topik yang perlu diulang");
    b.ensure(24);
    b.page.drawText(cleanText(noWeakTopics(counts.hasAnswered), b.supported), {
      x: MARGIN,
      y: b.y - 10,
      size: 9.5,
      font: regular,
      color: C.muted,
    });
    b.y -= 24;
  }

  b.stampFooters();
  return pdf.save();
}

export type AdminGroupPdfInput = {
  subject: string;
  monthLabel: string;
  phaseLabel: string;
  participation: {
    totalRegistered: number;
    paired: number;
    awalOnly: number;
    akhirOnly: number;
    neither: number;
  };
  analysis: ResultAnalysis | null;
  studentRows: {
    name: string;
    cycleName: string;
    awalLabel: string;
    akhirLabel: string;
    changeLabel: string;
  }[];
};

export async function buildAdminGroupReport(input: AdminGroupPdfInput): Promise<Uint8Array> {
  const { subject, monthLabel, phaseLabel, participation, analysis, studentRows } = input;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Laporan Analisis Hasil Tryout - ${subject} ${monthLabel} | Grow TKA SMP`);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const b = new PdfBuilder(pdf, regular, bold, `Grow TKA SMP - Analisis Kelompok ${subject} (${monthLabel})`);

  b.drawBanner(
    "Grow Learning Center - Laporan Analisis Kelompok",
    `${subject} - ${monthLabel}`,
    `Cakupan: ${phaseLabel} | ${participation.totalRegistered} peserta terdaftar`,
  );

  b.drawKpiRow([
    { label: "Peserta Terdaftar", value: `${participation.totalRegistered}`, note: `${participation.paired} berpasangan`, accent: C.navy },
    { label: "Rata-rata Skor", value: analysis ? `${analysis.average} / 100` : "-", note: analysis ? `${analysis.totalAttempts} hasil sah` : "Belum ada hasil", accent: C.blue },
    { label: "Tryout Awal", value: analysis?.awalAverage !== null && analysis ? `${analysis.awalAverage} / 100` : "-", note: analysis ? `${analysis.awalCount} selesai` : undefined, accent: C.blue },
    { label: "Tryout Akhir", value: analysis?.akhirAverage !== null && analysis ? `${analysis.akhirAverage} / 100` : "-", note: analysis ? `${analysis.akhirCount} selesai` : undefined, accent: C.green },
  ]);

  if (analysis) {
    b.drawFormatBars(analysis.formatStats);
    b.drawDescriptive(`Analisis deskriptif (${phaseLabel})`, analysis.narrative, analysis.averageDurationSeconds);
    b.drawCompetencyTable(`Pemetaan & analisis kompetensi (${phaseLabel})`, analysis.competencies);
  }

  b.drawSimpleTable(
    "Daftar skor murid",
    [
      { label: "No", width: 28 },
      { label: "Nama Murid", width: 165 },
      { label: "Siklus", width: 102 },
      { label: "Tryout Awal", width: 78 },
      { label: "Tryout Akhir", width: 78 },
      { label: "Perubahan", width: 64 },
    ],
    studentRows.map((row, idx) => [
      `${idx + 1}`,
      row.name,
      row.cycleName,
      row.awalLabel,
      row.akhirLabel,
      row.changeLabel,
    ]),
  );

  if (analysis && analysis.weakestTopics.length > 0) {
    b.drawSimpleTable(
      "Topik prioritas untuk dibahas ulang",
      [
        { label: "No", width: 32 },
        { label: "Topik / Sub-materi", width: 283 },
        { label: "Benar", width: 65 },
        { label: "Perlu Ulang", width: 75 },
        { label: "Akurasi", width: 60 },
      ],
      analysis.weakestTopics.map((t, idx) => [
        `${idx + 1}`,
        t.topic,
        `${t.correct}/${t.total}`,
        `${t.review}`,
        formatPdfPercent(t.accuracy),
      ]),
    );
  }

  b.stampFooters();
  return pdf.save();
}
