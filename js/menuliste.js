// Petit menu déroulant aux couleurs de Réception+ (remplace le menu du système, impossible à styliser partout).
// ouvrirMenu(ancre, { options: [[valeur, libellé, style?], …], valeur, choisir: (valeur) => … })
// style (facultatif) : « --f:fond;--t:texte » → l'option prend ces couleurs au survol et quand elle est choisie (catégories)
// multiple: true → cases à cocher : valeurs (tableau), choisir(valeurs) à chaque case, le menu reste ouvert ; « Tout afficher » décoche tout
// pastilles: true → options en pastilles de couleur (statuts), coche à droite, sans « Tout afficher »
// S'ouvre sous l'élément ancre ; se ferme au choix, à Échap ou au clic à côté. Flèches haut/bas + Entrée au clavier.
import { esc } from './util.js?v=20261219125555';

let ouvert = null;
export function fermerMenu() { ouvert?.(); }

// majuscules: true → les pastilles écrites comme les catégories sur les cartes (statuts : sans majuscules)
// nd (nouveau design Shifts, 2026-12-18) : menu blanc arrondi, lignes de 44 px, choix actif en bleu pâle, sans coche ;
// 4e élément d'une option : initiales (rond de personne), 'vide' (rond en pointillés) ou 'pastille' (rond de la couleur --f)
export function ouvrirMenu(ancre, { options, valeur = '', valeurs = [], multiple = false, pastilles = false, majuscules = false, pleineLargeur = false, nd = false, aGauche = false, choisir }) {
  let choix = [...valeurs];
  fermerMenu();
  const el = document.createElement('div');
  el.className = `mliste${pastilles ? ' mliste--pastilles' : ''}${majuscules ? ' mliste--maj' : ''}${nd ? ' mliste--nd' : ''}`;
  el.setAttribute('role', 'listbox');
  if (multiple) el.setAttribute('aria-multiselectable', 'true');
  const dessiner = () => {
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

  const r = ancre.getBoundingClientRect();
  if (pleineLargeur) { el.style.width = `${r.width}px`; el.style.boxSizing = 'border-box'; }   // menu aussi large que son bouton (catégorie de la fiche)
  const w = el.offsetWidth;
  // nd : le menu se cale sur le bord droit de son bouton (pastille de personne en haut à droite de la fenêtre)
  const left = Math.max(8, Math.min(nd && !pleineLargeur && !aGauche ? r.right - w : r.left, innerWidth - w - 8));
  const enDessous = r.bottom + 6 + el.offsetHeight < innerHeight;
  el.style.left = `${left}px`;
  el.style.top = `${enDessous ? r.bottom + 6 : Math.max(8, r.top - 6 - el.offsetHeight)}px`;
  (el.querySelector('.is-on') || el.querySelector('button')).focus({ preventScroll: true });

  const clic = (e) => {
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
