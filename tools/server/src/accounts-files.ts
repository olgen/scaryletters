// The files around accounts.ts: reads the books and the bank statements from the
// assistant's folder and writes the accounts as PDFs plus a workbook with every booking.
// Never overwrites: a new calculation needs a new `version` in the books.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces.js";
import { z } from "zod";
import { RESULT_LINES, balanceSheet, calculate, euro, parseBooks, profitAndLoss, type Books, type Result, type Row } from "./accounts.ts";
import { getPrinter } from "./letters.ts";
import { inside, localDrive, localDriveProblem } from "./local.ts";

const german = (d: string) => d.split("-").reverse().join(".");
const isResultAccount = (b: Books, a: string) => (RESULT_LINES as readonly string[]).includes(b.accounts[a].line);

// ---------------------------------------------------------------- PDF

function table(rows: Row[], heads: string[]): Content {
  const cell = (t: string, r?: Row, right = false) => ({
    text: t,
    alignment: right ? ("right" as const) : ("left" as const),
    bold: !r || r.style === "head" || r.style === "total",
    color: r?.style === "of" ? "#444" : undefined,
    margin: [!right && r?.style === "item" ? 10 : !right && r?.style === "of" ? 22 : 0, 0, 0, 0] as [number, number, number, number],
  });
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: ["*", ...heads.map(() => 78)],
      body: [[cell(""), ...heads.map((h) => cell(h, undefined, true))], ...rows.map((r) => [cell(r.label, r), ...r.values.map((v) => cell(v === null ? "" : euro(v), r, true))])],
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 || rows[i - 1]?.style === "total" ? 0.7 : 0),
      vLineWidth: () => 0,
      paddingTop: () => 2,
      paddingBottom: () => 2,
    },
    margin: [0, 0, 0, 8],
  };
}

const heading = (t: string, newPage = false): Content => ({ text: t, bold: true, fontSize: 11.5, margin: [0, 10, 0, 5], ...(newPage ? { pageBreak: "before" as const } : {}) });

type Part = { title: string; intro?: string; notes_title?: string; notes: string[]; numbered: "true" | "false" };

function document(b: Books, part: Part, content: Content[], after: Content[] = []): Promise<Buffer> {
  const notes: Content[] = !part.notes.length ? [] : [
    heading(part.notes_title ?? "Erläuterungen", true),
    part.numbered === "true" ? { ol: part.notes.map((t) => ({ text: t, margin: [0, 0, 0, 5] })) } as Content : { stack: part.notes.map((t) => ({ text: t, margin: [0, 0, 0, 6] })) } as Content,
  ];
  const doc: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [57, 57, 57, 51],
    defaultStyle: { font: "Roboto", fontSize: 9.5, lineHeight: 1.2 },
    info: { title: `${b.company.name}: ${part.title}`, creator: "scaryletters" },
    footer: (page: number, count: number) => ({ text: `Seite ${page} von ${count}`, alignment: "right", fontSize: 8, color: "#444", margin: [57, 12, 57, 0] }),
    content: [
      ...(b.status === "draft" ? [{ text: `ENTWURF ${b.version} – nicht festgestellt, nicht unterschrieben`, color: "#a00", bold: true, margin: [0, 0, 0, 8] } as Content] : []),
      { text: b.company.name, bold: true },
      { text: `${b.company.address} · ${b.company.register}`, color: "#444", fontSize: 8.5 },
      { text: part.title, bold: true, fontSize: 15, margin: [0, 12, 0, 4] },
      ...(part.intro ? [{ text: part.intro } as Content] : []),
      ...content,
      ...notes,
      { stack: [`${b.company.place}, den ____________________`, { text: "____________________________________", margin: [0, 36, 0, 0] }, b.company.signer], margin: [0, 30, 0, 0], unbreakable: true } as Content,
      ...after,
    ],
  };
  const pdf = getPrinter().createPdfKitDocument(doc);
  return new Promise((res, rej) => {
    const chunks: Buffer[] = [];
    pdf.on("data", (c: Buffer) => chunks.push(c));
    pdf.on("end", () => res(Buffer.concat(chunks)));
    pdf.on("error", rej);
    pdf.end();
  });
}

const sheetPart = (s: ReturnType<typeof balanceSheet>, heads: string[]): Content[] => [heading("Aktiva (EUR)"), table(s.assets, heads), heading("Passiva (EUR)"), table(s.liabilities, heads)];

export function annualAccountsPdf(b: Books, r: Result): Promise<Buffer> {
  const heads = [german(b.period.to), german(b.period.from)];
  const accounts = Object.keys(b.accounts);
  const schedule = (list: string[], values: (a: string) => number[]): Row[] =>
    list.map((a) => ({ style: "" as const, label: `${a} ${b.accounts[a].name}`, values: values(a) })).filter((x) => x.values.some((v) => v !== 0));
  const pl = profitAndLoss(b, r);
  const year = b.period.to.slice(0, 4);
  return document(
    b,
    b.annual_accounts,
    [
      ...sheetPart(balanceSheet([{ lines: r.closingLines, profit: r.profit, allDueWithinYear: !!b.liabilities_due_within_year }, { lines: r.openingLines, profit: 0, allDueWithinYear: !!b.liabilities_due_within_year }]), heads),
      heading(`Gewinn- und Verlustrechnung ${german(b.period.from)} bis ${german(b.period.to)} (EUR)`, true),
      table(pl, b.annual_accounts.previous_result ? [year, b.annual_accounts.previous_label ?? String(Number(year) - 1)] : [year]),
    ],
    [
      heading("Kontennachweis zur Bilanz (EUR, Soll +, Haben -)", true),
      table(schedule(accounts.filter((a) => !isResultAccount(b, a)), (a) => [r.closing[a], r.opening[a]]), heads),
      heading("Kontennachweis zur Gewinn- und Verlustrechnung (EUR, Ertrag +, Aufwand -)", true),
      table([...schedule(accounts.filter((a) => isResultAccount(b, a)), (a) => [0 - r.closing[a]]), { style: "total", label: "Ergebnis", values: [r.profit] }], [year]),
    ],
  );
}

export function openingBalancePdf(b: Books, r: Result): Promise<Buffer> {
  const o = b.opening_balance_sheet!;
  // Written as in a balance sheet (debts and equity plus); calculated with minus.
  const before = o.compare && Object.fromEntries(Object.entries(o.compare).map(([k, v]) => [k, ["intangible", "tangible", "financial", "inventories", "receivables", "receivables_shareholders", "bank", "prepaid"].includes(k) ? v : 0 - v!]));
  const allDueWithinYear = !!b.liabilities_due_within_year;
  const cols = [{ lines: r.openingLines, profit: 0, allDueWithinYear }, ...(before ? [{ lines: before, profit: 0, allDueWithinYear }] : [])];
  return document(b, o, sheetPart(balanceSheet(cols), [german(b.period.from), ...(before ? [o.compare_label ?? "Vorher"] : [])]));
}

// ---------------------------------------------------------------- workbook

type Cell = string | number | { formula: string; value: number };
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (c: number) => `${c < 0 ? "-" : ""}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, "0")}`;

function sheet(rows: Cell[][], widths: number[]): string {
  const cell = (v: Cell, col: number, row: number) => {
    const ref = `${String.fromCharCode(65 + col)}${row}`;
    if (typeof v === "string") return `<c r="${ref}" t="inlineStr"${row === 1 ? ' s="2"' : ""}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
    if (typeof v === "number") return `<c r="${ref}" s="1"><v>${plain(v)}</v></c>`;
    return `<c r="${ref}" s="1"><f>${xml(v.formula)}</f><v>${plain(v.value)}</v></c>`;
  };
  return (
    '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") +
    "</cols><sheetData>" +
    rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => cell(v, j, i + 1)).join("")}</row>`).join("") +
    "</sheetData></worksheet>"
  );
}

/** A zip file; enough for a workbook. */
function zip(files: [string, string][]): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const [name, content] of files) {
    const raw = Buffer.from(content, "utf8");
    const data = deflateRawSync(raw);
    const n = Buffer.from(name, "utf8");
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2); // names in UTF-8
    common.writeUInt16LE(8, 4);
    common.writeUInt16LE(0x21, 8); // 1980-01-01: the same input gives the same file
    common.writeUInt32LE(crc32(raw), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(raw.length, 18);
    common.writeUInt16LE(n.length, 22);
    parts.push(Buffer.from("PK\u0003\u0004", "latin1"), common, n, data);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    index.push(Buffer.from("PK\u0001\u0002\u0014\u0000", "latin1"), common, tail, n);
    at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\u0005\u0006", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

/** Balances (with formulas over the bookings), all bookings, and the checks. */
export function workbook(b: Books, r: Result): Buffer {
  const postings = [...r.postings].sort((x, y) => x.date.localeCompare(y.date));
  const last = postings.length + 1;
  const bookings: Cell[][] = [["Datum", "Soll", "Haben", "Betrag EUR", "Text", "Beleg / Quelle"], ...postings.map((p): Cell[] => [p.date, p.debit, p.credit, p.amount, p.label, p.source])];
  const balances: Cell[][] = [["Konto", "Bezeichnung", `Saldo ${german(b.period.from)}`, "Soll", "Haben", `Saldo ${german(b.period.to)} (Soll +, Haben -)`]];
  for (const a of Object.keys(b.accounts)) {
    const i = balances.length + 1;
    const side = (k: "debit" | "credit") => r.postings.reduce((t, p) => t + (p[k] === a ? p.amount : 0), 0);
    // SUMPRODUCT compares as text, so account 0480 is not account 480.
    const sum = (col: string) => `SUMPRODUCT((Buchungen!$${col}$2:$${col}$${last}=A${i})*Buchungen!$D$2:$D$${last})`;
    balances.push([a, b.accounts[a].name, r.opening[a], { formula: sum("B"), value: side("debit") }, { formula: sum("C"), value: side("credit") }, { formula: `C${i}+D${i}-E${i}`, value: r.closing[a] }]);
  }
  const n = balances.length;
  const total = r.postings.reduce((t, p) => t + p.amount, 0);
  const foot = (c: string, value: number): Cell => ({ formula: `SUM(${c}2:${c}${n})`, value });
  balances.push(["", "Kontrolle (Salden 0, Soll = Haben)", foot("C", 0), foot("D", total), foot("E", total), foot("F", 0)]);
  const checks: Cell[][] = [["Prüfung", "Ergebnis", "Einzelheiten"], ...r.checks.map((c): Cell[] => [c.name, c.ok ? "stimmt" : "STIMMT NICHT", c.detail]), ...r.warnings.map((w): Cell[] => ["Hinweis", "", w])];
  const sheets: [string, string][] = [
    ["Salden", sheet(balances, [9, 60, 18, 16, 16, 32])],
    ["Buchungen", sheet(bookings, [12, 9, 9, 14, 72, 44])],
    ["Prüfungen", sheet(checks, [60, 16, 90])],
  ];
  const head = '<?xml version="1.0" encoding="UTF-8"?>';
  const ns = "http://schemas.openxmlformats.org/";
  const rel = `${ns}officeDocument/2006/relationships`;
  return zip([
    ["[Content_Types].xml", `${head}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${head}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${head}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${sheets.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${head}<Relationships xmlns="${ns}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${head}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="4" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ...sheets.map(([, s], i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, s]),
  ]);
}

// ---------------------------------------------------------------- tool

/** Calculate the books at `path` (relative to the assistant folder); with `write`, put PDFs and workbook next to them. */
export async function buildAccounts(root: string, path: string, write: boolean) {
  const file = inside(root, path);
  if (!/\.ya?ml$/i.test(file)) throw new Error("path must be the books file (.yaml).");
  if (!existsSync(file)) throw new Error(`No books file at ${path}.`);
  const folder = dirname(file);
  const books = parseBooks(readFileSync(file, "utf8"));
  const files: Record<string, string> = {};
  for (const s of books.statements) {
    const f = inside(root, relative(root, join(folder, s.file)));
    if (!existsSync(f)) throw new Error(`Bank statement not found: ${s.file} (paths start at the folder of the books file).`);
    files[s.file] = readFileSync(f, "utf8");
  }
  const r = calculate(books, files);
  const failed = r.checks.filter((c) => !c.ok);
  const written: string[] = [];
  if (write) {
    if (failed.length) throw new Error("Nothing written, these checks fail:\n" + failed.map((c) => `- ${c.name}: ${c.detail}`).join("\n"));
    const year = books.period.to.slice(0, 4);
    const out: [string, Buffer][] = [
      [`Jahresabschluss ${year} ${books.version}.pdf`, await annualAccountsPdf(books, r)],
      [`Buchhaltung ${year} ${books.version}.xlsx`, workbook(books, r)],
    ];
    if (books.opening_balance_sheet) out.push([`Eröffnungsbilanz ${books.period.from} ${books.version}.pdf`, await openingBalancePdf(books, r)]);
    const there = out.filter(([n]) => existsSync(join(folder, n)));
    if (there.length) throw new Error(`Nothing written: ${there.map(([n]) => n).join(", ")} already exists. Give the books a new version.`);
    for (const [n, data] of out) {
      writeFileSync(join(folder, n), data, { flag: "wx" });
      written.push(join(dirname(path), n));
    }
  }
  const sheetNow = balanceSheet([{ lines: r.closingLines, profit: r.profit, allDueWithinYear: !!books.liabilities_due_within_year }, { lines: r.openingLines, profit: 0, allDueWithinYear: !!books.liabilities_due_within_year }]);
  const show = (rows: Row[]) => rows.map((x) => `${x.label}: ${x.values.map((v) => (v === null ? "" : euro(v))).join(" | ")}`);
  return {
    books: basename(file),
    version: books.version,
    status: books.status,
    allChecksPass: failed.length === 0,
    checks: r.checks,
    warnings: r.warnings,
    result: euro(r.profit),
    equity: euro(sheetNow.equity[0]),
    balanceSheetTotal: euro(sheetNow.total[0]),
    bookings: r.postings.length,
    balanceSheet: { columns: [books.period.to, books.period.from], assets: show(sheetNow.assets), liabilities: show(sheetNow.liabilities) },
    profitAndLoss: show(profitAndLoss(books, r)),
    balances: Object.fromEntries(Object.entries(r.closing).filter(([, v]) => v !== 0).map(([a, v]) => [`${a} ${books.accounts[a].name}`, euro(v)])),
    written,
  };
}

export function registerAccountsTools(server: McpServer, run: (fn: () => Promise<unknown>) => Promise<any>) {
  server.registerTool(
    "accounts_build",
    {
      title: "Calculate annual accounts",
      description:
        "Calculate a small company's annual accounts (balance sheet, profit and loss account, all bookings) from its books file (YAML) and bank statement CSVs, and check them: every bank row booked exactly once, closing balances as at the bank, known balances met. " +
        "Without `write` nothing is saved. With `write: true` the PDFs and a workbook are put next to the books file; existing files are never overwritten (raise `version`). Follow the `annual-accounts` skill, which has the file format. " +
        "It books what the file says: tax and valuation decisions are the user's. It files and sends nothing.",
      inputSchema: {
        path: z.string().describe("The books file, relative to the assistant folder, e.g. 'Entities/Muster GmbH/02 Finance/Jahresabschluss 2025/books.yaml'."),
        write: z.boolean().optional().describe("Also write the PDFs and the workbook. Default false."),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ path, write }) =>
      run(async () => {
        const d = localDrive();
        if (!d) throw new Error(localDriveProblem() ?? "The assistant's folder isn't on this computer; the accounts need it there (Google Drive for desktop, or another folder chosen in the setup).");
        return buildAccounts(d.assistant, path, write ?? false);
      }),
  );
}
