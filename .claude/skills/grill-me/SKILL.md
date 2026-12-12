---
name: grill-me
description: 'Grilla användaren om en plan, ett beslut, en idé eller ett kanban-kort tills ni förstår den på samma sätt. Use when the user says "grill" in any form ("grill me", "grilla mig", "/grill-me"), or brings a vague idea or feature without clear scope, behaviour, edge cases or a way to tell when it is done. Also step 2 in /arbetsflode. Not for a task that is already clearly specified.'
---

# Grill me

Fortsätt ställa frågor tills ni båda förstår planen på samma sätt. Skriv på svenska.

## Varje runda

1. Lista de öppna frågor du kan ställa nu, alltså de som inte hänger på ett svar du
   fortfarande väntar på. Ställ **högst 4 per runda**, först de vars svar öppnar eller
   stänger flest andra frågor. Resten väntar till nästa runda.
2. Varje fråga förklarar saken först: vad det är (en mening), hur det fungerar i appen
   idag, ett konkret exempel (en snickare med ett ROT-jobb, en städfirma med RUT och fast
   pris, en frilansare som fakturerar ett företag) och alternativen. Använd aldrig ett
   filnamn eller en komponent som om användaren kände till den. Numrera och ge ditt
   förslag, formulerat så att "ja" godtar det:

   ❓ F1, <rubrik>: <frågan>

   ➡️ <föreslaget svar>

3. Vänta på svaren. Räkna ut vilka nya frågor svaren öppnat, och ställ nästa runda.

Slå upp fakta själv i koden, i `AGENTS.md`, i kanban-kortet
(`gh issue view <nr> -R knixan/knegarloggen`) eller i dokumentationen. Fråga bara
användaren om **beslut**.

## Frågor som ofta glöms i de här apparna

Ta med de som berör planen, hoppa över resten:

- **Vilka appar:** gäller det Knegarloggen, Hemfixloggen, Giggerloggen eller alla tre? Ska
  det se likadant ut, eller heta och bete sig olika? Passar det en frilansare eller
  städfirma, eller är det egentligen bara för hantverkare?
- **Skatteavdrag:** påverkar det ROT eller RUT? Vad händer i Giggerloggen, som inte har
  något avdrag? Privatperson eller företagskund?
- **Pengar:** påverkar det belopp, moms, fast pris eller vad som räknas som arbete?
- **Faktura och PDF:** ska det synas på fakturan som kunden får? Vad händer med jobb som
  redan är fakturerade?
- **Mobilen:** hur ser det ut på en smal telefon, på bygget eller hemma hos en kund? Får det
  plats i flikraden, eller ligger det under "Mer"?
- **Tomt läge:** inga jobb än, en kund utan jobb, ett jobb utan rader eller kund.
- **Prenumerationen:** ska det gå att använda när provperioden gått ut? Ingår det i priset?
- **Behörighet:** bara ägaren, eller också anställda när team finns? Vad ser en admin?
- **Befintlig data:** vad händer med jobb och kunder som redan finns? Behövs en migrering?
- **GDPR:** ny persondata ska med i radering av kontot och i integritetspolicyn.
  Personnummer visas bara där det behövs.

## Klart

Klart när inga öppna frågor finns kvar och inget antas utan att det sägs. Skriv då ner
vad ni kommit överens om under tre rubriker: **Det här gör vi** · **Det här gör vi inte**
· **Det här antar vi**. Högst 15 rader, så kort som möjligt. Finns en planfil: uppdatera
den och läs den från början till slut, en plan som ändrats i omgångar säger lätt emot
sig själv. Gör ingenting av planen förrän användaren bekräftat att ni är överens.
