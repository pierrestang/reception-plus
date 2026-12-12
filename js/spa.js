// Page « Spa » : les réservations spa d'un jour et le déroulé à suivre autour, en checklists.
// Les réservations se saisissent ici (bouton « + »), pas dans Shifts : le nom du client, l'horaire et une info, pour le jour affiché.
// Déroulé : tout allumer 1 h 30 avant le premier rendez-vous ; chaque rendez-vous dure 55 min ;
// après chacun, ranger et préparer pour le suivant ; après le dernier, tout nettoyer.
// Chaque étape est une checklist (points repris de la procédure « Spa », data/procedures.json) : on coche point par point,
// avec qui et à quelle heure ; l'étape est faite quand tous ses points le sont.
//
// Enregistrement dans la base partagée (js/cloud.js), dans le même magasin que les checklists des shifts (« ck: ») :
//   « ck:spa-resa.<id> » = une réservation { id, date, heure, nom, texte, par, cree } (null = supprimée)
//   « ck:spa.<jour> »    = les coches du jour { faits: { "<étape>/<point>": { par, le } } }
// Identifiants fixes : étapes « allumer », « ranger:<id du rendez-vous> », « nettoyer » ; points ci-dessous (POINTS).
// Ne jamais changer l'identifiant d'un point existant (les coches y sont rattachées).
import { esc, toast } from './util.js?v=20261212155209';
import { sauver, checklistsLocales } from './cloud.js?v=20261212155209';
import { EQUIPE, moiActuel } from './shifts.js?v=20261212155209';

export const DUREE_SPA = 55;      // minutes par rendez-vous
export const ALLUMAGE_SPA = 90;   // minutes avant le premier rendez-vous (1 h 30)

// Points de chaque étape (procédure « Spa » : Préparation, Suivi des séances, Fermeture ; checklist soir pour le hammam)
const FIN_SEANCE = [
  ['raclette', 'Passer la raclette'],
  ['serviettes-machine', 'Mettre les serviettes utilisées à la machine'],
  ['bouteilles', 'Jeter les bouteilles d\'eau'],
];
const POINTS = {
  allumer: [
    ['hammam-sauna', 'Allumer le hammam et le sauna'],
    ['capote', 'Retirer la capote du jacuzzi et la ranger dans la salle de séminaire'],
    ['serviettes-eau', 'Disposer les serviettes et les bouteilles d\'eau'],
  ],
  ranger: [...FIN_SEANCE, ['preparer', 'Disposer des serviettes et des bouteilles d\'eau pour le rendez-vous suivant']],
  nettoyer: [
    ...FIN_SEANCE,
    ['eteindre', 'Éteindre le hammam et le sauna'],
    ['porte-hammam', 'Ouvrir la porte du hammam'],
    ['capote', 'Remettre la capote du jacuzzi'],
    ['machine', 'Lancer la machine à laver'],
    ['seche-linge', 'Lancer le sèche-linge'],
    ['ranger-serviettes', 'Ranger les serviettes'],
  ],
};

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function lireHeure(t) {
  const m = String(t).trim().toLowerCase().replace(/\s/g, '').match(/^(\d{1,2})(?:[h:.]?(\d{2})?)?h?$/);
  if (!m) return '';
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h < 24 && mi < 60 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : '';
}
const minutes = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
export const heureTexte = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
const decaler = (j, n) => { const d = new Date(j + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const hm = (t) => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
function dateLongue(j) {
  const s = new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s[0].toUpperCase() + s.slice(1);
}

// ---------- Réservations ----------
const PRE = 'spa-resa.';
const toutes = () => Object.entries(checklistsLocales()).filter(([k, v]) => k.startsWith(PRE) && v).map(([, v]) => v);
// Anciennes réservations saisies dans Shifts (info Spa avec un horaire, avant le 4 décembre) : affichées aussi, en lecture
const anciennes = () => { try { return (JSON.parse(localStorage.getItem('reception-plus.shifts')) || []).filter((n) => n.cat === 'spa' && n.spa?.heure); } catch { return []; } };
const depuisShift = (n) => ({ id: n.id, date: n.spa.date, heure: n.spa.heure, nom: n.client?.nom || '', chambre: n.client?.chambre || '', texte: [n.titre, n.texte].filter(Boolean).join(' · '), shift: true, cree: n.cree });
const valide = (r) => /^\d{1,2}:\d{2}$/.test(r.heure || '');

/** Réservations spa d'un jour, de la plus tôt à la plus tard. */
export function reservationsSpa(jour) {
  return [...toutes(), ...anciennes().map(depuisShift)].filter((r) => r.date === jour && valide(r))
    .map((r) => ({ r, debut: minutes(r.heure) }))
    .sort((a, b) => a.debut - b.debut || String(a.r.cree).localeCompare(String(b.r.cree)));
}
function enregistrerResa(r) { sauver('checklists', { ...checklistsLocales(), [PRE + r.id]: r }); }
function supprimerResa(id) { sauver('checklists', { ...checklistsLocales(), [PRE + id]: null }); }

/** Le déroulé du jour : allumage, rendez-vous, rangements, nettoyage final. */
function etapes(jour) {
  const resas = reservationsSpa(jour);
  if (!resas.length) return [];
  const l = [{ id: 'allumer', type: 'allumer', debut: Math.max(0, resas[0].debut - ALLUMAGE_SPA), titre: 'Tout allumer', detail: `1 h 30 avant le premier rendez-vous (${heureTexte(resas[0].debut)})` }];
  resas.forEach(({ r, debut }, i) => {
    const fin = debut + DUREE_SPA;
    const prec = resas[i - 1];
    const chevauche = prec && debut < prec.debut + DUREE_SPA;
    l.push({ type: 'resa', debut, fin, r, chevauche: chevauche ? heureTexte(prec.debut) : '' });
    const suiv = resas[i + 1];
    if (suiv) l.push({ id: `ranger:${r.id}`, type: 'ranger', debut: fin, titre: 'Ranger et préparer', detail: `Pour le rendez-vous de ${heureTexte(suiv.debut)}` });
    else l.push({ id: 'nettoyer', type: 'nettoyer', debut: fin, titre: 'Tout nettoyer', detail: 'Après le dernier rendez-vous' });
  });
  return l.sort((a, b) => a.debut - b.debut || (a.type === 'resa') - (b.type === 'resa'));
}

// ---------- Coches ----------
const cleJour = (j) => `spa.${j}`;
const faitsDu = (j) => checklistsLocales()[cleJour(j)]?.faits || {};
function cocher(j, cle, par) {
  const tout = checklistsLocales();
  const v = { faits: { ...(tout[cleJour(j)]?.faits || {}) } };
  if (par) v.faits[cle] = { par, le: new Date().toISOString() }; else delete v.faits[cle];
  sauver('checklists', { ...tout, [cleJour(j)]: v });
}
const pointsDe = (e) => POINTS[e.type] || [];
const nbFaits = (e, faits) => pointsDe(e).filter(([p]) => faits[`${e.id}/${p}`]).length;
const estFaite = (e, faits) => nbFaits(e, faits) === pointsDe(e).length;

// ---------- Affichage ----------
const ui = { jour: null, qui: null, edit: null, date: null, suppr: false };   // qui : point dont on choisit « fait par »
const jourAffiche = () => ui.jour || iso(new Date());

/** Pastille du bouton « Spa » (page Shifts) : nombre de rendez-vous aujourd'hui. */
export function nbSpaAujourdhui() { return reservationsSpa(iso(new Date())).length; }

// Forme des checklists (js/checklist.js) : une pastille d'en-tête par étape, ses points dans une liste blanche,
// la case ronde à droite ; « fait par » sous le texte. Un clic sur la ligne coche.
const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const COULEUR = '--f:var(--c-violet-f);--t:var(--c-violet-t)';   // tâches du spa (tout allumer, tout nettoyer) : violet de la palette
const COULEUR_RESA = '--f:#CCD3FE;--t:#404488';   // bleu-violet : les rendez-vous
function pointHTML(e, [p, texte], faits) {
  const cle = `${e.id}/${p}`, f = faits[cle];
  const qui = ui.qui === cle
    ? `<span class="sp-qui">C'est qui ?${EQUIPE.map((n) => `<button type="button" class="sh-chip" data-sp-par="${esc(n)}" data-sp-point="${esc(cle)}">${esc(n)}</button>`).join('')}<button type="button" class="sh-lien" data-sp-qui-annuler>annuler</button></span>` : '';
  return `<li class="ck-item sp-item ${f ? 'is-fait' : ''}" data-sp-cocher="${esc(cle)}" role="checkbox" aria-checked="${!!f}" tabindex="0">
      <div class="ck-texte">${esc(texte)}${f ? `<small class="sp-fait">${esc(f.par || '?')}${f.le ? ` · ${hm(f.le)}` : ''}</small>` : ''}${qui}</div>
      <span class="ck-case" aria-hidden="true"><span class="ck-coche"><span class="ck-etat ck-etat--afaire">À faire</span><span class="ck-etat ck-etat--fait">${COCHE}Fait</span></span></span>
    </li>`;
}

function etapeHTML(e, etat, faits) {
  const marque = etat === 'is-maintenant' ? '<span class="sp-maintenant">Maintenant</span>' : '';
  if (e.type !== 'resa') {
    const k = nbFaits(e, faits), n = pointsDe(e).length, fait = k === n;
    return `<section class="ck-groupe sp-groupe ${etat} ${fait ? 'is-fait' : ''}" style="${COULEUR}">
        <div class="ck-colonnes"><span class="ck-partie"><span>${heureTexte(e.debut)} · ${esc(e.titre)}${fait ? '' : marque}</span><span class="sp-compte-ck">${fait ? 'Fait' : `${k}/${n}`}</span></span></div>
        <ul class="ck-liste">${pointsDe(e).map((p) => pointHTML(e, p, faits)).join('')}</ul>
      </section>`;
  }
  const r = e.r;
  const qui = [r.nom, r.chambre ? `ch. ${r.chambre}` : ''].filter(Boolean).map(esc).join(' · ');
  const attr = r.shift ? `href="#/shifts/${esc(r.id)}" title="Réservation saisie dans Shifts : l'ouvrir"` : `href="#" data-sp-resa="${esc(r.id)}" title="Modifier la réservation"`;
  const lignes = [r.texte ? esc(r.texte) : '', e.chevauche ? `<span class="sp-alerte">Commence avant la fin du rendez-vous de ${e.chevauche}</span>` : ''].filter(Boolean);
  return `<section class="ck-groupe sp-groupe sp-groupe--resa ${etat}" style="${COULEUR_RESA}">
      <div class="ck-colonnes"><a class="ck-partie sp-resa-tete" ${attr}><span>${heureTexte(e.debut)} – ${heureTexte(e.fin)} · ${qui || 'Rendez-vous spa'}${marque}</span><span class="sp-compte-ck">Rendez-vous</span></a></div>
      ${lignes.length ? `<ul class="ck-liste">${lignes.map((x) => `<li class="ck-item sp-item-info"><div class="ck-texte">${x}</div></li>`).join('')}</ul>` : ''}
    </section>`;
}

function corpsHTML() {
  const j = jourAffiche();
  const auj = j === iso(new Date());
  const l = etapes(j);
  const faits = faitsDu(j);
  const now = new Date(); const m = now.getHours() * 60 + now.getMinutes();
  // Aujourd'hui : rendez-vous passés estompés ; étape en cours marquée « Maintenant » ; étape passée pas finie signalée
  const etat = (e, i) => {
    if (!auj) return '';
    const fin = e.type === 'resa' ? e.fin : (l[i + 1]?.debut ?? e.debut + 30);
    if (e.type !== 'resa' && estFaite(e, faits)) return '';
    return m >= fin ? (e.type === 'resa' ? 'is-passe' : 'is-retard') : m >= e.debut ? 'is-maintenant' : '';
  };
  return `
    <div class="sp-barre">
      <nav class="sh-date sp-date" aria-label="Jour affiché">
        <button type="button" class="sh-fleche" data-sp-jour="-1" aria-label="Jour précédent" title="Jour précédent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <span class="sh-date__jour">${esc(dateLongue(j))}</span>
        <button type="button" class="sh-fleche" data-sp-jour="1" aria-label="Jour suivant" title="Jour suivant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        ${auj ? '' : '<button type="button" class="sh-auj-lien" data-sp-jour="0">Revenir à aujourd\'hui</button>'}
      </nav>
      <button type="button" class="sh-plus sp-plus" data-sp-nouvelle aria-label="Nouvelle réservation spa" title="Nouvelle réservation spa">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
    </div>
    ${l.length ? `<div class="sp-liste-ck">${l.map((e, i) => etapeHTML(e, etat(e, i), faits)).join('')}</div>`
      : `<p class="sp-vide">Pas de rendez-vous spa ${auj ? "aujourd'hui" : 'ce jour-là'}</p>`}`;
}

// ---------- Fenêtre d'une réservation ----------
function fenetreHTML() {
  const r = ui.edit ? toutes().find((x) => x.id === ui.edit) : null;
  return `
    <form class="sh-form sp-form" id="sp-form" method="dialog" autocomplete="off">
      <button type="button" class="sh-fermer" data-sp-fermer aria-label="Fermer" title="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <h2 class="sh-form__titre">${r ? 'Modifier la réservation' : 'Nouvelle réservation spa'}</h2>
      <p class="sp-form__jour">${esc(dateLongue(ui.date))}</p>
      <div class="sp-form__ligne">
        <label><span class="sh-intitule">Nom du client</span><input type="text" id="sp-nom" class="sh-select" value="${esc(r?.nom || '')}" placeholder="Nom" autocapitalize="characters"></label>
        <label><span class="sh-intitule">Horaire</span><input type="text" id="sp-heure" class="sh-select" value="${esc(r?.heure ? heureTexte(minutes(r.heure)) : '')}" inputmode="numeric" placeholder="Ex. : 14 ou 14h30" autocomplete="off"></label>
      </div>
      <label><span class="sh-intitule">Info</span><textarea id="sp-texte" rows="2" placeholder="Facultatif">${esc(r?.texte || '')}</textarea></label>
      <div class="sh-actions">
        ${r ? (ui.suppr ? '<button type="button" class="sh-btn sh-btn--danger" data-sp-suppr-ok>Confirmer la suppression</button>'
          : '<button type="button" class="sh-btn sh-btn--ghost sh-btn--gauche" data-sp-suppr>Supprimer</button>') : ''}
        <button type="submit" class="sh-btn">${r ? 'Enregistrer' : 'Ajouter'}</button>
      </div>
    </form>`;
}
const fenetre = (main) => main.querySelector('#sp-fenetre');
function ouvrir(main, id = null) {
  const r = id ? toutes().find((x) => x.id === id) : null;
  Object.assign(ui, { edit: r ? id : null, date: r?.date || jourAffiche(), suppr: false });
  const d = fenetre(main); d.innerHTML = fenetreHTML(); d.showModal();
  d.querySelector(r ? '#sp-heure' : '#sp-nom').focus();
}
function valider(main) {
  const v = (id) => main.querySelector(id)?.value.trim() || '';
  // Horaire tapé librement : « 14 » = 14h00 (minutes à 00 par défaut), « 14h30 », « 14:30 », « 1430 »
  const heure = lireHeure(v('#sp-heure'));
  if (v('#sp-heure') && !heure) { toast('Horaire non reconnu (ex. : 14 ou 14h30)'); main.querySelector('#sp-heure').focus(); return; }
  if (!v('#sp-nom')) { toast('Indique le nom du client'); main.querySelector('#sp-nom').focus(); return; }
  if (!heure) { toast('Indique l\'horaire'); main.querySelector('#sp-heure').focus(); return; }
  const avant = ui.edit ? toutes().find((x) => x.id === ui.edit) : null;
  const r = { ...(avant || { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cree: new Date().toISOString(), par: moiActuel() }),
    date: ui.date, heure, nom: v('#sp-nom').toUpperCase(), texte: v('#sp-texte') };
  // chevauchement avec un autre rendez-vous du même jour : on prévient, sans bloquer
  const d = minutes(heure);
  const autre = reservationsSpa(r.date).find(({ r: x, debut }) => x.id !== r.id && Math.abs(debut - d) < DUREE_SPA);
  enregistrerResa(r);
  fenetre(main).close();
  ui.jour = r.date === iso(new Date()) ? null : r.date;
  refreshSpa(main);
  toast(autre ? `Enregistrée : chevauche le rendez-vous de ${heureTexte(autre.debut)}` : (avant ? 'Réservation enregistrée' : 'Réservation ajoutée'));
}

export function renderSpaPage() {
  return `
  <div class="view spa">
    <header class="pagehead pagehead--tight"><a class="sp-retour" href="#/shifts">← Shifts</a><h1>Spa</h1></header>
    <div id="sp-corps">${corpsHTML()}</div>
    <dialog class="sh-fenetre" id="sp-fenetre"></dialog>
  </div>`;
}

// Dans la page Shifts (onglet Spa de la barre) : le Spa du jour affiché par les Shifts, sans sa propre date
export function spaDansShifts(jour) {
  ui.jour = jour === iso(new Date()) ? null : jour;
  return `<div id="sp-corps" class="sp-dans-shifts">${corpsHTML()}</div><dialog class="sh-fenetre" id="sp-fenetre"></dialog>`;
}
export function refreshSpa(main) { const b = main.querySelector('#sp-corps'); if (b) b.innerHTML = corpsHTML(); }
export function resetSpaUI() { ui.jour = null; ui.qui = null; }

/** Branche les clics (une seule fois, sur <main>) ; l'heure avance toute seule chaque minute. */
export function bindSpa(main) {
  main.addEventListener('submit', (e) => { if (e.target.id === 'sp-form') { e.preventDefault(); valider(main); } });
  main.addEventListener('click', (e) => {
    if (!main.querySelector('#sp-corps')) return;
    if (e.target.id === 'sp-fenetre') { e.target.close(); return; }
    const t = (s) => e.target.closest(s);
    // Coche d'un point : la personne connectée (barre du haut) ; sinon on demande qui
    const par0 = t('[data-sp-par]');
    if (par0) { cocher(jourAffiche(), par0.dataset.spPoint, par0.dataset.spPar); ui.qui = null; refreshSpa(main); return; }
    if (t('[data-sp-qui-annuler]')) { ui.qui = null; refreshSpa(main); return; }
    const c = t('[data-sp-cocher]');
    if (c) {
      const cle = c.dataset.spCocher, j = jourAffiche();
      if (faitsDu(j)[cle]) { cocher(j, cle, ''); ui.qui = null; }
      else if (moiActuel()) { cocher(j, cle, moiActuel()); ui.qui = null; }
      else ui.qui = ui.qui === cle ? null : cle;
      refreshSpa(main); return;
    }
    const par = t('[data-sp-par]');
    if (par) { cocher(jourAffiche(), par.dataset.spPoint, par.dataset.spPar); ui.qui = null; refreshSpa(main); return; }
    if (t('[data-sp-qui-annuler]')) { ui.qui = null; refreshSpa(main); return; }
    if (t('[data-sp-nouvelle]')) { ouvrir(main); return; }
    const resa = t('[data-sp-resa]');
    if (resa) { e.preventDefault(); ouvrir(main, resa.dataset.spResa); return; }
    if (t('[data-sp-fermer]')) { fenetre(main).close(); return; }
    if (t('[data-sp-suppr]')) { ui.suppr = true; const h = main.querySelector('#sp-heure').value; fenetre(main).innerHTML = fenetreHTML(); main.querySelector('#sp-heure').value = h; return; }
    if (t('[data-sp-suppr-ok]')) { supprimerResa(ui.edit); fenetre(main).close(); refreshSpa(main); toast('Réservation supprimée'); return; }
    const b = t('[data-sp-jour]');
    if (!b) return;
    ui.qui = null;
    const k = Number(b.dataset.spJour);
    const j = k ? decaler(jourAffiche(), k) : null;
    ui.jour = j === iso(new Date()) ? null : j;
    refreshSpa(main);
  });
  setInterval(() => { if (main.querySelector('#sp-corps') && !main.querySelector('#sp-fenetre[open]')) refreshSpa(main); }, 60000);
}
