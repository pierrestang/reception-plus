// Page « Objets trouvés » : ce qu'on trouve dans l'hôtel, où, et ce qu'il est devenu.
// Même forme que les Shifts : un tableau, un « + » en haut à droite qui ouvre une fenêtre.
// Enregistré dans la base partagée (js/cloud.js, une ligne « obj:<id> » par objet) : tous les postes voient la même liste.
import { esc, toast } from './util.js?v=20261205123035';
import { sauver } from './cloud.js?v=20261205123035';
import { EQUIPE } from './shifts.js?v=20261205123035';
import { ouvrirCalendrier } from './calendrier.js?v=20261205123035';

const KEY = 'reception-plus.objets';
const KEY_MOI = 'reception-plus.moi';
// Ce qu'est devenu l'objet
export const STATUTS = [
  { id: 'attente', libelle: 'En attente', cls: '' },
  { id: 'rendu', libelle: 'Rendu', cls: 'is-done' },
  { id: 'expedie', libelle: 'Expédié', cls: 'is-cours' },
  { id: 'donne', libelle: 'Donné / jeté', cls: 'is-report' },
];
const statutDe = (id) => STATUTS.find((s) => s.id === id) || STATUTS[0];

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (list) => sauver('objets', list);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const jj = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });

const ui = { edit: null, moi: '', trouve: '', suppr: false, statut: 'attente', filtre: 'attente', choix: null };

function ligne(o) {
  const s = statutDe(o.statut);
  const ouvert = ui.choix === o.id;
  return `
    <li class="ob-ligne ${o.statut !== 'attente' ? 'is-done' : ''}">
      <span class="ob-date">${esc(jj(o.trouve))}</span>
      <button type="button" class="ob-objet" data-ob-ouvrir="${o.id}" title="Modifier"><span>${esc(o.objet)}</span>${o.description ? `<small>${esc(o.description)}</small>` : ''}</button>
      <span class="ob-lieu">${esc(o.lieu || '—')}</span>
      <span class="ob-client">${o.chambre ? `<span class="sh-client">Ch. ${esc(o.chambre)}</span>` : ''}${o.nom ? `<span class="sh-client">${esc(o.nom)}</span>` : ''}</span>
      <span class="ob-par">${esc(o.par)}</span>
      <span class="ob-statut"><button type="button" class="sh-statut ${s.cls} ${ouvert ? 'is-on' : ''}" data-ob-choix="${o.id}" title="Changer le statut">${esc(s.libelle)}</button>
        ${o.fin ? `<small>${esc(o.fin.par)} · ${esc(jj(o.fin.le.slice(0, 10)))}</small>` : ''}</span>
    </li>
    ${ouvert ? `<li class="sh-ligne--choix ob-choix"><span class="sh-choix">${STATUTS.filter((x) => x.id !== o.statut).map((x) => `<button type="button" class="sh-chip" data-ob-statut="${x.id}" data-ob-id="${o.id}">${esc(x.libelle)}</button>`).join('')}
      <button type="button" class="sh-lien" data-ob-choix="">annuler</button></span></li>` : ''}`;
}

function tableauHTML() {
  const all = load().slice().sort((a, b) => b.trouve.localeCompare(a.trouve) || b.cree.localeCompare(a.cree));
  const attente = all.filter((o) => o.statut === 'attente');
  const liste = ui.filtre === 'attente' ? attente : all;
  return `
    <p class="sh-compteur sh-compteur--badges ob-compteur">
      ${attente.length ? `<span class="sh-statut sh-compte">${attente.length} en attente</span>` : '<span class="sh-compte__vide">Aucun objet en attente</span>'}
      ${all.length - attente.length ? `<span class="sh-statut sh-compte is-done">${all.length - attente.length} rendu${all.length - attente.length > 1 ? 's' : ''} ou parti${all.length - attente.length > 1 ? 's' : ''}</span>` : ''}
    </p>
    <div class="ob-onglets plans__tabs" role="tablist">
      <button type="button" class="fchip ${ui.filtre === 'attente' ? 'is-on' : ''}" data-ob-filtre="attente">En attente</button>
      <button type="button" class="fchip ${ui.filtre === 'tous' ? 'is-on' : ''}" data-ob-filtre="tous">Tous</button>
    </div>
    <section class="sh-bloc">
      <div class="sh-entete">
        <div class="sh-colonnes ob-colonnes" aria-hidden="true"><span>Trouvé le</span><span>Objet</span><span>Où</span><span>Client</span><span>Trouvé par</span><span>Statut</span></div>
        <button type="button" class="sh-plus" data-ob-nouveau aria-label="Nouvel objet trouvé" title="Nouvel objet trouvé">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      <ul class="sh-tableau">${liste.map(ligne).join('') || `<li class="sh-vide">${ui.filtre === 'attente' ? 'Aucun objet en attente.' : 'Aucun objet trouvé enregistré.'} Le + en haut à droite en ajoute un.</li>`}</ul>
    </section>`;
}

const chips = (name, items, on) => items.map(([v, l]) =>
  `<button type="button" class="sh-chip ${v === on ? 'is-on' : ''}" data-${name}="${esc(v)}" aria-pressed="${v === on}">${esc(l)}</button>`).join('');

function fenetreHTML() {
  const o = ui.edit ? load().find((x) => x.id === ui.edit) : null;
  return `
    <form class="sh-form" id="ob-form" method="dialog" autocomplete="off">
      <h2 class="sh-form__titre">${o ? "Modifier l'objet" : 'Objet trouvé'}</h2>
      <label><span class="sh-intitule">Objet</span><input type="text" id="ob-objet" class="sh-select" placeholder="Ex. : écharpe noire, chargeur iPhone, gant de ski…" value="${esc(o?.objet || '')}"></label>
      <label><span class="sh-intitule">Description (facultatif)</span><input type="text" id="ob-description" class="sh-select" placeholder="Couleur, marque, signe particulier…" value="${esc(o?.description || '')}"></label>
      <div class="sh-client-champs">
        <label><span class="sh-intitule">Où</span><input type="text" id="ob-lieu" class="sh-select" placeholder="Chambre, salon, ski room, restaurant…" value="${esc(o?.lieu || '')}"></label>
        <div><p class="sh-intitule">Trouvé le</p><div class="sh-chips ob-chips-date"><button type="button" class="sh-chip is-on ob-date-chip" id="ob-trouve">${esc(jj(ui.trouve))}</button></div></div>
      </div>
      <div class="sh-client-champs">
        <label><span class="sh-intitule">Nom du client (si connu)</span><input type="text" id="ob-nom" class="sh-select" placeholder="Nom de famille seulement" value="${esc(o?.nom || '')}"></label>
        <label><span class="sh-intitule">Chambre</span><input type="text" id="ob-chambre" class="sh-select" inputmode="numeric" value="${esc(o?.chambre || '')}"></label>
      </div>
      <div><p class="sh-intitule">Statut</p><div class="sh-chips">${chips('ob-st', STATUTS.map((x) => [x.id, x.libelle]), ui.statut)}</div></div>
      <div><p class="sh-intitule">Trouvé par</p><div class="sh-chips">${chips('ob-moi', EQUIPE.map((p) => [p, p]), ui.moi)}</div></div>
      <div class="sh-actions">
        ${o ? (ui.suppr
          ? '<button type="button" class="sh-btn sh-btn--danger" data-ob-suppr-ok>Confirmer la suppression</button>'
          : '<button type="button" class="sh-btn sh-btn--ghost sh-btn--gauche" data-ob-suppr>Supprimer</button>') : ''}
        <button type="button" class="sh-btn sh-btn--ghost" data-ob-fermer>Annuler</button>
        <button type="submit" class="sh-btn">${o ? 'Enregistrer' : 'Ajouter'}</button>
      </div>
    </form>`;
}

export function renderObjetsPage() {
  return `
  <div class="view objets">
    <header class="pagehead pagehead--tight"><h1>Objets trouvés</h1></header>
    <div id="ob-zone">${tableauHTML()}</div>
    <dialog class="sh-fenetre" id="ob-fenetre"></dialog>
  </div>`;
}

export const refreshObjets = (main) => { const z = main.querySelector('#ob-zone'); if (z && !main.querySelector('#ob-fenetre[open]')) z.innerHTML = tableauHTML(); };
const fenetre = (main) => main.querySelector('#ob-fenetre');
const refresh = (main) => { const z = main.querySelector('#ob-zone'); if (z) z.innerHTML = tableauHTML(); };

function ouvrir(main, id = null) {
  const o = id ? load().find((x) => x.id === id) : null;
  Object.assign(ui, { edit: id, suppr: false, statut: o?.statut || 'attente', trouve: o?.trouve || iso(new Date()), moi: o ? o.par : (localStorage.getItem(KEY_MOI) || '') });
  const d = fenetre(main);
  d.innerHTML = fenetreHTML();
  d.showModal();
  d.querySelector('#ob-objet').focus();
}

function enregistrer(main) {
  const v = (id) => main.querySelector(id)?.value.trim() || '';
  const objet = v('#ob-objet');
  if (!objet) { main.querySelector('#ob-objet').focus(); toast("Indique l'objet trouvé"); return; }
  if (!ui.moi) { toast('Choisis qui a trouvé l\'objet'); return; }
  const champs = { objet, description: v('#ob-description'), lieu: v('#ob-lieu'), nom: v('#ob-nom'), chambre: v('#ob-chambre'), trouve: ui.trouve, par: ui.moi };
  const list = load();
  if (ui.edit) {
    const o = list.find((x) => x.id === ui.edit);
    if (o) {
      if (o.statut !== ui.statut) o.fin = ui.statut === 'attente' ? null : { par: ui.moi, le: new Date().toISOString() };
      Object.assign(o, champs, { statut: ui.statut });
    }
  } else {
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...champs, statut: ui.statut, fin: ui.statut === 'attente' ? null : { par: ui.moi, le: new Date().toISOString() }, cree: new Date().toISOString() });
    localStorage.setItem(KEY_MOI, ui.moi);
  }
  save(list);
  fenetre(main).close();
  refresh(main);
  toast(ui.edit ? 'Objet modifié' : 'Objet ajouté');
}

/** Branche les événements de la page (une seule fois, sur <main>). */
export function bindObjets(main) {
  main.addEventListener('submit', (e) => { if (e.target.id === 'ob-form') { e.preventDefault(); enregistrer(main); } });
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.objets')) return;
    if (e.target.id === 'ob-fenetre') { e.target.close(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('obNouveau' in d) ouvrir(main);
    else if ('obOuvrir' in d) ouvrir(main, d.obOuvrir);
    else if ('obFermer' in d) fenetre(main).close();
    else if ('obFiltre' in d) { ui.filtre = d.obFiltre; ui.choix = null; refresh(main); }
    else if (b.id === 'ob-trouve') {
      ouvrirCalendrier(b, { valeur: ui.trouve, choisir: (j) => { ui.trouve = j; b.textContent = jj(j); } });
    }
    else if ('obSt' in d || 'obMoi' in d) {
      const k = 'obSt' in d ? 'statut' : 'moi';
      ui[k] = 'obSt' in d ? d.obSt : d.obMoi;
      b.parentElement.querySelectorAll('.sh-chip').forEach((c) => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', on); });
    }
    else if ('obChoix' in d) { ui.choix = d.obChoix && ui.choix !== d.obChoix ? d.obChoix : null; refresh(main); }
    else if ('obStatut' in d) {
      // Changement rapide de statut depuis la liste ; « fin » garde qui l'a fait et quand
      const list = load(); const o = list.find((x) => x.id === d.obId);
      if (o) { o.statut = d.obStatut; o.fin = d.obStatut === 'attente' ? null : { par: localStorage.getItem(KEY_MOI) || o.par, le: new Date().toISOString() }; save(list); }
      ui.choix = null; refresh(main); toast(`${o?.objet || 'Objet'} : ${statutDe(d.obStatut).libelle.toLowerCase()}`);
    }
    else if ('obSuppr' in d) { ui.suppr = true; const t = fenetre(main); const vals = [...t.querySelectorAll('input')].map((i) => i.value); t.innerHTML = fenetreHTML(); t.querySelectorAll('input').forEach((i, k) => { i.value = vals[k]; }); }
    else if ('obSupprOk' in d) { save(load().filter((o) => o.id !== ui.edit)); fenetre(main).close(); refresh(main); toast('Objet supprimé'); }
  });
}
