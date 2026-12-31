import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

process.env.ADMIN_ASSISTANT_STATE_DIR = mkdtempSync(join(tmpdir(), "aa-accounts-"));
const { balanceSheet, calculate, cents, euro, parseBooks, profitAndLoss } = await import("../src/accounts.ts");
const { buildAccounts } = await import("../src/accounts-files.ts");

// An invented company.
const BOOKS = `
company: { name: Muster GmbH, address: "Musterweg 1, 12345 Musterstadt", register: HRB 0000, place: Musterstadt, signer: "Anna Muster, Geschäftsführerin" }
period: { from: 2025-01-01, to: 2025-12-31 }
version: v1
status: draft
accounts:
  "0480": { name: Geräte, line: tangible }
  "480": { name: Software, line: intangible }
  "1200": { name: Bank, line: bank }
  "0800": { name: Stammkapital, line: capital }
  "0868": { name: Verlustvortrag, line: carried_forward }
  "0970": { name: Rückstellungen, line: provisions }
  "1600": { name: Lieferanten, line: trade_payables }
  "1576": { name: Vorsteuer, line: tax }
  "1776": { name: Umsatzsteuer, line: tax }
  "8400": { name: Erlöse, line: revenue }
  "4830": { name: Abschreibungen, line: depreciation }
  "4950": { name: Beratung, line: other_expenses }
opening: { "0480": 300.00, "1200": 1000.00, "0800": -1000.00, "0868": 100.00, "0970": -400.00 }
creditors: "1600"
input_vat: "1576"
invoices:
  - { date: 2025-02-01, account: "4950", net: 100.00, vat: 19.00, label: Rat AG 1, source: Rechnung 1 }
  - { date: 2025-12-01, account: "0970", net: 200.00, vat: 38.00, label: Rat AG 2, source: Rechnung 2 }
entries:
  - { date: 2025-12-31, debit: "4830", credit: "0480", amount: 300.00 - 200.00, label: AfA, source: Anlagenliste }
statements:
  - account: "1200"
    file: bank.csv
    columns: { date: date, amount: amount, counterparty: counterparty, text: text }
    closing: 2071.00
    rules:
      - { counterparty: kunde, direction: in, split: [{ to: "8400", amount: 1000.00, label: Kunde }, { to: "1776", amount: 190.00, label: Kunde USt }] }
      - { counterparty: Rat AG, to: "1600", label: Rat AG }
expected:
  - { accounts: ["1600"], amount: -238.00, source: Rechnung 2 offen }
annual_accounts:
  title: Jahresabschluss zum 31. Dezember 2025
  previous_result: { revenue: 500.00, other_expenses: -600.00 }
  appropriation: [{ label: Verlustvortrag, amount: -100.00, previous: 0.00 }]
  notes: ["Keine Haftungsverhältnisse."]
opening_balance_sheet: { title: Eröffnungsbilanz, compare_label: 31.12.2024, compare: { tangible: 300.00, bank: 1000.00, capital: 1000.00, carried_forward: -100.00, provisions: 400.00 } }
`;
const BANK = `date,amount,counterparty,text
2024-12-31,-5.00,Alt,not this year
2025-03-01,1190.00,Kunde GmbH,"Rechnung, 7"
2025-03-02,-119.00,Rat AG,RNr 1
`;
const calc = (books = BOOKS, bank = BANK) => calculate(parseBooks(books), { "bank.csv": bank });

test("amounts are exact cents, also as a visible sum", () => {
  assert.equal(cents("0.1 + 0.2"), 30);
  assert.equal(cents("-1000.5"), -100050);
  assert.equal(cents("5000.25 - 1200.50"), 379975);
  for (const bad of ["1,50", "1.234", "", "1e3", "=A1", "1 2"]) assert.throws(() => cents(bad), /not an amount/, bad);
  assert.equal(euro(-123456789), "-1.234.567,89");
  assert.equal(euro(-5), "-0,05");
});

test("books, bank and year end give balanced accounts", () => {
  const r = calc();
  assert.equal(r.profit, 80000);
  assert.ok(r.checks.every((c) => c.ok), JSON.stringify(r.checks));
  assert.deepEqual(r.warnings, []);
  assert.equal(r.closing["1200"], 207100);
  assert.equal(r.closing["0970"], -20000);
  assert.equal(r.closing["0480"], 20000);
  assert.equal(r.closing["480"], 0);
  const b = balanceSheet([{ lines: r.closingLines, profit: r.profit }]);
  assert.equal(b.total[0], 227100);
  assert.equal(b.equity[0], 170000);
  assert.deepEqual(b.liabilities.at(-1)!.values, b.assets.at(-1)!.values);
  // Lines without an amount are left out and the rest is numbered through; no due dates claimed unless the books say so.
  assert.deepEqual(b.liabilities.map((x) => x.label).filter((l) => /^(I|V|\d|davon mit)/.test(l)), ["I. Gezeichnetes Kapital", "II. Bilanzgewinn", "1. aus Lieferungen und Leistungen", "2. sonstige Verbindlichkeiten"]);
  assert.deepEqual(profitAndLoss(parseBooks(BOOKS), r).at(-1), { style: "total", label: "6. Bilanzgewinn / Bilanzverlust (-)", values: [70000, -10000] });
});

test("a bank row without a rule, or with two, stops the calculation", () => {
  assert.throws(() => calc(BOOKS, BANK + "2025-04-01,-7.00,Unbekannt,x\n"), /Unbekannt x: no rule matches/);
  assert.throws(() => calc(BOOKS.replace("      - { counterparty: Rat AG,", '      - { text: RNr, to: "1600", label: x }\n      - { counterparty: Rat AG,')), /rules 2 and 3 both match/);
  assert.throws(() => calc(BOOKS.replace("amount: 190.00, label: Kunde USt", "amount: 180.00, label: Kunde USt")), /parts add up to 1\.180,00, not 1\.190,00/);
});

test("a wrong balance is reported with the difference, and nothing is written", async () => {
  const r = calc(BOOKS.replace("closing: 2071.00", "closing: 2072.00"));
  assert.match(r.checks.find((c) => !c.ok)!.detail, /difference -1,00/);
  const root = folder(BOOKS.replace("closing: 2071.00", "closing: 2072.00"));
  await assert.rejects(buildAccounts(root, "GmbH/books.yaml", true), /Nothing written, these checks fail/);
  assert.deepEqual(readdirSync(join(root, "GmbH")).sort(), ["bank.csv", "books.yaml"]);
});

test("mistakes in the file are named: unknown account, typo, missing source, other year", () => {
  assert.throws(() => calc(BOOKS.replace('credit: "0480"', 'credit: "0481"')), /account 0481 is not in the chart/);
  assert.throws(() => calc(BOOKS.replace("creditors:", "creditor:")), /creditor/);
  assert.throws(() => calc(BOOKS.replace(", source: Anlagenliste", "")), /entries\.0\.source/);
  assert.throws(() => calc(BOOKS.replace("date: 2025-02-01", "date: 2026-02-01")), /outside the period/);
  assert.throws(() => calc(BOOKS.replace("2025-02-01", "2025-02-30")), /must be a date/);
});

test("unusual VAT and an invoice listed twice are pointed out", () => {
  assert.match(calc(BOOKS.replace("vat: 19.00", "vat: 10.00").replace("closing", "closing")).warnings[0], /neither 19 % nor 7 %/);
  const line = "  - { date: 2025-02-01, account: \"4950\", net: 100.00, vat: 19.00, label: Rat AG 1, source: Rechnung 1 }\n";
  assert.match(calc(BOOKS.replace(line, line + line)).warnings[0], /in the list twice/);
});

test("more debts than assets: the gap is an asset, both sides stay equal", () => {
  const b = balanceSheet([{ lines: { bank: 1000, capital: -2500, carried_forward: 5000, trade_payables: -3500 }, profit: 0 }]);
  assert.equal(b.total[0], 3500);
  assert.equal(b.equity[0], -2500);
  assert.deepEqual(b.liabilities.at(-1)!.values, [3500]);
});

function folder(books: string) {
  const root = mkdtempSync(join(tmpdir(), "aa-books-"));
  mkdirSync(join(root, "GmbH"));
  writeFileSync(join(root, "GmbH", "books.yaml"), books);
  writeFileSync(join(root, "GmbH", "bank.csv"), BANK);
  return root;
}

test("writes PDFs and a valid workbook once, never over existing files", async () => {
  const root = folder(BOOKS);
  assert.deepEqual((await buildAccounts(root, "GmbH/books.yaml", false)).written, []);
  const r = await buildAccounts(root, "GmbH/books.yaml", true);
  assert.equal(r.written.length, 3);
  assert.equal(readFileSync(join(root, r.written[0])).toString("latin1", 0, 5), "%PDF-");
  if (process.platform !== "win32") {
    const book = join(root, r.written[1]);
    execFileSync("unzip", ["-tqq", book]);
    assert.match(execFileSync("unzip", ["-p", book, "xl/worksheets/sheet1.xml"], { encoding: "utf8" }), /<v>2071\.00<\/v>/);
  }
  await assert.rejects(buildAccounts(root, "GmbH/books.yaml", true), /already exists/);
  await assert.rejects(buildAccounts(root, "../books.yaml", false), /leaves the folder/);
});

test("statements outside the assistant's folder are refused", async () => {
  await assert.rejects(buildAccounts(folder(BOOKS.replace("file: bank.csv", "file: ../../bank.csv")), "GmbH/books.yaml", false), /leaves the folder/);
});

test("the example in the skill calculates without errors or warnings", () => {
  const skill = readFileSync(new URL("../../../.claude/skills/annual-accounts/SKILL.md", import.meta.url), "utf8");
  const example = parseBooks(skill.match(/```yaml\n([\s\S]*?)```/)![1]);
  const r = calculate(example, { [example.statements[0].file]: BANK });
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(r.checks.filter((c) => !c.ok), []);
});
