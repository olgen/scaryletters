// Annual accounts of a small company, calculated from one file the user can read: the
// "books" (YAML) with chart of accounts, opening balances, invoices, year-end entries
// and rules for the bank statements. Same file, same statements: same result.
//
// This file only calculates. Reading the files, the PDFs and the workbook are in
// accounts-files.ts. Amounts are whole cents; debit is plus, credit is minus.
// Nothing here decides a tax or valuation question: it books what the file says and
// reports what doesn't fit.

import { parseDocument } from "yaml";
import { z } from "zod";
import { parseCsv } from "./bank-export.ts";

// ---------------------------------------------------------------- amounts

const TERM = String.raw`\d+(?:\.\d{1,2})?`;
const SUM = new RegExp(String.raw`^-?\s*${TERM}(?:\s*[+-]\s*${TERM})*$`);

/** "12.5", "-3" or a visible sum like "100.00 - 21.50 + 3" in cents. */
export function cents(text: string): number {
  const s = text.trim();
  if (!SUM.test(s)) throw new Error(`"${text}" is not an amount (write 1234.56, or a sum like 100.00 - 21.50).`);
  let total = 0;
  for (const [, sign, whole, part = ""] of s.matchAll(/([+-]?)\s*(\d+)(?:\.(\d{1,2}))?/g)) {
    const v = Number(whole) * 100 + Number(part.padEnd(2, "0"));
    total += sign === "-" ? -v : v;
  }
  if (!Number.isSafeInteger(total)) throw new Error(`"${text}" is too large.`);
  return total;
}

/** 123456 -> "1.234,56" */
export function euro(c: number): string {
  const a = Math.abs(c);
  const whole = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
  return `${c < 0 ? "-" : ""}${whole},${String(a % 100).padStart(2, "0")}`;
}

// ---------------------------------------------------------------- lines of the statements

export const BALANCE_LINES = [
  "intangible", "tangible", "financial",
  "inventories", "receivables", "receivables_shareholders", "bank", "prepaid",
  "capital", "uncalled", "capital_reserve", "revenue_reserve", "carried_forward",
  "provisions", "loans", "trade_payables", "tax", "shareholders", "social_security", "other_liabilities", "deferred_income",
] as const;
export const RESULT_LINES = [
  "revenue", "other_income", "materials", "personnel", "depreciation", "other_expenses",
  "interest_income", "interest_expense", "income_tax", "other_tax",
] as const;
export type Line = (typeof BALANCE_LINES)[number] | (typeof RESULT_LINES)[number];
const ASSETS: readonly Line[] = BALANCE_LINES.slice(0, 8);
const EQUITY: readonly Line[] = BALANCE_LINES.slice(8, 13);
const DEBTS: readonly Line[] = BALANCE_LINES.slice(13);
const isResult = (l: Line) => (RESULT_LINES as readonly string[]).includes(l);

// ---------------------------------------------------------------- the file

// Everything is read as text ("failsafe"): account 0480 keeps its zero, amounts stay exact.
const text = z.string().trim().min(1);
const amount = z.string().transform((s, ctx) => {
  try {
    return cents(s);
  } catch (e) {
    ctx.addIssue({ code: "custom", message: (e as Error).message });
    return z.NEVER;
  }
});
const day = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s), "must be a date YYYY-MM-DD");
const positive = amount.refine((c) => c > 0, "must be more than 0; swap debit and credit instead");
const vat = amount.refine((c) => c >= 0, "must not be negative");

const rule = z.strictObject({
  date: day.optional(),
  amount: amount.optional().describe("As in the statement: minus for money going out."),
  direction: z.enum(["in", "out"]).optional(),
  counterparty: text.optional(),
  text: text.optional(),
  to: text.optional().describe("The other account."),
  split: z.array(z.strictObject({ to: text, amount: positive, label: text, source: text.optional() })).min(2).optional(),
  skip: text.optional().describe("Why these rows are not booked, e.g. the other statement already has them."),
  label: text.optional(),
  source: text.optional(),
});

const statementText = {
  title: text,
  intro: text.optional(),
  notes_title: text.optional(),
  notes: z.array(text).default([]),
  numbered: z.enum(["true", "false"]).default("false"),
};

export const booksSchema = z.strictObject({
  company: z.strictObject({ name: text, address: text, register: text, place: text, signer: text }),
  period: z.strictObject({ from: day, to: day }),
  version: z.string().regex(/^[\w.-]+$/, "letters, digits, dot and dash only"),
  status: z.enum(["draft", "final"]),
  accounts: z.record(z.string(), z.strictObject({ name: text, line: z.enum([...BALANCE_LINES, ...RESULT_LINES]) })),
  opening: z.record(z.string(), amount),
  creditors: text.optional().describe("Account for supplier invoices."),
  input_vat: text.optional().describe("Account for deductible VAT."),
  invoices: z.array(z.strictObject({ date: day, account: text, net: positive, vat, vat_note: text.optional(), label: text, source: text })).default([]),
  entries: z.array(z.strictObject({ date: day, debit: text, credit: text, amount: positive, label: text, source: text })).default([]),
  statements: z.array(z.strictObject({
    account: text,
    file: text,
    columns: z.strictObject({ date: text, amount: text, counterparty: text.optional(), text: text.optional() }),
    closing: amount.describe("Closing balance as printed by the bank."),
    rules: z.array(rule),
  })).default([]),
  expected: z.array(z.strictObject({ accounts: z.array(text).min(1), amount, source: text })).default([]).describe("Balances known from elsewhere: a tax notice, an open bill."),
  liabilities_due_within_year: z.literal("all").optional().describe("Shows that all debts are due within a year. Leave out otherwise and explain in the notes."),
  opening_balance_sheet: z.strictObject({ ...statementText, compare_label: text.optional(), compare: z.partialRecord(z.enum(BALANCE_LINES), amount).optional() }).optional(),
  annual_accounts: z.strictObject({
    ...statementText,
    previous_result: z.partialRecord(z.enum(RESULT_LINES), amount).optional(),
    previous_label: text.optional(),
    appropriation: z.array(z.strictObject({ label: text, amount, previous: amount.optional() })).default([]),
  }),
});
export type Books = z.infer<typeof booksSchema>;

export function parseBooks(yaml: string): Books {
  const doc = parseDocument(yaml, { schema: "failsafe" });
  if (doc.errors.length) throw new Error(`The books file is not valid YAML: ${doc.errors[0].message}`);
  const r = booksSchema.safeParse(doc.toJS());
  if (r.success) return r.data;
  throw new Error("The books file has mistakes:\n" + r.error.issues.map((i) => `- ${i.path.join(".") || "(top)"}: ${i.message}`).join("\n"));
}

// ---------------------------------------------------------------- calculation

export type Posting = { date: string; debit: string; credit: string; amount: number; label: string; source: string };
export type Lines = Record<Line, number>;
export type Result = {
  postings: Posting[];
  opening: Record<string, number>;
  closing: Record<string, number>;
  /** Balance sheet lines at the start and end, assets plus and liabilities and equity minus. */
  openingLines: Lines;
  closingLines: Lines;
  profit: number;
  checks: { name: string; ok: boolean; detail: string }[];
  warnings: string[];
};

const has = (hay: string | undefined, needle: string | undefined) => needle === undefined || (hay ?? "").toLowerCase().includes(needle.toLowerCase());

/** `files` gives the content of each statement file by the name used in the books. */
export function calculate(books: Books, files: Record<string, string>): Result {
  const problems: string[] = [];
  const warnings: string[] = [];
  const checks: Result["checks"] = [];
  const check = (name: string, got: number, want: number, source: string) =>
    checks.push({ name, ok: got === want, detail: got === want ? `${euro(got)} (${source})` : `calculated ${euro(got)}, should be ${euro(want)}, difference ${euro(got - want)} (${source})` });
  const { from, to } = books.period;
  if (from > to) problems.push("The period ends before it starts.");
  const known = (a: string | undefined, where: string) => {
    if (a === undefined) problems.push(`${where}: no account given.`);
    else if (!Object.hasOwn(books.accounts, a)) problems.push(`${where}: account ${a} is not in the chart of accounts.`);
  };

  const postings: Posting[] = [];
  const post = (p: Posting) => {
    const where = `${p.date} ${p.label}`;
    known(p.debit, where);
    known(p.credit, where);
    if (p.debit === p.credit) problems.push(`${where}: debit and credit are the same account.`);
    if (p.date < from || p.date > to) problems.push(`${where}: the date is outside the period.`);
    postings.push(p);
  };

  for (const a of Object.keys(books.opening)) {
    known(a, "Opening balance");
    if (Object.hasOwn(books.accounts, a) && isResult(books.accounts[a].line)) problems.push(`Opening balance: ${a} is an income or expense account and starts at 0.`);
  }

  const seen = new Set<string>();
  for (const i of books.invoices) {
    const where = `Invoice ${i.date} ${i.label}`;
    known(books.creditors, `${where} (creditors)`);
    const key = `${i.source}|${i.label}|${i.net}`;
    if (seen.has(key)) warnings.push(`${where} is in the list twice.`);
    seen.add(key);
    post({ date: i.date, debit: i.account, credit: books.creditors ?? "", amount: i.net, label: i.label, source: i.source });
    if (!i.vat) continue;
    known(books.input_vat, `${where} (input VAT)`);
    if (!i.vat_note && Math.abs(i.vat * 100 - i.net * 19) > 100 && Math.abs(i.vat * 100 - i.net * 7) > 100) {
      warnings.push(`${where}: VAT ${euro(i.vat)} is neither 19 % nor 7 % of ${euro(i.net)}. Check the invoice, or say why in vat_note.`);
    }
    post({ date: i.date, debit: books.input_vat ?? "", credit: books.creditors ?? "", amount: i.vat, label: `${i.label} (Vorsteuer)`, source: i.source });
  }
  for (const e of books.entries) post(e);

  for (const s of books.statements) {
    known(s.account, s.file);
    if (!Object.hasOwn(files, s.file)) {
      problems.push(`${s.file}: file not read.`);
      continue;
    }
    const [head = [], ...rows] = parseCsv(files[s.file].replace(/^\uFEFF/, ""));
    const col = (name: string | undefined) => {
      if (name === undefined) return -1;
      const i = head.indexOf(name);
      if (i < 0) problems.push(`${s.file}: no column "${name}" (it has ${head.join(", ")}).`);
      return i;
    };
    const c = { date: col(s.columns.date), amount: col(s.columns.amount), counterparty: col(s.columns.counterparty), text: col(s.columns.text) };
    if (c.date < 0 || c.amount < 0) continue;
    s.rules.forEach((r, n) => {
      if ([r.to, r.split, r.skip].filter((x) => x !== undefined).length !== 1) problems.push(`${s.file}, rule ${n + 1}: give exactly one of to, split or skip.`);
      if (r.to !== undefined && !r.label) problems.push(`${s.file}, rule ${n + 1}: label is missing.`);
    });
    const used = new Set<number>();
    for (const row of rows) {
      const date = row[c.date] ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        problems.push(`${s.file}: "${date}" is not a date YYYY-MM-DD.`);
        continue;
      }
      if (date < from || date > to) continue;
      const who = c.counterparty < 0 ? "" : row[c.counterparty];
      const what = c.text < 0 ? "" : row[c.text];
      const where = `${s.file}: ${date} ${row[c.amount]} ${who} ${(what ?? "").replace(/\s+/g, " ").slice(0, 60)}`.trim();
      let v: number;
      try {
        v = cents(row[c.amount]);
      } catch (e) {
        problems.push(`${where}: ${(e as Error).message}`);
        continue;
      }
      if (v === 0) continue;
      const hits = s.rules
        .map((r, n) => ({ r, n }))
        .filter(({ r }) =>
          (r.date === undefined || r.date === date) && (r.amount === undefined || r.amount === v) &&
          (r.direction === undefined || (r.direction === "in") === v > 0) && has(who, r.counterparty) && has(what, r.text));
      if (hits.length !== 1) {
        problems.push(hits.length ? `${where}: rules ${hits.map((h) => h.n + 1).join(" and ")} both match; make them narrower.` : `${where}: no rule matches, so it is not booked.`);
        continue;
      }
      const { r, n } = hits[0];
      used.add(n);
      if (r.skip) continue;
      const parts = r.split ?? [{ to: r.to ?? "", amount: Math.abs(v), label: r.label ?? "", source: undefined }];
      const sum = parts.reduce((t, p) => t + p.amount, 0);
      if (sum !== Math.abs(v)) problems.push(`${where}: the parts add up to ${euro(sum)}, not ${euro(Math.abs(v))}.`);
      for (const p of parts) {
        post({ date, debit: v > 0 ? s.account : p.to, credit: v > 0 ? p.to : s.account, amount: p.amount, label: p.label, source: p.source ?? r.source ?? s.file.split("/").pop()! });
      }
    }
    s.rules.forEach((_, n) => !used.has(n) && warnings.push(`${s.file}: rule ${n + 1} matched no row.`));
  }
  if (problems.length) throw new Error("The books can't be calculated yet:\n" + problems.map((p) => `- ${p}`).join("\n"));

  const opening: Record<string, number> = {};
  const closing: Record<string, number> = {};
  for (const a of Object.keys(books.accounts)) closing[a] = opening[a] = books.opening[a] ?? 0;
  for (const p of postings) {
    closing[p.debit] += p.amount;
    closing[p.credit] -= p.amount;
  }
  const lines = (b: Record<string, number>) => {
    const l = Object.fromEntries([...BALANCE_LINES, ...RESULT_LINES].map((k) => [k, 0])) as Lines;
    for (const [a, v] of Object.entries(b)) l[books.accounts[a].line] += v;
    return l;
  };
  const openingLines = lines(opening);
  const closingLines = lines(closing);
  const profit = 0 - RESULT_LINES.reduce((t, k) => t + closingLines[k], 0);

  check("Opening balances add up to 0", Object.values(opening).reduce((a, b) => a + b, 0), 0, "opening");
  for (const s of books.statements) check(`Closing balance ${s.account} ${books.accounts[s.account].name}`, closing[s.account], s.closing, "bank statement");
  for (const e of books.expected) {
    e.accounts.forEach((a) => known(a, "expected"));
    if (problems.length) throw new Error(problems.join("\n"));
    check(`Balance ${e.accounts.join(" + ")}`, e.accounts.reduce((t, a) => t + closing[a], 0), e.amount, e.source);
  }
  const app = books.annual_accounts.appropriation;
  if (app.length) check("Result and carried forward amounts give the accumulated result", profit + app.reduce((t, a) => t + a.amount, 0), profit - closingLines.carried_forward, "appropriation");
  for (const [when, l] of [["opening", openingLines], ["closing", closingLines]] as const) {
    for (const k of ASSETS) if (l[k] < 0) warnings.push(`${k} is negative in the ${when} balance sheet: it may belong to the liabilities.`);
    for (const k of DEBTS) if (l[k] > 0) warnings.push(`${k} is a claim, not a debt, in the ${when} balance sheet: it may belong to the assets.`);
  }
  return { postings, opening, closing, openingLines, closingLines, profit, checks, warnings };
}

// ---------------------------------------------------------------- statements (HGB layout)

export type Row = { style: "head" | "item" | "of" | "total" | ""; label: string; values: (number | null)[] };

/** Balance sheet (§ 266 HGB, short form), one column per set of lines. `profit` is not yet in carried_forward. */
export function balanceSheet(cols: { lines: Partial<Lines>; profit: number; allDueWithinYear?: boolean }[]) {
  const col = (f: (g: (...k: Line[]) => number, c: (typeof cols)[number]) => number) =>
    cols.map((c) => f((...k) => k.reduce((t, x) => t + (c.lines[x] ?? 0), 0), c));
  const debt = (...k: Line[]) => col((g) => 0 - g(...k));
  // "#I" and "#1" are numbered after empty lines are left out, from the start under each heading.
  const rows = (list: [Row["style"], string, number[], boolean?][]): Row[] => {
    let n = 0;
    return list.filter(([, , v, always]) => always || v.some((x) => x !== 0)).map(([style, label, values]) => {
      if (style === "head") n = 0;
      if (/^#/.test(label)) n++;
      return { style, label: label.replace(/^#I/, ["", "I", "II", "III", "IV", "V"][n]).replace(/^#1/, String(n)), values };
    });
  };

  const accumulated = col((g, c) => 0 - g("carried_forward") + c.profit);
  const equity = col((g, c) => 0 - g(...EQUITY) + c.profit);
  // More debts than assets: the gap is shown on the asset side (§ 268 (3) HGB).
  const gap = equity.map((e) => Math.max(0, -e));
  const total = col((g) => g(...ASSETS)).map((v, i) => v + gap[i]);
  const other: Line[] = ["tax", "shareholders", "social_security", "other_liabilities"];
  const liabilities: Line[] = ["loans", "trade_payables", ...other];
  const assets = rows([
    ["head", "A. Anlagevermögen", col((g) => g("intangible", "tangible", "financial")), true],
    ["item", "#I. Immaterielle Vermögensgegenstände", col((g) => g("intangible"))],
    ["item", "#I. Sachanlagen", col((g) => g("tangible"))],
    ["item", "#I. Finanzanlagen", col((g) => g("financial"))],
    ["head", "B. Umlaufvermögen", col((g) => g("inventories", "receivables", "receivables_shareholders", "bank")), true],
    ["item", "#I. Vorräte", col((g) => g("inventories"))],
    ["item", "#I. Forderungen und sonstige Vermögensgegenstände", col((g) => g("receivables", "receivables_shareholders"))],
    ["of", "davon gegen Gesellschafter", col((g) => g("receivables_shareholders"))],
    ["item", "#I. Kassenbestand und Guthaben bei Kreditinstituten", col((g) => g("bank"))],
    ["head", "C. Rechnungsabgrenzungsposten", col((g) => g("prepaid"))],
    ["head", "D. Nicht durch Eigenkapital gedeckter Fehlbetrag", gap],
    ["total", "Summe Aktiva", total, true],
  ]);
  const uncalled = debt("uncalled");
  const liabilitiesRows = rows([
    ["head", "A. Eigenkapital", equity.map((e) => Math.max(0, e)), true],
    ["item", "#I. Gezeichnetes Kapital", debt("capital"), true],
    ["item", "nicht eingeforderte ausstehende Einlagen", uncalled],
    ["of", "eingefordertes Kapital", uncalled.some((v) => v) ? debt("capital", "uncalled") : uncalled],
    ["item", "#I. Kapitalrücklage", debt("capital_reserve")],
    ["item", "#I. Gewinnrücklagen", debt("revenue_reserve")],
    ["item", accumulated.every((v) => v <= 0) ? "#I. Bilanzverlust" : accumulated.every((v) => v >= 0) ? "#I. Bilanzgewinn" : "#I. Bilanzgewinn / Bilanzverlust (-)", accumulated, true],
    ["item", "Nicht durch Eigenkapital gedeckter Fehlbetrag", gap],
    ["head", "B. Rückstellungen", debt("provisions"), true],
    ["head", "C. Verbindlichkeiten", debt(...liabilities), true],
    ["item", "#1. gegenüber Kreditinstituten", debt("loans")],
    ["item", "#1. aus Lieferungen und Leistungen", debt("trade_payables")],
    ["item", "#1. sonstige Verbindlichkeiten", debt(...other)],
    ["of", "davon aus Steuern", debt("tax")],
    ["of", "davon gegenüber Gesellschaftern", debt("shareholders")],
    ["of", "davon im Rahmen der sozialen Sicherheit", debt("social_security")],
    ["of", "davon mit einer Restlaufzeit bis zu einem Jahr", debt(...liabilities).map((v, i) => (cols[i].allDueWithinYear ? v : 0))],
    ["head", "D. Rechnungsabgrenzungsposten", debt("deferred_income")],
    ["total", "Summe Passiva", col((g, c) => c.profit - g(...EQUITY, ...DEBTS)).map((v, i) => v + gap[i]), true],
  ]);
  return { assets, liabilities: liabilitiesRows, total, equity };
}

const RESULT_LABELS: Record<(typeof RESULT_LINES)[number], string> = {
  revenue: "Umsatzerlöse",
  other_income: "Sonstige betriebliche Erträge",
  materials: "Materialaufwand und bezogene Leistungen",
  personnel: "Personalaufwand",
  depreciation: "Abschreibungen",
  other_expenses: "Sonstige betriebliche Aufwendungen",
  interest_income: "Zinsen und ähnliche Erträge",
  interest_expense: "Zinsen und ähnliche Aufwendungen",
  income_tax: "Steuern vom Einkommen und vom Ertrag",
  other_tax: "Sonstige Steuern",
};

const resultName = (v: (number | undefined)[]) =>
  v.every((x) => x === undefined || x >= 0) ? "Jahresüberschuss" : v.every((x) => x === undefined || x < 0) ? "Jahresfehlbetrag" : "Jahresüberschuss / Jahresfehlbetrag (-)";

/** Profit and loss account (§ 275 (2) HGB), income plus and expenses minus; last year's figures as written in the books. */
export function profitAndLoss(books: Books, r: Result): Row[] {
  const { previous_result: prev, appropriation } = books.annual_accounts;
  const rows: Row[] = [];
  let n = 0;
  const add = (style: Row["style"], label: string, v: number, p?: number) => rows.push({ style, label: `${++n}. ${label}`, values: prev ? [v, p ?? 0] : [v] });
  for (const k of RESULT_LINES) {
    const v = 0 - r.closingLines[k];
    if (v || prev?.[k]) add("", RESULT_LABELS[k], v, prev?.[k]);
  }
  const before = prev && Object.values(prev).reduce((a, b) => a + b, 0);
  add("total", resultName([r.profit, before]), r.profit, before);
  if (appropriation.length) {
    for (const a of appropriation) add("", a.label, a.amount, a.previous);
    const now = r.profit + appropriation.reduce((t, a) => t + a.amount, 0);
    const then = before === undefined ? undefined : before + appropriation.reduce((t, a) => t + (a.previous ?? 0), 0);
    const both = [now, then ?? now];
    add("total", both.every((v) => v <= 0) ? "Bilanzverlust" : both.every((v) => v >= 0) ? "Bilanzgewinn" : "Bilanzgewinn / Bilanzverlust (-)", now, then);
  }
  return rows;
}
