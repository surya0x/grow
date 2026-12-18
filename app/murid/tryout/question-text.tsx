import { Fragment, type ReactNode } from "react";

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> :
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? <code key={index}>{part.slice(1, -1)}</code> : part,
  );
}

function cells(line: string) {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

export function QuestionText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  function flush(index: number) {
    if (!paragraph.length) return;
    blocks.push(<div key={`text-${index}`} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{inline(paragraph.join("\n"))}</div>);
    paragraph = [];
  }
  for (let index = 0; index < lines.length; index++) {
    if (!lines[index].trimStart().startsWith("|") || !lines[index + 1]?.trimStart().startsWith("|") ||
        !cells(lines[index + 1]).every((cell) => /^:?-{3,}:?$/.test(cell))) {
      paragraph.push(lines[index]);
      continue;
    }
    flush(index);
    const start = index;
    const headers = cells(lines[index]);
    const rows: string[][] = [];
    index += 2;
    while (index < lines.length && lines[index].trimStart().startsWith("|")) rows.push(cells(lines[index++]));
    index--;
    blocks.push(
      <div key={`table-${start}`} className="table-wrap" tabIndex={0} role="region" aria-label="Tabel soal" style={{ maxWidth: "100%", overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead><tr>{headers.map((header, column) => <th scope="col" key={column} style={{ border: "1px solid #cbd5e1", padding: "0.5rem" }}>{inline(header)}</th>)}</tr></thead>
          <tbody>{rows.map((row, number) => <tr key={number}>{row.map((cell, column) => <td key={column} style={{ border: "1px solid #cbd5e1", padding: "0.5rem" }}>{inline(cell)}</td>)}</tr>)}</tbody>
        </table>
      </div>,
    );
  }
  flush(lines.length);
  return <Fragment>{blocks}</Fragment>;
}
