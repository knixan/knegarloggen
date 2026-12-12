---
name: granska-i-appen
description: 'Steg 4 i arbetsflödet: prova en ändring i de riktiga apparna. Starta rätt app (Knegarloggen 3000, Giggerloggen 3001, Hemfixloggen 3002), logga in med testkontot, klicka flödet som en hantverkare, städfirma eller frilansare, ta och ÖPPNA skärmbilder av varje läge (ljust/mörkt, telefon/dator, 320 px, faktura), läs konsolen och jämför det som syns med det som sparats. Use after building and before /granska-mot-planen, and again after fixes that show in the UI. Triggers on "prova i appen", "testa hur det blev", "ta skärmbilder", "visuell QA", "granska i UI", "/granska-i-appen".'
---

# Granska i appen

Vitest räknar ingen layout, klickar inte som en användare och körs bara som Knegarloggen.
Ett grönt test på vad som **räknades** säger inget om vad som **syns** på en RUT-faktura i
Hemfixloggen. Det här steget fångar det.

## 1. Vilka appar ska provas?

| App          | Användare                               | Avdrag   | Start                   | Adress                  |
| ------------ | --------------------------------------- | -------- | ----------------------- | ----------------------- |
| Knegarloggen | hantverkare                             | ROT 30 % | `pnpm dev:knegarloggen` | `http://localhost:3000` |
| Giggerloggen | frilansare                              | inget    | `pnpm dev:giggerloggen` | `http://localhost:3001` |
| Hemfixloggen | tjänster i hemmet, t.ex. städ, trädgård | RUT 50 % | `pnpm dev:hemfixloggen` | `http://localhost:3002` |

- **Alla tre** när ändringen rör belopp, avdrag, fakturan, kundens uppgifter, `brand.ts`,
  delade texter eller temat.
- **Den app kortet gäller** när ändringen bara ligger i `apps/<app>`.
- **Annars** Knegarloggen och en till. Säg vilka du valt, och vilka du inte provat.

## 2. Starta

- Kolla först om en dev-server redan går på appens port. Next tillåter en dev-server per
  app-mapp, men de tre apparna kan köras samtidigt.
- Annars: kommandot ovan med `run_in_background`. Första sidan kompileras kallt, ladda den
  en gång innan du mäter. Stoppa bara servrar du startat själv.
- Öppna `localhost`, inte `127.0.0.1`: kakorna och `BETTER_AUTH_URL` gäller värdnamnet.
- **Kakor skiljs inte åt av porten.** Loggar du in i en app skrivs sessionen i de andra
  över. Använd en egen webbläsarkontext (eller profil) per app.
- Varje app har en egen databas med testdata. Kör aldrig `pnpm db:reset` eller raderar data
  för att få fram ett läge. Behövs data: skapa den via appen eller fråga.

## 3. Kom in

- **Publikt:** `/`, `/villkor`, `/integritet`, `/kontakt`, `/logga-in`, `/registrera`.
  Inloggad på `/` skickas du till `/mina-sidor`.
- **Inloggat:** `/mina-sidor` (jobb, nytt jobb, kunder, företag, inställningar,
  `jobb/<id>/skriv-ut` = fakturan). **Admin:** `/admin`.
- **Registrera inget konto själv.** Det skickar ett riktigt mejl via Resend och kräver
  bekräftad e-post. Be användaren om ett testkonto, ett per app. Skriv aldrig lösenordet i
  repot, i en skärmbild eller i chatten igen, och läs det aldrig ur `.env`.
- Demokontot från `pnpm db:seed` har inget lösenord och går inte att logga in med.
- Provperioden är 30 dagar. Visas "Provperioden har gått ut" är det spärren som fungerar:
  säg till användaren i stället för att ändra i databasen.
- Går det inte att logga in: säg det, och granska det som går att nå. Skriv vilka lägen
  du inte kunde se.

## 4. Det här får du inte klicka på utan att fråga

- **"Skapa faktura"**, eller att spara ett jobb med **Fakturerat** påslaget: delar ut ett
  fakturanummer ur företagets serie. Granska utkastet i stället.
- **"Lägg till betalning"**: öppnar Stripe. Bara i testläge, aldrig med riktiga nycklar.
- **Radera konto**, ta bort kunder eller jobb du inte skapat själv.
- **Admin:** ändra roll eller radera användare.
- **Nästa fakturanummer** under företagsuppgifter.

## 5. Verktyg och skärmbilder

- Använd skillen `browser-automation` (huvudlös webbläsare: konsol, nätverk, DOM,
  skärmbild). Har användaren Claude i Chrome eller den inbyggda webbläsaren går de också.
- Lägg egna skript och skärmbilder i scratchpad-mappen, aldrig i repot.
- **Gissa inte en etikett, slå upp den** i komponenten under
  `packages/app/src/components/minasidor/`.
- Mörkt läge: next-themes sätter klassen `.dark` på `<html>`. Välj läget i appen eller sätt
  `localStorage.theme = "dark"` före laddning, och kontrollera klassen.

## 6. Vad du provar, som användaren, inte som koden

Gå flödet från början med riktiga klick:

- **Varje läge:** tomt, fyllt, laddning, fel. Ljust och mörkt. Telefon (390 px) och dator.
  Smalaste skärmen (320 px): mät `document.documentElement.scrollWidth > clientWidth`.
- **Mobil först:** apparna används på bygget, i trapphuset och mellan kunder. Stora
  tryckytor, flikraden längst ner täcker inget, tangentbordet döljer inte spara-knappen.
- **Beloppen:** lägg in samma jobb i apparna och jämför med facit. 2 × 500 kr material,
  200 kr övrigt, 10 h à 600 kr, 50 km à 2,50 kr ger 7 325 kr exkl. och 9 156,25 kr inkl. moms.

  | App          | Avdrag           | Att betala  |
  | ------------ | ---------------- | ----------- |
  | Knegarloggen | ROT −2 250,00 kr | 6 906,25 kr |
  | Hemfixloggen | RUT −3 750,00 kr | 5 406,25 kr |
  | Giggerloggen | ingen rad alls   | 9 156,25 kr |

  Samma siffror i formulärets summering, jobblistan, förhandsvisningen och PDF:en.
  Ändrar kortet själva beräkningen: räkna om facit för hand först.

- **Rätt app:** rätt namn, logga och färger. Inget "ROT" i Hemfixloggen, inget "RUT" i
  Knegarloggen, inget av dem i Giggerloggen. Fastighetsbeteckning bara i Knegarloggen.
- **Det sparade mot det synliga:** spara, ladda om sidan, öppna igen. Står samma sak kvar
  (fast pris, avdrag, rader, bilder, datum)?
- **Ångra:** går det att ta bort en rad, byta tillbaka, slå av? Prova båda håll.
- **Det som hänger ihop:** byt kund från privat till företag, slå på fast pris, ta bort
  arbetstiden. Följer avdraget och fakturan med?
- **Faktura:** titta på förhandsvisningen och PDF:en sida vid sida (A4, sidbrytning,
  inget som klipps). Utan nummer ska det stå UTKAST.
- **Behörighet:** öppna sidan utloggad, den ska skicka till `/logga-in` också via
  direktlänk. `/admin` ska inte gå att använda som vanlig användare.
- **Texter:** svenska, inga tekniska fel ("Something went wrong", Prisma-fel),
  personnummer bara där det behövs.
- **Konsolen:** läs `console` och `pageerror` under hela körningen. Nya varningar räknas
  (hydrering, nycklar, bilder).
- **Tillgänglighet** vid nytt UI: kontrast i **varje** apps färger, etiketter på knappar
  med bara ikon, fokus synligt med tangentbordet.

## 7. Öppna bilderna

Ta en skärmbild efter varje steg och **öppna den**. En bild som aldrig öppnats är ingen
granskning. Leta efter tomma rutor, belopp som bryts över två rader, saker som sticker ut,
låg kontrast, fel färg i mörkt läge, kolumner som inte linjerar på fakturan.

## Ut

- Skärmbilderna visade i chatten (Markdown-bild med full sökväg), märkta med app.
- En kort lista: **vad jag såg** · **vad som var fel** · **vad jag inte kunde prova** (och
  varför, t.ex. en app utan testkonto, betalning, uppladdning).
- **Prova själv**, högst sex rader, så att användaren ser det med egna ögon:

  ```
  Prova själv
  • Öppna http://localhost:3002/mina-sidor/nytt-jobb i smalt fönster (Hemfixloggen)
  • Lägg in 10 h à 600 kr och slå på RUT-avdrag
  • Rätt: <exakt vad som ska synas, t.ex. RUT −3 750,00 kr, att betala 3 750,00 kr>
  • Spara och ladda om sidan, siffrorna ska stå kvar
  ```

- Fel du hittar rättas och provas om innan nästa steg. Steget är klart först när
  användaren sagt att det ser rätt ut.
