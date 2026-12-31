---
name: company-tax-returns
description: Prepare, check or correct the yearly tax returns of a small German company (GmbH, UG) in ELSTER - corporate tax (Körperschaftsteuer, KSt 1), trade tax (Gewerbesteuer, GewSt 1 A) and VAT (Umsatzsteuererklärung), also for a company in liquidation. Works out the taxable result from the annual accounts, checks input VAT and reverse charge bill by bill, and prepares corrected returns. The user types the tax number and sends. Use when the user mentions a company's tax returns, Steuererklärung, KSt, GewSt, USt or Umsatzsteuer for a year, a late-filing notice, or a mistake in a return already sent. Read the scaryletters and online-forms skills first.
---

# Company tax returns

For small companies with few bookings, in Mein ELSTER. The rules of `online-forms` apply: who types what, reading back after saving, the list of choices, proof. Not covered: groups, foreign branches, payroll tax, monthly VAT returns, sole traders and partnerships.

Written in December 2026 from one small company's returns; what it says about ELSTER comes from those forms. Line numbers change every year: go by the label. Look rates, limits and deadlines up for the year at hand.

## Who decides

You prepare; the person who signs for the company decides and is responsible. Your reading of tax law is not advice: name the paragraph, say what is uncertain, give the effect in euros. Ask before using any judgement (what a device is still worth, whether a cost is deductible, how a year in liquidation is treated) and write the answer with its date into the answer sheet.

## Order

1. **Annual accounts**, approved by the user (`annual-accounts`).
2. **E-Bilanz** (`e-bilanz`).
3. **Corporate tax**, then **trade tax**. Both start from the same taxable result.
4. **VAT** doesn't have to wait for the others, but check it against the books before the accounts are final: a VAT mistake changes both.

**Deadlines.** Without an adviser, returns are due seven months after the end of the year (§ 149 (2) AO), unless the office asked for them earlier: read its letters. If the business activity ends during a year, that year's VAT return is due one month after the end (§ 16 (3), § 18 (3) UStG).

**Late filing** (§ 152 AO): up to 14 months after the end of the year (longer for some past years) a surcharge is at the office's discretion, later it is mandatory.

- Corporate tax and VAT: 0.25 % of the tax still due, at least 25 EUR, per started month. If nothing is due, it stays at the office's discretion.
- Trade tax: 25 EUR per started month, and after that date mandatory even when no tax is due (§ 152 (6)).

Say what one more month would cost.

## Before filling in

One answer sheet for all returns in the finance folder (e.g. `Steuererklärungen <year>/`): every value, where it comes from, and the decisions.

Collect: the approved accounts, last year's returns and **assessments** (Bescheide; they count, not the returns), the assessed losses carried forward for both taxes, the assessed contribution account (steuerliches Einlagekonto), the list of shareholders with addresses and shares, and letters from the tax office. A former adviser's return can contain mistakes: compare it with the assessment and the books before copying from it.

### From the accounts to the taxable result

Write the bridge down, line by line. Invented example:

| | EUR |
|---|---:|
| Profit in the annual accounts | 1,200.00 |
| Software made for the company's own use, added as an asset in the accounts, not allowed for tax | -900.00 |
| **Result in the tax balance sheet** (E-Bilanz, first line of the corporate tax return) | **300.00** |
| Late-filing surcharge on trade tax, booked as a cost, not deductible | +75.00 |
| **Taxable result** | **375.00** |

Look for:

- **Different values in the accounts and for tax:** software the company made for its own use may be in the accounts but not in the tax balance sheet (§ 5 (2) EStG); devices, provisions. In a liquidation, also what the opening balance sheet changed directly in equity.
- **Not deductible:** corporate tax and trade tax themselves, and the surcharges and interest on them (§ 10 no. 2 KStG, § 4 (5b) EStG; for what counts as a surcharge: § 3 (4) AO). Surcharges and interest on ordinary VAT are not on those lists. So split every such payment by tax. Also gifts over 50 EUR, 30 % of business meals and fines (§ 4 (5) EStG).
- **Benefits to shareholders** or people close to them that a stranger would not have got (rent, salary, loans, private costs): add back (§ 8 (3) KStG). Ask; the books don't show it.
- **Refunds of corporate or trade tax** booked as income are taken out again. Interest received on them is a separate question: look it up.
- **Income or costs of other years** in this year's accounts: explain them in the sheet.

**These should agree** for a simple company with a normal year. Explain every difference before the user sends:

| Value | Where |
|---|---|
| Result in the tax balance sheet | E-Bilanz = corporate tax return, annex GK |
| Taxable result before losses | corporate tax return = profit in the trade tax return, before its additions and reductions |
| Loss carried forward, start | each return = last assessment for that tax (the two can differ) |
| VAT of the year | VAT return = this year's VAT postings, apart from cents; without balances of earlier years and payments |

**Losses at the end of the year** are worked out for each tax separately:

- Corporate tax: start + this year's loss - carried back - used. A loss goes back to the two years before unless the company applies to leave it, for both years together (§ 10d (1) EStG). In a loss year after a profitable one, show the effect and let the user decide.
- Trade tax: from the result after additions and reductions; no carry-back (§ 10a GewStG).
- When more than half of the shares changed hands within five years, both can be lost (§ 8c KStG, § 10a GewStG). With large profits only part of a loss can be used.

The forms take whole euros. Note how you rounded, and use the same figure everywhere.

## Corporate tax (KSt 1)

Usual annexes for a small company: GK (result), ZVE (taxable income), Verluste, WA (further details) and KSt 1 F (contribution account). A former adviser's return shows which were used. Fill the pages that apply; the form calculates totals, which you compare with the sheet.

- **Shareholders.** All of them with their share. Those below 1 % could be entered as one sum; the form then still wanted a street and town, so a note such as "entfällt (Sammelposition)" went in. "Changed since last year" covers new addresses and corrected percentages too. Answering yes brings up the question about a change of control (§ 8c KStG), which can cost the losses: answer it from who really held which shares, and show the user.
- **Contracts with shareholders** or people close to them, made or changed in the year: ask the user, then search the files. Say what was not searched.
- **Additional explanations** ("Ergänzende Angaben"): a text there sends the return to a person for review. Use it when something needs explaining, and tell the user what it causes. Keep it to the facts.
- **Contribution account.** Last year's assessed balances are the opening ones. Compare them with what shareholders really paid in beyond the share capital (capital reserve). If money paid in is missing there, tell the user: when it is paid back later, it can count as a taxable dividend. The assessment can normally only be contested within one month (§ 355 AO); later remedies are uncertain.
- "Detaillierte Steuerberechnung" starts a download, it doesn't open a page.

## Trade tax (GewSt 1 A)

Mostly the main form: activity (25 characters at most), places of business, profit, additions (rent, interest, licences), loss carried forward. ELSTER asks for the part of licence fees paid abroad (§ 50a EStG) whenever licences are entered; whether ordinary software subscriptions count there is a judgement to note. The tax office assesses the base; depending on the town, the bill comes from the town.

## VAT (Umsatzsteuererklärung)

Make a list of every bill of the year (number, date, period of service, addressee, net, VAT, how treated), not just totals. For each one:

1. **Whose bill is it?** Only VAT on services for this company's own business, with a proper invoice, can be deducted (§ 15 (1) no. 1 UStG). An invoice over 250 EUR must name the company with its address (§ 14 (4) UStG, § 33 UStDV). With sister companies, or an old name or address, open the PDF: a bank payment doesn't show the addressee. A bill of another company paid by mistake is a claim against that company, not a cost.
2. **Which year?** The deduction belongs to the period in which the service was done *and* the company had the invoice (§ 15 (1) no. 1 UStG). A bill for December that arrives in January belongs to the later year, so note when it arrived. Paid in advance: invoice plus payment is enough. This is only about VAT; the cost itself stays in the year of the service.
3. **Already deducted?** Compare bills around the turn of the year with last year's VAT accounts, line by line. "Probably not claimed yet" is not enough. Each bill counts once.
4. **Reverse charge?** Suppliers abroad (cloud, software) often bill without VAT; the company then owes the VAT and can usually deduct it in the same return (§ 13b, § 15 (1) no. 4 UStG). The payment stays the same, so it is easily forgotten: go through the bank and card statements for foreign suppliers. Not every bill without VAT is one: bank and payment fees can be exempt, so read the invoice. EU suppliers and others have separate lines. Timing: EU services, the month of the service; others, the invoice date, at the latest the end of the month after the service; **paid in advance, the month of payment** (§ 13b (1), (2), (4)).
5. **A foreign supplier charged German VAT:** check whether it was entitled to (its German VAT number, the invoice text). If reverse charge applies, the company owes that VAT whatever the invoice says, and the VAT on the invoice is not deductible. Ask for a corrected invoice.
6. **Credit notes** change the deduction in the period of the price change (§ 17 UStG). A corrected or reissued invoice can work back to the original's year: look it up for the case.

First check whether the company is a small business for VAT (§ 19 UStG) or has exempt sales: then it can deduct nothing, or only part, and may still owe reverse-charge VAT.

Own sales: with VAT on payments received (Ist-Versteuerung) the day of payment decides, otherwise the service. See last year's return for which one applies.

In the form, ELSTER calculates 19 % from the whole-euro amount, so the result can differ from the books by some cents: accept it and note it. The tax on reverse-charge lines is typed by hand, together with its base; with only one of the two the page doesn't save.

The amount due is payable one month after the return arrives (§ 18 (4) UStG), without a bill. **Does the office collect it?** Only with a SEPA mandate: look for earlier debits on the bank statement or a mention in an assessment. Without one the user must transfer it in time; put that date into the matter as `deadline`. Waiting for a debit that never comes costs 1 % per started month (§ 240 AO).

## Correcting a return

**Must it be corrected?** If the user finds that a return led to too little tax, it has to be corrected without delay (§ 153 AO), also for small amounts and when an adviser made the mistake. Tell the user plainly and give the amount. The law asks for two things: tell the office at once, then correct. If the figures need more than a few days, a short ELSTER message goes first; the user sends it.

**Stop if the user knew of the mistake when filing, or may have been careless.** A corrected return can then count as a voluntary disclosure with strict rules (§ 371 AO). Say so and advise a tax lawyer or adviser before anything is sent.

A correction that lowers the tax takes effect only once the office agrees (§ 168 AO). For VAT, a new full return with "Berichtigte Steuererklärung" ticked is enough; for an assessed corporate or trade tax return look the way up first.

**How:**

1. Compare the sent return (the transmission record, not your notes) with the right values, in a table with the reason for every change. Look for other mistakes in the same return, so that one correction is enough, but don't let the search delay telling the office.
2. If it was sent from this ELSTER account: "Meine Formulare", "Übermittelte Formulare", open the entry, "Diese Daten in neues Formular übernehmen". This copies everything including the tax number. **Choose the year:** the next year is preselected. A return sent by an adviser is not in the list and has to be typed in full.
3. Tick "Berichtigte Steuererklärung", change only what the table says, and read all other values against the first return.
4. Mistakes that move an amount from one year to another need both years corrected, or a reason why not. Name the total over both years.

**"Still to pay" shows the whole tax.** The form only knows advance payments, not what was paid on the first return. Tell the user before they see it: expected is only the difference. That the office nets it this way was not yet seen in a bank statement when this was written. Put expected amount and date into the matter and check the bank afterwards. If the office collects the full amount again, the user calls it first; whether to have the bank return the debit is their decision.

**What else changes?** A VAT correction can change that year's profit, and with it the E-Bilanz, corporate tax and trade tax of the same year. Show the effect. Whether a small amount may go into the next open year instead is a judgement for the user (§ 4 (2) EStG for the tax balance sheet).

## Company in liquidation

- **Only corporate tax** can cover the liquidation as one period, which should not exceed three years (§ 11 KStG). The office may still ask for single years: follow its letter; if there is none, ask it through ELSTER. The return asks for the date of dissolution.
- **Trade tax and VAT returns stay due every year.** The trade income of the whole liquidation is spread over its years (§ 16 GewStDV), so corporate and trade tax results need not match then. Watch the short deadline for the last VAT return (above).
- **No payout to shareholders** before all of this is true: one year has passed since the call to creditors was published, all debts are paid or secured (§ 73 GmbHG; the liquidator is personally liable), the last assessments are in, and open taxes are covered.
- **What a payout is for tax** must be worked out before it is made: repaid share capital, contribution account or dividend. On dissolution, paid-in share capital is credited to the contribution account (§ 28 (2) KStG); what the account doesn't cover counts as a dividend, and tax may have to be withheld. Apart from share capital, distributable profit counts as paid out first (§ 27 (1) KStG). For payouts from the account each shareholder needs a certificate on the official form, before that year's assessment is announced; it can't be made up later (§ 27 (3), (5) KStG). Show the user the calculation and suggest an adviser for this step.

## Handing over and afterwards

As in `online-forms`: one message with the main values, your choices, what the user types and what happens when they send. One return at a time.

After sending, compare the transmission record with the sheet and file it. A corrected return has the same name as the first one: go by ticket and time. The list also shows the user's other companies; check the name before opening or copying an entry.

Then record with `matter_update`: what was sent when, the amounts due with date and whether they are collected, and which assessments are awaited. When an assessment arrives, compare it with the return at once, because the time to object is short.
