// Personne connectée sur cet appareil : un encart dans la barre du haut, à gauche de la recherche.
// « Se connecter » tant que personne n'est choisi ; un clic ouvre la liste des prénoms (et « Se déconnecter »).
// Shifts s'en sert pour savoir qui saisit une info, la commente ou la traite (plus besoin de le redemander).
import { esc } from './util.js?v=20261212155209';
import { EQUIPE, moiActuel } from './shifts.js?v=20261212155209';

const KEY_MOI = 'reception-plus.moi';

// Qui est à la réception : par défaut un seul petit rond (initiales de la personne connectée, « ? » sinon).
// Un clic ouvre, vers la gauche, une barre avec les initiales des autres ; un clic sur l'une connecte et referme.
const INITIALES = { 'Anaïs B.': 'AB', 'Anaïs D.': 'AD', Armand: 'AR', Juliette: 'JU', Pierre: 'PS' };
const initiales = (p) => INITIALES[p] || p.slice(0, 2).toUpperCase();
let ouvert = false;

function dessiner(zone) {
  const m = moiActuel();
  zone.classList.toggle('is-connecte', !!m);
  zone.classList.toggle('is-ouvert', ouvert);
  const autres = EQUIPE.filter((p) => p !== m);
  zone.innerHTML = `${ouvert ? `<span class="moi__barre">${autres.map((p) =>
      `<button type="button" class="moi__av" data-moi-set="${esc(p)}" title="${esc(p)}" aria-label="Je suis ${esc(p)}">${esc(initiales(p))}</button>`).join('')}${m
      ? '<button type="button" class="moi__av moi__sortir" data-moi-set="" title="Se déconnecter" aria-label="Se déconnecter">×</button>' : ''}</span>` : ''}<button type="button" class="moi__av moi__moi" data-moi-ouvrir aria-expanded="${ouvert}" title="${m ? `Connecté : ${esc(m)}` : 'Qui es-tu ?'}" aria-label="${m ? `Connecté : ${esc(m)} — changer` : 'Qui es-tu ?'}">${m ? esc(initiales(m)) : '?'}</button>`;
}

export function monterMoi() {
  const ancien = document.getElementById('moi-btn');
  if (!ancien) return;
  // un <div> (et non un bouton) : il contient plusieurs boutons
  const zone = document.createElement('div');
  zone.id = 'moi-btn'; zone.className = 'moi moi--equipe'; zone.setAttribute('role', 'group'); zone.setAttribute('aria-label', 'Qui est à la réception');
  ancien.replaceWith(zone);
  dessiner(zone);
  zone.addEventListener('click', (e) => {
    if (e.target.closest('[data-moi-ouvrir]')) { ouvert = !ouvert; dessiner(zone); return; }
    const b = e.target.closest('[data-moi-set]'); if (!b) return;
    const v = b.dataset.moiSet;
    if (v) localStorage.setItem(KEY_MOI, v); else localStorage.removeItem(KEY_MOI);
    ouvert = false;
    dessiner(zone);
    dispatchEvent(new CustomEvent('moi:change'));
  });
  // clic ailleurs : la barre se referme
  document.addEventListener('click', (e) => { if (ouvert && e.target.isConnected && !zone.contains(e.target)) { ouvert = false; dessiner(zone); } });
  // connexion faite ailleurs (fenêtre « Qui es-tu ? » des Shifts, autre onglet)
  addEventListener('moi:change', () => dessiner(zone));
  addEventListener('storage', (e) => { if (e.key === KEY_MOI) { dessiner(zone); dispatchEvent(new CustomEvent('moi:change')); } });
}
