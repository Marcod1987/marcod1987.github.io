#!/usr/bin/env node
// Apre e richiude i file cifrati del sito di famiglia. Serve solo Node, nessuna installazione.
//   CHIAVE=... node strumenti/sito.mjs apri    <cartella>   decifra tutto nella cartella (nuova)
//   CHIAVE=... node strumenti/sito.mjs chiudi  <cartella>   controlla i dati, cifra e aggiorna il sito
//   CHIAVE=... node strumenti/sito.mjs prova                verifica che tutto ciò che è pubblicato si apra
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const CASA = join(dirname(fileURLToPath(import.meta.url)), '..'), D = join(CASA, 'd')
const K = Buffer.from((process.env.CHIAVE ?? '').trim(), 'base64url')
const esci = m => { console.error('ERRORE: ' + m); process.exit(1) }
if (K.length !== 32) esci('manca la CHIAVE giusta (quella dopo #k= nel link di famiglia)')
const cifra = b => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', K, iv); return Buffer.concat([iv, c.update(b), c.final(), c.getAuthTag()]) }
const decifra = b => { const d = createDecipheriv('aes-256-gcm', K, b.subarray(0, 12)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]) }
const indice = () => { try { return JSON.parse(decifra(readFileSync(join(D, 'm.bin')))) } catch { esci('la CHIAVE non apre il sito') } }
const tipi = { webp: 'image/webp', json: 'application/json', js: 'text/javascript', gz: 'application/gzip' }
const elenco = (c, r = c) => readdirSync(c).flatMap(n => { const p = join(c, n); return statSync(p).isDirectory() ? elenco(p, r) : [relative(r, p).split(sep).join('/')] })
const misura = b => { // larghezza e altezza di un webp
  const t = b.toString('latin1', 12, 16)
  if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]
}
function controlla(c, file) {
  const guai = [], ok = (v, m) => { if (!v) guai.push(m) }, data = s => /^\d{4}-\d\d-\d\d$/.test(s ?? '') && !isNaN(Date.parse(s))
  let d; try { d = JSON.parse(readFileSync(join(c, 'data.json'), 'utf8')) } catch (e) { esci('data.json non è un JSON valido: ' + e.message) }
  const imm = n => file.includes(`img/${n}.webp`), num = v => typeof v === 'number' && isFinite(v) && v > 0
  for (const k of ['bambino', 'mamma', 'apertura']) ok(typeof d[k] === 'string' && d[k], `manca "${k}"`)
  for (const k of ['aggiornato', 'ultimaMestruazione', 'dataPresunta']) ok(data(d[k]), `data sbagliata in "${k}"`)
  for (const k of ['novita', 'misure', 'emoglobina', 'tappe', 'confronti', 'referti', 'album', 'lunghezze']) ok(Array.isArray(d[k]), `"${k}" deve essere un elenco`)
  if (guai.length) esci(guai.join('\n'))
  d.novita.forEach((x, i) => ok(data(x.data) && x.tema && x.titolo && x.testo && imm(x.immagine), `novita ${i + 1}: campo mancante o immagine inesistente`))
  d.tappe.forEach((x, i) => ok(data(x.da) && (!x.a || data(x.a)) && x.titolo && x.testo && imm(x.immagine), `tappe ${i + 1}: campo mancante o immagine inesistente`))
  d.album.forEach((x, i) => ok(data(x.data) && x.titolo && imm(x.img), `album ${i + 1}: campo mancante o foto inesistente`))
  d.misure.forEach((x, i) => { ok(data(x.data) && ['referto', 'a voce'].includes(x.fonte), `misure ${i + 1}: data o fonte sbagliata`); for (const k of ['HC', 'AC', 'FL', 'BPD', 'peso']) ok(x[k] == null || num(x[k]), `misure ${i + 1}: ${k} non è un numero`); if (x.HC && x.BPD) ok(x.HC > 2 * x.BPD, `misure ${i + 1}: testa e BPD incompatibili`) })
  ok(d.misure.some(x => x.HC && x.AC && x.FL), 'serve almeno una misura completa')
  for (let i = 1; i < d.misure.length; i++) ok(d.misure[i].data >= d.misure[i - 1].data, 'misure: non sono in ordine di data')
  d.emoglobina.forEach((x, i) => ok(data(x.data) && x.valore > 4 && x.valore < 20, `emoglobina ${i + 1}: valore non plausibile`))
  d.referti.forEach((x, i) => ok(data(x.data) && x.tipo && x.titolo && x.testo && (x.valori ?? []).every(v => v.length === 2 && v.every(q => typeof q === 'string')), `referti ${i + 1}: campo mancante`))
  if (d.scollamento) ok(data(d.scollamento.data) && num(d.scollamento.lungo) && num(d.scollamento.largo), 'scollamento: campo mancante')
  if (guai.length) esci('il sito NON è stato toccato.\n' + guai.join('\n'))
}
const [, , cosa, dove] = process.argv
if (cosa === 'apri') {
  if (!dove || (existsSync(dove) && readdirSync(dove).length)) esci('indica una cartella nuova o vuota')
  const m = indice(); for (const [p, x] of Object.entries(m)) { const f = join(dove, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, decifra(readFileSync(join(D, x.n)))) }
  console.log(`Aperti ${Object.keys(m).length} file in ${dove}`)
} else if (cosa === 'chiudi') {
  if (!dove || !existsSync(join(dove, 'data.json')) || !existsSync(join(dove, 'app.js'))) esci('cartella non valida: mancano data.json o app.js')
  const file = elenco(dove).sort(); controlla(dove, file); mkdirSync(D, { recursive: true })
  const m = {}, vivi = new Set(['m.bin']); let nuovi = 0
  for (const p of file) {
    const b = readFileSync(join(dove, p)), n = createHmac('sha256', K).update(p + '\0').update(b).digest('hex').slice(0, 24) + '.bin', e = p.split('.').pop()
    m[p] = { n, t: tipi[e] ?? 'application/octet-stream', ...(e === 'webp' ? { d: misura(b) } : {}) }; vivi.add(n)
    if (!existsSync(join(D, n))) { writeFileSync(join(D, n), cifra(b)); nuovi++ }
  }
  writeFileSync(join(D, 'm.bin'), cifra(Buffer.from(JSON.stringify(m))))
  let via = 0; for (const n of readdirSync(D)) if (!vivi.has(n)) { rmSync(join(D, n)); via++ }
  console.log(`Sito richiuso: ${file.length} file, ${nuovi} nuovi o cambiati, ${via} superati tolti`)
} else if (cosa === 'prova') {
  const m = indice(); for (const [p, x] of Object.entries(m)) { try { decifra(readFileSync(join(D, x.n))) } catch { esci('non si apre ' + p) } }
  console.log(`Tutto a posto: ${Object.keys(m).length} file si aprono`)
} else esci('usa: apri <cartella> | chiudi <cartella> | prova')
