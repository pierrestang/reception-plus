// Page Lits bébé (#/lits-bebe, 2026-12-19) : planning des lits bébé, du jour choisi (date au centre, comme dans Shifts)
// jusqu'au 30 avril. Indépendant depuis le 2026-12-19 : plus de feuille Google. Tous les séjours sont dans la base partagée
// (cloud.js, une ligne « lb:<id> » par séjour), visibles sur tous les postes ; les 3 séjours de la feuille (Louvet, Shimony,
// Giamarchi) y ont été repris (lignes « lb:feuille-… »).
// Créer : bouton +, clic sur une case vide, ou glisser sur la ligne d'un lit. Modifier / supprimer : clic sur le nom.
// Chaque séjour est une pastille de couleur (choisie dans la fenêtre), de la case Arrivée à la case Départ ; clic = ouvrir.
import { esc, toast } from './util.js?v=20261226142846';
import { ouvrirCalendrier, ouvrirPlage } from './calendrier.js?v=20261226142846';
import { sauver, litsLocaux, aLeCode } from './cloud.js?v=20261226142846';
import { vueMenuHTML, pagesHTML } from './checklist.js?v=20261226142846';

const NB_LITS = 6;
// Couleurs des pastilles de séjour (2026-12-19) : palette des avatars du site (fond pastel, texte foncé)
const COULEURS = { bleu: ['#DCE6F7', '#1E3F73'], vert: ['#D6EEE8', '#1D5546'], jaune: ['#F5E7B0', '#5C4A00'], rose: ['#F6DCE7', '#7A2950'], violet: ['#E5DDF7', '#46307A'], orange: ['#F6DCC4', '#6B3A12'] };
const NOMS_COULEURS = { bleu: 'Bleu', vert: 'Vert', jaune: 'Jaune', rose: 'Rose', violet: 'Violet', orange: 'Orange' };
const couleur = (x) => COULEURS[x.couleur] || COULEURS.bleu;
// couleur proposée pour un nouveau séjour : la moins utilisée
const couleurLibre = () => { const n = Object.fromEntries(Object.keys(COULEURS).map((c) => [c, 0])); sejours().forEach((x) => { if (x.couleur in n) n[x.couleur]++; }); return Object.keys(n).sort((a, b) => n[a] - n[b])[0]; };
// Casse du site : noms en capitales → « Louvet », « Le Goff-Martin »
const casse = (t) => t.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, l) => a + l.toUpperCase());

// ---------- Dates ----------
const cleJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const aujourdhui = () => cleJour(new Date());
let jour = null;   // null = aujourd'hui
const jourAffiche = () => jour || aujourdhui();
const decaler = (j, n) => { const d = new Date(j + 'T12:00:00'); d.setDate(d.getDate() + n); return cleJour(d); };
const dateLongue = (j) => { const t = new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const dateCourte = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
// Fin de saison : le tableau va jusqu'au 30 avril
const finSaison = (j) => { const d = new Date(j + 'T12:00:00'); return `${d.getMonth() >= 7 ? d.getFullYear() + 1 : d.getFullYear()}-04-30`; };

// ---------- Données ----------
const sejours = () => Object.entries(litsLocaux()).map(([id, x]) => ({ id, ...x }));
const sejoursLit = (lit) => sejours().filter((x) => x.lit === lit);
// Nuit du d occupée ? (arrivée incluse, départ exclu)
const couvre = (x, d) => x.arrivee <= d && d < x.depart;

// ---------- Tableau ----------
function tableau() {
  const ici = sejours();
  const lits = []; for (let i = 1; i <= NB_LITS; i++) lits.push(i);
  const j0 = jourAffiche(), fin = finSaison(j0), auj = aujourdhui();
  const vues = []; for (let d = j0; d <= fin; d = decaler(d, 1)) vues.push(d);
  if (!vues.length) return `<p class="lb-aide">La saison se termine le ${esc(dateLongue(fin).toLowerCase())}.</p>`;
  // colonne du jour choisi (la plus à gauche) : contour bleuté
  const sel = (d) => (d === j0 ? ' lb-jsel' : '');
  const tete = vues.map((d) => {
    const x = new Date(d + 'T12:00:00');
    const nom = x.toLocaleDateString('fr-FR', { weekday: 'long' }), mois = x.toLocaleDateString('fr-FR', { month: 'short' });
    return `<th colspan="2" class="lb-jour${d === auj ? ' is-auj' : ''}${sel(d)}"><span>${esc(nom)}</span> ${x.getDate()} ${esc(mois.endsWith('.') || mois.length <= 4 ? mois : mois + '.')}</th>`;
  }).join('');
  const sousTete = vues.map((d) => `<th class="lb-sous lb-dep${sel(d)}">Départ</th><th class="lb-sous lb-arr${sel(d)}">Arrivée</th>`).join('');
  // Pastille de séjour : de la case Arrivée du jour d'arrivée à la case Départ du jour de départ ; clic = ouvre le séjour
  const dans = (x, d, dep) => (dep ? d > x.arrivee && d <= x.depart : d >= x.arrivee && d < x.depart);
  const corps = lits.map((lit) => {
    const liste = ici.filter((x) => x.lit === lit);
    // lit en cours d'utilisation le jour choisi : « Lit bébé N » en rouge
    const enCours = liste.find((x) => couvre(x, j0));
    const cellule = (d, dep) => {
      const x = liste.find((y) => dans(y, d, dep));
      const base = `${dep ? 'lb-col-dep' : ''}${sel(d)}`;
      if (!x) return `<td class="${base}" data-lb-case="${lit}|${d}" data-lb-creer="${lit}|${d}" title="Créer un séjour"></td>`;
      const debut = !dep && d === x.arrivee, fin = dep && d === x.depart;
      const [f, t] = couleur(x);
      // nom dans la première case visible : l'arrivée, ou la case Départ du jour choisi si le séjour a commencé avant
      const texte = debut || (d === j0 && dep) ? esc(casse(x.nom)) : '';
      return `<td class="${base} lb-dans" data-lb-case="${lit}|${d}"><button type="button" class="lb-pil${debut ? ' lb-pil--debut' : ''}${fin ? ' lb-pil--fin' : ''}" style="--f:${f};--t:${t}" data-lb-sejour="${esc(x.id)}" title="${esc(casse(x.nom))} · ${esc(dateCourte(x.arrivee))} – ${esc(dateCourte(x.depart))}">${texte ? `<span>${texte}</span>` : ''}</button></td>`;
    };
    const cases = vues.map((d) => cellule(d, true) + cellule(d, false)).join('');
    return `<tr><th scope="row" class="${enCours ? 'lb-lit-pris' : ''}"${enCours ? ` title="Utilisé : ${esc(casse(enCours.nom))}"` : ''}><span class="lb-lit">Lit bébé ${lit}</span></th>${cases}</tr>`;
  }).join('');
  return `<div class="lb-defile"><table class="lb-table"><thead><tr><th class="lb-coin"></th>${tete}</tr><tr><th class="lb-coin"></th>${sousTete}</tr></thead><tbody>${corps}</tbody></table></div>`;
}

function dateHTML() {
  const j = jourAffiche();
  return `
    <nav class="sh-date sh-date--barre" aria-label="Jour affiché">
      <button type="button" class="sh-fleche" data-lb-jour="-1" aria-label="Jour précédent" title="Jour précédent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button type="button" class="sh-date__libelle" data-lb-cal title="Choisir une date"><span class="sh-date__jour sh-date__jour--long">${esc(dateLongue(j))}</span></button>
      <button type="button" class="sh-fleche" data-lb-jour="1" aria-label="Jour suivant" title="Jour suivant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      ${j === aujourdhui() ? '' : '<button type="button" class="sh-auj" data-lb-jour="0">Aujourd\'hui</button>'}
    </nav>`;
}

export function renderLitsBebePage() {
  return `
  <div class="view shifts lits-bebe">
    <!-- (2026-12-19) rangé dans les Shifts : même barre d'onglets (Shift, Checklist, Spa | date | Réparations, Lits bébé) -->
    <header class="sh-onglets sh-onglets--date lb-entete"><h1 class="sr-only">Lits bébé</h1>
      ${vueMenuHTML('lits-bebe')}
      <div class="sh-date-zone" data-lb-date>${dateHTML()}</div>
      ${pagesHTML('lits-bebe')}
      <button type="button" class="sh-fab lb-plus" data-lb-nouveau aria-label="Nouveau séjour avec lit bébé" title="Nouveau séjour avec lit bébé"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
</header>
    <div data-lb-tableau>${tableau()}</div>
    <dialog class="sh-fenetre nd-fenetre" id="lb-fenetre" aria-label="Séjour"></dialog>
  </div>`;
}

// garder = même jour affiché (données relues, séjour créé) : le tableau reste où il était ; sinon il repart du jour choisi
function redessiner(main, garder = true) {
  const z = main.querySelector('[data-lb-tableau]');
  if (z) { const x = garder ? z.querySelector('.lb-defile')?.scrollLeft || 0 : 0; z.innerHTML = tableau(); const n = z.querySelector('.lb-defile'); if (n) n.scrollLeft = x; }
  const d = main.querySelector('[data-lb-date]'); if (d) d.innerHTML = dateHTML();
}

// ---------- Fenêtre de séjour (création / modification) ----------
// Nom du client qui occupe ce lit sur une des nuits du séjour en cours de saisie ('' = libre)
function litPris(lit) { const l = sejoursLit(lit).filter((x) => !ui.edit || x.id !== ui.edit); for (let x = ui.arrivee; x < ui.depart; x = decaler(x, 1)) { const o = l.find((y) => couvre(y, x)); if (o) return casse(o.nom); } return ''; }
// Limite d'une sélection partie de d0 vers d sur un lit : on s'arrête avant la première nuit déjà prise (vers la droite :
// le départ peut tomber le jour d'arrivée du suivant ; vers la gauche : l'arrivée peut tomber le jour de départ du précédent)
function borne(lit, d0, d) {
  const l = sejoursLit(lit), prise = (x) => l.some((y) => couvre(y, x));
  if (d > d0) { for (let x = d0; x < d; x = decaler(x, 1)) if (prise(x)) return x; return d; }
  for (let x = decaler(d0, -1); x >= d; x = decaler(x, -1)) if (prise(x)) return decaler(x, 1);
  return d;
}
const premierLibre = () => { for (let i = 1; i <= NB_LITS; i++) if (!litPris(i)) return i; return 0; };
let ui = { edit: null, suppr: false, lit: 1, arrivee: '', depart: '', nom: '', chambre: '', couleur: 'bleu' };

// Fenêtre au design de « Nouvelle tâche » (Shifts) : en-tête avec pastille + croix, bloc nom du client (grand) avec pastilles
// Chambre / Arrivée / Départ, bloc « Lit bébé » (6 ronds), pied avec Ajouter (ou Supprimer / Enregistrer). Plus d'alerte « lit déjà pris ».
function fenetreHTML() {
  const s = ui.edit ? litsLocaux()[ui.edit] : null;
  // lits déjà utilisés sur une des nuits du séjour (autres séjours) : rond rouge, nom du client en info-bulle
  // lit utilisé (rouge) : impossible à choisir
  const ronds = []; for (let i = 1; i <= NB_LITS; i++) { const p = litPris(i); ronds.push(`<button type="button" class="nd-attrib__av lb-rond ${p ? 'lb-rond--pris' : ''} ${ui.lit === i ? 'is-on' : ''}" data-lb-lit="${i}" aria-pressed="${ui.lit === i}" ${p ? 'disabled aria-disabled="true"' : ''} title="Lit bébé ${i}${p ? ` · utilisé (${esc(p)}) : indisponible` : ' · libre'}">${i}</button>`); }
  const court = (j) => { const t = dateCourte(j); return t[0].toUpperCase() + t.slice(1); };
  return `
    <form class="nd-form" id="lb-form" method="dialog" autocomplete="off">
      <div class="nd-haut">
        <span class="nd-service lb-service">${s ? 'Séjour avec lit bébé' : 'Nouveau séjour · lit bébé'}</span>
        <button type="button" class="nd-fermer" data-lb-fermer aria-label="Fermer" title="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <h2 class="sr-only">${s ? 'Modifier le séjour' : 'Nouveau séjour avec lit bébé'}</h2>
      <section class="nd-bloc nd-tache">
        <input type="text" id="lb-nom" class="nd-nouv__titre nd-champ lb-nom-champ" maxlength="60" placeholder="Nom du client" aria-label="Nom du client" value="${esc(ui.nom)}">
        <div class="nd-pilles nd-pilles--nouv lb-pilles">
          <label class="nd-pille nd-pille--champ"><span class="nd-pille__pre">Ch.</span><input type="text" id="lb-chambre" value="${esc(ui.chambre || '')}" placeholder="Chambre" aria-label="Chambre" inputmode="numeric" size="9" autocomplete="off"></label>
          <span class="nd-pille nd-pille--date is-rempli"><button type="button" class="nd-pille__btn" data-lb-plage aria-label="Dates du séjour : arrivée puis départ">${esc(court(ui.arrivee))} – ${esc(court(ui.depart))}</button></span>
        </div>
      </section>
      <section class="nd-bloc nd-attrib" aria-labelledby="lb-couleur-titre">
        <p class="nd-attrib__titre" id="lb-couleur-titre">Couleur</p>
        <div class="nd-attrib__noms">${Object.entries(COULEURS).map(([c, [f, t]]) => `<button type="button" class="lb-couleur ${ui.couleur === c ? 'is-on' : ''}" style="--f:${f};--t:${t}" data-lb-couleur="${c}" aria-pressed="${ui.couleur === c}" title="${NOMS_COULEURS[c]}" aria-label="${NOMS_COULEURS[c]}"></button>`).join('')}</div>
      </section>
      <section class="nd-bloc nd-attrib" aria-labelledby="lb-lit-titre">
        <p class="nd-attrib__titre" id="lb-lit-titre">Lit bébé</p>
        <div class="nd-attrib__noms">${ronds.join('')}</div>
      </section>
      <div class="nd-pied">
        ${s ? (ui.suppr
          ? '<button type="button" class="nd-btn nd-btn--danger" data-lb-suppr-ok>Confirmer la suppression</button><button type="button" class="nd-btn" data-lb-suppr-non>Annuler</button>'
          : '<button type="button" class="nd-btn" data-lb-suppr>Supprimer</button>') : ''}
        <span class="nd-pied__fin"><button type="submit" class="nd-btn nd-btn--noir">${s ? 'Enregistrer' : 'Ajouter'}</button></span>
      </div>
    </form>`;
}

const fenetre = (main) => main.querySelector('#lb-fenetre');
function ouvrir(main, { id = null, lit = 1, date = jourAffiche(), depart = null } = {}) {
  if (!aLeCode()) { toast("Code d'équipe à saisir d'abord (page Shifts)"); return; }
  const s = id ? litsLocaux()[id] : null;
  ui = s ? { edit: id, suppr: false, lit: s.lit, arrivee: s.arrivee, depart: s.depart, nom: s.nom, chambre: s.chambre || '', couleur: s.couleur || 'bleu' }
    : { edit: null, suppr: false, lit, arrivee: date, depart: depart || decaler(date, 7), nom: '', chambre: '', couleur: couleurLibre() };
  if (!s && litPris(ui.lit)) ui.lit = premierLibre();   // lit demandé déjà pris sur ces dates : le premier lit libre
  const d = fenetre(main); d.innerHTML = fenetreHTML(); d.showModal();
  d.querySelector('#lb-nom').focus();
}
const majFenetre = (main) => { const d = fenetre(main); ui.nom = d.querySelector('#lb-nom')?.value ?? ui.nom; ui.chambre = d.querySelector('#lb-chambre')?.value ?? ui.chambre; d.innerHTML = fenetreHTML(); };

function enregistrer(main) {
  const nom = main.querySelector('#lb-nom').value.trim();
  if (!nom) { main.querySelector('#lb-nom').focus(); toast('Indique le nom du client'); return; }
  ui.nom = nom;
  if (ui.depart <= ui.arrivee) { toast("Le départ doit être après l'arrivée"); return; }
  if (!ui.lit || litPris(ui.lit)) { toast(ui.lit ? `Lit bébé ${ui.lit} déjà utilisé sur ces dates : choisissez un lit libre` : 'Aucun lit bébé libre sur ces dates'); return; }
  ui.chambre = main.querySelector('#lb-chambre')?.value.trim() || '';
  const tous = litsLocaux();
  const id = ui.edit || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  tous[id] = { ...(tous[id] || {}), nom, chambre: ui.chambre, couleur: ui.couleur, lit: ui.lit, arrivee: ui.arrivee, depart: ui.depart, cree: tous[id]?.cree || new Date().toISOString(), modifie: new Date().toISOString() };
  sauver('lits', tous);
  fenetre(main).close(); redessiner(main);
  toast(ui.edit ? 'Séjour modifié' : `Séjour créé · lit bébé ${ui.lit}`);
}

export function apresLitsBebe(main) { jour = null; redessiner(main, false); }   // à chaque ouverture : aujourd'hui
export function bindLitsBebe(main) {
  main.addEventListener('submit', (e) => { if (e.target.id === 'lb-form') { e.preventDefault(); enregistrer(main); } });
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.lits-bebe')) return;
    const t = e.target;
    // fenêtre ouverte
    if (t.id === 'lb-fenetre') { t.close(); return; }
    if (t.closest('[data-lb-fermer]')) { fenetre(main).close(); return; }
    const l = t.closest('[data-lb-lit]'); if (l) { if (l.disabled) return; ui.lit = +l.dataset.lbLit; majFenetre(main); return; }
    const co = t.closest('[data-lb-couleur]'); if (co) { ui.couleur = co.dataset.lbCouleur; majFenetre(main); return; }
    // un seul calendrier pour le séjour : clic sur l'arrivée, puis sur le départ (lit devenu pris sur ces dates : le premier libre)
    const pl = t.closest('[data-lb-plage]');
    if (pl) { ouvrirPlage(pl, { debut: ui.arrivee, fin: ui.depart, choisir: (a, b) => { ui.arrivee = a; ui.depart = b; if (litPris(ui.lit)) ui.lit = premierLibre(); majFenetre(main); } }); return; }
    if (t.closest('[data-lb-suppr]')) { ui.suppr = true; majFenetre(main); return; }
    if (t.closest('[data-lb-suppr-non]')) { ui.suppr = false; majFenetre(main); return; }
    if (t.closest('[data-lb-suppr-ok]')) { const tous = litsLocaux(); tous[ui.edit] = null; sauver('lits', tous); fenetre(main).close(); redessiner(main); toast('Séjour supprimé'); return; }
    // tableau
    if (t.closest('[data-lb-nouveau]')) { ouvrir(main); return; }
    const sj = t.closest('[data-lb-sejour]'); if (sj) { ouvrir(main, { id: sj.dataset.lbSejour }); return; }
    const cr = t.closest('[data-lb-creer]');
    if (cr) { const [lit, d] = cr.dataset.lbCreer.split('|'), fin = borne(+lit, d, decaler(d, 7)); ouvrir(main, { lit: +lit, date: d, depart: fin > d ? fin : null }); return; }
    const cal = t.closest('[data-lb-cal]');
    if (cal) { ouvrirCalendrier(cal, { valeur: jourAffiche(), choisir: (d) => { jour = d === aujourdhui() ? null : d; redessiner(main, false); } }); return; }
    const b = t.closest('[data-lb-jour]'); if (!b) return;
    const n = Number(b.dataset.lbJour), j = n ? decaler(jourAffiche(), n) : null;
    jour = j === aujourdhui() ? null : j; redessiner(main, false);
  });
  // Sélection d'une période (2026-12-19) : bouton enfoncé sur une case vide, on glisse à droite ou à gauche sur la ligne du lit ;
  // au relâchement, la fenêtre s'ouvre avec ce lit, l'arrivée = premier jour, le départ = dernier jour (au moins une nuit)
  let glisse = null, sansClic = false;
  const caseSous = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-lb-case]');
  const marquer = () => {
    main.querySelectorAll('.lb-sel').forEach((c) => c.classList.remove('lb-sel', 'lb-sel-debut', 'lb-sel-fin'));
    if (!glisse) return;
    const [a, b] = [glisse.d0, glisse.d1].sort();
    if (a === b) return;
    // le séjour va de l'arrivée du premier jour au départ du dernier jour : pas la case Départ du 1er jour ni la case Arrivée du dernier
    main.querySelectorAll(`[data-lb-case^="${glisse.lit}|"]`).forEach((c) => {
      const d = c.dataset.lbCase.split('|')[1], dep = c.classList.contains('lb-col-dep');
      if (d > a && d < b || (d === a && !dep) || (d === b && dep)) c.classList.add('lb-sel');
      if (d === a && !dep) c.classList.add('lb-sel-debut');
      if (d === b && dep) c.classList.add('lb-sel-fin');
    });
  };
  main.addEventListener('pointerdown', (e) => {
    const c = e.button === 0 && main.querySelector('.lits-bebe') && e.target.closest('[data-lb-creer]'); if (!c) return;
    const [lit, d] = c.dataset.lbCase.split('|'); glisse = { lit, d0: d, d1: d, bouge: false };
    e.preventDefault();   // pas de sélection de texte pendant le glissé
  });
  addEventListener('pointermove', (e) => {
    if (!glisse) return;
    const c = caseSous(e); if (!c) return;
    const [lit, d0] = c.dataset.lbCase.split('|'); if (lit !== glisse.lit) return;
    const d = borne(+lit, glisse.d0, d0);   // pas par-dessus un séjour existant du même lit
    if (d === glisse.d1) return;
    glisse.d1 = d; glisse.bouge = true; marquer();
  });
  addEventListener('pointerup', () => {
    if (!glisse) return;
    const g = glisse; glisse = null;
    if (!g.bouge || g.d0 === g.d1) { marquer(); return; }   // simple clic : géré par le clic (séjour d'une semaine)
    sansClic = true; setTimeout(() => { sansClic = false; }, 0);
    const [a, b] = [g.d0, g.d1].sort();
    ouvrir(main, { lit: +g.lit, date: a, depart: b });
    marquer();
  });
  main.addEventListener('click', (e) => { if (sansClic) { e.stopPropagation(); e.preventDefault(); } }, true);
  // séjour créé ou modifié sur un autre poste : on redessine (sauf pendant une saisie)
  addEventListener('cloud:maj', () => { if (main.querySelector('.lits-bebe') && !main.querySelector('#lb-fenetre[open]')) redessiner(main); });
}
