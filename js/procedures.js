// Bibliothèque des procédures (#/procedures) : une liste de procédures rangées par thème, chacune dépliable.
// Données : data/procedures.json → { intro, procedures: [{ id, titre, theme, resume?, etapes: [{ titre, texte, cas?, details?, lien? }], notes? }] }.
// Structure commune (2026-12-09) : chaque procédure = des étapes numérotées, chacune avec un titre court ; ce qui sert à plusieurs
// procédures (facture, garantie PLBS) a sa propre procédure, et les autres y renvoient par « lien » au lieu de le recopier.
// Une procédure peut aussi être découpée en parties : groupes: [{ titre, etapes }] à la place de etapes.
// Ou être un tableau de correspondance : tableau: { colonnes: [a, b], lignes: [{ cases: [a, b], couleur?, chambres?, pastille? }] } ; couleur (bleu, vert, orange, violet) = même chambre sur Thaïs (case vide = « À compléter »).
// Lien direct vers une procédure : #/procedures/proc-<id> : elle s'ouvre et s'affiche.
// Les procédures « checklist: true » (checklists des shifts) ne sont pas listées ici : voir js/checklist.js (#/checklist).
import { esc } from './util.js?v=20261226142846';

const ui = { q: '', theme: '' };   // theme : pastille choisie ('' = la première)
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Une étape = un texte, ou { texte, details: { titre, items }, lien } : le détail se déplie sous l'étape (petit menu déroulant),
// « lien » = id d'une autre procédure, ouverte par un petit lien à la fin de l'étape
const titres = {};
export const noterTitres = (data) => (data?.procedures || []).forEach((p) => { titres[p.id] = p.titre; });
// un élément du détail = un texte, ou { cas, texte } (le cas en gras devant)
// Étape structurée (2026-12-08) : { titre, texte, cas: [{ cas, texte }], details } — un titre court en gras puis la phrase
// du fil principal ; « cas » = les cas particuliers (HotelBeds, groupe, no-show…), affichés dessous, tous de la même façon.
// « texte » (de l'étape ou d'un cas) peut être une liste : plusieurs actions → une ligne à tiret par action
const plat = (t) => (Array.isArray(t) ? t.join(' ') : t || '');
const tirets = (t, cls) => (Array.isArray(t) ? `<ul class="pr-tirets ${cls}">${t.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : t ? `<span class="${cls}">${esc(t)}</span>` : '');
export const texteEtape = (e) => (typeof e === 'string' ? e : [e.titre, plat(e.texte), ...(e.lignes || []).map((l) => `${l.verbe || ''} ${l.pastille} ${l.note || ''} ${l.cas ? `${l.cas.cas} ${plat(l.cas.texte)}` : ''}`), ...(e.pastilles || []), plat(e.suite), ...(e.cas || []).map((x) => `${x.cas} ${plat(x.texte)} ${(x.pastilles || []).join(' ')} ${plat(x.suite)}`), e.details?.titre, ...(e.details?.items || []).map((x) => (typeof x === 'string' ? x : `${x.cas} ${x.texte}`))].join(' '));
export function etapeHTML(e) {
  if (typeof e === 'string') return esc(e);
  const lien = e.lien ? ` <a class="pr-lien" href="#/procedures/proc-${esc(e.lien)}">Procédure ${esc(titres[e.lien] || '')} →</a>` : '';
  // « doc » = [libellé, fichier] : un document à imprimer (PDF), ouvert dans un nouvel onglet
  const doc = e.doc ? ` <a class="pr-lien" href="${esc(e.doc[1])}" target="_blank" rel="noopener">${esc(e.doc[0])} →</a>` : '';
  const cas = e.cas?.length ? `<ul class="pr-cas">${e.cas.map((x) => `<li><span class="pr-cas__si">${esc(x.cas)}</span>${tirets(x.texte, 'pr-cas__texte')}</li>`).join('')}</ul>` : '';
  return `${e.titre ? `<b class="pr-etape__titre">${esc(e.titre)}</b>` : ''}${tirets(e.texte, 'pr-etape__texte')}${lien}${doc}${cas}${e.details ? `
    <details class="pr-detail"><summary>${esc(e.details.titre)}</summary>
      <ul>${e.details.items.map((x) => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.cas)}</b> ${esc(x.texte)}`}</li>`).join('')}</ul></details>` : ''}`;
}

const nbEtapes = (p) => (p.tableau?.lignes.length || 0) + (p.groupes ? p.groupes.reduce((n, g) => n + g.etapes.length, 0) : (p.etapes || []).length);
// Procédure encore vide ou notée « à compléter » : étiquette jaune dans la liste
const aCompleter = (p) => !nbEtapes(p) || /à compléter/i.test(p.notes || '');

// Couleur de chaque thème (même famille pastel que les colonnes Shift)
const COULEURS = { 'Réservation': '#D3EBD9', 'Spa': '#F6DCE4', 'Arrivées et départs': '#D6E4F7', 'Paiement et caisse': '#F5E7B0', 'Sécurité': '#FDEBD8', 'Hôtel': '#DDE1E8' };
const couleur = (t) => COULEURS[t] || '#ECEDF0';
const themeDe = (p) => p.theme || 'Autres';
const ICO_CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const ICO_CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const procsDe = (data) => (data?.procedures || []).filter((p) => !p.checklist);
const themesDe = (data) => [...new Set(procsDe(data).map(themeDe))];

// Une procédure dans la liste : une carte (titre, résumé sur 2 lignes, chevron) ; un clic l'ouvre dans une fenêtre
const carteHTML = (p) => `
      <button type="button" class="prn-carte" id="proc-${esc(p.id)}" data-proc="${esc(p.id)}">
        <span class="prn-carte__corps">
          <span class="prn-carte__titre">${esc(p.titre)}${aCompleter(p) ? ' <span class="pr-afaire">À compléter</span>' : ''}</span>
          ${p.resume ? `<span class="prn-carte__resume">${esc(p.resume)}</span>` : ''}
        </span>
        <span class="prn-carte__chevron">${ICO_CHEVRON}</span>
      </button>`;

// Les procédures du thème choisi, en pleine largeur, sans en-tête (le thème est déjà dans sa pastille)
const groupeHTML = (t, liste) => `
    <section class="prn-groupe" aria-label="${esc(t)}">
      <div class="prn-grille">${liste.map(carteHTML).join('')}</div>
    </section>`;

function listeHTML(data) {
  noterTitres(data);
  if (!data?.procedures?.length) return '<p class="prn-vide">La bibliothèque est vide pour l\'instant : les procédures arrivent bientôt.</p>';
  const q = norm(ui.q);
  const procs = procsDe(data).filter((p) => !q || norm([p.titre, p.theme, p.resume, ...(p.tableau?.lignes || []).flatMap((l) => [...l.cases, l.chambres, l.pastille]), ...(p.etapes || p.groupes?.flatMap((g) => [g.titre, ...g.etapes]) || []).map(texteEtape)].join(' ')).includes(q));
  if (!procs.length) return '<p class="prn-vide">Aucune procédure ne correspond.</p>';
  // Tableau façon Shifts (2026-12-18) : une colonne par thème, en-tête de couleur avec le nombre de procédures,
  // les cartes dessous ; une recherche filtre les cartes dans toutes les colonnes
  return `<div class="prt-tableau">${themesDe(data).map((t) => {
    const l = procs.filter((p) => themeDe(p) === t);
    return `
      <section class="prt-col" aria-label="${esc(t)}">
        <div class="prt-tete" style="--f:${couleur(t)}"><span>${esc(t)}</span><b>${l.length}</b></div>
        ${l.length ? l.map(carteHTML).join('') : '<p class="prt-vide">Rien à afficher ici</p>'}
      </section>`;
  }).join('')}</div>`;
}

// Thème affiché : celui choisi, sinon le premier (pas de vue « Toutes »)
const themeActif = (data) => { const ts = themesDe(data); return ts.includes(ui.theme) ? ui.theme : ts[0]; };
// Une pastille de couleur par thème ; la pastille choisie est pleine, les autres pâles
const ongletsHTML = (data) => `<div class="prn-onglets" role="tablist" aria-label="Thèmes">${themesDe(data).map((t) =>
  `<button type="button" class="prn-onglet ${themeActif(data) === t ? 'is-on' : ''}" style="--f:${couleur(t)}" role="tab" aria-selected="${themeActif(data) === t}" data-pr-theme="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;

// Contenu d'une étape dans la fenêtre : titre, texte (liste propre si plusieurs actions), liens en pastilles,
// cas particuliers en bulles grises, sous-partie repliable en pastille
const listeOuTexte = (t, cls) => (Array.isArray(t) ? `<ul class="prn-liste ${cls}">${t.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : t ? `<p class="${cls}">${esc(t)}</p>` : '');
function etapeFenHTML(e) {
  if (typeof e === 'string') return `<p class="prn-etape__texte">${esc(e)}</p>`;
  const liens = [
    e.lien ? `<a class="prn-pille" href="#/procedures/proc-${esc(e.lien)}">Procédure ${esc(titres[e.lien] || '')}</a>` : '',
    e.doc ? `<a class="prn-pille" href="${esc(e.doc[1])}" target="_blank" rel="noopener">${esc(e.doc[0])}</a>` : '',
    ...(e.docs || []).map((x) => `<a class="prn-pille" href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>`),   // plusieurs documents à imprimer
  ].join('');
  return `${e.titre ? `<h3 class="prn-etape__titre">${esc(e.titre)}</h3>` : ''}${listeOuTexte(e.texte, 'prn-etape__texte')}${e.lignes?.length ? `<ul class="prn-liste prn-lignes">${e.lignes.map((l) => `<li>${esc(l.verbe || '')} <span class="prn-pastille">${esc(l.pastille)}</span>${l.note ? `<span class="prn-ligne__note">${esc(l.note.charAt(0).toUpperCase() + l.note.slice(1))}</span>` : ''}${l.cas ? `<div class="prn-bulle prn-ligne__cas"><p class="prn-bulle__si">${esc(l.cas.cas)}</p>${listeOuTexte(l.cas.texte, 'prn-bulle__texte')}</div>` : ''}</li>`).join('')}</ul>` : ''}${e.pastilles?.length ? `<p class="prn-pastilles">${e.pastilles.map((t) => `<span class="prn-pastille">${esc(t)}</span>`).join('')}</p>` : ''}${listeOuTexte(e.suite, 'prn-etape__texte')}
    ${e.cas?.length ? `<div class="prn-cas">${e.cas.map((x) => `<div class="prn-bulle"><p class="prn-bulle__si">${esc(x.cas)}</p>${listeOuTexte(x.texte, 'prn-bulle__texte')}${x.pastilles?.length ? `<p class="prn-pastilles">${x.pastilles.map((t) => `<span class="prn-pastille">${esc(t)}</span>`).join('')}</p>` : ''}${listeOuTexte(x.suite, 'prn-bulle__texte')}</div>`).join('')}</div>` : ''}
    ${liens ? `<p class="prn-liens">${liens}</p>` : ''}
    ${e.details ? `<details class="prn-detail"><summary><span>${esc(e.details.titre)}</span>${ICO_CHEVRON}</summary>
      <ul class="prn-liste">${e.details.items.map((x) => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.cas)}</b> ${esc(x.texte)}`}</li>`).join('')}</ul></details>` : ''}`;
}
function etapesFenHTML(etapes, puces) {
  return `<ol class="prn-etapes${puces ? ' prn-etapes--puces' : ''}">${etapes.map((e, i) => `
      <li class="prn-etape${e?.doute ? ' prn-etape--doute' : ''}"${e?.doute ? ' title="À confirmer"' : ''}>
        ${puces ? '' : `<span class="prn-num" aria-hidden="true">${i + 1}</span>`}
        <div class="prn-etape__corps">${etapeFenHTML(e)}</div>
      </li>`).join('')}</ol>`;
}
const tableauHTML = (t) => `<table class="prn-table"><thead><tr>${t.colonnes.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${t.lignes.map((l) => `<tr>${l.cases.map((c, i) => `<td data-col="${esc(t.colonnes[i])}">${c ? (l.couleur ? `<span class="prn-nom prn-nom--${esc(l.couleur)}">${esc(c)}</span>` : esc(c)) : '<span class="pr-afaire">À compléter</span>'}${i === 0 && l.chambres ? ` <span class="prn-pastille">${esc(l.chambres)}</span>` : ''}${i === l.cases.length - 1 && l.pastille ? ` <span class="prn-pastille">${esc(l.pastille)}</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
export function procFenetreHTML(p) {
  return `
    <div class="nd-form prn-fen">
      <div class="nd-haut">
        <h2 class="nd-service prn-fen__titre" style="--f:${couleur(themeDe(p))};--t:#1A1D24">${esc(p.titre)}</h2>
        <button type="button" class="nd-fermer" data-pr-fermer aria-label="Fermer" title="Fermer">${ICO_CROIX}</button>
      </div>
      <div class="prn-fen__corps">
        ${p.resume ? `<p class="prn-fen__resume">${esc(p.resume)}</p>` : ''}
        ${p.tableau ? tableauHTML(p.tableau) : ''}
        ${p.groupes ? p.groupes.map((g) => `<p class="prn-partie">${esc(g.titre)}</p>${etapesFenHTML(g.etapes, p.puces)}`).join('') : p.etapes?.length ? etapesFenHTML(p.etapes, p.puces) : ''}
        ${p.notes ? `<p class="prn-notes">${esc(p.notes)}</p>` : ''}
      </div>
    </div>`;
}

// Ouvre la fenêtre d'une procédure (clic sur une carte, ou lien direct #/procedures/proc-<id>)
export function ouvrirProcedure(main, data, cible) {
  const id = String(cible || '').replace(/^proc-/, '');
  const p = procsDe(data).find((x) => x.id === id);
  // lien direct : la pastille de son thème est choisie derrière la fenêtre
  if (p && !ui.q && themeActif(data) !== themeDe(p)) {
    ui.theme = themeDe(p);
    const o = main.querySelector('.prn-onglets'); if (o) o.outerHTML = ongletsHTML(data);
    const l = main.querySelector('#pr-liste'); if (l) l.innerHTML = listeHTML(data);
  }
  const d = main.querySelector('#pr-fenetre');
  if (!p || !d) return;
  noterTitres(data);
  d.innerHTML = procFenetreHTML(p);
  if (!d.open) d.showModal();
  d.querySelector('.prn-fen__corps').scrollTop = 0;
}

export function renderProceduresPage(data, cible = '') {
  return `
  <div class="view procedures">
    <header class="pagehead pagehead--tight"><h1 class="sr-only">Procédures</h1>${data?.intro ? `<p>${esc(data.intro)}</p>` : ''}</header>
    <div id="pr-liste">${listeHTML(data)}</div>
    <dialog class="sh-fenetre nd-fenetre prn-fenetre" id="pr-fenetre" aria-label="Procédure"></dialog>
  </div>`;
}

export function bindProcedures(main, getData) {
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'pr-recherche') return;
    ui.q = e.target.value;
    main.querySelector('#pr-liste').innerHTML = listeHTML(getData());
  });
  main.addEventListener('click', (e) => {
    if (!e.target.closest('.view.procedures')) return;
    const t = e.target.closest('[data-pr-theme]');
    if (t) {
      ui.theme = t.dataset.prTheme;
      main.querySelectorAll('[data-pr-theme]').forEach((b) => { const on = b === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
      main.querySelector('#pr-liste').innerHTML = listeHTML(getData());
      return;
    }
    const c = e.target.closest('[data-proc]');
    if (c) { ouvrirProcedure(main, getData(), c.dataset.proc); return; }
    const d = main.querySelector('#pr-fenetre');
    if (e.target.closest('[data-pr-fermer]') || e.target === d) { d.close(); return; }
    // lien vers une autre procédure depuis la fenêtre : on la remplace dans la même fenêtre
    const l = e.target.closest('#pr-fenetre a[href^="#/procedures/proc-"]');
    if (l) { e.preventDefault(); ouvrirProcedure(main, getData(), l.getAttribute('href').split('/').pop()); }
  });
}
