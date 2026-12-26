// Petits outils partagés

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

export const badge = (note) => `<span class="badge" title="${note ? esc('À vérifier : ' + note) : 'Info à confirmer avant de la donner comme certaine'}">à vérifier</span>`;

// Date du jour, surchargeable pour tester : ?date=2026-12-06
export function today() {
  const forced = new URLSearchParams(location.search).get('date');
  const d = forced ? new Date(forced + 'T12:00:00') : new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}
export const parseDay = (iso) => (iso ? new Date(iso + 'T12:00:00') : null);
export const daysBetween = (a, b) => Math.round((b - a) / 86400000);

// Un numéro cliquable : copie dans le presse-papiers (le poste de réception n'appelle pas depuis le navigateur)
export const phone = (num, cls = '') => num
  ? `<button class="phone ${cls}" data-copy="${esc(num)}" title="Copier le numéro">${esc(num)}</button>`
  : '';

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 1600);
}

// Zones de texte : pas de poignée pour agrandir à la main ; elles grandissent seules avec le texte
// jusqu'à 4 lignes, puis le texte défile avec une fine barre sur le côté (comme sur Mac / iPhone).
const LIGNES_MAX = 4;
export function ajusterTexte(t) {
  const cs = getComputedStyle(t);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
  const bordures = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const max = lh * LIGNES_MAX + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + bordures;
  t.style.height = 'auto';
  const voulu = t.scrollHeight + bordures;
  t.style.height = `${Math.min(voulu, max)}px`;
  t.style.overflowY = voulu > max + 1 ? 'auto' : 'hidden';
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
  document.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') ajusterTexte(e.target); });
  // zones ajoutées à la page (fenêtres qui s'ouvrent…) : ajustées dès leur apparition, avec leur texte
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const ts = n.tagName === 'TEXTAREA' ? [n] : n.querySelectorAll('textarea');
      ts.forEach((t) => requestAnimationFrame(() => ajusterTexte(t)));
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}

// Couleurs des rubriques (Procédures, Centre d'information) : bleu, vert, violet en alternance (2026-12-18, avant : dégradé de bleu)
const TEINTES = ['#CFE5FB', '#CDEBD3', '#DDD5F7', '#F6D5E3', '#A9CBF2', '#C9BDF2', '#F3E4B0', '#B7D5F7'];   // un seul vert
export const degrade = (i) => TEINTES[((i % TEINTES.length) + TEINTES.length) % TEINTES.length];
// (ancien dégradé, gardé pour mémoire)
const DEGRADE = ['#DDEEFD', '#C8E2FB', '#B3D4F8', '#A2C6F4', '#9BB9F1', '#A1AEEE', '#ADA8EA'];
export function degradeBleu(i, n) {
  const x = n > 1 ? (i / (n - 1)) * (DEGRADE.length - 1) : 0, a = Math.floor(x), b = Math.min(a + 1, DEGRADE.length - 1), t = x - a;
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const [p, q] = [rgb(DEGRADE[a]), rgb(DEGRADE[b])];
  return '#' + p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
