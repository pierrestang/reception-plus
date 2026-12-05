// Personne connectée sur cet appareil : un encart dans la barre du haut, à gauche de la recherche.
// « Se connecter » tant que personne n'est choisi ; un clic ouvre la liste des prénoms (et « Se déconnecter »).
// Shifts s'en sert pour savoir qui saisit une info, la commente ou la traite (plus besoin de le redemander).
import { esc } from './util.js?v=20261205123035';
import { ouvrirMenu } from './menuliste.js?v=20261205123035';
import { EQUIPE, moiActuel } from './shifts.js?v=20261205123035';

const KEY_MOI = 'reception-plus.moi';

function dessiner(btn) {
  const m = moiActuel();
  btn.classList.toggle('is-connecte', !!m);
  btn.innerHTML = m
    ? `<span class="moi__pastille" aria-hidden="true">${esc(m[0])}</span><span class="moi__nom">${esc(m)}</span><svg class="ico ico--sm"><use href="#i-chevron"/></svg>`
    : '<span class="moi__nom moi__surligne">Se connecter</span>';
  btn.title = m ? `Connecté : ${m}` : 'Choisir qui est à la réception';
}

export function monterMoi() {
  const btn = document.getElementById('moi-btn');
  if (!btn) return;
  dessiner(btn);
  btn.addEventListener('click', () => {
    const m = moiActuel();
    ouvrirMenu(btn, {
      options: [...EQUIPE.map((p) => [p, p]), ...(m ? [['', 'Se déconnecter']] : [])],
      valeur: m,
      choisir: (v) => {
        if (v) localStorage.setItem(KEY_MOI, v); else localStorage.removeItem(KEY_MOI);
        dessiner(btn);
        dispatchEvent(new CustomEvent('moi:change'));
      },
    });
  });
  // connexion faite ailleurs (fenêtre « Qui es-tu ? » des Shifts, autre onglet)
  addEventListener('moi:change', () => dessiner(btn));
  addEventListener('storage', (e) => { if (e.key === KEY_MOI) { dessiner(btn); dispatchEvent(new CustomEvent('moi:change')); } });
}
