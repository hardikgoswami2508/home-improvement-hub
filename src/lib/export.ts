// Helpers to export report data as CSV (download) or PDF (print dialog).

export type ExportSection = {
  title: string;
  headers: string[];
  rows: (string | number)[][];
};

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadCsv(filename: string, sections: ExportSection[]) {
  const lines: string[] = [];
  sections.forEach((sec, i) => {
    if (i > 0) lines.push("");
    lines.push(csvCell(sec.title));
    lines.push(sec.headers.map(csvCell).join(","));
    sec.rows.forEach((row) => lines.push(row.map(csvCell).join(",")));
  });
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const esc = (v: string | number) =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function printPdf(title: string, subtitle: string, sections: ExportSection[]) {
  const body = sections
    .map(
      (sec) => `
      <h2>${esc(sec.title)}</h2>
      <table>
        <thead><tr>${sec.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${sec.rows
          .map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody>
      </table>`
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
  <style>
    body { font-family: -apple-system, "Segoe UI", Arial, sans-serif; color: #1c1917; margin: 32px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .sub { color: #78716c; font-size: 13px; margin-bottom: 24px; }
    h2 { font-size: 15px; margin: 24px 0 8px; }
    table { border-collapse: collapse; width: 100%; font-size: 12.5px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 10px; text-align: left; }
    th { background: #f5f5f4; }
    @media print { body { margin: 12mm; } }
  </style></head><body>
  <h1>${esc(title)}</h1><div class="sub">${esc(subtitle)}</div>${body}
  <script>window.onload = () => { window.print(); };</script>
  </body></html>`;

  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  return true;
}
