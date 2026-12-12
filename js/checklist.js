// Checklists des shifts, dans la page Shifts juste sous la date : deux boutons « Shift » (le tableau des infos, par défaut)
// et « Checklist ». Checklist remplace le tableau par trois onglets (Matin, Soir, Nuit) et la checklist
// choisie, celle du jour affiché. En changeant de jour (flèches, calendrier), on retrouve la checklist de ce jour-là :
// c'est l'historique.
// Contenu : les procédures « checklist: true » de data/procedures.json (elles ne sont plus listées dans Procédures).
// Enregistré dans la base partagée (js/cloud.js, une ligne « ck:<id>.<jour> ») :
//   { faits: { <id du point>: { par, le } }, com: { <id du point>: texte } } — qui a coché et quand, et un commentaire par point.
// Chaque point a un identifiant fixe (« id » dans data/procedures.json) : on peut reformuler, déplacer, ajouter ou retirer
// des points sans que les coches changent de ligne. Ne jamais changer l'id d'un point existant.
// Anciennes lignes enregistrées par position (clés « 0 », « 1 »…) : converties avec l'ordre actuel des points.
import { esc } from './util.js?v=20261212155209';
import { etapeHTML, noterTitres } from './procedures.js?v=20261212155209';
import { sauver, checklistsLocales } from './cloud.js?v=20261212155209';

// Chaque checklist a sa couleur (fond / encre / barre, comme les catégories des Shifts)
export const CHECKLISTS = [
  // matin rose (aube ; plus d'orange, réservé à « À faire »), soir bleu, nuit indigo
  { cle: 'matin', id: 'shift-matin', libelle: 'Matin', fond: '#FEC3D7', texte: '#792F4F', barre: '#AE4974' },
  { cle: 'soir', id: 'shift-apres-midi', libelle: 'Soir', fond: '#AFDCFF', texte: '#03527D', barre: '#0278B6' },
  { cle: 'nuit', id: 'shift-nuit', libelle: 'Nuit', fond: '#CCD3FE', texte: '#404488', barre: '#6066C1' },
];
let donnees = null;
let vue = 'shift';   // 'shift' (tableau des infos), 'checklist' ou 'spa'
export const vueChecklist = () => vue !== 'shift';   // le tableau des infos est caché (Checklist ou Spa)
// onglet ouvert : par défaut celui du shift en cours (matin 7h, soir 13h, nuit 23h)
const duMoment = () => { const h = new Date().getHours(); return h >= 7 && h < 13 ? 'matin' : h >= 13 && h < 23 ? 'soir' : 'nuit'; };
let ouverte = duMoment();
// Points dépliés (flèche à droite du titre) : la ligne s'agrandit vers le bas et montre le détail (cas particuliers…)
const deplies = new Set();
// « sous » sur un point (ex. « Thaïs ») : sous-partie ; une ligne-titre non cochable puis ses points en retrait
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function depliHTML(e) {
  const d = e.details, t = d.titre.trim();
  return `<div class="ck-deplie"><p class="ck-deplie__titre">${esc(/[?:]$/.test(t) ? t : `${t} :`)}</p>
              <ul>${d.items.map((x) => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.cas)}</b> ${esc(x.texte)}`}</li>`).join('')}</ul></div>`;
}
export const definirDonnees = (d) => { donnees = d; noterTitres(d); };
const procDe = (id) => donnees?.procedures?.find((p) => p.id === id);

// ---------- Données ----------
const idsDe = (id) => { const p = procDe(id); return p ? groupesDe(p).flatMap((g) => g.etapes.map((e) => e.id)) : []; };
// clés par position (anciennes) → identifiants ; on ne garde que les points qui existent encore
function versIds(id, obj) {
  const ids = idsDe(id), connus = new Set(ids), out = {};
  const entrees = Object.entries(obj || {}), parPosition = (k) => /^\d+$/.test(k);
  for (const [k, val] of entrees) if (parPosition(k) && ids[+k]) out[ids[+k]] = val;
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
  return { faits: versIds(id, v?.faits), com: versIds(id, v?.com) };
}
function ecrire(id, jour, v) {
  // On garde toujours la ligne, même vide : une ligne retirée n'est pas envoyée à la base (js/cloud.js n'envoie que
  // les lignes modifiées), et la dernière coche décochée revenait toute seule à la relecture suivante.
  const tout = checklistsLocales();
  tout[`${id}.${jour}`] = { faits: v.faits, com: v.com };
  sauver('checklists', tout);
}

const groupesDe = (p) => p.groupes || [{ titre: '', etapes: p.etapes || [] }];
const total = (p) => groupesDe(p).reduce((n, g) => n + g.etapes.length, 0);
const heure = (t) => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
const BULLE = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';

// ---------- Affichage ----------
const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function panneauHTML(p, jour, c) {
  const { faits, com } = lire(p.id, jour);
  const item = (e) => {
    const k = e.id, f = faits[k], ouvert = e.details && deplies.has(k);
    const fleche = e.details ? ` <button type="button" class="ck-deplier ${ouvert ? 'is-ouvert' : ''}" data-ck-deplier="${esc(k)}" aria-expanded="${!!ouvert}" title="${ouvert ? 'Replier' : esc(e.details.titre)}">${FLECHE}</button>` : '';
    return `
          <li class="ck-item ${f ? 'is-fait' : ''} ${ouvert ? 'is-deplie' : ''} ${e.sous ? 'ck-item--sous' : ''} ${e.surligne ? 'ck-item--surligne' : ''}" data-i="${k}">
            <div class="ck-texte">${etapeHTML({ ...e, details: null })}${fleche}</div>
            <label class="ck-case" title="${f ? esc(`${f.par || 'Fait'}${f.le ? ` · ${heure(f.le)}` : ''}`) : ''}"><input type="checkbox" data-i="${k}" ${f ? 'checked' : ''} aria-label="Fait"><span class="ck-coche" aria-hidden="true"><span class="ck-etat ck-etat--afaire">À faire</span><span class="ck-etat ck-etat--fait">${COCHE}Fait</span></span></label>
            ${ouvert ? depliHTML(e) : ''}
          </li>`;
  };
  return `
    <div class="ck-panneau" data-proc="${esc(p.id)}" data-jour="${esc(jour)}">
      ${groupesDe(p).map((g, gi) => {
        return `
      <section class="ck-groupe" style="--f:${c.fond};--t:${c.texte}">
        <div class="ck-colonnes">
          <span class="ck-partie">${esc(g.titre || 'Tâches')}</span></div>
        <ul class="ck-liste">${g.etapes.map((e, i) => `${e.sous && e.sous !== g.etapes[i - 1]?.sous ? `<li class="ck-sous">${esc(e.sous)}</li>` : ''}${item(e)}`).join('')}</ul>
      </section>`;
      }).join('')}
    </div>`;
}

/** Sous la date des Shifts : la checklist ouverte (Matin, Soir ou Nuit) ou, en vue Spa, la page Spa du jour.
    Le choix Shift / Checklist / Spa est à gauche de la date (vueMenuHTML), Matin / Soir / Nuit à droite (choixChecklistHTML). */
// spa : { badge, corps } — corps() donne la page Spa du jour, affichée dessous
export function checklistsHTML(jour, spa = null) {
  const c = CHECKLISTS.find((x) => x.cle === ouverte);
  if (vue === 'spa' && spa) return `<div class="ck-zone">${spa.corps()}</div>`;
  if (vue !== 'checklist') return '<div class="ck-zone"></div>';
  const p = procDe(c.id);
  return `
    <div class="ck-zone">
      ${p && total(p) ? panneauHTML(p, jour, c) : `<p class="ck-vide">Pas encore de checklist ${esc(c.libelle.toLowerCase() === 'nuit' ? 'de nuit' : c.libelle.toLowerCase())}.</p>`}
    </div>`;
}

/** À gauche de la date : seule la vue en cours (Shift, Checklist ou Spa) avec une petite flèche ;
    un clic déroule les deux autres. En Checklist, la pastille Matin / Soir / Nuit suit. */
const VUES = [['shift', 'Shift'], ['checklist', 'Checklist'], ['spa', 'Spa']];
export function vueMenuHTML() {
  // Sélecteurs segmentés : toutes les options visibles, un seul clic pour changer (plus de liste déroulante)
  const seg = VUES.map(([k, l]) => `<button type="button" class="seg__btn ${k === vue ? 'is-on' : ''}" data-ck-vue="${k}" aria-pressed="${k === vue}">${l}</button>`).join('');
  return `<span class="seg" role="group" aria-label="Affichage">${seg}</span>`;
}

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
    if (ok) v.faits[k] = { par: localStorage.getItem('reception-plus.moi') || '', le: new Date().toISOString() }; else delete v.faits[k];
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
    const dp = e.target.closest('[data-ck-deplier]');
    if (dp) { const k = dp.dataset.ckDeplier; if (deplies.has(k)) deplies.delete(k); else deplies.add(k); redessiner(); return; }
    const bulle = e.target.closest('.ck-bulle');
    if (bulle) { const t = bulle.closest('.ck-item').querySelector('.ck-com'); t.hidden = false; ajuste(t); t.focus(); return; }
    // un clic sur le texte d'un point le coche aussi (sauf sur un lien, un menu dépliant ou le commentaire)
    const li = e.target.closest('.ck-item');
    if (!li || e.target.closest('a, details, button, textarea, label, .ck-deplie')) return;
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
