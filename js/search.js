// Recherche globale : lieux, FAQ, événements, numéros, infos pratiques.
// Tolérante aux accents, aux fautes de frappe (1 à 2 lettres) et aux débuts de mots.
import { esc, icon, badge } from './util.js?v=20261205123035';
import { CARTE_SANS } from './pages.js?v=20261205123035';

export const norm = (s) => String(s ?? '')
  .toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const STOP = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'un', 'une', 'et', 'a', 'au', 'aux', 'en', 'pour', 'ou', 'est', 'on', 'je', 'j', 'il', 'y', 'ce', 'ca', 'quel', 'quelle', 'mon', 'ma', 'mes', 'se', 'qui', 'que', 'quoi', 'sur', 'avec']);

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev[j - 2] + 1); // inversion
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Score d'un mot de la requête contre un mot indexé (0 = rien)
function wordScore(t, w, fuzzy = true) {
  if (w === t) return 1;
  if (t.length >= 2 && w.startsWith(t)) return 0.9;
  if (t.length >= 4 && w.includes(t)) return 0.6;
  if (!fuzzy) return 0;
  if (t.length >= 4) {
    const max = t.length >= 7 ? 2 : 1;
    if (Math.abs(w.length - t.length) <= max && lev(t, w, max) <= max) return 0.75;
    // début de mot avec faute (« bonhome » → « bonhomme »), seulement pour les mots assez longs
    if (t.length >= 5 && w.length > t.length && lev(t, w.slice(0, t.length), max) <= max) return 0.65;
  }
  return 0;
}

let index = [];
let synonyms = {};

/** Construit l'index à partir des données. */
export function buildIndex(state) {
  const { places, content, categories } = state;
  const cats = Object.fromEntries(categories.map((c) => [c.id, c]));
  synonyms = Object.fromEntries(Object.entries(content.recherche_synonymes || {}).map(([k, v]) => [norm(k), v.map(norm)]));
  const E = [];
  const add = (e) => {
    e.fields = e.fields.filter((f) => f[0]).map(([text, w]) => ({ words: norm(text).split(' ').filter(Boolean), w }));
    e.digits = (e.phones || []).map((p) => p.replace(/\D/g, ''));
    E.push(e);
  };

  for (const c of categories) {
    if (c.cache && !c.dans) continue;   // les pages rangées dans une autre rubrique (dans) restent trouvables
    add({ type: 'Catégorie', title: c.libelle, sub: '', href: `#/${c.id}`, color: c.couleur, ico: c.icone, fields: [[c.libelle, 2.2]] });
  }
  for (const p of places) {
    const c = cats[p.categorie];
    if (!c) continue; // catégorie retirée du site
    const extra = (p.aussi || []).map((id) => cats[id]?.libelle).join(' ');
    add({
      type: 'Lieu', title: p.nom, href: c.cache || c.id === 'urgences' ? `#/plan?voir=${p.id}` : CARTE_SANS.has(p.categorie) ? `#/${p.categorie}/${p.id}` : `#/carte?cat=${p.categorie}&lieu=${p.id}`, color: c.couleur, ico: c.icone, place: p,
      sub: [c.libelle, p.adresse].filter(Boolean).join(' · '),
      phones: [p.telephone].filter(Boolean),
      fields: [[p.nom, 3], [c.libelle + ' ' + extra, 1.2], [p.description, 1], [p.adresse, 1], [p.conseil, 0.7], [p.horaires, 0.5], [p.prix, 0.5]],
    });
  }
  content.urgences.forEach((u) => add({
    type: 'Numéro', title: u.label, href: '#/urgences', color: cats.urgences.couleur, ico: 'phone', numero: u.numero, verify: u.a_verifier,
    sub: '', phones: [u.numero], fields: [[u.label, 3], ['urgence numero telephone', 0.8], [u.numero, 1]],
  }));
  (content.taxis?.numeros || []).forEach((u) => add({
    type: 'Numéro', title: u.label, href: '#/urgences', color: cats.urgences.couleur, ico: 'phone', numero: u.numero, verify: u.a_verifier,
    sub: 'Taxi', phones: [u.numero], fields: [[u.label, 3], ['taxi transfert gare aeroport numero telephone', 0.8], [u.numero, 1]],
  }));
  content.faq.forEach((f, i) => add({
    type: 'FAQ', title: f.q, sub: f.r, href: `#/faq/faq-${i + 1}`, color: cats.faq.couleur, ico: 'question',
    fields: [[f.q, 2], [f.r, 1]],
  }));
  content.evenements.forEach((e) => add({
    type: 'Événement', title: e.titre, sub: e.date_label, href: `#/evenements/evt-${e.id}`, color: cats.evenements.couleur, ico: 'calendar', verify: e.a_verifier,
    fields: [[e.titre, 3], [e.date_label, 1], [e.description, 0.8], ['evenement agenda animation', 0.6]],
  }));
  for (const [cid, page] of Object.entries(content.pages)) {
    const c = cats[cid];
    if (!c) continue; // page retirée du site
    (page.lignes || []).forEach((l) => add({
      type: 'Navette', title: `Ligne ${l.numero} · ${l.nom}`, sub: 'Navette gratuite', href: `#/navettes`, color: c.couleur, ico: 'bus',
      fields: [[`ligne ${l.numero} ${l.nom}`, 2.5], ['navette bus', 1.2]],
    }));
    (page.sections || []).forEach((s, si) => {
      (s.tarifs || []).forEach((t) => add({
        type: 'Tarif', title: `${t.label} : ${t.prix}`, sub: `${c.libelle} · ${s.titre}`, href: `#/${cid}/bloc-${si}`, color: c.couleur, ico: 'tag',
        fields: [[t.label, 2], [s.titre + ' forfait prix tarif', 1.2]],
      }));
      (s.items || []).forEach((it) => {
        const txt = typeof it === 'string' ? it : it.texte;
        add({
          type: 'Info', title: txt, sub: `${c.libelle} · ${s.titre}`, href: `#/${cid}/bloc-${si}`, color: c.couleur, ico: 'info',
          verify: typeof it === 'object' && it.a_verifier, phones: (txt.match(/0\d(?:[ .]?\d\d){4}/g) || []),
          fields: [[txt, 1], [s.titre, 1.2], [c.libelle, 0.6]],
        });
      });
    });
  }
  // Chambres de l'hôtel : « 104 » ou « chambre 104 » ouvre sa fiche (infos, tâches en attente, historique)
  for (const nv of state.hotel?.niveaux || []) for (const ch of nv.chambres) {
    const infos = [nv.nom, ch.terrasse ? 'terrasse' : 'sans terrasse', ch.sdb === 'PMR' ? 'salle de bain PMR' : ch.sdb === '2 SDB' ? 'deux salles de bain' : ''].filter(Boolean).join(' · ');
    add({
      type: 'Chambre', title: `Chambre ${ch.n}`, sub: `${infos} · tâches et historique`, href: `#/reparation?chambre=${encodeURIComponent(ch.n)}`, color: '#2B6CD6', ico: 'pin', chambre: ch.n,
      fields: [[`chambre ${ch.n}`, 3], ['chambre hotel', 0.6]],
    });
  }
  index = E;
}

/** Renvoie les meilleurs résultats pour une requête. */
export function search(q, limit = 9) {
  const nq = norm(q);
  if (!nq) return [];
  const raw = nq.split(' ');
  const tokens = raw.filter((t) => !STOP.has(t));
  const toks = tokens.length ? tokens : raw;
  const digits = q.replace(/\D/g, '');
  const out = [];

  for (const e of index) {
    let total = 0;
    let ok = true;
    for (const t of toks) {
      const alts = [[t, 1], ...(synonyms[t] || []).map((s) => [s, 0.85])];
      let best = 0;
      for (const [alt, k] of alts) {
        const altWords = alt.split(' ');
        for (const f of e.fields) {
          // synonyme de plusieurs mots : tous doivent être présents
          const s = Math.min(...altWords.map((aw) => Math.max(0, ...f.words.map((w) => wordScore(aw, w, k === 1)))));
          if (s) best = Math.max(best, s * f.w * k);
        }
      }
      if (/^\d+$/.test(t) && digits.length >= 3 && e.digits.some((d) => d.includes(digits))) best = Math.max(best, 3);
      if (!best) { ok = false; break; }
      total += best;
    }
    if (!ok) continue;
    if (e.fields[0]?.words.join(' ').includes(nq)) total += 1.5;  // la requête entière est dans le titre
    if (e.type === 'Lieu') total += 0.3;
    if (e.type === 'Info') total -= 0.2;
    if (e.type === 'Chambre' && toks.includes(e.chambre)) total += 3;  // « 104 » : la chambre passe devant tout
    out.push({ e, score: total / Math.max(1, toks.length) + toks.length * 0.01 });
  }
  out.sort((a, b) => b.score - a.score);
  // Évite qu'une même FAQ/info inonde la liste : max 4 infos
  const res = []; let infos = 0;
  for (const r of out) {
    if (r.e.type === 'Info' && ++infos > 4) continue;
    res.push(r.e);
    if (res.length >= limit) break;
  }
  return res;
}

// Surligne les mots de la requête dans un texte
function mark(text, q) {
  const toks = norm(q).split(' ').filter((t) => t.length >= 2 && !STOP.has(t));
  if (!toks.length) return esc(text);
  return String(text).split(/(\s+)/).map((w) => {
    const nw = norm(w);
    return nw && toks.some((t) => nw.startsWith(t)) ? `<mark>${esc(w)}</mark>` : esc(w);
  }).join('');
}

export function resultHTML(e, q, i) {
  const p = e.place;
  let detail = '';
  if (p) {
    const bits = [p.telephone && `<span class="sr__phone" data-copy="${esc(p.telephone)}">${icon('phone', 'ico--sm')}${esc(p.telephone)}</span>`, p.horaires && `<span>${icon('clock', 'ico--sm')}${esc(p.horaires)}</span>`].filter(Boolean);
    detail = bits.length ? `<span class="sr__detail">${bits.join('')}</span>` : '';
  }
  const right = e.numero ? `<span class="sr__num" data-copy="${esc(e.numero)}">${esc(e.numero)}</span>` : '';
  return `
    <a class="sr" href="${e.href}" role="option" id="sr-${i}" data-i="${i}" style="--c:${e.color}">
      <span class="sr__icon">${icon(e.ico, 'ico--sm')}</span>
      <span class="sr__main">
        <span class="sr__title">${mark(e.title, q)} ${e.verify || p?.a_verifier ? badge(p?.a_verifier_note) : ''}</span>
        ${e.sub ? `<span class="sr__sub">${mark(e.sub, q)}</span>` : ''}
        ${detail}
      </span>
      ${right}
      <span class="sr__type">${esc(e.type)}</span>
    </a>`;
}
