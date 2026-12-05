// Horaires du jour pour l'encart du plan : état du moment (ouvert / fermé) et semaine en cours,
// aujourd'hui en évidence. Les périodes sont dans places.json (champ horaires_hiver).
import { esc, today } from './util.js?v=20261205123035';

const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const h = (t) => { if (t === '00:00') return 'minuit'; const [hh, mm] = t.split(':'); return `${+hh}h${mm === '00' ? '' : mm}`; };
const mins = (t) => { const [hh, mm] = t.split(':'); return +hh * 60 + +mm; };
// plage [début, fin) en minutes ; une fin à minuit ou après minuit passe au lendemain (bars, boîte de nuit)
const plage = ([a, b]) => { const x = mins(a); let y = mins(b); if (y <= x) y += 24 * 60; return [x, y]; };

function joursLabel(js) {
  if (js.length === 7) return 'Tous les jours';
  const s = [...js].sort((a, b) => a - b);
  const runs = [];
  for (const j of s) { const r = runs[runs.length - 1]; if (r && j === r[1] + 1) r[1] = j; else runs.push([j, j]); }
  const lab = runs.map(([a, b]) => (a === b ? JOURS[a - 1] : b === a + 1 ? `${JOURS[a - 1]}, ${JOURS[b - 1]}` : `${JOURS[a - 1]}–${JOURS[b - 1]}`)).join(', ');
  return lab.charAt(0).toUpperCase() + lab.slice(1);
}

function statut(per, jour, now) {
  if (per.h24) return { open: true, txt: 'Ouvert 24h/24' };
  if (per.texte) return per.ferme ? { open: false, txt: 'Fermé' } : null;
  const veille = jour === 1 ? 7 : jour - 1;
  // encore ouvert sur une plage d'hier qui déborde après minuit ?
  for (const l of per.lignes || []) if (l.jours.includes(veille)) for (const p of l.h) {
    const [a, b] = plage(p); if (b > 24 * 60 && now + 24 * 60 < b && now + 24 * 60 >= a) return { open: true, txt: `Ouvert · ferme à ${h(p[1])}` };
  }
  const l = (per.lignes || []).find((x) => x.jours.includes(jour));
  for (const p of l ? l.h : []) {
    const [a, b] = plage(p);
    if (now < a) return { open: false, txt: `Fermé · ouvre à ${h(p[0])}` };
    if (now < b) return { open: true, txt: `Ouvert · ferme à ${h(p[1])}` };
  }
  // plus rien aujourd'hui : si la plage suivante démarre dans la nuit (boîte de nuit), on l'annonce
  const demain = jour === 7 ? 1 : jour + 1;
  const ld = (per.lignes || []).find((x) => x.jours.includes(demain));
  if (ld && mins(ld.h[0][0]) < 6 * 60) return { open: false, txt: `Fermé · ouvre à ${h(ld.h[0][0])}` };
  return { open: false, txt: 'Fermé pour aujourd’hui' };
}

function tableau(per, jour) {
  if (!per.lignes) return '';
  const rows = per.lignes.map((l) => ({ lab: joursLabel(l.jours), val: l.h.map(([a, b]) => `${h(a)}–${h(b)}`), today: l.jours.includes(jour) }));
  const couverts = new Set(per.lignes.flatMap((l) => l.jours));
  const fermes = [1, 2, 3, 4, 5, 6, 7].filter((j) => !couverts.has(j));
  if (fermes.length) rows.push({ lab: joursLabel(fermes), val: ['Fermé'], today: fermes.includes(jour), ferme: true });
  return `<table class="hrs__tab">${rows.map((r) => `<tr class="${r.today ? 'is-today' : ''}${r.ferme ? ' is-closed' : ''}"><th>${esc(r.lab)}</th><td>${r.val.map((v) => `<span>${esc(v)}</span>`).join('')}</td></tr>`).join('')}</table>`;
}

/** Horaires en vigueur aujourd'hui, tous présentés pareil : état du moment, puis la semaine en cours.
 *  Rien sur les périodes à venir : l'affichage bascule tout seul quand la période change. */
export function horairesHiverHTML(place) {
  const d = today(), jourISO = iso(d), jour = ((d.getDay() + 6) % 7) + 1;
  const cur = (place.horaires_hiver || []).find((p) => p.du <= jourISO && jourISO <= p.au && (p.h24 || p.lignes || p.texte));
  // pas de grille pour aujourd'hui : on affiche le texte libre des horaires s'il y en a un
  if (!cur) return place.horaires ? `<div class="hrs"><div class="hrs__head"><span class="hrs__title">Horaires</span></div><p class="hrs__texte">${esc(place.horaires)}</p></div>` : '';
  const clock = new Date(), now = clock.getHours() * 60 + clock.getMinutes();
  const st = statut(cur, jour, now);
  return `
    <div class="hrs">
      <div class="hrs__head">
        <span class="hrs__title">Horaires</span>
        ${st ? `<span class="hrs__status ${st.open ? 'is-open' : 'is-closed'}">${esc(st.txt)}</span>` : ''}
      </div>
      ${cur.texte ? `<p class="hrs__texte">${esc(cur.texte)}</p>` : cur.h24 ? '' : tableau(cur, jour)}
    </div>`;
}
