# Offgridnow — lokaal concept

Lokaal concept van de Offgridnow-website. Alleen voor goedkeuring door Chris Boer. Niets hiervan staat op GitHub of in productie.

## Openen

In PowerShell:

```powershell
cd "C:\Users\chris\Dropbox\WORKSPACES\Offgridnow website workspace"
node server.js
```

Daarna in de browser: [http://127.0.0.1:4177/](http://127.0.0.1:4177/)

Offerteformulier: [http://127.0.0.1:4177/offerte/](http://127.0.0.1:4177/offerte/)

Aanvragen worden lokaal opgeslagen in `data/bookings.json`. Er gaat geen mail uit.

## Pagina's

- `/` Home, boot en camper
- `/victron/` Victron energie voor boot en camper, inclusief `#offgrid-victron`
- `/camper/` Camper en campervan offgrid
- `/zonnepanelen/` Zonnepanelen, CIGS en BougeRV-ervaring
- `/diy-kits/` DIY-kits, samenstelling en prijs op offerte
- `/offgrid/` Offgrid systemen voor boot en camper
- `/installatie-service/` Installatie en service
- `/solararch/` Verwijzing naar Point It SolarArch, boog voor de boot
- `/offerte/` Offerteaanvraag, dezelfde setup als Point IT (`/nl/boeken/`), met camperoptie

Zie `CONTENT.md` voor gebruikte bronnen en open punten.
