# Pick Me Up — Angular PWA

Een persoonlijke PWA met foto's, video's, quotes en anekdotes, shake-detectie, favorieten en een eenmalige welkomstpagina.

## Vereisten
- Node.js 20.19+ (of een nieuwere compatibele LTS-versie)
- npm

## Lokaal starten (Windows PowerShell)
```powershell
npm.cmd install
npm.cmd start
```
Open de getoonde localhost-URL. De bewegingssensor werkt alleen in een beveiligde context (HTTPS; localhost is een uitzondering). Voor testen op een telefoon via je lokale netwerk heb je dus een HTTPS-omgeving nodig.

## Content aanpassen
Bewerk `src/app/pick-me-up.data.ts`. Gebruik voor elk item een unieke `id`.

Quote:
```ts
{ id: 'quote-3', type: 'quote', title: 'Voor jou', content: 'Jouw eigen quote.' }
```

Anekdote/verhaal:
```ts
{ id: 'story-3', type: 'story', title: 'Weet je nog?', content: 'Jullie eigen herinnering.' }
```

Foto:
1. Plaats de afbeelding in `src/assets/photos/`.
2. Verwijs ernaar met bijvoorbeeld `image: '/assets/photos/strand.jpg'`.

Video:
1. Plaats een MP4-bestand in `src/assets/videos/`.
2. Voeg een item toe met `type: 'video'` en `image: '/assets/videos/filmpje.mp4'`.

De welkomstpagina verschijnt één keer per browser/toestel. Dit wordt bijgehouden via `localStorage` onder `pick-me-up-welcome-seen`. Favorieten worden apart opgeslagen via `pick-me-up-favorites`.

## Productiebuild
```powershell
npm.cmd run build:prod
```
De deploybare bestanden komen in `dist/pick-me-up/browser/`.

## Online zetten via Netlify
1. Zet deze projectmap in een GitHub-repository.
2. Maak een Netlify-site en koppel de repository.
3. Netlify leest de instellingen uit `netlify.toml`: build command `npm run build:prod` en publish directory `dist/pick-me-up/browser`.
4. Na deployment krijg je een HTTPS-URL. Open die op de iPhone in Safari en kies **Delen → Zet op beginscherm → Voeg toe**.

Je kunt ook later nieuwe versies publiceren door je wijzigingen naar GitHub te pushen; Netlify bouwt en publiceert die opnieuw. De service worker haalt de nieuwe app-bestanden op.

## iPhone-bewegingssensor
Open de site via HTTPS. Tik in de app op **Activeer schudfunctie** om de iOS-toestemmingsaanvraag te starten. De knop **Geef me een glimlach** blijft beschikbaar als alternatief. De schudgevoeligheid kan per toestel verschillen.

## Technische notities
- Geen backend, accounts of database nodig.
- Favorieten en de welkomststatus worden lokaal op het toestel opgeslagen; ze synchroniseren niet tussen toestellen.
- De Angular service worker cachet de app-shell; media-assets worden lazy gecachet wanneer ze worden opgevraagd.
- Video's spelen standaard gedempt, inline en in een loop af; de videobediening laat de gebruiker zelf geluid aanzetten.
- Google Fonts worden extern geladen; offline valt de browser terug op systeemfonts.
