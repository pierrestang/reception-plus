// Petit menu déroulant aux couleurs de Réception+ (remplace le menu du système, impossible à styliser partout).
// ouvrirMenu(ancre, { options: [[valeur, libellé, style?], …], valeur, choisir: (valeur) => … })
// style (facultatif) : « --f:fond;--t:texte » → l'option prend ces couleurs au survol et quand elle est choisie (catégories)
// multiple: true → cases à cocher : valeurs (tableau), choisir(valeurs) à chaque case, le menu reste ouvert ; « Tout afficher » décoche tout
// pastilles: true → options en pastilles de couleur (statuts), coche à droite, sans « Tout afficher »
// S'ouvre sous l'élément ancre ; se ferme au choix, à Échap ou au clic à côté. Flèches haut/bas + Entrée au clavier.
// groupes: [{ titre, options, valeur }] → plusieurs choix dans le même menu (Restaurant : adultes, enfants) ; recliquer un choix
//   l'enlève ; choisir([valeurs]) à chaque clic, le menu reste ouvert ; la coche du bas (ou un clic à côté) le ferme, puis fini()
import { esc } from './util.js?v=20261226142846';

let ouvert = null;
export function fermerMenu() { ouvert?.(); }

// majuscules: true → les pastilles écrites comme les catégories sur les cartes (statuts : sans majuscules)
// nd (nouveau design Shifts, 2026-12-18) : menu blanc arrondi, lignes de 44 px, choix actif en bleu pâle, sans coche ;
// 4e élément d'une option : initiales (rond de personne), 'vide' (rond en pointillés) ou 'pastille' (rond de la couleur --f)
export function ouvrirMenu(ancre, { options, valeur = '', valeurs = [], multiple = false, pastilles = false, majuscules = false, pleineLargeur = false, nd = false, aGauche = false, classe = '', groupes = null, fini = null, choisir }) {
  let choix = groupes ? groupes.map((g) => g.valeur || '') : [...valeurs];
  fermerMenu();
  const el = document.createElement('div');
  el.className = `mliste${pastilles ? ' mliste--pastilles' : ''}${majuscules ? ' mliste--maj' : ''}${nd ? ' mliste--nd' : ''}${classe ? ` ${classe}` : ''}`;
  el.setAttribute('role', 'listbox');
  if (multiple) el.setAttribute('aria-multiselectable', 'true');
  const dessiner = () => {
    if (groupes) {
      el.innerHTML = groupes.map((g, i) => `<div class="mliste__groupe" role="group" aria-label="${esc(g.titre)}"><p class="mliste__groupe-titre">${esc(g.titre)}</p>${g.options.map(([v, l]) => `<button type="button" class="mliste__opt ${choix[i] === v ? 'is-on' : ''}" role="option" aria-selected="${choix[i] === v}" data-groupe="${i}" data-valeur="${esc(v)}"><span>${esc(l)}</span></button>`).join('')}</div>`).join('')
        + '<button type="button" class="mliste__valider" data-valider aria-label="Valider" title="Valider"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>';
      return;
    }
    el.innerHTML = options.map(([v, l, style, marque]) => {
      const on = multiple ? choix.includes(v) : v === valeur;
      if (nd) return `
      <button type="button" class="mliste__opt ${on ? 'is-on' : ''}" role="option" aria-selected="${on}" data-valeur="${esc(v)}" ${style ? `style="${esc(style)}"` : ''}>
        ${marque === 'pastille' ? '<i class="mliste__nd-pastille" aria-hidden="true"></i>' : marque === 'vide' ? '<i class="mliste__nd-av mliste__nd-av--vide" aria-hidden="true"></i>' : marque ? `<i class="mliste__nd-av" aria-hidden="true">${esc(marque)}</i>` : ''}
        <span>${esc(l)}</span>
      </button>`;
      return `
      <button type="button" class="mliste__opt ${multiple ? 'mliste__opt--case' : ''} ${style ? 'mliste__opt--couleur' : ''} ${on ? 'is-on' : ''}" role="option" aria-selected="${on}" data-valeur="${esc(v)}" ${style ? `style="${esc(style)}"` : ''}>
        ${multiple && !pastilles ? '<i class="mliste__case"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>' : ''}
        <span${style ? ' class="mliste__pastille"' : ''}>${esc(l)}</span>
        ${multiple && !pastilles ? '' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'}
      </button>`;
    }).join('') + (multiple && !pastilles ? `<div class="mliste__pied"><button type="button" class="mliste__tout" data-tout ${choix.length ? '' : 'disabled'}>Tout afficher</button></div>` : '');
  };
  dessiner();
  (ancre.closest('dialog') || document.body).appendChild(el);   // dans une fenêtre (dialog) : au-dessus d'elle

  // Le site est affiché à 85 % (html { zoom }) : les positions lues à l'écran sont ramenées à l'échelle de la page (2026-12-25)
  const z = el.currentCSSZoom ?? 1, b = ancre.getBoundingClientRect();
  const r = { left: b.left / z, right: b.right / z, top: b.top / z, bottom: b.bottom / z, width: b.width / z };
  if (pleineLargeur) { el.style.width = `${r.width}px`; el.style.boxSizing = 'border-box'; }   // menu aussi large que son bouton (catégorie de la fiche)
  const w = el.offsetWidth;
  // nd : le menu se cale sur le bord droit de son bouton (pastille de personne en haut à droite de la fenêtre)
  const left = Math.max(8, Math.min(nd && !pleineLargeur && !aGauche ? r.right - w : r.left, innerWidth / z - w - 8));
  const enDessous = r.bottom + 6 + el.offsetHeight < innerHeight / z;
  el.style.left = `${left}px`;
  el.style.top = `${enDessous ? r.bottom + 6 : Math.max(8, r.top - 6 - el.offsetHeight)}px`;
  (el.querySelector('.is-on') || el.querySelector('button')).focus({ preventScroll: true });

  const clic = (e) => {
    if (groupes && el.contains(e.target)) {
      e.preventDefault(); e.stopPropagation();
      if (e.target.closest('[data-valider]')) { fermer(); fini?.(); return; }
      const o = e.target.closest('[data-groupe]'); if (!o) return;
      const g = +o.dataset.groupe, v = o.dataset.valeur;
      choix[g] = choix[g] === v ? '' : v;
      dessiner();
      el.querySelector(`[data-groupe="${g}"][data-valeur="${v}"]`)?.focus({ preventScroll: true });
      choisir([...choix]);
      return;
    }
    const b = e.target.closest('.mliste__opt, [data-tout]');
    if (b && el.contains(b)) {
      e.preventDefault(); e.stopPropagation();
      if (!multiple) { fermer(); choisir(b.dataset.valeur); return; }
      const v = b.dataset.valeur;
      choix = 'tout' in b.dataset ? [] : choix.includes(v) ? choix.filter((x) => x !== v) : [...choix, v];
      const i = [...el.querySelectorAll('button')].indexOf(b);
      dessiner();
      el.querySelectorAll('button')[i]?.focus({ preventScroll: true });
      choisir(choix);
      return;
    }
    if (!el.contains(e.target)) { if (ancre.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } fermer(); }
  };
  const touche = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fermer(); ancre.focus?.(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const bs = [...el.querySelectorAll('button')];
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    }
  };
  function fermer() {
    el.remove();
    document.removeEventListener('click', clic, true);
    document.removeEventListener('keydown', touche, true);
    removeEventListener('scroll', fermer, true);
    if (ouvert === fermer) ouvert = null;
  }
  setTimeout(() => {
    document.addEventListener('click', clic, true);
    document.addEventListener('keydown', touche, true);
    addEventListener('scroll', fermer, true);
  });
  ouvert = fermer;
}
