---
name: annual-accounts
description: Prepare, recalculate or review the annual accounts (Jahresabschluss) of a small company the user runs or liquidates - bookkeeping from bank statements and invoices, balance sheet, profit and loss account, a liquidation's opening balance sheet - with a calculation that can be repeated and checked. Use when the user asks for a Jahresabschluss, Bilanz, GuV, Liquidationseröffnungsbilanz or closing accounts, wants accounts checked or calculated again, or changes a figure in them. Read the scaryletters skill first.
---

# Annual accounts

All figures come from one file, the **books** (`books.yaml`): chart of accounts, opening balances, invoices, year-end entries, and rules for the bank statements. The tool `accounts_build` calculates everything else and checks it. Never work out a figure by hand and never correct one in a PDF or workbook: change the books and calculate again.

For small companies with few bookings, in German commercial-law layout (HGB, short form). Not covered: payroll, stock, foreign currency, consolidated accounts, the E-Bilanz (`e-bilanz` skill) and tax returns (`company-tax-returns` skill).

## Who decides

You prepare; the user, or the person who signs for the company, decides and is responsible. Your reading of tax or company law is not advice: name the source and say what is uncertain. **Ask before booking a judgement**, each with its amount and effect on the result: what software or devices are still worth, provisions, claims that may not exist, corrections of earlier years. Write the answer and its date into the entry's `source`.

## Where

`Entities/<Company>/<finance folder>/Jahresabschluss <year>/books.yaml`. Bank statements stay where they are (`bank_export` writes `transactions.csv`; for other accounts save the provider's export as CSV with dates `YYYY-MM-DD` and amounts like `-12.34`). The assistant's folder must be on this computer.

## Steps

1. **Collect.** Last year's adopted accounts and its account balances, statements for every account the company has, all invoices of the year and those of the next months that belong to it, tax notices, contracts. Name what is missing instead of guessing it.
2. **Write the books.** Opening balances are last year's closing balances; explain every difference. Read amounts and VAT from the invoice itself, not from the bank.
3. **Calculate** with `accounts_build` (without `write`). It refuses a bank row that no rule or more than one rule matches, unknown accounts, dates outside the period and entries without a source. Fix the books, not the check. Go through each warning.
4. **Review** (below).
5. **Write** with `write: true`: `Jahresabschluss`, `Buchhaltung` (workbook with all bookings) and, if given, `Eröffnungsbilanz`, next to the books. Existing files are never overwritten: raise `version`. Move replaced versions into `Ersetzt (<version>)`. Look at every page before showing it.
6. **Approval.** Show result, equity, total, what changed since the last version and the open judgements. Only after the user's yes: `status: final` (removes the draft line), a new version, `write: true`. Signing, sending to shareholders and filing each need their own yes.
7. **Record** the files with `matter_update`, with the next deadline.

## Review

Passing checks show that the books are consistent, not that they are right. So check against the documents, not against the books:

- Opening balances against last year's adopted accounts, account by account.
- `closing` is the figure the bank prints. Never copy it from a calculation.
- Every invoice once: number, date, net, VAT. Does all of it belong to this year? One invoice can cover two years or two purposes: split it.
- Invoices of the next months for work done this year; payments this year for earlier years.
- Open bills, tax debts and provisions against bills and notices: put each known balance into `expected`.
- VAT of the year against the VAT return.
- Provisions: what was used, what is still needed, what is released.
- For accounts that matter, let a second worker rebuild the result from the documents without seeing the books, and explain every difference.

Say what was not checked. This is not an audit.

## The file

Amounts have a dot and at most two decimals (`1234.56`). A visible sum (`7000.00 - 4100.00`) is allowed and better than a bare result, because it shows where a figure comes from. Balances: debit plus, credit minus. Account numbers in quotes.

```yaml
company: { name: Muster GmbH, address: "Musterweg 1, 12345 Musterstadt", register: Amtsgericht Musterstadt HRB 0000, place: Musterstadt, signer: "Anna Muster, Geschäftsführerin" }
period: { from: 2025-01-01, to: 2025-12-31 }
version: v1                    # part of the file names
status: draft                  # draft | final
accounts:                      # every account used, with its line in the statements
  "1200": { name: Bank, line: bank }
  "0800": { name: Gezeichnetes Kapital, line: capital }
  "0868": { name: Verlustvortrag, line: carried_forward }
  "0970": { name: Rückstellungen, line: provisions }
  "1600": { name: Lieferanten, line: trade_payables }
  "1576": { name: Vorsteuer 19 %, line: tax }
  "1776": { name: Umsatzsteuer 19 %, line: tax }
  "8400": { name: Erlöse 19 %, line: revenue }
  "4950": { name: Beratung, line: other_expenses }
opening: { "1200": 1300.00, "0800": -1000.00, "0868": 100.00, "0970": -400.00 }   # adds up to 0
creditors: "1600"              # supplier invoices are booked here
input_vat: "1576"
invoices:                      # books net and VAT; account 0970 = charged to a provision
  - { date: 2025-02-01, account: "4950", net: 100.00, vat: 19.00, label: Rat AG 17, source: Rechnung 17 }
entries:                       # everything else, mostly year end
  - { date: 2025-12-31, debit: "4950", credit: "0970", amount: 50.00, label: Offenlegung 2025, source: Preisliste 2025 }
statements:
  - account: "1200"
    file: ../../03 Bank/transactions.csv            # from the folder of this file
    columns: { date: date, amount: amount, counterparty: counterparty, text: text }
    closing: 2371.00           # printed by the bank
    rules:                     # each row must match exactly one; conditions: date, amount (signed), direction in/out, counterparty, text (contains)
      - { counterparty: Rat AG, direction: out, to: "1600", label: Rat AG }
      - counterparty: Kunde
        direction: in
        split: [{ to: "8400", amount: 1000.00, label: Kunde R1 }, { to: "1776", amount: 190.00, label: Kunde R1 USt }]
      # - { counterparty: Kartenanbieter, skip: booked from the card's own statement }
expected:                      # balances known from other documents
  - { accounts: ["1600"], amount: 0.00, source: keine offenen Rechnungen }
liabilities_due_within_year: all    # only if true
annual_accounts:
  title: Jahresabschluss zum 31. Dezember 2025
  intro: Kleinstkapitalgesellschaft (§ 267a HGB).
  previous_result: { revenue: 500.00, other_expenses: -600.00 }     # last year: income plus, expenses minus
  appropriation: [{ label: Verlustvortrag, amount: -100.00, previous: 0.00 }]
  notes_title: Angaben unter der Bilanz
  notes: ["Haftungsverhältnisse: keine."]
# opening_balance_sheet:       # only for a liquidation (§ 71 GmbHG)
#   title: Liquidationseröffnungsbilanz zum 1. Januar 2025
#   compare_label: 31.12.2024
#   compare: { bank: 1300.00, capital: 1000.00, carried_forward: -100.00, provisions: 400.00 }   # as printed, by line
#   notes_title: Erläuternder Bericht
#   numbered: true
#   notes: [...]
```

Optional: `vat_note` on an invoice whose VAT is neither 19 % nor 7 % (say why), `source` on a rule or a part of a split.

Lines, balance sheet: `intangible`, `tangible`, `financial`, `inventories`, `receivables`, `receivables_shareholders`, `bank`, `prepaid`; `capital`, `uncalled`, `capital_reserve`, `revenue_reserve`, `carried_forward`; `provisions`, `loans`, `trade_payables`, `tax`, `shareholders`, `social_security`, `other_liabilities`, `deferred_income`. Result: `revenue`, `other_income`, `materials`, `personnel`, `depreciation`, `other_expenses`, `interest_income`, `interest_expense`, `income_tax`, `other_tax`.

## Next year

Copy the books into the new year's folder: `opening` = the closing balances (add the result to `carried_forward`), new period, `version: v1`, `status: draft`, new `closing` and `expected`; clear invoices and entries, and keep the rules that still fit. A provision or unpaid bill from last year is an opening balance now: don't book its invoice as an expense again.
