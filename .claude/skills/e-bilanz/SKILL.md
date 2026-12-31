---
name: e-bilanz
description: Prepare, check, send or correct the E-Bilanz (the electronic balance sheet for the German tax office, § 5b EStG) of a small company on eBilanz-Online (ebilanzonline.de), including the account list (Kontennachweis) that is mandatory for years from 2025. The assistant imports and checks everything; the user types the tax number and sends. Use when the user mentions E-Bilanz, eBilanz-Online, Kontennachweis, XBRL or Taxonomie, or files a company's tax returns after its annual accounts. Read the scaryletters and online-forms skills first.
---

# E-Bilanz

The E-Bilanz sends a company's balance sheet and profit and loss account to the tax office as data. ELSTER has no form for it. This skill covers **eBilanz-Online** by the Bundesanzeiger Verlag, a paid website. The rules of `online-forms` apply: who types what, reading back after saving, the list of choices, proof.

Written from one session in December 2026 with one faulty transmission and its correction. Sites and law change; trust what you see, and look the rules up for the year at hand.

## The mistake to avoid

**What the page lists is not what the site sends.** The page "Detailinformationen zu Positionen / Kontennachweis" showed every account, but the transmitted file held only a few of them: without a further step the site sends only the accounts of positions marked `[MK]`. Neither the site's pre-check nor the transmission complained about it, and the correction cost a second credit.

So before the user sends, both must be true:

1. The account list was added and saved explicitly (step 5).
2. The number of accounts in the **print preview** equals the number in the books, and their amounts match (step 7).

Never tell the user "all accounts are in" from the page alone. For the corrected report, preview and transmitted file agreed; whether the preview would have shown the gap in the first one was not tested. So the final proof is the transmitted file (step 9).

**Why it matters.** For financial years starting after 31.12.2024, every account with a balance behind each position must be sent (number, name, balance), for every kind of balance sheet, also in a liquidation (§ 5b (1) EStG; [BMF letter of 2025-06-10](https://betriebs-berater.ruw.de/news/media/2/BMF-Schreiben-17367.pdf)).

## Steps

### 1. Figures

Start from approved annual accounts (`annual-accounts` skill) and write an answer sheet (`online-forms`). The E-Bilanz follows **tax** values: note every difference from the commercial accounts and why. Look at last year's E-Bilanz for the positions used, and keep them unless they were wrong. Write down the number of accounts with a balance or movement; it is the control figure for everything below.

### 2. Account and credits

The user signs in and accepts terms and agreements themselves. One credit ("Guthaben") is used per valid transmission, so a correction costs another. Check the balance ("Protokoll der Transaktionen") before starting. Buying credits is the user's step. If one company's credits pay for another's report, note who owes whom.

### 3. Company and report

- Register number without a trailing letter ("HRB 12345", not "HRB 12345 B").
- The postcode counts only when picked from the suggestion list; type it with real keystrokes.
- The new report asks for the basis (commercial or tax balance sheet), the kind of balance sheet (Bilanzart), the taxonomy and the report parts. The Bilanzart is a decision for the user: for a full year in the middle of a liquidation, "Liquidationszwischenbilanz" fits by its name; no official explanation was found.
- Creating the report saves a draft and costs nothing.

### 4. Import accounts and balances

Report dashboard, "Import (Optional)". Two Excel files, in this order:

| Import | Columns |
|---|---|
| Kontenzuordnung (Mapping) | account, name, taxonomy ID (e.g. `de-gaap-ci_bs.ass.currAss.cashEquiv.bank`) |
| Kontensalden für Zuordnung | account, name, balance at the closing date; **credit balances negative** |

- Before uploading: all balances including the result accounts add up to 0.00, and both files hold the same accounts.
- Store text in the usual Excel way (shared strings). With inline strings the site found no columns.
- Account numbers are text, so that leading zeros survive.
- Assign the columns by hand on the second page, then read back which position each account landed on.

Not covered by the import, typed by hand: loss or profit carried forward and the year's result inside equity, "Ergebnisverwendung", "Steuerlicher Betriebsvermögensvergleich", "Anlagenspiegel", and the general details (GCD). Close the calendar pop-up with Escape after each date, or it garbles the next one.

### 5. Account list: the step that is easy to miss

1. Open "Detailinformationen zu Positionen / Kontennachweis".
2. "Optionen", then **"Alle gemappten Konten hinzufügen"**, and confirm. This replaces changes made to the list by hand.
3. "Bearbeiten". Values typed by hand have no account number, and saving fails with "Kontonummer ist ein Pflichtfeld":
   - carried forward: enter the account from the books; if the figure nets several accounts, say so in the description;
   - the year's result: it has no account, so remove the line from the list. The amount stays in the balance sheet.
4. "Speichern", then read the list back: lines = control figure plus the lines added by hand.
5. Read the balance sheet again: no amount may have changed.

Repeat this step after every new import.

### 6. General details and tax number

- The user types the 13-digit tax number and presses "Speichern" at the top. Leaving the page without it loses the number. Read it back.
- **"13stellige Steuernummer" appears twice**: once for the company, once under "Mutterunternehmen" (parent company). Without a parent company the second stays empty.
- "Fertigstellungsstatus" is "endgültig" for the version that counts.

### 7. Check before sending

On the page "Übertragung" (tell the user not to send yet):

1. **"Vorab-Validierung"**: the user clicks it, since the result opens in a pop-up; ask them to leave it open and look at it with a screenshot. "Es wurden keine Fehler gefunden" does not mean the account list is complete.
2. **"Druckvorschau als PDF"**: the user saves it to Downloads. Under "Detailinformationen", compare every account and amount with the books and count them. Check status, tax number, and that no parent company is given.

If the count is wrong, go back to step 5.

### 8. Sending is the user's

Show the ELSTER certificate file in Finder. The user picks it, leaves "dauerhaft speichern" on "Nein", types the password, accepts the terms and sends, once. Say beforehand what it costs. If a purchase or an error appears, they stop and tell you.

### 9. Afterwards

The result page must show date and time. The user saves "PDF anschauen" (transmission record) and "XBRL-Datei anschauen" (the data really sent). Count the accounts in it:

```bash
grep -o '<[^/>]*accountbalances.accountNumber[^>]*>[^<]*' sent.xbrl | wc -l
```

The same with `positionName` and `amount` lists the rest. For each position the accounts must add up to its amount, and every amount must equal the answer sheet. Then file record, data and a screenshot, and log them with `matter_update`. If something is missing, say so plainly and offer a correction.

Next come corporate tax and trade tax in ELSTER (`company-tax-returns`).

## Correcting a sent E-Bilanz

- There is no copy function: change the same report. The sent version stays under the site's transmissions; keep your own files of it too.
- Set "Status des Berichts". Same figures with more detail: "identischer Abschluss mit differenzierteren Informationen". Changed figures: "berichtigt" or "geändert", which mean different things in tax law (§ 4 (2) EStG), so look it up and let the user decide.
- Compare the new file with the old one: only the intended differences.
- It costs another credit. The user decides whether to send it.
