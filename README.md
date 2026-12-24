# Tuss & Lapp

Ett samarbetsspel för två mobiler. Två filtfigurer i en sylåda klipper varandra i form för att
fylla mönster, bära pärlor, gunga i garn och öppna dragkedjor. Trettio banor i tre världar, svårare och
svårare. Tre stjärnor per bana låser upp hattar och tyger.

**Spela:** öppna sidan, tryck *Spela med en kompis* och skicka länken.

## Så funkar det
- Ren HTML, CSS och JavaScript. Inget byggsteg, inga konton.
- Mobilerna kopplas direkt till varandra med WebRTC. PeerJS gratisserver används bara för att de ska hitta varandra.
- `js/sim.js` räknar ut världen exakt likadant på båda mobilerna. Bara knapptryckningar skickas.
- `js/session.js` sköter rollback: egen figur svarar direkt och kompisens rättas till i efterhand.
- `js/looks.js` är tillbehören och tygerna, `js/props.js` ritar garderobens prylar. Inget av det påverkar simuleringen.
- `js/levels.js` innehåller banorna. Höj `VERSION` i `js/main.js` och alla `?v=` i `index.html` vid varje ändring (`node tests/version.mjs` kontrollerar).

## Köra och testa
```
python3 -m http.server      # öppna http://localhost:8000
node tests/bot.mjs          # en robot spelar igenom alla banor
node tests/bot.mjs gomda    # roboten letar upp alla gömda knappar
node tests/net.mjs          # samma sak med fördröjning och tappade paket
```

## Tredjepartskod
PeerJS, polygon-clipping och qrcode-generator (MIT) samt typsnittet Fredoka (OFL). Licenser finns i `vendor/licenses`.
