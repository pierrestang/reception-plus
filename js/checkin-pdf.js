// Lecture du PDF « Check-in » de Thaïs (2026-12-26) : chambres, dates, nuits et personnes des arrivées.
// Le PDF est lu dans le navigateur (vendor/pdfjs, Mozilla) : il n'est envoyé nulle part, et ni nom, ni e-mail, ni téléphone,
// ni montant n'en sort. Chaque réservation est recoupée (nuits, nombre de chambres, nombre de personnes) : au moindre écart,
// la chambre reçoit « alerte » (enregistrée mais plus affichée depuis le 2026-12-27, à la demande de Pierre).

// La police du PDF (Inter) utilise des dessins spéciaux pour certains caractères, lus comme des codes privés : on les retraduit.
const SPECIAUX = {
  '\ue02c': 'a', '\ue02d': 'á', '\ue035': 'â', '\ue03c': 'ä', '\ue041': 'à',
  '\ue06b': '0', '\ue06c': '1', '\ue06d': '3', '\ue06e': '4', '\ue06f': '6', '\ue070': '9',                 // chiffres du texte (4, 6 et 9 ouverts)
  '\ue071': '0', '\ue072': '1', '\ue073': '2', '\ue074': '3', '\ue075': '4', '\ue076': '5', '\ue077': '6', '\ue078': '7', '\ue079': '8', '\ue07a': '9',   // chiffres alignés (dates)
  '\ue07b': '0', '\ue07c': '1', '\ue07d': '3', '\ue07e': '4', '\ue07f': '6', '\ue080': '9',
  '\ue092': ':', '\ue094': '.', '\ue095': ':',
};
const traduire = (s) => s.replace(/[\ue000-\uf8ff]/g, (c) => SPECIAUX[c] ?? '\ufffd');
// Langue du client d'après le drapeau de Thaïs (2026-12-26) : ses couleurs exactes (dessins Twemoji), hors blanc. Francophones
// certains seulement : France et outre-mer, Monaco, pays d'Afrique où le français est langue officielle ; tout autre drapeau
// (Belgique, Suisse, Luxembourg, Canada… plusieurs langues) = anglais. Aucun drapeau dans le PDF = pas de langue.
export const FRANCOPHONES = {
  '#002495,#ed2939,#eeeeee': 'France', '#002395,#ed2939,#eeeeee': 'Wallis-et-Futuna', '#3366ff,#ffff00': 'Réunion', '#002488,#141414,#fcdd09': 'Guadeloupe',
  '#21428e,#eeeeee': 'Martinique', '#078930,#da121a,#fcdd09': 'Guyane', '#171796,#226699,#231f20,#66757f,#99aab5,#ccd6dd,#d42e11,#eeeeee,#ffac33': 'Mayotte',
  '#0035ad,#009543,#141414,#ed4135,#fae600': 'Nouvelle-Calédonie', '#083e9d,#630810,#ce1126,#eeeeee,#ff9d11': 'Polynésie',
  '#0092c8,#009543,#292f33,#bbddf5,#ca0000,#dc241f,#eeeeee,#ffcc4d': 'Saint-Pierre-et-Miquelon', '#1353b4,#5e520d,#666666,#bcad96,#ce1a24,#eace23,#eeeeee,#f6e4be': 'Saint-Barthélemy',
  '#00853f,#e31b23,#fdef42': 'Sénégal', '#009e60,#eeeeee,#f77f00': "Côte d'Ivoire", '#008751,#e8112d,#fcd116': 'Bénin', '#006a4e,#d21034,#ffce00': 'Togo',
  '#009460,#ce1126,#fcd116': 'Guinée', '#009e60,#3a75c4,#fcd116': 'Gabon', '#009543,#dc241f,#fbde4a': 'Congo', '#007fff,#ce1021,#f7d618': 'RD Congo',
};
const MONACO = '#ce1126,#eeeeee';   // mêmes couleurs que Bahreïn : seulement avec un téléphone en +377
export const langueDuDrapeau = (couleurs, telephone = '') => {
  const c = [...new Set(couleurs)].filter((x) => x !== '#ffffff' && x !== '#fefeff').sort().join(',');
  return !c ? '' : FRANCOPHONES[c] || (c === MONACO && /^.377/.test(telephone)) ? 'fr' : 'en';
};
const MOIS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
function date(t) {   // « 26déc.2026 » → 2026-12-26
  const m = t.normalize('NFC').match(/^(\d{1,2})([a-zà-ÿ]+)\.?(20\d\d)$/i); if (!m) return '';
  const i = MOIS.findIndex((x) => m[2].toLowerCase().startsWith(x)); if (i < 0) return '';
  return `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
const nuitsEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);

/** dessins : [[{ x, y, c }]], les aplats de couleur de chaque page (drapeaux).
    pages : [[{ x, y, s }]] (y vers le haut, page de 595 points de large) → [{ n, arrivee, depart, nuits, adultes, enfants, bebes, langue, alerte }] */
export function chambresDuPdf(pages, chambresHotel = null, dessins = []) {
  // Tout le document à la suite, de haut en bas : une réservation peut commencer en bas d'une page et finir sur la suivante
  const pts = pages.flatMap((p, i) => p.map((t) => ({ x: t.x, y: i * 2000 - t.y, s: traduire(t.s) }))).filter((t) => t.s.trim());
  const aplats = dessins.flatMap((p, i) => p.map((t) => ({ ...t, y: i * 2000 - t.y })));
  const debuts = pts.filter((t) => t.x < 60 && t.s.startsWith('#')).map((t) => t.y).sort((a, b) => a - b);
  // Texte (sans espaces) d'une colonne, ligne par ligne
  const lignes = (l, x0, x1) => {
    const r = [];
    for (const t of l.filter((p) => p.x >= x0 && p.x < x1).sort((a, b) => a.y - b.y || a.x - b.x)) {
      const d = r.at(-1); if (d && Math.abs(d.y - t.y) < 2.5) d.l.push(t); else r.push({ y: t.y, l: [t] });
    }
    return r.map((d) => ({ y: d.y, t: d.l.sort((a, b) => a.x - b.x).map((p) => p.s).join('').replace(/\s/g, '') }));
  };
  const sorties = [];
  debuts.forEach((y0, k) => {
    const bloc = pts.filter((t) => t.y >= y0 - 4 && t.y < (debuts[k + 1] ?? Infinity) - 4);
    const tete = bloc.filter((t) => t.y < y0 + 30);
    const arrivee = lignes(tete, 40, 135).map((l) => date(l.t)).find(Boolean) || '';
    const depart = lignes(tete, 135, 245).map((l) => date(l.t)).find(Boolean) || '';
    const [nuits, nbChambres, personnes] = lignes(tete, 250, 285).map((l) => (/^\d+$/.test(l.t) ? Number(l.t) : NaN));
    const langue = langueDuDrapeau(aplats.filter((t) => t.x > 280 && t.x < 296 && t.y > y0 - 2 && t.y < y0 + 26).map((t) => t.c), lignes(tete, 300, 420).at(-1)?.t);
    // Une chambre = une ligne « 4 pers. » ; dessous « 2 adu., 2 enf. » ; à gauche, le numéro
    const occ = lignes(bloc, 295, 385), gauche = lignes(bloc, 25, 165);
    const chambres = occ.map((o, i) => {
      const p = o.t.match(/^(\d+)pers\.?$/); if (!p) return null;
      const d = occ[i + 1]?.y - o.y < 16 ? occ[i + 1].t : '', nb = (re) => Number(d.match(re)?.[1] || 0);
      const c = { n: gauche.find((g) => Math.abs(g.y - o.y) < 3)?.t.match(/^(\d{3})(?!\d)/)?.[1] || '', arrivee, depart, nuits: 0, adultes: nb(/(\d+)adu/), enfants: nb(/(\d+)enf/), bebes: nb(/(\d+)b[bé]/) };
      c.pers = Number(p[1]);
      return c;
    }).filter(Boolean);
    const pb = [];
    if (!arrivee || !depart || !(nuitsEntre(arrivee, depart) > 0)) pb.push('dates');
    else if (nuitsEntre(arrivee, depart) !== nuits) pb.push('nombre de nuits');
    if (chambres.length !== nbChambres) pb.push('nombre de chambres');
    if (chambres.reduce((t, c) => t + c.pers, 0) !== personnes) pb.push('nombre de personnes');
    if (!chambres.length) chambres.push({ n: '', arrivee, depart, adultes: 0, enfants: 0, bebes: 0, pers: 0 });
    for (const { pers, ...c } of chambres) {
      const p2 = [...pb];
      if (!c.n || (chambresHotel && !chambresHotel.includes(c.n))) p2.push('numéro de chambre');
      if (c.adultes + c.enfants + c.bebes !== pers) p2.push("nombre d'adultes");
      sorties.push({ ...c, nuits: arrivee && depart ? nuitsEntre(arrivee, depart) : 0, ...(p2.length ? { alerte: [...new Set(p2)].join(', ') } : {}), ...(langue ? { langue } : {}) });
    }
  });
  return sorties;
}

// Aplats de couleur d'une page : { x, y (coin bas gauche), c: '#rrggbb' }
async function aplatsDe(page, OPS, k) {
  const { fnArray, argsArray } = await page.getOperatorList(), r = [], pile = [];
  const fois = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  let m = [1, 0, 0, 1, 0, 0], c = '#000000';
  fnArray.forEach((f, i) => {
    const a = argsArray[i];
    if (f === OPS.save) pile.push([m, c]);
    else if (f === OPS.paintFormXObjectBegin) { pile.push([m, c]); if (a[0]) m = fois(m, a[0]); }
    else if (f === OPS.restore || f === OPS.paintFormXObjectEnd) [m, c] = pile.pop() || [m, c];
    else if (f === OPS.transform) m = fois(m, a);
    else if (f === OPS.setFillRGBColor) c = typeof a[0] === 'string' ? a[0].toLowerCase() : `#${[...a].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    else if (f === OPS.constructPath && a[2] && (fnArray[i + 1] === OPS.fill || fnArray[i + 1] === OPS.eoFill)) {
      const [x0, x1, y0, y1] = a[2], X = [x0, x1].map((x) => m[0] * x + m[2] * y0 + m[4]), Y = [y0, y1].map((y) => m[1] * x0 + m[3] * y + m[5]);
      r.push({ x: Math.min(...X) * k, y: Math.min(...Y) * k, c });
    }
  });
  return r;
}

/** Lit un fichier PDF choisi par l'utilisateur. */
export async function lireCheckin(fichier, chambresHotel) {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const tache = pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), verbosity: 0, isEvalSupported: false });
  try {
    const doc = await tache.promise, pages = [], dessins = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), k = 595 / (page.view[2] - page.view[0]);
      pages.push((await page.getTextContent()).items.map((t) => ({ x: t.transform[4] * k, y: t.transform[5] * k, s: t.str })));
      dessins.push(await aplatsDe(page, pdfjs.OPS, k));
    }
    return chambresDuPdf(pages, chambresHotel, dessins);
  } finally { tache.destroy(); }
}
