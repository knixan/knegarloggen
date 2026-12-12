---
name: kanban
description: 'Visa och uppdatera kanban-tavlan för Knegarloggen, Hemfixloggen och Giggerloggen (GitHub Project 15): vad som pågår, vad som är nästa kort, flytta kort mellan Backlog/In progress/Done och skapa nya kort med rätt app. Use when the user writes /kanban, "vad ska jag göra nu", "nästa kort", "uppdatera kanban", "flytta kortet", "skapa ett kort" or asks about the board/project.'
---

# /kanban – tavlan för Loggen-apparna

ID:n, kommandon och regler står i `AGENTS.md` § Kanban. Läs den delen först.

## Användning

| Användaren skriver       | Gör                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `/kanban`                | Visa tavlan (se nedan).                                                            |
| `/kanban <app>`          | Visa bara en apps kort (`knegar`, `hemfix`, `gigger`, `gemensamt`).                |
| `/kanban nästa`          | Föreslå nästa kort att jobba på, med motivering.                                   |
| `/kanban börja <sökord>` | Flytta kortet till _In progress_, läs det och sammanfatta vad som ska göras.       |
| `/kanban klar <sökord>`  | Flytta kortet till _Done_ och kontrollera att issuen är stängd.                    |
| `/kanban nytt <titel>`   | Skapa en issue, lägg den i Backlog och sätt fältet App. Oklart vilken app – fråga. |
| `/kanban städa`          | Jämför _In progress_ med koden och föreslå vad som kan flyttas.                    |

`<sökord>` är ett issuenummer (`12`, `#12`) eller matchas mot titeln (skiftlägesokänsligt).
Matchar flera kort – fråga vilket.

## Visa tavlan

1. Hämta alla kort: `gh project item-list 15 --owner knixan --format json --limit 200`.
   Fälten heter `status` och `app`.
2. Visa kort och tydligt, i den här ordningen:
   - **In progress** – alla kort, med app.
   - **Backlog** – grupperat per område (ordet före kolon i titeln: `Team:`, `GDPR:`,
     `Fortnox:`, `Design:`, `Artiklar:`, `Jobbformulär:` …), antal per område och titlarna.
   - **Done** – bara antal.
3. Avsluta med ett förslag på nästa kort (se nedan) – en mening.

## Föreslå nästa kort

- Avsluta det som pågår först. Många kort i _In progress_: föreslå vilket som är närmast klart.
- Fel belopp, fel ROT/RUT, säkerhet och juridik (bokföringslagen, GDPR) går före nya
  funktioner, och ska vara klara före lanseringen (kortet om Stripe live).
- Följ beroendena som står i korten, t.ex. att service-lagret kommer före team och REST-API.
  Ett kort vars grund inte finns än får vänta.
- Kort med app `Gemensamt` ger mest: de märks i alla tre apparna.
- Föredra kort som är små nog för en session. Är ett kort stort – föreslå att dela upp det.

## Ändra kort

- Flytta inte kort, skapa inte kort och stäng inte issues utan att användaren bett om det
  eller att det ingår i uppgiften.
- Visa vad du tänker ändra innan du ändrar fler än ett kort i taget.
- Korten är issues: `id` (`PVTI_…`) används för fälten, `content.number` för
  `gh issue view/edit/comment -R knixan/knegarloggen`.
- Ett nytt kort får samma upplägg som de andra: _Beskrivning_ och _Att göra_ med kryssrutor,
  och vad som gäller i vilken app om de skiljer sig.
- Är bara en del klar: bocka av i kortets text och låt det stå kvar i _In progress_.
- Skriv långa bodies och kommentarer i en fil i scratchpad och använd `--body-file`.
- Bekräfta efteråt med en rad per kort: `#12 Titel (Gemensamt): Backlog → In progress`.
