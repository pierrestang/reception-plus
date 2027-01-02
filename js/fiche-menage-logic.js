// Fiche ménage : logique de conversion des exports Thaïs (Menage_AAAA-MM-JJ.csv) en fiche Excel de la gouvernante.
// Recopiée TELLE QUELLE de fiche-menage-reference.html (version autonome testée sur de vrais exports) :
// parsing CSV, règles métier (A/R/D, ARRIVEE, PAX, BED, INFOS) et mise en forme du fichier Excel (ExcelJS 4.4.0).
// Ne pas modifier sans accord. Ajouts du 3 déc. 2026 (demandés par l'utilisateur), marqués « [ajout] » :
//  - notes des séjours (texte sous le nom du client dans Thaïs) reportées dans INFOS ;
//  - prolongation : départ et arrivée du même client le même jour (Thaïs fait un check-out puis un check-in) → R ;
//  - champs « notes » (INFOS sans l'état), « etat » (PROPRE / EN VÉRIF / SALE) et « arriveeDate » ;
//  - Excel : ROOM = numéro seul, ARRIVEE au format 12-12 (en gras le jour même), ROOM plus large et plus gros, STATUS (colonne G) puis INFOS en dernier (colonne H, seule plus large), légende sur B:D.
// La ligne « export » en bas permet de l'utiliser comme module.
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];

function decodeBytes(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch (e) { return new TextDecoder('windows-1252').decode(buf); }
}

function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ';') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.some(v => v.trim() !== '')).map(r => {
    const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o;
  });
}

/* "(1j / 2j)\nNOM2 pers.\n2 adultes\nD" -> {pax, note} */
function parseStay(cell) {
  if (!cell || !cell.trim()) return null;
  const lines = cell.split(/\n/).map(l => l.trim()).filter(Boolean);
  let pax = null, name = ''; const notes = [];
  for (const l of lines) {
    const m = l.match(/(\d+)\s*pers\./i);
    if (m) { pax = +m[1]; name = l.slice(0, m.index).trim(); continue; }   // [ajout] nom du client, collé devant le chiffre
    if (/^\(\s*\d+j\s*\/\s*\d+j\s*\)$/i.test(l) || /^\d+\s*(adultes?|enfants?|bébés?)$/i.test(l)) continue;
    notes.push(l);
  }
  return { pax, note: notes.join(' '), name };
}
/* [ajout] même client au départ et à l'arrivée (prolongation) */
function sameGuest(a, b) {
  const n = s => (s || '').toUpperCase().replace(/\s+/g, ' ').trim();
  return !!(a && b && n(a.name) && n(a.name) === n(b.name));
}
/* [ajout] une note de séjour utile pour INFOS (pas un simple code lit déjà dans BED) */
function stayNote(s) {
  const t = (s && s.note || '').trim();
  if (!t) return '';
  const b = parseBed(t);
  return b.code && !b.extra ? '' : t;
}

/* "2pax xx" / "XXC ( lit du bas)" / "2pax Double" -> {code, extra} */
function parseBed(comment) {
  let s = (comment || '').trim();
  if (!s || /^recouche$/i.test(s)) return { code: '', extra: '' };
  s = s.replace(/^\d+\s*pax\s*/i, '');
  const m = s.match(/^(xxc|xx|dc|double|d)\b\s*(.*)$/i);   // [ajout] « xxd » retiré (pas dans la légende) le 3 déc. 2026
  if (!m) return { code: '', extra: s };
  let code = m[1].toUpperCase(); if (code === 'DOUBLE') code = 'D';
  const extra = m[2].replace(/^\(\s*/, '').replace(/\s*\)$/, '').trim();
  return { code, extra };
}

function fmtShort(d) { return d.getDate() + '-' + MOIS[d.getMonth()]; }
/* [ajout] date d'arrivée au format 12-12 (jour-mois, sans l'année) */
function fmtArrivee(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}`;
}
function fmtLong(d) { return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
function roomKey(ch) { const m = ch.match(/^\s*(\d+)/); return m ? m[1] : ch.trim(); }

/* days: [{date: Date, rows: [...]}] triés, le premier = jour de la fiche */
function buildFiche(days) {
  const today = days[0];
  const later = days.slice(1).map(d => ({ date: d.date, byRoom: new Map(d.rows.map(r => [roomKey(r['Chambre']), r])) }));
  const out = [];
  for (const r of today.rows) {
    const statut = r['Statut'] || '';
    const dep = parseStay(r['Départs']), ec = parseStay(r['En cours']), arr = parseStay(r['Arrivées']);
    let code = '', prolongation = false;   // [ajout] prolongation repérée (signalée à l'écran)
    if (/ferm|hors|bloq/i.test(statut)) code = 'F';
    else if (/recouche/i.test(statut)) code = 'R';
    else if (dep && arr && sameGuest(dep, arr)) { code = 'R'; prolongation = true; }   // [ajout] prolongation
    else if (dep && arr) code = 'D/A';
    else if (dep) code = 'D';
    else if (arr) code = 'A';

    let arrivee = '', pax = '', bed = { code: '', extra: '' }, next = null;   // [ajout] next gardé pour INFOS
    if (code === 'R') {
      const s = ec || arr || dep; pax = s && s.pax ? s.pax : '';
    } else if (code !== 'F') {
      if (arr) next = { date: today.date, pax: arr.pax, comment: r['Commentaire'], note: stayNote(arr) };
      else {
        for (const d of later) {
          const rr = d.byRoom.get(roomKey(r['Chambre']));
          const a = rr && parseStay(rr['Arrivées']);
          if (a) { next = { date: d.date, pax: a.pax, comment: rr['Commentaire'], note: stayNote(a) }; break; }
        }
      }
      if (next) { arrivee = fmtShort(next.date); pax = next.pax || ''; bed = parseBed(next.comment); }
      if (!bed.code) { const b = parseBed(r['Commentaire']); if (b.code) bed = b; }
    }
    let infos = '';
    if (code === '' || code === 'A') infos = statut.toUpperCase();
    if (bed.extra) infos = (infos ? infos + ' ' : '') + bed.extra;
    // [ajout] notes des séjours : recouche → séjour en cours ; sinon note du client qui part, puis de celui qui arrive
    const notesSejour = [];
    if (code === 'R') notesSejour.push(stayNote(ec || arr || dep));
    else if (code !== 'F') {
      if (dep && stayNote(dep)) notesSejour.push('Départ : ' + stayNote(dep));
      if (arrivee && next && next.note) notesSejour.push(next.note);
    }
    for (const t of notesSejour.filter(Boolean)) infos = (infos ? infos + ' · ' : '') + t;

    // [ajout] pour l'aperçu du site (l'Excel garde INFOS tel quel) : INFOS sans l'état de la chambre, et l'état à part
    const notes = [bed.extra, ...notesSejour].filter(Boolean).join(' · ');
    const etat = /v[ée]rif/i.test(statut) ? 'EN VÉRIF' : /propre/i.test(statut) ? 'PROPRE' : /sale/i.test(statut) ? 'SALE' : '';

    out.push({ level: r['Etage'] || '', room: r['Chambre'], code, arrivee, pax, bed: bed.code, infos, notes, etat, arriveeDate: arrivee && next ? next.date : null, prolongation });
  }
  return { date: today.date, title: fmtLong(today.date), rows: out };
}

const FILLS = { 'A': '92D050', 'R': 'C76FC7', 'D/A': 'FFD966', 'D': '9DC3E6', 'F': 'E6B8B7', '': 'FFF2CC' };
const LEGENDE = [
  ['A', 'Arrivée', 'A'], ['R', 'Recouche', 'R'], ['D/A', 'Départ / arrivée', 'D/A'], ['D', 'Départ', 'D'], ['F', 'Fermée', 'F'],
  ['D', '1 lit double'], ['XX', '2 lits simples'], ['DC', '1 lit double + canapé ouvert'], ['XXC', '2 lits simples + canapé ouvert']
];
const COMMUNS = ['Ski room', 'Spa', 'Toilette', 'Salle de conférence', 'Ascenseur'];   // [ajout] « Ski room » en deux mots

async function buildXlsx(ExcelJS, fiche) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Ménage', {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }, horizontalCentered: true }
  });
  // [ajout] 3 déc. 2026 : ROOM = numéro seul (colonne étroite), ARRIVEE en clair, INFOS (notes) et STATUS (état) séparés
  // [ajout] toutes les colonnes de la même largeur, sauf INFOS, plus large et en dernier
  ws.columns = [{ width: 10 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 34 }];
  const thin = { style: 'thin', color: { argb: 'FF000000' } };
  const box = { top: thin, left: thin, bottom: thin, right: thin };
  const fill = hex => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex } });
  const font = { name: 'Calibri', size: 10 };

  ws.mergeCells('A1:A2'); ws.mergeCells('B1:H1');
  ws.getCell('A1').value = 'LEVEL'; ws.getCell('B1').value = fiche.title;
  ['ROOM', 'A/R/D', 'ARRIVEE', 'PAX', 'BED', 'STATUS', 'INFOS'].forEach((h, i) => { ws.getRow(2).getCell(i + 2).value = h; });
  for (const rr of [1, 2]) for (let c = 1; c <= 8; c++) {
    const cell = ws.getRow(rr).getCell(c);
    cell.font = { ...font, bold: true }; cell.alignment = { horizontal: 'center', vertical: 'middle' }; cell.border = box;
  }
  let n = 3;
  for (const r of fiche.rows) {
    const row = ws.getRow(n++);
    const num = roomKey(r.room);
    row.values = [r.level === '' ? '' : (isNaN(+r.level) ? r.level : +r.level), isNaN(+num) ? num : +num, r.code, r.arriveeDate ? fmtArrivee(r.arriveeDate) : r.arrivee, r.pax, r.bed, r.etat, r.notes];
    row.height = 17;   // [ajout] 15 → 17 pour le numéro de chambre en 13 pt
    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.fill = fill(FILLS[r.code] || FILLS['']); cell.border = box;
      // [ajout] numéro de chambre plus gros et en gras ; arrivée du jour et état en gras ; SALE en rouge
      const auj = r.arriveeDate && r.arriveeDate.getTime() === fiche.date.getTime();
      const gras = c === 2 || c === 7 || (c === 4 && auj);
      cell.font = { ...font, ...(c === 2 ? { size: 13 } : {}), bold: gras, ...(c === 7 && r.etat === 'SALE' ? { color: { argb: 'FFA01B12' } } : {}) };
      cell.alignment = { vertical: 'middle', horizontal: c === 8 ? 'left' : 'center' };
    }
  }
  n += 1;
  const start = n;
  LEGENDE.forEach((l, i) => {
    const row = ws.getRow(start + i);
    row.getCell(1).value = l[0]; row.getCell(2).value = l[1];
    ws.mergeCells(start + i, 2, start + i, 4);   // [ajout] libellé sur B:D
    for (const c of [1, 2, 3, 4]) {
      const cell = row.getCell(c);
      cell.border = box; cell.font = font; cell.alignment = { horizontal: 'center', vertical: 'middle' };
      if (l[2] && c >= 2) cell.fill = fill(FILLS[l[2]]);
    }
  });
  COMMUNS.forEach((t, i) => {
    const cell = ws.getRow(start + i).getCell(8);   // [ajout] parties communes sous INFOS (colonne H)
    cell.value = t; cell.border = box; cell.font = font; cell.alignment = { horizontal: 'center' };
  });
  ws.pageSetup.printArea = 'A1:H' + (start + LEGENDE.length - 1);
  return wb.xlsx.writeBuffer();
}

export { MOIS, decodeBytes, parseCSV, parseStay, parseBed, fmtShort, fmtArrivee, fmtLong, roomKey, buildFiche, FILLS, LEGENDE, COMMUNS, buildXlsx };
