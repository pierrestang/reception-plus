import { renderPlaceholder } from './render.js?v=20270102185308';
import { renderCategory, menuHTML, menuOrdre, menuButtonLabel, renderStationPage } from './pages.js?v=20270102185308';
import { mountPlans, destroyPlans, showPlan, focusPlan, setPlanPickHandler } from './plans.js?v=20270102185308';
import { horairesHiverHTML } from './horaires.js?v=20270102185308';
import { toast, esc, badge } from './util.js?v=20270102185308';
import { buildIndex, search, resultHTML } from './search.js?v=20270102185308';
import { renderShiftsPage, bindShifts, resetShiftsUI, refresh as refreshShifts, ouvrirInfo, definirPlanReparation, ajusterCartes, majTopbar, allerAuJour } from './shifts.js?v=20270102185308';
import { monterMoi } from './moi.js?v=20270102185308';
import { renderMenusPage, bindMenus } from './menus.js?v=20270102185308';
import { renderHotelPage, bindHotel, focusChambre, refreshHotel, planHotelHTML } from './hotel.js?v=20270102185308';
import { renderSpaPage, bindSpa, refreshSpa, resetSpaUI } from './spa.js?v=20270102185308';
import { renderCampagnePage, bindCampagne, loadCampagne, rafraichirListe } from './campagne.js?v=20270102185308';
import { renderProceduresPage, bindProcedures, ouvrirProcedure } from './procedures.js?v=20270102185308';
import { definirDonnees as checklistsDonnees, apresChecklists } from './checklist.js?v=20270102185308';
import { renderFicheMenagePage, bindFicheMenage, apresFicheMenage } from './fiche-menage.js?v=20270102185308';
import { surveillerMisesAJour } from './maj.js?v=20270102185308';
import { renderAccueilPage, bindAccueil, apresAccueil } from './accueil.js?v=20270102185308';
import { renderCheckinPage, bindCheckin } from './checkin.js?v=20270102185308';   // page Check-in : cartes à encoder
import { bindRestoService } from './resto-service.js?v=20270102185308';   // onglet Restaurant des Shifts
import { renderLitsBebePage, bindLitsBebe, apresLitsBebe } from './lits-bebe.js?v=20270102185308';   // planning des lits bébé (feuille Google, 2026-12-19)
import { renderRemboursementPage, apresRemboursement } from './remboursement.js?v=20270102185308';   // aperçu de la feuille Google des remboursements
import { demarrer as demarrerCloud, aLeCode, essayerCode, codeDefini, choisirCode } from './cloud.js?v=20270102185308';

const state = { places: [], content: null, categories: [], hotel: null };
const main = document.getElementById('main');
bindShifts(main);
monterMoi();
surveillerMisesAJour();
bindMenus(main);
bindHotel(main, () => state.hotel);
definirPlanReparation(() => planHotelHTML(state.hotel));
bindSpa(main);
bindRestoService(main, allerAuJour);
bindCheckin(main);
bindCampagne(main);
bindProcedures(main, () => state.procedures);
bindFicheMenage(main);
bindLitsBebe(main);
bindAccueil(main);

async function load() {
  const get = (n) => fetch(`data/${n}.json`, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`data/${n}.json : ${r.status}`);
    return r.json();
  });
  // tous les fichiers en même temps (avant : les uns après les autres, une attente réseau chacun)
  [state.places, state.content, state.categories, state.hotel, state.procedures] = await Promise.all([
    get('places'), get('content'), get('categories'), get('hotel').catch(() => null), get('procedures').catch(() => null), loadCampagne()]);
  checklistsDonnees(state.procedures);
}

// Routes : #/<page>  ·  #/<page>/<ancre>  ·  #/plan?voir=<lieu>  ·  #/reparation?chambre=<n>
function parseHash() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page = '', arg] = path.split('/').map(decodeURIComponent);
  return { page, arg, params: new URLSearchParams(query) };
}

const cats = () => Object.fromEntries(state.categories.map((c) => [c.id, c]));

// Anciennes adresses (favoris des postes, liens déjà partagés) : une seule table, page → nouvelle adresse.
// Les pages ont été regroupées au fil de la saison ; chaque entrée ne fait qu'un saut, vers la page qui existe aujourd'hui.
const ANCIENNES = {
  '': () => '#/plan',                                                                 // plus de page d'accueil : les plans
  'objets-trouves': () => '#/plan',                                                   // page Objets trouvés retirée (2026-12-18)
  carte: () => '#/pistes',                                                            // ancienne page Carte
  hotel: (a) => (a ? `#/reparation?chambre=${encodeURIComponent(a)}` : '#/reparation'), // plan de l'hôtel, dans Réparations
  evenements: (a) => (a ? `#/faq/${a}` : '#/faq'),                                    // événements : Centre d'information
  checklist: () => '#/shifts',                                                        // checklists : sous la date des Shifts
  essentiel: () => '#/procedures', 'controle-booking': () => '#/procedures', 'check-in': () => '#/procedures/proc-check-in',
  urgences: () => '#/faq', domaine: () => '#/faq/forfaits',                           // numéros et forfaits : Centre d'information
  campagne: () => '#/campagne-noel',                                                  // Campagnes : ouvre sur Noël
  acces: () => '#/plan?voir=parking-couvert-1800',                                    // accès et parking : le parking 1800 du plan
  enfants: (a) => (a ? `#/plan?voir=${a}` : '#/plan'),                                // enfants : rubrique Enfants du plan
};

function route() {
  const { page, arg, params } = parseHash();
  const cat = state.categories.find((c) => c.id === (page?.startsWith('campagne-') ? 'campagne' : page));
  // #/plan/hotel et #/plan/plan-des-pistes : anciens onglets de la page Plans
  const nouvelle = (Object.hasOwn(ANCIENNES, page) && ANCIENNES[page](arg)) || (page === 'plan' && arg === 'hotel' ? '#/reparation' : page === 'plan' && arg === 'plan-des-pistes' ? '#/pistes' : null);
  if (nouvelle) { location.replace(nouvelle); return; }
  const isPlan = page === 'plan' || page === 'pistes';   // plan de la station ou plan des pistes

  if (isPlan) {
    main.innerHTML = renderStationPage(state, page === 'pistes' ? 'pistes' : 'station');
    mountPlans(main);
    if (arg) requestAnimationFrame(() => document.getElementById(arg)?.scrollIntoView({ block: 'start' }));
    // #/plan?voir=<lieu> : ouvre la légende et centre le plan sur ce lieu (ex. parking couvert 1800)
    const voir = params.get('voir');
    if (voir) setTimeout(() => {
      for (const li of main.querySelectorAll('.planidx li[data-entrees]')) {
        const i = JSON.parse(li.dataset.entrees).findIndex((en) => (en.lieux || []).includes(voir));
        if (i >= 0) { focusFromLegend(li, i); break; }
      }
    }, 350);
  } else {
    destroyPlans();
    if (page === 'shifts' || page === 'reparation') resetShiftsUI(arg, page);
    if (page === 'spa') resetSpaUI();
    if (page === 'reparation' && params.get('chambre')) focusChambre(state.hotel, params.get('chambre'));
    const fete = page.startsWith('campagne-') ? page.slice(9) : null;
    // Pages aux données partagées (Shifts, mails, objets trouvés) : code d'équipe demandé une fois par appareil
    main.innerHTML = (page === 'shifts' || page === 'reparation' || page === 'spa' || page === 'checkin' || fete) && !aLeCode() ? codeHTML()
      : page === 'shifts' || page === 'reparation' ? renderShiftsPage(page) : page === 'spa' ? renderSpaPage() : page === 'checkin' ? renderCheckinPage() : page === 'procedures' ? renderProceduresPage(state.procedures, arg) : page === 'fiche-menage' ? renderFicheMenagePage() : page === 'lits-bebe' ? renderLitsBebePage() : page === 'remboursement' ? renderRemboursementPage() : page === 'fiche-accueil' || page === 'fiche-accueil-v2' ? renderAccueilPage(page === 'fiche-accueil-v2' ? 2 : 1) : fete ? renderCampagnePage(fete) : page === 'menu' ? renderMenusPage() : page === 'hotel' ? renderHotelPage(state.hotel) : cat ? renderCategory(state, cat) : renderPlaceholder();
    if (main.querySelector('.pz')) mountPlans(main);
    if (page === 'shifts') apresChecklists(main);
    if (page === 'shifts' || page === 'reparation') ajusterCartes(main);
    if (page === 'fiche-menage') apresFicheMenage(main);
    if (page === 'lits-bebe') apresLitsBebe(main);
    if (page === 'remboursement') apresRemboursement(main);
    // #/procedures/proc-<id> : la procédure s'ouvre dans sa fenêtre
    if (page === 'procedures' && arg) ouvrirProcedure(main, state.procedures, arg);
    if (page === 'fiche-accueil' || page === 'fiche-accueil-v2') apresAccueil(main, state);
    // #/shifts/<id> (depuis l'historique d'une chambre) : la fiche de l'info s'ouvre
    if ((page === 'shifts' || page === 'reparation') && arg && aLeCode()) ouvrirInfo(main, arg);
    // #/reparation?chambre=<n> (depuis la recherche « 104 ») : la fiche de la chambre s'affiche à l'écran
    if (page === 'reparation' && params.get('chambre')) requestAnimationFrame(() => main.querySelector('.hp-fiche')?.scrollIntoView({ block: 'center' }));
  }
  majTopbar();   // date au centre de la barre du haut (Shifts seulement)
  closeMenu();
  menuPanel.innerHTML = menuHTML(state, cat?.dans || cat?.id);
  menuBtn.innerHTML = menuButtonLabel(cat);
  document.title = `${isPlan ? (cat ? cat.libelle + ' · ' : 'Plans · ') : cat ? cat.libelle + ' · ' : ''}Réception+`;

  if (arg && document.getElementById(`lieu-${arg}`)) selectPlace(arg, true);
  else if (arg && document.getElementById(arg)) {
    const el = document.getElementById(arg);
    el.classList.add('is-target');
    // question du Centre d'information : sa page (intercalaire) passe au-dessus de la pile
    const pg = el.closest('.ic-page'); if (pg) document.getElementById(pg.dataset.radio).checked = true;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  } else window.scrollTo({ top: 0 });
}

// ---------- Page Carte ----------
// Onglets des plans (pistes / station)
main.addEventListener('click', (e) => {
  const tab = e.target.closest('.plans__tabs [data-plan]');
  if (!tab) return;
  main.querySelectorAll('.plans__tabs [data-plan]').forEach((b) => { const on = b === tab; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
  main.querySelectorAll('figure.plan').forEach((f) => { f.hidden = f.dataset.plan !== tab.dataset.plan; if (!f.hidden) showPlan(f); });
});

// Clic sur un élément de la légende d'un plan : le plan zoome dessus et l'encart à droite
// affiche sa fiche. Plusieurs emplacements : du plus proche du Turan au plus loin, avec des flèches.
let planSel = null;   // { fig, li, entrees, i }
// Rubriques : la barre ne bouge pas ; un clic affiche, centrée dessous, la colonne de la rubrique
// (son nom et ses propositions). Un second clic sur la même rubrique la referme.
function openRub(panel) {
  const box = panel.closest('.planidx');
  box.querySelectorAll('.rubpanel').forEach((p) => { p.hidden = p !== panel; });
  let btn = null;
  box.querySelectorAll('.rub').forEach((b) => { const on = b.dataset.rub === panel.dataset.rub; b.classList.toggle('is-on', on); b.setAttribute('aria-expanded', on); if (on) btn = b; });
  placeRub(panel, btn);
}
// La liste se place juste sous sa rubrique (alignée sur le bouton, sans déborder de la page)
function placeRub(panel, btn) {
  if (!btn) return;
  const box = panel.closest('.planidx').getBoundingClientRect();
  const b = btn.getBoundingClientRect();
  const w = panel.offsetWidth;
  const left = Math.max(0, Math.min(box.width - w, b.left - box.left + b.width / 2 - w / 2));
  panel.style.marginLeft = `${left}px`;
}
addEventListener('resize', () => {
  const p = main.querySelector('.rubpanel:not([hidden])');
  if (p) placeRub(p, main.querySelector('.rub.is-on'));
});
function closeRubs(box) {
  box.querySelectorAll('.rubpanel').forEach((p) => { p.hidden = true; });
  box.querySelectorAll('.rub').forEach((b) => { b.classList.remove('is-on'); b.setAttribute('aria-expanded', false); });
}
main.addEventListener('click', (e) => {
  const b = e.target.closest('.rub');
  if (!b) return;
  const box = b.closest('.planidx');
  if (b.classList.contains('is-on')) closeRubs(box);
  else openRub(box.querySelector(`.rubpanel[data-rub="${b.dataset.rub}"]`));
});
function focusFromLegend(li, index = 0) {
  const fig = main.querySelector(`figure.plan[data-plan="${li.dataset.focusPlan}"]`);
  if (!fig) return;
  const panel = li.closest('.rubpanel');
  if (panel && panel.hidden) openRub(panel);
  main.querySelectorAll('.planidx li.is-active').forEach((x) => x.classList.remove('is-active'));
  li.classList.add('is-active');
  fig.querySelector('.pz').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  const entrees = li.dataset.entrees ? JSON.parse(li.dataset.entrees) : JSON.parse(li.dataset.pts).map((pos) => ({ pos, nom: li.dataset.nom }));
  planSel = { fig, li, entrees, i: index };
  showEntry();
}
// Arrêt de navette : prochains passages vers le centre (horaires 2026-2027 dans pages.navettes.turan)
function navetteHTML(n) {
  const t = state.content.pages.navettes?.turan;
  if (!t) return '';
  const now = new Date(); const cur = now.getHours() * 60 + now.getMinutes();
  const fmt = (x) => `${Math.floor(x / 60)}h${String(x % 60).padStart(2, '0')}`;
  const passages = t.descendre.horaires.map((h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b + n.decalage; }).filter((x) => x >= cur);
  return `
    <div class="hrs">
      <div class="hrs__head"><span class="hrs__title">Prochaine navette</span>${passages.length ? `<span class="hrs__status is-open">${fmt(passages[0])}</span>` : '<span class="hrs__status is-closed">Plus de navette aujourd\'hui</span>'}</div>
      ${passages.length > 1 ? `<p class="navnext">Puis ${passages.slice(1, 4).map(fmt).join(' · ')}</p>` : ''}
      <p class="navnext__note">Place des 2 Alpes en ${n.trajet} min · gratuite · faire signe au conducteur</p>
    </div>`;
}
function remiseHTML(p) {
  if (!p.remise || !p.remise.length) return '';
  return `<div class="hrs remise"><span class="hrs__title">Remise</span>
    <div class="remise__pills">${p.remise.map((r) => `<span class="remise__pill"><b>${esc(r.taux)}</b>${esc(r.quand)}</span>`).join('')}</div></div>`;
}
function showEntry(focus = true) {
  const { fig, li, entrees, i } = planSel;
  const e = entrees[i];
  if (focus) focusPlan(li.dataset.focusPlan, [e.pos], { round: !!li.dataset.round });
  const card = fig.querySelector('.pzcard');
  if (!card) return;
  const line = (txt) => (txt ? `<p class="pzcard__line">${esc(txt)}</p>` : '');
  const tel = (num) => (num ? `<p class="pzcard__line"><span class="pzcard__tel" data-copy="${esc(num)}" title="Copier le numéro">${esc(num)}</span></p>` : '');
  const places = (e.lieux || []).map((id) => state.places.find((p) => p.id === id)).filter(Boolean);
  // Fiche épurée (2026-12-18) : nom, type, horaires du jour seulement, téléphone, temps à pied, lien Maps
  const auj = (p) => {
    const html = horairesHiverHTML(p);
    if (!html) return '';
    const d = document.createElement('div'); d.innerHTML = html;
    const st = d.querySelector('.hrs__status');
    const ligne = d.querySelector('tr.is-today td');
    const txt = ligne ? [...ligne.querySelectorAll('span')].map((x) => x.textContent).join(' · ') || ligne.textContent.trim() : (d.querySelector('.hrs__texte')?.textContent || '');
    const ouvert = st?.classList.contains('is-open');
    return `<p class="pzcard__auj">${st ? `<span class="pzcard__etat ${ouvert ? 'is-ouvert' : 'is-ferme'}">${ouvert ? 'Ouvert' : 'Fermé'}</span>` : ''}${txt ? `<span>Aujourd’hui · ${esc(txt)}</span>` : ''}</p>`;
  };
  const maps = (nom, adresse) => `<a class="pzcard__maps" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nom}, ${adresse || 'Les Deux Alpes'}`)}" target="_blank" rel="noopener">Ouvrir dans Maps <span aria-hidden="true">↗</span></a>`;
  const blocks = places.length
    ? places.map((p) => `
      <div class="pzcard__place">
        <strong class="pzcard__name">${esc(p.nom)}${p.a_verifier ? ' ' + badge(p.a_verifier_note) : ''}</strong>
        ${p.genre ? `<p class="pzcard__genre">${esc(p.genre)}</p>` : ''}
        ${auj(p)}${tel(p.telephone)}${remiseHTML(p)}${p.categorie === 'acces' ? line(p.prix) + line(p.conseil) : ''}
      </div>`).join('')
    : `<div class="pzcard__place"><strong class="pzcard__name">${esc(e.nom || li.dataset.nom)}</strong>${tel(e.telephone)}${line(e.horaires)}${line(e.lignes)}${e.navette ? navetteHTML(e.navette) : ''}</div>`;
  const lien = places.length ? maps(places[0].nom, places[0].adresse) : maps(e.nom || li.dataset.nom, e.adresse);
  const nav = entrees.length > 1 ? `
    <div class="pzcard__nav">
      <button type="button" class="pzcard__arrow" data-step="-1" aria-label="Précédent" ${i === 0 ? 'disabled' : ''}>‹</button>
      <span>${i + 1} / ${entrees.length}</span>
      <button type="button" class="pzcard__arrow" data-step="1" aria-label="Suivant" ${i === entrees.length - 1 ? 'disabled' : ''}>›</button>
    </div>` : '';
  const km = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
  const walk = e.marche ? `<p class="pzcard__walk">${e.marche.min} min à pied</p>` : '';
  card.innerHTML = `<button type="button" class="pzcard__x" aria-label="Fermer">×</button>${blocks}<div class="pzcard__pied">${walk}${lien}</div>${nav}`;
  card.hidden = false;
}
// Clic directement sur un picto du plan : même effet qu'un clic dans la légende
setPlanPickHandler((planId, x, y, tol = 34) => {
  // Clic sur un picto du plan = même effet qu'un clic sur ce lieu dans la légende (sa fiche s'ouvre).
  // Quand on est dézoomé (téléphone), les pictos se touchent : si le clic tombe entre deux pictos sans désigner
  // clairement l'un d'eux, on ne devine pas — on renvoie false et le plan zoome à cet endroit pour viser juste.
  const R_PICTO = 34;   // rayon d'un picto, en pixels de l'image du plan
  const proches = [];
  main.querySelectorAll(`.planidx li[data-focus-plan="${planId}"]`).forEach((li) => {
    const entrees = li.dataset.entrees ? JSON.parse(li.dataset.entrees) : JSON.parse(li.dataset.pts).map((pos) => ({ pos }));
    entrees.forEach((en, i) => {
      const d = Math.hypot(en.pos[0] - x, en.pos[1] - y);
      if (d <= tol) proches.push({ li, i, d });
    });
  });
  proches.sort((a, b) => a.d - b.d);
  const [best, second] = proches;
  if (!best) return false;
  if (best.d > R_PICTO && second && second.li !== best.li && second.d - best.d < R_PICTO) return false;
  focusFromLegend(best.li, best.i);
  return true;
});
// L'encart se remet à jour tout seul (ouvert / fermé, changement de jour ou de période)
setInterval(() => {
  if (planSel && planSel.fig.isConnected && !planSel.fig.querySelector('.pzcard')?.hidden) showEntry(false);
}, 60000);
main.addEventListener('click', (e) => {
  const x = e.target.closest('.pzcard__x');
  if (x) { x.closest('.pzcard').hidden = true; return; }
  const a = e.target.closest('.pzcard__arrow');
  if (a && planSel) {
    planSel.i = Math.min(planSel.entrees.length - 1, Math.max(0, planSel.i + Number(a.dataset.step)));
    showEntry();
  }
});
main.addEventListener('click', (e) => {
  const li = e.target.closest('.planidx li[data-focus-plan]');
  if (li) focusFromLegend(li);
});
main.addEventListener('keydown', (e) => {
  const li = e.target.closest('.planidx li[data-focus-plan]');
  if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); focusFromLegend(li); }
});

// ---------- Fiche d'un lieu mise en avant ----------
function highlight(ids) {
  main.querySelectorAll('.place.is-selected').forEach((el) => el.classList.remove('is-selected'));
  ids.forEach((id) => document.getElementById(`lieu-${id}`)?.classList.add('is-selected'));
}
function scrollToCard(id, instant) {
  const el = document.getElementById(`lieu-${id}`);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const visible = r.top >= 80 && r.bottom <= innerHeight - 20;
  if (!visible) el.scrollIntoView({ block: 'center', behavior: instant ? 'instant' : 'smooth' });
}

// Lien direct vers un lieu (#/<rubrique>/<lieu>) : sa fiche est mise en avant et affichée à l'écran
function selectPlace(id, fromRoute) {
  highlight([id]);
  if (fromRoute) requestAnimationFrame(() => scrollToCard(id, true));
}

// ---------- Menu déroulant ----------
const menuBtn = document.getElementById('menu-btn');
const menuPanel = document.getElementById('menu-panel');
function openMenu() {
  menuPanel.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => menuPanel.classList.add('is-open'));
}
function closeMenu() {
  if (menuPanel.hidden) return;
  menuPanel.classList.remove('is-open');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuPanel.hidden = true;
}
menuBtn.addEventListener('click', () => (menuPanel.hidden ? openMenu() : closeMenu()));
document.addEventListener('click', (e) => { if (!e.target.closest('#menu')) closeMenu(); });
document.addEventListener('keydown', (e) => {
  if (menuPanel.hidden) return;
  if (e.key === 'Escape') { closeMenu(); menuBtn.focus(); }
  if (/^[1-9]$/.test(e.key)) { const c = menuOrdre(state).flat()[+e.key - 1]; if (c?.lien) { window.open(c.lien, '_blank', 'noopener'); closeMenu(); } else if (c) location.hash = `#/${c.id}`; }
});

// Clic sur un numéro : copie dans le presse-papiers
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-copy]');
  if (!el) return;
  try { await navigator.clipboard.writeText(el.dataset.copy); toast(`${el.dataset.copy} copié`); }
  catch { toast(el.dataset.copy); }
});

// Raccourcis : / ou Ctrl+K (⌘K sur Mac) pour chercher
const input = document.getElementById('search-input');
document.addEventListener('keydown', (e) => {
  const el = document.activeElement;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || el?.isContentEditable;
  if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault();
    input.focus();
    input.select();
  }
});

// ---------- Recherche ----------
const panel = document.getElementById('search-panel');
let results = [];
let cursor = 0;

function renderResults() {
  const q = input.value;
  if (!q.trim()) return closeSearch();
  results = search(q);
  cursor = 0;
  panel.innerHTML = results.length
    ? results.map((e, i) => resultHTML(e, q, i)).join('') + '<p class="sp__hint"><kbd>↑</kbd><kbd>↓</kbd> choisir · <kbd>Entrée</kbd> ouvrir · <kbd>Échap</kbd> fermer</p>'
    : `<p class="sp__empty">Rien pour « ${esc(q)} ». Essayez un autre mot, ou parcourez les catégories.</p>`;
  panel.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  paintCursor();
}
function paintCursor() {
  panel.querySelectorAll('.sr').forEach((el, i) => el.classList.toggle('is-active', i === cursor));
  input.setAttribute('aria-activedescendant', results.length ? `sr-${cursor}` : '');
  panel.querySelector('.sr.is-active')?.scrollIntoView({ block: 'nearest' });
}
function closeSearch() {
  panel.hidden = true;
  input.setAttribute('aria-expanded', 'false');
}
// En quittant la recherche (clic ailleurs, résultat ouvert, Échap) : le texte tapé s'efface et la loupe se referme
function quitterSearch() { closeSearch(); input.value = ''; input.blur(); }
function openResult(i) {
  const e = results[i];
  if (!e) return;
  quitterSearch();
  if (location.hash === e.href) route(); else location.hash = e.href;
}

input.addEventListener('input', renderResults);
input.addEventListener('focus', () => { if (input.value.trim()) renderResults(); });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) { cursor = (cursor + 1) % results.length; paintCursor(); } }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (results.length) { cursor = (cursor - 1 + results.length) % results.length; paintCursor(); } }
  else if (e.key === 'Enter') { e.preventDefault(); openResult(cursor); }
  else if (e.key === 'Escape') quitterSearch();
});
panel.addEventListener('mousemove', (e) => {
  const r = e.target.closest('.sr');
  if (r && +r.dataset.i !== cursor) { cursor = +r.dataset.i; paintCursor(); }
});
panel.addEventListener('click', (e) => {
  if (e.target.closest('[data-copy]')) { e.preventDefault(); return; } // copier le numéro sans quitter
  const r = e.target.closest('.sr');
  if (r) { e.preventDefault(); openResult(+r.dataset.i); }
});
document.addEventListener('click', (e) => { if (!e.target.closest('#searchwrap') && (input.value || !panel.hidden)) quitterSearch(); });
// sortie au clavier (Tab) : même chose
document.getElementById('searchwrap').addEventListener('focusout', (e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.relatedTarget?.closest?.('#search-panel')) setTimeout(() => { if (!document.getElementById('searchwrap').contains(document.activeElement)) quitterSearch(); }, 0); });

const topbar = document.querySelector('.topbar');
addEventListener('scroll', () => topbar.classList.toggle('is-scrolled', scrollY > 8), { passive: true });

// ---------- Base partagée : code d'équipe et mises à jour venues des autres postes ----------
let premierCode = false;   // aucun code encore choisi : ce poste le crée
function codeHTML(erreur = '') {
  if (premierCode) return `
  <div class="view code-equipe">
    <form class="sh-form code-equipe__form" id="code-form" autocomplete="off">
      <h1 class="sh-form__titre">Choisir le code d'équipe</h1>
      <p class="code-equipe__aide">Première connexion à la base partagée. Choisis le code que la réception tapera une fois sur chaque appareil (8 caractères minimum, trois mots par exemple).</p>
      <input type="password" id="code-equipe" class="code-equipe__champ" placeholder="Nouveau code" aria-label="Nouveau code d'équipe" autofocus>
      <input type="password" id="code-equipe-2" class="code-equipe__champ" placeholder="Le retaper" aria-label="Retaper le code">
      ${erreur ? `<p class="code-equipe__erreur">${esc(erreur)}</p>` : ''}
      <div class="sh-actions"><button type="submit" class="sh-btn">Créer le code</button></div>
    </form>
  </div>`;
  return `
  <div class="view code-equipe">
    <form class="sh-form code-equipe__form" id="code-form" autocomplete="off">
      <h1 class="sh-form__titre">Code d'équipe</h1>
      <p class="code-equipe__aide">Les Shifts et la Campagne mail sont partagés entre les postes de la réception. Le code n'est demandé qu'une fois sur cet appareil.</p>
      <input type="password" id="code-equipe" class="code-equipe__champ" placeholder="Code" aria-label="Code d'équipe" autofocus>
      ${erreur ? `<p class="code-equipe__erreur">${esc(erreur)}</p>` : ''}
      <div class="sh-actions"><button type="submit" class="sh-btn">Valider</button></div>
    </form>
  </div>`;
}
main.addEventListener('submit', async (e) => {
  if (e.target.id !== 'code-form') return;
  e.preventDefault();
  const v = main.querySelector('#code-equipe').value.trim();
  if (!v) return;
  if (premierCode && v !== main.querySelector('#code-equipe-2').value.trim()) { main.innerHTML = codeHTML('Les deux codes ne sont pas identiques.'); return; }
  const r = premierCode ? await choisirCode(v) : await essayerCode(v);
  if (r === 'court') { main.innerHTML = codeHTML('8 caractères minimum.'); return; }
  if (r === 'deja') { premierCode = false; main.innerHTML = codeHTML('Un code a déjà été choisi : saisis-le.'); return; }
  if (r === 'ok') { premierCode = false; rafraichirListe(); route(); toast('Connecté à la base partagée'); }
  else { main.innerHTML = codeHTML(r === 'faux' ? 'Code incorrect.' : 'Pas de connexion à la base. Réessaie dans un instant.'); main.querySelector('#code-equipe').focus(); }
});
// Quelqu'un a modifié les données sur un autre poste : on redessine, sauf pendant une saisie
addEventListener('cloud:maj', () => {
  rafraichirListe();
  const { page } = parseHash();
  if (page === 'hotel') { refreshHotel(main, state.hotel); return; }
  if (page !== 'shifts' && page !== 'reparation' && page !== 'spa' && page !== 'fiche-menage' && !page.startsWith('campagne-')) return;
  if (main.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea') || document.activeElement?.isContentEditable) return;
  if (page === 'fiche-menage') { apresFicheMenage(main); return; }   // fiche validée sur un autre poste : « Prête »
  if (!aLeCode()) { main.innerHTML = codeHTML('Code à saisir à nouveau.'); return; }
  if ((page === 'shifts' || page === 'reparation') && main.querySelector('#sh-zone')) refreshShifts(main);
  else if (page === 'spa') refreshSpa(main);
  else if (page.startsWith('campagne-')) { const y = scrollY; main.innerHTML = renderCampagnePage(page.slice(9)); scrollTo(0, y); }
});

try {
  await load();
  demarrerCloud();
  rafraichirListe();
  if (!aLeCode()) premierCode = !(await codeDefini());
  buildIndex(state);
  addEventListener('hashchange', route);
  route();
} catch (err) {
  main.innerHTML = `<div class="view placeholder"><h1>Données introuvables</h1><p>${err.message}. Ouvrir le site via un serveur (voir README), pas en double-cliquant sur index.html.</p></div>`;
  console.error(err);
}
