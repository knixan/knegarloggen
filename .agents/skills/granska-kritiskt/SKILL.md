---
name: granska-kritiskt
description: 'Steg 6 i arbetsflödet: granska en ändring kritiskt på fem axlar: A belopp, ROT/RUT och faktura (räknar det rätt?), B säkerhet, betalning och personuppgifter (server actions, ägarskap, Stripe, UploadThing, GDPR), C de tre apparna (rätt avdrag, texter och färger i Knegarloggen, Hemfixloggen och Giggerloggen), D UI/UX och text (mobil, tema, PDF, svenska), E befintlig data och databas (migreringar i tre databaser). Graderar fynd P0–P3 och prövar varje fynd innan rättning. Use after $granska-mot-planen, or when the user asks to review critically. Triggers on "granska kritiskt", "kritisk granskning", "red team", "är det här rätt", "$granska-kritiskt". Not a general bug hunt; run a separate code review for that.'
---

# Granska kritiskt

`$granska-mot-planen` frågar "gjorde vi det vi sa?". Det här steget frågar "är det vi sa
**rätt**, för hantverkaren, städfirman och frilansaren, och för kunden som får fakturan?".
En plan kan vara uppfylld och fakturan ändå fel i en av apparna.

## 1. Vad granskas

Jobbet sker på `main` och användaren committar själv. Diffen är därför:

- argumentet om det finns (`HEAD~3`, en commit, `#12`: commits med `#12` i meddelandet),
- annars det som inte är committat: `git status --short` och `git diff HEAD`. Nya filer
  syns inte i `git diff`, läs dem direkt.

Läs planfilen om det finns en. Kör bara de axlar diffen rör (sökvägar i `packages/app/src`
om inget annat står):

| Axel                                           | Rörs när diffen har …                                                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Belopp, ROT/RUT och faktura**             | `lib/job-schema.ts`, `components/minasidor/faktura/`, `lib/oversikt-data.ts`, `tilldelaFakturanummer`/`faktureraJobb`, satser i `brand.ts`                                      |
| **B. Säkerhet, betalning och personuppgifter** | `lib/*-actions.ts`, `lib/validering.ts`, `lib/subscription.ts`, `lib/prenumeration-regel.ts`, `lib/uploadthing.ts`, `routes/api/`, `proxy.ts`, `packages/auth`, admin, `env.ts` |
| **C. De tre apparna**                          | `brand.ts`, något i `apps/`, en ny route, delade texter, `theme.css`, ett nytt fält på kund eller jobb                                                                          |
| **D. UI/UX och text**                          | `.tsx`, `globals.css`, `theme.css`, texter, mejl, `faktura-pdf.tsx`, `packages/ui`                                                                                              |
| **E. Befintlig data och databas**              | `packages/app/prisma/`, `lib/jobb-data.ts`, något som sparas eller läses från sparad data                                                                                       |

## 2. Axlarna, vad som granskas och mot vad

**A. Belopp, ROT/RUT och faktura, mot `AGENTS.md` § Domänregler**

- Räkna ett exempel för hand med tal och jämför med vad koden ger, en gång per app: ROT
  (0,3), RUT (0,5) och inget avdrag (0). Ta också med fast pris, tomt jobb och ett belopp
  med ören. Skriv ett test om det saknas, med handräknade siffror.
- Alla belopp kommer ur `beräknaSummering`. Ingen moms- eller avdragssats skriven för hand,
  ingen beräkning i en komponent. Förhandsvisning och PDF visar samma `fakturaData`.
- Avdraget räknas bara på arbetskostnad inkl. moms, aldrig på material, resor eller övriga
  kostnader. ROT och RUT gäller bara privatpersoner.
- Fakturanummer delas ut i `tilldelaFakturanummer` (en enda SQL-sats i en transaktion) och
  aldrig av en läsning. Ett jobb som har ett nummer behåller det.
- Rör ändringen en sats eller ett tak: kontrollera mot Skatteverket, inte mot minnet.

**B. Säkerhet, betalning och personuppgifter, mot `AGENTS.md` § Domänregler**

- Varje skrivande action: `requireActiveUser`/`requireCompany` först, zod på servern,
  `companyId`-kontroll för **varje** id från klienten (även `customerId` och underrader),
  `{ ok: false, error }` på svenska. Inget `err.message` till klienten.
- En ny funktion i en `"use server"`-fil är en öppen endpoint, även om ingen knapp anropar
  den. Läsningar hör hemma i `lib/jobb-data.ts`.
- Filer går genom `validateNewUploads`, och bara filer i den här appens databas raderas:
  apparna delar UploadThing-app.
- Stripe: `metadata.app` på allt som skapas, `tillhorAppen` i webhooken,
  `kanStartaCheckout` före en ny checkout. Spärren för utgången provperiod gäller på
  servern, inte bara i `TrialGate`.
- Admin kontrolleras på servern i varje action. `role` går inte att sätta från klienten.
- Personnummer bara där det behövs, och aldrig i loggar. Ny persondata är med när kontot
  raderas och i integritetspolicyn.
- Nya miljövariabler i `lib/env.ts`, alla tre `.env.example`, README och `ci.yml`. Inga
  hemligheter i `NEXT_PUBLIC_`.
- Osäker på ett API (better-auth, Prisma, Next, Stripe)? Slå upp i dokumentationen.

**C. De tre apparna, mot `AGENTS.md` § Struktur**

- Gå igenom ändringen tre gånger: som hantverkare med ROT, som städ- eller trädgårdsfirma
  med RUT och som frilansare utan avdrag. Stämmer texten, fälten och summan i alla tre?
- Skillnader ligger som fält i `brand.ts`. Inget `brand.id === …` i en komponent, ingen
  kopierad kod, inget "ROT", "bygg" eller "hantverkare" skrivet för hand i `packages/app`.
- `skatteavdrag: null` (Giggerloggen): inga avdragsfält, ingen tom rad, ingen krasch.
- `kraverFastighet: false` (Hemfixloggen): ingen fråga om fastighetsbeteckning.
- Ny route: tunn fil i alla tre apparna, och `matcher` i varje apps `src/proxy.ts` om sidan
  ska kräva inloggning.

**D. UI/UX och text, mot `AGENTS.md` § Gör så här**

- Färger från temats tokens, så att de följer varje apps färger i ljust och mörkt läge.
- Mobil först: tryckytor, 320 px utan sidscroll, flikraden längst ner.
- Förhandsvisning och PDF: samma innehåll, sidbrytning på A4, långa namn och många rader.
- Texter: svenska, korta, säger vad användaren gör nu. Inga tankstreck mitt i meningar. En
  ruta som bara upprepar valet är meningslös.
- Skärmbilderna från `$granska-i-appen` är underlaget: titta på dem igen med de här
  frågorna.

**E. Befintlig data och databas, mot `AGENTS.md` § Databas**

- Öppna ett jobb och en faktura som sparades **före** ändringen. Visas de likadant?
- Migreringen: raderar eller döper den om något? Nya kolumner nullable eller med default?
  Säg till användaren om data försvinner. `pnpm db:reset` aldrig utan uttryckligt ja.
- Ett schema, tre databaser: är migreringen körd i alla tre, eller står det i
  sammanfattningen vad som återstår?
- Ett nytt fält på jobbet ska med i zod-schemat, `createJob`, `updateJob`, `mapJob` och
  redigeringsformuläret. Glöms ett tappas värdet tyst när jobbet redigeras.
- Vem mer läser samma fält? Sök efter fältnamnet i `packages/app/src` (översikt, jobblista,
  faktura, admin).

## 3. Underagenter, bara när diffen är stor

Är diffen stor (många filer, flera axlar) kan en underagent (`general-purpose`) ta en
axel. Högst tre samtidigt. Ge den bara: diffkommandot, planfilens sökväg, axelns frågor
ovan och raden "Granska bara, ändra inga filer, starta inga skills eller agenter."
Aldrig din egen sammanfattning av arbetet: poängen är en läsare som inte skrev koden.

## 4. Gradera, och pröva varje fynd

- **P0** fel belopp, moms eller avdrag på en faktura, fel avdrag i fel app, ett
  fakturanummer som kan dubbleras, förlorad eller läckt data, en användare ser någon annans
  data, ägarskaps- eller admin-kontroll saknas, en kund som debiteras fel
- **P1** något som inte går att göra i någon av apparna, en sparning som inte syns efter
  omladdning, ett fält som tappas vid redigering, GDPR saknas för ny data
- **P2** synligt fel som användaren märker (text, etikett, layout på telefon, kontrast, PDF)
- **P3** kantfall, kosmetik, förbättring

Ett fynd är **bekräftat** först när du reproducerat det och hittat varför. Avvisar du ett
fynd: säg mekanismen som gör att det fungerar, inte bara att det fungerade där du tittade.
Står det under "Kända luckor" i `AGENTS.md` är det inget nytt fynd, om diffen inte gör det
värre. Behövs ett beslut som bara användaren kan ta: lägg det under "Frågor".

## Ut

```
## Granska kritiskt, <axlarna som kördes>
P0/P1/P2/P3 per fynd: vad · vilken app · var (fil:rad eller skärmbild) · regel (AGENTS.md §) · bekräftat ja/nej
Avvisade: <fynd>, <varför det inte håller>
Frågor: <beslut som behövs från användaren>
Inte granskat: <axel eller app>, <varför>
```

Rätta bekräftade P0 till P2. P0 och P1 får ett test som faller före rättningen när det är
ren logik, P2 bara om samma fel kommit tillbaka. Sedan steg 6 i `$arbetsflode`.

Ett fel som är värt ett test blir ett test, inte en rad här. Den här skillen ska vara
lika kort om ett år.
