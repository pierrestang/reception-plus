// Onglet « Check-in » des Shifts (2026-12-26) : les cartes de chambre à encoder pour les arrivées du jour affiché.
// On dépose le PDF « Check-in » de Thaïs (lu par js/checkin-pdf.js) ; une ligne par chambre : dates, nuits, nombre de cartes.
// Règle des cartes : une par chambre, deux quand il y a plus de 2 adultes (enfants et bébés ne comptent pas).
// Enregistrement dans la base partagée (js/cloud.js), magasin des checklists, sans aucune donnée personnelle :
//   « ck:checkin.<jour d'arrivée> » = { chambres: [{ n, arrivee, depart, nuits, adultes, enfants, bebes, langue?: 'fr' | 'en', alerte? }], faits: { clé: { par, le } }, le }
import { esc, toast } from './util.js?v=20261226142846';
import { sauver, checklistsLocales } from './cloud.js?v=20261226142846';
import { exigerMoi, initiales, styleAvatar, nomAffiche, allerAuJour } from './shifts.js?v=20261226142846';
import { lireCheckin } from './checkin-pdf.js?v=20261226142846';

const PRE = 'checkin.';
const lire = (jour) => checklistsLocales()[PRE + jour] || null;
const ecrire = (lots) => sauver('checklists', { ...checklistsLocales(), ...Object.fromEntries(Object.entries(lots).map(([j, v]) => [PRE + j, v])) });
export const nbCartes = (c) => (c.adultes > 2 ? 2 : 1);
const cle = (c) => `${c.n}|${c.depart}|${nbCartes(c)}`;   // chambre, dates ou nombre de cartes changés : la carte est à refaire
// Ordre d'encodage (2026-12-26) : le moins de réglages à changer sur Vision Line. Par date de fin (séjours les plus courts d'abord),
// puis par nombre de cartes ; chaque date commence par le nombre de cartes déjà réglé (1, 2 | 2, 1 | 1…). Même réglage : par chambre.
export function ordreEncodage(chambres) {
  const fins = [...new Set(chambres.map((c) => c.depart))].sort((a, b) => (a || '9').localeCompare(b || '9')), r = [];
  let regle = 1;
  for (const fin of fins) {
    const l = chambres.filter((c) => c.depart === fin).sort((a, b) => a.n.localeCompare(b.n));
    for (const nb of [regle, 3 - regle]) { const g = l.filter((c) => nbCartes(c) === nb); if (g.length) { r.push(...g); regle = nb; } }
  }
  return r;
}
const court = (j) => (j ? new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '?');
const s = (n) => (n > 1 ? 's' : '');
const hm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');

// Drapeaux dessinés (les emojis de drapeaux ne s'affichent pas sur Windows) : français = francophone, anglais = tous les autres
const DRAPEAUX = {
  fr: ['Client francophone', '<path fill="#fff" d="M0 0h24v16H0z"/><path fill="#002495" d="M0 0h8v16H0z"/><path fill="#ed2939" d="M16 0h8v16h-8z"/>'],
  en: ['Client non francophone : anglais', '<path fill="#00247d" d="M0 0h24v16H0z"/><path stroke="#fff" stroke-width="3.2" d="M0 0l24 16M24 0L0 16"/><path stroke="#cf1b2b" stroke-width="1.2" d="M0 0l24 16M24 0L0 16"/><path stroke="#fff" stroke-width="5.4" d="M12 0v16M0 8h24"/><path stroke="#cf1b2b" stroke-width="3.2" d="M12 0v16M0 8h24"/>'],
};
const drapeau = (l) => (DRAPEAUX[l] ? `<svg class="ci-drapeau" viewBox="0 0 24 16" role="img" aria-label="${DRAPEAUX[l][0]}"><title>${DRAPEAUX[l][0]}</title>${DRAPEAUX[l][1]}</svg>` : '<span></span>');

function ligne(c, fait, nouveau) {
  const nb = nbCartes(c), mot = fait ? 'Terminé' : 'À faire';
  const gens = [[c.adultes, 'adulte'], [c.enfants, 'enfant'], [c.bebes, 'bébé']].filter(([n]) => n).map(([n, l]) => `${n} ${l}${s(n)}`).join(', ');
  return `<li class="ckn-ligne ci-ligne ${fait ? 'is-fait' : ''} ${nouveau ? 'is-nouveau' : ''}">
      <span class="ci-ch">${c.n ? esc(c.n) : 'Ch. ?'}</span>
      ${drapeau(c.langue)}
      <span class="ci-dates">${esc(court(c.arrivee))} → ${esc(court(c.depart))}</span>
      <span class="ci-pilles"><span class="ckn-pille">${c.nuits} nuit${s(c.nuits)}</span><span class="ckn-pille ci-cartes ${nb > 1 ? 'is-deux' : ''}" title="${esc(gens)}">${nb} carte${s(nb)}</span>${c.alerte ? `<span class="ckn-pille ci-alerte" title="Le PDF ne se recoupe pas : ${esc(c.alerte)}">À vérifier sur Thaïs</span>` : ''}</span>
      <span class="ckn-ligne__droite">${fait ? `<span class="nd-pers ckn-qui" style="${styleAvatar(fait.par)}" title="Terminé par ${esc(nomAffiche(fait.par))} à ${hm(fait.le)}">${esc(initiales(fait.par))}</span>` : ''}<button type="button" class="nd-statut nd-statut--${fait ? 'fait' : 'afaire'}" data-ci-cocher="${esc(cle(c))}" aria-label="Chambre ${esc(c.n)} : ${mot}" title="${fait ? 'Cliquer pour remettre à faire' : 'Cliquer quand les cartes sont encodées'}">${mot}</button></span>
    </li>`;
}

const champ = '<input type="file" class="sr-only" accept="application/pdf,.pdf" data-ci-fichier>';

/** L'onglet Check-in pour le jour affiché par les Shifts. */
export function checkinDansShifts(jour) {
  const d = lire(jour);
  if (!d?.chambres?.length) return `<div class="ci-zone" data-ci-jour="${esc(jour)}">
      <label class="nd-col__vide ci-depot"><strong>Dépose ici le PDF « Check-in » de Thaïs</strong><span>ou clique pour le choisir</span>${champ}</label>
    </div>`;
  const faits = d.faits || {}, k = d.chambres.filter((c) => faits[cle(c)]).length, n = d.chambres.length, cartes = d.chambres.reduce((t, c) => t + nbCartes(c), 0);
  return `<div class="ci-zone" data-ci-jour="${esc(jour)}">
      <section class="ckn-groupe" aria-label="Cartes à encoder">
        <h2 class="nd-col__tete ci-tete"><span>Cartes à encoder</span><span class="nd-col__nb">${k} / ${n}<span class="sr-only"> chambres terminées</span></span></h2>
        <ul class="ckn-carte">${ordreEncodage(d.chambres).map((c, i, l) => ligne(c, faits[cle(c)], i > 0 && (l[i - 1].depart !== c.depart || nbCartes(l[i - 1]) !== nbCartes(c)))).join('')}</ul>
        <p class="ci-pied"><span>${n} chambre${s(n)} · ${cartes} carte${s(cartes)}</span><label class="ckn-pille ci-remplacer">Mettre à jour avec un nouveau PDF${champ}</label></p>
      </section>
    </div>`;
}

function redessiner(main) { const z = main.querySelector('.ci-zone'); if (z) z.outerHTML = checkinDansShifts(z.dataset.ciJour); }

async function importer(main, fichier) {
  if (!fichier) return;
  if (!/\.pdf$/i.test(fichier.name)) { toast('Il faut le fichier PDF « Check-in » de Thaïs'); return; }
  main.querySelector('.ci-zone')?.classList.add('is-lecture');
  let l;
  try {
    const hotel = await fetch('data/hotel.json').then((r) => r.json()).catch(() => null);
    l = await lireCheckin(fichier, hotel?.niveaux?.flatMap((x) => (x.chambres || []).map((c) => c.n)));
  } catch (e) { console.error(e); l = null; }
  main.querySelector('.ci-zone')?.classList.remove('is-lecture');
  const lues = l?.filter((c) => c.arrivee) || [];
  if (!lues.length) { toast(l ? 'Aucune arrivée trouvée : est-ce bien le PDF « Check-in » de Thaïs ?' : 'Ce PDF n\'a pas pu être lu'); return; }
  // Rangé au jour d'arrivée ; les cartes déjà faites le restent si rien n'a changé pour la chambre
  const lots = {};
  for (const c of l.sort((a, b) => a.n.localeCompare(b.n))) { const j = c.arrivee || lues[0].arrivee; (lots[j] ||= { chambres: [], faits: lire(j)?.faits || {}, le: new Date().toISOString() }).chambres.push(c); }
  ecrire(lots);
  const affiche = main.querySelector('.ci-zone')?.dataset.ciJour, jours = Object.keys(lots).sort(), av = l.filter((c) => c.alerte).length;
  if (affiche && !lots[affiche]) allerAuJour(main, jours[0]); else redessiner(main);
  toast(av ? `${l.length} chambres lues, dont ${av} à vérifier sur Thaïs` : `${l.length} chambre${s(l.length)} · arrivées du ${jours.map(court).join(', ')}`);
}

/** Branche le dépôt du PDF et les coches (une seule fois, sur <main>). */
export function bindCheckin(main) {
  main.addEventListener('change', (e) => { const f = e.target.closest('[data-ci-fichier]'); if (f) { importer(main, f.files[0]); f.value = ''; } });
  for (const t of ['dragover', 'dragleave', 'drop']) main.addEventListener(t, (e) => {
    const z = e.target.closest?.('.ci-zone'); if (!z) return;
    e.preventDefault(); z.classList.toggle('is-over', t === 'dragover');
    if (t === 'drop') importer(main, e.dataTransfer.files[0]);
  });
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ci-cocher]'); if (!b) return;
    const jour = b.closest('.ci-zone').dataset.ciJour, d = lire(jour), k = b.dataset.ciCocher; if (!d) return;
    const faits = { ...d.faits };
    if (faits[k]) delete faits[k]; else { const par = exigerMoi(); if (!par) return; faits[k] = { par, le: new Date().toISOString() }; }
    ecrire({ [jour]: { ...d, faits } }); redessiner(main);
  });
}
