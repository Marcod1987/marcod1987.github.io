# Sito di famiglia: come si aggiorna

I contenuti (testi, foto, dati) stanno in `riccardo/d/` e sono cifrati: si aprono solo con la chiave che sta nel link di famiglia, dopo `#k=`.
La chiave non va mai scritta in questo spazio, che è pubblico: né nei file, né nei messaggi di commit.

1. `export CHIAVE=...`
2. `node riccardo/strumenti/sito.mjs apri /tmp/sito` (cartella nuova, fuori da questo spazio)
3. modificare `/tmp/sito/data.json`; eventuali foto nuove in `/tmp/sito/img/nome.webp`
4. `node riccardo/strumenti/sito.mjs chiudi /tmp/sito`: controlla i dati e, se qualcosa non va, si ferma senza toccare il sito
5. `node riccardo/strumenti/sito.mjs prova`
6. `git add riccardo && git commit -m "Aggiornamento" && git push`

Il codice del sito è dentro `sorgente.tar.gz` (cifrato anche lui). Dopo una modifica al codice: `npx vite build`, poi `app.js` va in `/tmp/sito/` e il css in `riccardo/stile/`.

## Nota sotto i grafici
`notaCrescita` in data.json è facoltativa: è la frase mostrata sotto un grafico quando l'ultima misura è sopra la fascia. Va riletta a ogni nuova ecografia: aggiornala, oppure toglila se le misure sono tornate nella fascia.
