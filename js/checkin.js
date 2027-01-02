// Page Check-in (#/checkin ; onglet des Shifts jusqu'au 2026-12-27, maintenant dans le menu Catégories) : les cartes de chambre à encoder pour les arrivées du jour affiché.
// On dépose le PDF « Check-in » de Thaïs (lu par js/checkin-pdf.js) ; une ligne par chambre : dates, nuits, nombre de cartes.
// Règle des cartes : une par chambre, deux quand il y a plus de 2 adultes (enfants et bébés ne comptent pas).
// Enregistrement dans la base partagée (js/cloud.js), magasin des checklists, sans aucune donnée personnelle :
//   « ck:checkin.<jour d'arrivée> » = { chambres: [{ n, arrivee, depart, nuits, adultes, enfants, bebes, langue?: 'fr' | 'en', alerte? }], faits: { clé: { par, le } }, joiners?: { « chambre|départ »: 1 à 4 }, le }
// Joiner (2026-12-27) : carte en plus pour une chambre, ajoutée à la main ; un clic ouvre le choix de 0 à +4. Gardé si le PDF est redéposé.
import { esc, toast } from './util.js?v=20270102185308';
import { sauver, checklistsLocales } from './cloud.js?v=20270102185308';
import { exigerMoi, initiales, styleAvatar, nomAffiche } from './shifts.js?v=20270102185308';
import { ouvrirCalendrier } from './calendrier.js?v=20270102185308';
import { ouvrirMenu } from './menuliste.js?v=20270102185308';
import { lireCheckin } from './checkin-pdf.js?v=20270102185308';

// Jour affiché (null = aujourd'hui), avec la même barre de date que les Shifts et les Lits bébé
const cleJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const aujourdhui = () => cleJour(new Date());
let jourChoisi = null;
const jourAffiche = () => jourChoisi || aujourdhui();
const decaler = (j, n) => { const d = new Date(j + 'T12:00:00'); d.setDate(d.getDate() + n); return cleJour(d); };
const dateLongue = (j) => { const t = new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };

const PRE = 'checkin.';
const lire = (jour) => checklistsLocales()[PRE + jour] || null;
const ecrire = (lots) => sauver('checklists', { ...checklistsLocales(), ...Object.fromEntries(Object.entries(lots).map(([j, v]) => [PRE + j, v])) });
export const nbCartes = (c) => (c.adultes > 2 ? 2 : 1);
const cle = (c) => `${c.n}|${c.depart}|${nbCartes(c)}`;   // chambre, dates ou nombre de cartes changés : la carte est à refaire
const JOINERS_MAX = 4;
const cleJoiner = (c) => `${c.n}|${c.depart}`;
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

// Adultes et enfants, chacun dans sa pastille (2026-12-27) ; pas de total de personnes ; bébés seulement en info-bulle
const somme = (l, k) => l.reduce((n, c) => n + (c[k] || 0), 0);
const adultes = (l) => { const n = somme(l, 'adultes'); return `${n || '?'} adulte${s(n)}`; };
const enfants = (l) => { const n = somme(l, 'enfants'); return `${n} enfant${s(n)}`; };

function joinerHTML(c, j) {
  return `<button type="button" class="ckn-pille ci-joiner ${j ? 'is-on' : ''}" data-ci-joiner="${esc(cleJoiner(c))}" data-nb="${j}" aria-haspopup="listbox" title="Choisir le nombre de cartes en plus (0 à +${JOINERS_MAX})" aria-label="Chambre ${esc(c.n)} : ${j || 'aucun'} joiner${s(j)}, choisir le nombre">+${j || ''} joiner${s(j)}</button>`;
}

function ligne(c, fait, nouveau, joiners) {
  const nb = nbCartes(c), mot = fait ? 'Terminé' : 'À faire';
  return `<li class="ckn-ligne ci-ligne ${fait ? 'is-fait' : ''} ${nouveau ? 'is-nouveau' : ''}">
      <span class="ci-ch">${c.n ? esc(c.n) : 'Ch. ?'}</span>
      ${drapeau(c.langue)}
      <span class="ci-dates">${esc(court(c.arrivee))} → ${esc(court(c.depart))}</span>
      <span class="ci-pilles"><span class="ckn-pille">${c.nuits} nuit${s(c.nuits)}</span><span class="ckn-pille ci-cartes ${nb > 1 ? 'is-deux' : ''}">${nb} carte${s(nb)}</span><span class="ckn-pille">${adultes([c])}</span><span class="ckn-pille"${c.bebes ? ` title="Et ${c.bebes} bébé${s(c.bebes)}"` : ''}>${enfants([c])}</span>${joinerHTML(c, joiners)}</span>
      <span class="ckn-ligne__droite">${fait ? `<span class="nd-pers ckn-qui" style="${styleAvatar(fait.par)}" title="Terminé par ${esc(nomAffiche(fait.par))} à ${hm(fait.le)}">${esc(initiales(fait.par))}</span>` : ''}<button type="button" class="nd-statut nd-statut--${fait ? 'fait' : 'afaire'}" data-ci-cocher="${esc(cle(c))}" aria-label="Chambre ${esc(c.n)} : ${mot}" title="${fait ? 'Cliquer pour remettre à faire' : 'Cliquer quand les cartes sont encodées'}">${mot}</button></span>
    </li>`;
}

const champ = '<input type="file" class="sr-only" accept="application/pdf,.pdf" data-ci-fichier>';

function dateHTML() {
  const j = jourAffiche();
  return `
    <nav class="sh-date sh-date--barre" aria-label="Jour affiché">
      <button type="button" class="sh-fleche" data-ci-nav="-1" aria-label="Jour précédent" title="Jour précédent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button type="button" class="sh-date__libelle" data-ci-cal title="Choisir une date"><span class="sh-date__jour sh-date__jour--long">${esc(dateLongue(j))}</span></button>
      <button type="button" class="sh-fleche" data-ci-nav="1" aria-label="Jour suivant" title="Jour suivant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      ${j === aujourdhui() ? '' : '<button type="button" class="sh-auj" data-ci-nav="0">Aujourd\'hui</button>'}
    </nav>`;
}

/** La page, ouverte sur aujourd'hui. */
export function renderCheckinPage() {
  jourChoisi = null;
  return `
  <div class="view shifts checkin">
    <header class="sh-onglets sh-onglets--date sh-onglets--seule"><h1 class="sr-only">Check-in</h1>
      <div class="sh-date-zone" data-ci-date>${dateHTML()}</div>
    </header>
    ${listeHTML(jourAffiche())}
  </div>`;
}

/** Les cartes à encoder d'un jour. */
function listeHTML(jour) {
  const d = lire(jour);
  if (!d?.chambres?.length) return `<div class="ci-zone" data-ci-jour="${esc(jour)}">
      <label class="nd-col__vide ci-depot"><strong>Dépose ici le PDF « Check-in » de Thaïs</strong><span>ou clique pour le choisir</span>${champ}</label>
    </div>`;
  const joiners = d.joiners || {}, nj = d.chambres.reduce((t, c) => t + (joiners[cleJoiner(c)] || 0), 0);
  const faits = d.faits || {}, k = d.chambres.filter((c) => faits[cle(c)]).length, n = d.chambres.length, cartes = d.chambres.reduce((t, c) => t + nbCartes(c), 0);
  return `<div class="ci-zone" data-ci-jour="${esc(jour)}">
      <section class="ckn-groupe" aria-label="Cartes à encoder">
        <h2 class="nd-col__tete ci-tete"><span>Cartes à encoder</span><span class="nd-col__nb">${k} / ${n}<span class="sr-only"> chambres terminées</span></span></h2>
        <ul class="ckn-carte">${ordreEncodage(d.chambres).map((c, i, l) => ligne(c, faits[cle(c)], i > 0 && (l[i - 1].depart !== c.depart || nbCartes(l[i - 1]) !== nbCartes(c)), joiners[cleJoiner(c)] || 0)).join('')}</ul>
        <p class="ci-pied"><span>${n} chambre${s(n)} · ${cartes} carte${s(cartes)}${nj ? ` + ${nj} joiner${s(nj)}` : ''} · ${adultes(d.chambres)} · ${enfants(d.chambres)}</span><label class="ckn-pille ci-remplacer">Mettre à jour avec un nouveau PDF${champ}</label></p>
      </section>
    </div>`;
}

function redessiner(main) {
  const z = main.querySelector('.ci-zone'); if (z) z.outerHTML = listeHTML(jourAffiche());
  const d = main.querySelector('[data-ci-date]'); if (d) d.innerHTML = dateHTML();
}
const allerAu = (main, j) => { jourChoisi = j === aujourdhui() ? null : j; redessiner(main); };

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
  for (const c of l.sort((a, b) => a.n.localeCompare(b.n))) { const j = c.arrivee || lues[0].arrivee; (lots[j] ||= { chambres: [], faits: lire(j)?.faits || {}, joiners: lire(j)?.joiners || {}, le: new Date().toISOString() }).chambres.push(c); }
  ecrire(lots);
  const affiche = main.querySelector('.ci-zone')?.dataset.ciJour, jours = Object.keys(lots).sort();
  if (affiche && !lots[affiche]) allerAu(main, jours[0]); else redessiner(main);
  toast(`${l.length} chambre${s(l.length)} · arrivées du ${jours.map(court).join(', ')}`);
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
    const cal = e.target.closest('[data-ci-cal]');
    if (cal) { ouvrirCalendrier(cal, { valeur: jourAffiche(), choisir: (d) => allerAu(main, d) }); return; }
    const nav = e.target.closest('[data-ci-nav]');
    if (nav) { const n = Number(nav.dataset.ciNav); allerAu(main, n ? decaler(jourAffiche(), n) : aujourdhui()); return; }
    const jo = e.target.closest('[data-ci-joiner]');
    if (jo) {
      const jour = jo.closest('.ci-zone').dataset.ciJour, k = jo.dataset.ciJoiner;
      ouvrirMenu(jo, { nd: true, aGauche: true, classe: 'mliste--nombres mliste--joiners', valeur: jo.dataset.nb,
        options: Array.from({ length: JOINERS_MAX + 1 }, (_, n) => [String(n), n ? `+${n}` : '0']),
        choisir: (v) => {
          const d = lire(jour), n = Number(v); if (!d) return;   // relu au moment du choix : un autre poste a pu cocher entre-temps
          const joiners = { ...d.joiners }; if (n) joiners[k] = n; else delete joiners[k];
          ecrire({ [jour]: { ...d, joiners } }); redessiner(main);
          main.querySelector(`[data-ci-joiner="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
        } });
      return;
    }
    const b = e.target.closest('[data-ci-cocher]'); if (!b) return;
    const jour = b.closest('.ci-zone').dataset.ciJour, d = lire(jour), k = b.dataset.ciCocher; if (!d) return;
    const faits = { ...d.faits };
    if (faits[k]) delete faits[k]; else { const par = exigerMoi(); if (!par) return; faits[k] = { par, le: new Date().toISOString() }; }
    ecrire({ [jour]: { ...d, faits } }); redessiner(main);
  });
  // liste déposée ou carte cochée sur un autre poste
  addEventListener('cloud:maj', () => { if (main.querySelector('.view.checkin')) redessiner(main); });
}
