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
import { esc } from './util.js?v=20261205123035';
import { etapeHTML, noterTitres } from './procedures.js?v=20261205123035';
import { sauver, checklistsLocales } from './cloud.js?v=20261205123035';

// Chaque checklist a sa couleur (fond / encre / barre, comme les catégories des Shifts)
export const CHECKLISTS = [
  { cle: 'matin', id: 'shift-matin', libelle: 'Matin', fond: '#FCEFB4', texte: '#7A5D00', barre: '#E0A800' },
  { cle: 'soir', id: 'shift-apres-midi', libelle: 'Soir', fond: '#F2D9C4', texte: '#7A3E12', barre: '#D9732B' },
  { cle: 'nuit', id: 'shift-nuit', libelle: 'Nuit', fond: '#E6DBFB', texte: '#5427A8', barre: '#7B4FD6' },
];
// Couleurs des parties d'une checklist (reprises de la palette des catégories des Shifts), dans l'ordre
const PARTIES = [['#D4EEFC', '#0A5D8C'], ['#BFE6CB', '#0C4F28'], ['#FCEFB4', '#7A5D00'], ['#EEDCF3', '#76267F'], ['#C9F0EC', '#0B6158'], ['#F2D9C4', '#7A3E12'], ['#E6DBFB', '#5427A8']];
let donnees = null;
let vue = 'shift';   // 'shift' (tableau des infos) ou 'checklist'
export const vueChecklist = () => vue === 'checklist';
// onglet ouvert : par défaut celui du shift en cours (matin 7h, soir 13h, nuit 23h)
const duMoment = () => { const h = new Date().getHours(); return h >= 7 && h < 13 ? 'matin' : h >= 13 && h < 23 ? 'soir' : 'nuit'; };
let ouverte = duMoment();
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
// Avancement, sur une ligne : nom de la checklist + badge « 15/19 » à gauche, barre fine, pourcentage à droite
function progresHTML(p, n, c) {
  const t = total(p), pct = t ? Math.round((n / t) * 100) : 0, fini = n === t && t;
  return `<div class="ck-progres ${fini ? 'is-fini' : ''}" style="--f:${c.fond};--t:${c.texte};--b:${c.barre}">
        <span class="ck-progres__nom">${esc(c.libelle)}<b>${n}/${t}</b></span>
        <div class="ck-barre" role="progressbar" aria-valuemin="0" aria-valuemax="${t}" aria-valuenow="${n}"><i style="width:${pct}%"></i></div>
        <span class="ck-progres__pct">${pct} %</span></div>`;
}
const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function panneauHTML(p, jour, c) {
  const { faits, com } = lire(p.id, jour);
  const item = (e) => {
    const k = e.id, f = faits[k];
    return `
          <li class="ck-item ${f ? 'is-fait' : ''}" data-i="${k}">
            <label class="ck-case"><input type="checkbox" data-i="${k}" ${f ? 'checked' : ''} aria-label="Fait"><span class="ck-coche" aria-hidden="true">${COCHE}</span></label>
            <div class="ck-texte">${etapeHTML(e)}</div>
            <span class="ck-qui">${f ? `${esc(f.par || 'Fait')}${f.le ? `<small>${esc(heure(f.le))}</small>` : ''}` : ''}</span>
            <button type="button" class="ck-bulle ${com[k] ? 'is-plein' : ''}" data-i="${k}" title="Ajouter un commentaire" aria-label="Commentaire">${BULLE}</button>
            <textarea class="ck-com" data-i="${k}" rows="1" placeholder="Commentaire…" ${com[k] ? '' : 'hidden'}>${esc(com[k] || '')}</textarea>
          </li>`;
  };
  return `
    <div class="ck-panneau" data-proc="${esc(p.id)}" data-jour="${esc(jour)}">
      ${progresHTML(p, Object.keys(faits).length, c)}
      ${groupesDe(p).map((g, gi) => {
        const [fond, texte] = PARTIES[gi % PARTIES.length];
        const nb = g.etapes.length, n = g.etapes.filter((e) => faits[e.id]).length;
        return `
      <section class="ck-groupe" style="--f:${fond};--t:${texte}">
        <div class="ck-colonnes">
          <span class="ck-partie">${esc(g.titre || 'Tâches')}<b>${n}/${nb}</b></span><span class="ck-colonnes__qui">Fait par</span></div>
        <ul class="ck-liste">${g.etapes.map(item).join('')}</ul>
      </section>`;
      }).join('')}
    </div>`;
}

/** Sous la date des Shifts : boutons Shift / Checklist ; en mode Checklist, les onglets et la checklist du jour affiché. */
export function checklistsHTML(jour) {
  const bascule = `
      <div class="ck-bascule" role="tablist" aria-label="Affichage">
        <button type="button" role="tab" class="${vue === 'shift' ? 'is-on' : ''}" aria-selected="${vue === 'shift'}" data-ck-vue="shift">Shift</button>
        <button type="button" role="tab" class="${vue === 'checklist' ? 'is-on' : ''}" aria-selected="${vue === 'checklist'}" data-ck-vue="checklist">Checklist</button>
      </div>`;
  if (vue !== 'checklist') return `<div class="ck-zone">${bascule}</div>`;
  const onglet = (c) => `<button type="button" class="ck-onglet ${ouverte === c.cle ? 'is-on' : ''}" style="--f:${c.fond};--t:${c.texte}" data-ck-ouvrir="${c.cle}" aria-pressed="${ouverte === c.cle}">${esc(c.libelle)}</button>`;
  const c = CHECKLISTS.find((x) => x.cle === ouverte), p = procDe(c.id);
  return `
    <div class="ck-zone">
      ${bascule}
      <div class="ck-onglets">${CHECKLISTS.map(onglet).join('')}</div>
      ${p && total(p) ? panneauHTML(p, jour, c) : `<p class="ck-vide">Pas encore de checklist ${esc(c.libelle.toLowerCase() === 'nuit' ? 'de nuit' : c.libelle.toLowerCase())}.</p>`}
    </div>`;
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
    const bulle = e.target.closest('.ck-bulle');
    if (bulle) { const t = bulle.closest('.ck-item').querySelector('.ck-com'); t.hidden = false; ajuste(t); t.focus(); return; }
    // un clic sur le texte d'un point le coche aussi (sauf sur un lien, un menu dépliant ou le commentaire)
    const li = e.target.closest('.ck-item');
    if (!li || e.target.closest('a, details, button, textarea, label')) return;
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
