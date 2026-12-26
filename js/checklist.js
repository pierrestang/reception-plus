// Checklists des shifts, dans la page Shifts juste sous la date : deux boutons « Shift » (le tableau des infos, par défaut)
// et « Checklist ». Checklist remplace le tableau par trois onglets (Matin, Soir, Nuit) et la checklist
// choisie, celle du jour affiché. En changeant de jour (flèches, calendrier), on retrouve la checklist de ce jour-là :
// c'est l'historique.
// Contenu : les procédures « checklist: true » de data/procedures.json (elles ne sont plus listées dans Procédures).
// Enregistré dans la base partagée (js/cloud.js, une ligne « ck:<id>.<jour> ») :
//   { faits: { <id du point>: { par, le } }, com: { <id du point>: texte } } — qui a coché et quand, et un commentaire par point.
// Chaque point a un identifiant fixe (« id » dans data/procedures.json) : on peut reformuler, déplacer, ajouter ou retirer
// des points sans que les coches changent de ligne. Ne jamais changer l'id d'un point existant.
// Quand la liste change : l'ancienne reste dans « versionsPassees » ([{ jusquAu: <jour inclus>, groupes }], de la plus
// ancienne à la plus récente) et les jours passés gardent leur liste d'alors ; « groupes » est la liste actuelle.
// Anciennes lignes enregistrées par position (clés « 0 », « 1 »…) : converties avec l'ordre actuel des points.
import { esc } from './util.js?v=20261226142846';
import { etapeHTML, noterTitres } from './procedures.js?v=20261226142846';
import { sauver, checklistsLocales } from './cloud.js?v=20261226142846';
import { exigerMoi, initiales, styleAvatar } from './shifts.js?v=20261226142846';

// Chaque checklist a sa couleur (fond / encre / barre, comme les catégories des Shifts)
export const CHECKLISTS = [
  // matin rose (aube ; plus d'orange, réservé à « À faire »), soir bleu, nuit indigo
  { cle: 'matin', id: 'shift-matin', libelle: 'Matin', fond: '#FED8E5', texte: '#17212C', barre: '#AE4974' },
  { cle: 'soir', id: 'shift-apres-midi', libelle: 'Soir', fond: '#CCE8FF', texte: '#17212C', barre: '#0278B6' },
  { cle: 'nuit', id: 'shift-nuit', libelle: 'Nuit', fond: '#DDE3FF', texte: '#17212C', barre: '#6066C1' },
];
let donnees = null;
let vue = 'shift';   // 'shift' (tableau des infos), 'checklist', 'spa', 'checkin' ou 'resto'
export const vueChecklist = () => vue !== 'shift';   // le tableau des infos est caché (Checklist ou Spa)
export const montrerShift = () => { vue = 'shift'; };   // après une connexion, s'il y a des tâches terminées à lire (js/shifts.js)
// onglet ouvert : par défaut celui du shift en cours (matin 7h, soir 13h, nuit 23h)
const duMoment = () => { const h = new Date().getHours(); return h >= 7 && h < 13 ? 'matin' : h >= 13 && h < 23 ? 'soir' : 'nuit'; };
let ouverte = duMoment();
// Points dépliés (flèche à droite du titre) : la ligne s'agrandit vers le bas et montre le détail (cas particuliers…)
const deplies = new Set();
// « sous » sur un point (ex. « Thaïs ») : sous-partie ; une ligne-titre non cochable puis ses points en retrait
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function depliHTML(e) {
  const d = e.details, t = d.titre.trim();
  return `<div class="ck-deplie">${t ? `<p class="ck-deplie__titre">${esc(/[?:]$/.test(t) ? t : `${t} :`)}</p>` : ''}
              <ul>${d.items.map((x) => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.cas)}</b> ${esc(x.texte)}`}</li>`).join('')}</ul></div>`;
}
export const definirDonnees = (d) => { donnees = d; noterTitres(d); };
const procDe = (id) => donnees?.procedures?.find((p) => p.id === id);
// La checklist telle qu'elle était ce jour-là (jours au format AAAA-MM-JJ, comparables comme du texte)
function procDu(id, jour) {
  const p = procDe(id), v = p?.versionsPassees?.find((x) => jour <= x.jusquAu);
  return v ? { ...p, groupes: v.groupes } : p;
}

// ---------- Données ----------
const idsDe = (id, jour) => { const p = procDu(id, jour); return p ? groupesDe(p).flatMap((g) => g.etapes.map((e) => e.id)) : []; };
// Anciennes coches enregistrées par position : lues avec l'ordre d'origine des points (« anciennesPositions » dans
// data/procedures.json, figé au moment où l'ordre a changé), sinon avec l'ordre actuel
const positionsDe = (id, jour) => procDe(id)?.anciennesPositions || idsDe(id, jour);
// clés par position (anciennes) → identifiants ; on ne garde que les points qui existent encore
function versIds(id, jour, obj) {
  const ids = idsDe(id, jour), connus = new Set(ids), pos = positionsDe(id, jour), out = {};
  const entrees = Object.entries(obj || {}), parPosition = (k) => /^\d+$/.test(k);
  for (const [k, val] of entrees) if (parPosition(k) && pos[+k] && connus.has(pos[+k])) out[pos[+k]] = val;
  // une clé par identifiant l'emporte sur une ancienne clé par position pour le même point
  for (const [k, val] of entrees) if (!parPosition(k) && connus.has(k)) out[k] = val;
  return out;
}
function lire(id, jour) {
  let v = checklistsLocales()[`${id}.${jour}`];
  if (!v) {
    // anciennes coches de cet appareil (avant la base partagée) : reprises une fois
    try {
      const old = JSON.parse(localStorage.getItem(`reception-plus.checklist.${id}.${jour}`) || 'null');
      if (old) {
        const faits = {};
        (Array.isArray(old) ? old : old.faits || []).forEach((i) => { faits[i] = { par: '', le: '' }; });
        v = { faits, com: Array.isArray(old) ? {} : old.com || {} };
        ecrire(id, jour, v);
        localStorage.removeItem(`reception-plus.checklist.${id}.${jour}`);
      }
    } catch { /* rien à reprendre */ }
  }
  return { faits: versIds(id, jour, v?.faits), com: versIds(id, jour, v?.com) };
}
// Ce qui est enregistré pour des points absents de la liste de ce jour : jamais affiché, mais gardé à l'enregistrement
function horsListe(id, jour, obj) {
  const connus = new Set(idsDe(id, jour)), pos = positionsDe(id, jour);
  return Object.fromEntries(Object.entries(obj || {}).filter(([k]) => !connus.has(/^\d+$/.test(k) ? pos[+k] : k)));
}
function ecrire(id, jour, v) {
  // On garde toujours la ligne, même vide : une ligne retirée n'est pas envoyée à la base (js/cloud.js n'envoie que
  // les lignes modifiées), et la dernière coche décochée revenait toute seule à la relecture suivante.
  const tout = checklistsLocales(), avant = tout[`${id}.${jour}`];
  tout[`${id}.${jour}`] = { faits: { ...horsListe(id, jour, avant?.faits), ...v.faits }, com: { ...horsListe(id, jour, avant?.com), ...v.com } };
  sauver('checklists', tout);
}

const groupesDe = (p) => p.groupes || [{ titre: '', etapes: p.etapes || [] }];
const total = (p) => groupesDe(p).reduce((n, g) => n + g.etapes.length, 0);
const heure = (t) => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
const BULLE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';

// ---------- Affichage ----------
// « 17/12 à 9h58 » : montré au clic sur la pastille de la personne qui a coché
const quandFait = (t) => { const d = new Date(t); return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${heure(t)}`; };
// ---------- Nouveau design (2026-12-18), même DA que la page Shift ----------
// Un bloc par partie (en-tête en pilule + compteur « 2 / 6 »), une carte blanche dessous, une ligne par tâche :
// texte, pilules (outil, procédure, heure), qui a coché, pastille de statut À faire ↔ Fait.
// Les outils (« sous ») et les sous-groupes (« bloc ») ne sont plus des intertitres ; l'ordre reste celui du shift.
// Seule l'heure d'un sous-groupe (« Check-out (jusqu'à 10h) ») est gardée, en pilule « jusqu'à 10h ».
const heureDuBloc = (b) => (String(b || '').match(/\((jusqu'à [^)]+|vers [^)]+)\)/) || [])[1] || '';
const texteBrut = (e) => String(e.titre ? `${e.titre} ${e.texte || ''}` : e.texte || '').replace(/\s+/g, ' ').trim().replace(/[.:]$/, '');
function ligneHTML(e, faits) {
  const k = e.id, f = faits[k], ouvert = e.details && deplies.has(k);
  const nom = texteBrut(e);
  const fleche = e.details ? `<button type="button" class="ckn-deplier ${ouvert ? 'is-ouvert' : ''}" data-ck-deplier="${esc(k)}" aria-expanded="${!!ouvert}" aria-label="${ouvert ? 'Replier' : esc(e.details.titre || 'Voir le détail')}" title="${ouvert ? 'Replier' : esc(e.details.titre || 'Voir le détail')}">${FLECHE}</button>` : '';
  const heureBloc = heureDuBloc(e.bloc);
  const pilles = [
    e.sous ? `<span class="ckn-pille">${esc(e.sous)}</span>` : '',
    e.lien ? `<a class="ckn-pille ckn-pille--lien" href="#/procedures/proc-${esc(e.lien)}">Procédure ${esc(procDe(e.lien)?.titre || '')}</a>` : '',
    e.doc ? `<a class="ckn-pille ckn-pille--lien" href="${esc(e.doc[1])}" target="_blank" rel="noopener">${esc(e.doc[0])}</a>` : '',
    e.page ? `<a class="ckn-pille ckn-pille--lien" href="${esc(e.page[1])}">${esc(e.page[0])}</a>` : '',   // lien vers une page du site (ex. Fiche ménage)
    e.quand ? `<span class="ckn-pille">${esc(e.quand)}</span>` : heureBloc ? `<span class="ckn-pille">${esc(heureBloc)}</span>` : '',
  ].join('');
  const mot = f ? 'Terminé' : 'À faire';   // « Fait » renommé « Terminé » (2026-12-18)
  return `
          <li class="ckn-ligne ${f ? 'is-fait' : ''} ${ouvert ? 'is-deplie' : ''}" data-i="${esc(k)}">
            <div class="ckn-ligne__contenu">
              <span class="ckn-ligne__texte">${etapeHTML({ ...e, lien: null, doc: null, page: null, details: null })}${fleche}</span>${pilles}
            </div>
            <span class="ckn-ligne__droite">${f && f.par ? `<span class="nd-pers ckn-qui" style="${styleAvatar(f.par)}" title="Terminé par ${esc(f.par.replace(/\.$/, ''))}${f.le ? ` à ${heure(f.le)}` : ''}" ${f.le ? `data-av-quand="${esc(quandFait(f.le))}"` : ''}>${esc(initiales(f.par))}</span>` : ''}<button type="button" class="nd-statut nd-statut--${f ? 'fait' : 'afaire'}" data-ck-basculer="${esc(k)}" aria-label="${esc(nom)} : ${mot}" title="${f ? 'Cliquer pour remettre à faire' : 'Cliquer pour marquer comme terminé'}">${mot}</button></span>
            ${ouvert ? depliHTML(e) : ''}
          </li>`;
}
function panneauHTML(p, jour) {
  const { faits } = lire(p.id, jour);
  return `
    <div class="ck-panneau ckn-panneau" data-proc="${esc(p.id)}" data-jour="${esc(jour)}">
      ${groupesDe(p).map((g) => {
        const faitesG = g.etapes.filter((e) => faits[e.id]).length;
        return `
      <section class="ckn-groupe" aria-label="${esc(g.titre || 'Tâches')}">
        <h2 class="nd-col__tete" style="--f:#D6E4F7;--t:#1A1D24"><span>${esc(g.titre || 'Tâches')}</span><span class="nd-col__nb">${faitesG} / ${g.etapes.length}<span class="sr-only"> terminées</span></span></h2>
        <ul class="ckn-carte">${g.etapes.map((e) => ligneHTML(e, faits)).join('')}</ul>
      </section>`;
      }).join('')}
    </div>`;
}

/** Sous la date des Shifts : la checklist ouverte (Matin, Soir ou Nuit) ou, en vue Spa, la page Spa du jour.
    Le choix Shift / Checklist / Spa est à gauche de la date (vueMenuHTML), Matin / Soir / Nuit à droite (choixChecklistHTML). */
// spa : { badge, corps } — corps() donne la page Spa du jour, affichée dessous
// resto, checkin : { corps } — corps() donne l'onglet Restaurant ou Check-in du jour (js/resto-service.js, js/checkin.js)
export function checklistsHTML(jour, spa = null, resto = null, checkin = null) {
  const c = CHECKLISTS.find((x) => x.cle === ouverte);
  if (vue === 'spa' && spa) return `<div class="ck-zone">${spa.corps()}</div>`;
  if (vue === 'resto' && resto) return `<div class="ck-zone">${resto.corps()}</div>`;
  if (vue === 'checkin' && checkin) return `<div class="ck-zone">${checkin.corps()}</div>`;
  if (vue !== 'checklist') return '<div class="ck-zone"></div>';
  const p = procDu(c.id, jour);
  // ligne de contrôle : moments (Matin, Soir, Nuit) à gauche ; « X / Y faites » et la barre de progression à droite
  const { faits } = p ? lire(p.id, jour) : { faits: {} };
  const tot = p ? total(p) : 0, nbFaites = p ? groupesDe(p).flatMap((g) => g.etapes).filter((e) => faits[e.id]).length : 0;
  const moments = `<div class="ckn-moments" role="group" aria-label="Moment de la checklist">${CHECKLISTS.map((x) => `<button type="button" class="ckn-moment ${x.cle === ouverte ? 'is-on' : ''}" data-ck-ouvrir="${x.cle}" aria-pressed="${x.cle === ouverte}">${esc(x.libelle)}</button>`).join('')}</div>`;
  const progres = '';   // (2026-12-18) plus de barre ni de « X / Y terminées »
  return `
    <div class="ck-zone ckn-zone">
      <div class="ckn-controle">${moments}${progres}</div>
      ${p && tot ? panneauHTML(p, jour) : `<p class="ckn-vide">Pas encore de checklist ${esc(c.libelle.toLowerCase() === 'nuit' ? 'de nuit' : c.libelle.toLowerCase())}.</p>`}
    </div>`;
}

/** À gauche de la date : seule la vue en cours (Shift, Checklist ou Spa) avec une petite flèche ;
    un clic déroule les deux autres. En Checklist, la pastille Matin / Soir / Nuit suit. */
const VUES = [['shift', 'Shift'], ['checklist', 'Checklist'], ['spa', 'Spa'], ['checkin', 'Check-in'], ['resto', 'Restaurant']];   // Restaurant : services du dîner (js/resto-service.js ; retiré le 2026-12-25, remis le 2026-12-26)
export function vueMenuHTML(page = false) {
  // Sélecteurs segmentés : toutes les options visibles, un seul clic pour changer (plus de liste déroulante)
  // page = true / 'reparation' / 'lits-bebe' : on est sur une autre page que les Shifts, donc des liens
  // (2026-12-19) Réparations et Lits bébé ne sont plus ici : à droite, juste avant Historique (pagesHTML)
  const seg = VUES.map(([k, l]) => (page
    ? `<a class="seg__btn" href="#/shifts" data-ck-vue-page="${k}">${l}</a>`
    : `<button type="button" class="seg__btn ${k === vue ? 'is-on' : ''}" data-ck-vue="${k}" aria-pressed="${k === vue}">${l}</button>`)).join('');
  return `<span class="seg" role="group" aria-label="Affichage">${seg}</span>`;
}
// À droite de la barre d'onglets (2026-12-19) : Réparations puis Lits bébé, juste à gauche d'Historique
export function pagesHTML(page = '') {
  const lien = (id, l) => `<a class="seg__btn ${page === id ? 'is-on' : ''}" href="#/${id}"${page === id ? ' aria-current="page"' : ''}>${l}</a>`;
  return `<span class="seg sh-pages" role="group" aria-label="Pages">${lien('reparation', 'Réparations')}${lien('lits-bebe', 'Lits bébé')}</span>`;
}
// Depuis Réparations : Shift, Checklist ou Spa ouvre les Shifts sur la vue choisie
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const a = e.target.closest('[data-ck-vue-page]'); if (a) vue = a.dataset.ckVuePage; }, true);

/** En haut à droite, en Checklist : seulement la checklist ouverte (Matin, Soir ou Nuit), à sa couleur ;
    un clic passe à la suivante (Matin → Soir → Nuit → Matin) */
export function choixChecklistHTML() {
  if (vue !== 'checklist') return '';
  const i = CHECKLISTS.findIndex((x) => x.cle === ouverte), c = CHECKLISTS[i], suiv = CHECKLISTS[(i + 1) % CHECKLISTS.length];
  return `<button type="button" class="ck-cycle" style="--f:${c.fond};--t:${c.texte}" data-ck-ouvrir="${suiv.cle}" title="Passer à la checklist ${esc(suiv.libelle.toLowerCase())}">${esc(c.libelle)}</button>`;
}

// ---------- Événements (une seule fois, sur <main>) ----------
export function bindChecklist(main, redessiner) {
  const panneau = (el) => el.closest('.ck-panneau');
  const ajuste = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
  function cocher(pn, k, ok) {
    const { proc, jour } = pn.dataset, v = lire(proc, jour);
    // coché au nom de la personne connectée ; personne de connecté → on décoche et on demande de se connecter
    const moi = ok ? exigerMoi() : '';
    if (ok && !moi) { redessiner(); return; }
    if (ok) v.faits[k] = { par: moi, le: new Date().toISOString() }; else delete v.faits[k];
    ecrire(proc, jour, v);
    redessiner();
  }
  main.addEventListener('change', (e) => {
    const c = e.target.closest('.ck-case input'); if (!c) return;
    cocher(panneau(c), c.dataset.i, c.checked);
  });
  main.addEventListener('click', (e) => {
    const bv = e.target.closest('[data-ck-vue]');
    if (bv) { vue = bv.dataset.ckVue; redessiner(); return; }
    const b = e.target.closest('[data-ck-ouvrir]');
    if (b) { ouverte = b.dataset.ckOuvrir; redessiner(); return; }
    const pn = e.target.closest('.ck-panneau'); if (!pn) return;
    const bs = e.target.closest('[data-ck-basculer]');
    if (bs) { const li = bs.closest('[data-i]'); cocher(pn, bs.dataset.ckBasculer, !li.classList.contains('is-fait')); return; }
    const dp = e.target.closest('[data-ck-deplier]');
    if (dp) { const k = dp.dataset.ckDeplier; if (deplies.has(k)) deplies.delete(k); else deplies.add(k); redessiner(); return; }
    const bulle = e.target.closest('.ck-bulle');
    if (bulle) { const t = bulle.closest('.ck-item').querySelector('.ck-com'); t.hidden = false; ajuste(t); t.focus(); return; }
    // un clic sur le texte d'un point le coche aussi (sauf sur un lien, un menu dépliant ou le commentaire)
    const li = e.target.closest('.ck-item, .ckn-ligne');
    if (!li || e.target.closest('a, details, button, textarea, label, .ck-deplie, .nd-pers')) return;
    cocher(pn, li.dataset.i, !li.classList.contains('is-fait'));
  });
  main.addEventListener('input', (e) => {
    const t = e.target.closest('.ck-com'); if (!t) return;
    const pn = panneau(t), { proc, jour } = pn.dataset, v = lire(proc, jour), k = t.dataset.i;
    if (t.value.trim()) v.com[k] = t.value; else delete v.com[k];
    ecrire(proc, jour, v);
    t.closest('.ck-item').querySelector('.ck-bulle').classList.toggle('is-plein', !!t.value.trim());
    ajuste(t);
  });
  main.addEventListener('focusout', (e) => {
    const t = e.target.closest?.('.ck-com');
    if (t && !t.value.trim()) t.hidden = true;
  });
}

/** Après chaque affichage des Shifts : hauteur des commentaires déjà saisis. */
export function apresChecklists(main) {
  main.querySelectorAll('.ck-com:not([hidden])').forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; });
}
