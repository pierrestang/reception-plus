// Page « Menus » : les menus du Turan en français et en anglais (PDF à ouvrir ou imprimer pour les clients)
import { esc } from './util.js?v=20261212155209';

const MENUS = [
  { id: 'rise-and-dine', fr: ['Rise & Dine · affiche', 'rise-and-dine.pdf'], en: ['Rise & Dine · poster', 'rise-and-dine-en.pdf'] },
  { id: 'rise-and-dine-menu', fr: ['Rise & Dine · menu (verso)', 'rise-and-dine-menu.pdf'], en: ['Rise & Dine · menu (back)', 'rise-and-dine-menu-en.pdf'] },
  { id: 'rise-and-dine-recto-verso', fr: ['Rise & Dine · recto-verso à imprimer', 'rise-and-dine-recto-verso.pdf'], en: ['Rise & Dine · double-sided to print', 'rise-and-dine-recto-verso-en.pdf'] },
  { id: 'rise-and-dine-recto-verso-variante', fr: ['Rise & Dine · recto-verso, variante couleur', 'rise-and-dine-recto-verso-variante.pdf'], en: ['Rise & Dine · double-sided, colour variant', 'rise-and-dine-recto-verso-variante-en.pdf'] },
  { id: 'noel', fr: ['Menu de Noël', 'menu-noel-turan.pdf'], en: ['Christmas menu', 'christmas-menu-turan.pdf'] },
  { id: 'noel-enfant', fr: ['Menu de Noël enfant', 'menu-noel-enfant-turan.pdf'], en: ["Kids' Christmas menu", 'kids-christmas-menu-turan.pdf'] },
  { id: 'nouvel-an', fr: ['Menu du Nouvel An', 'menu-nouvel-an-turan.pdf'], en: ["New Year's Eve menu", 'new-year-menu-turan.pdf'] },
  { id: 'nouvel-an-enfant', fr: ['Menu du Nouvel An enfant', 'menu-nouvel-an-enfant-turan.pdf'], en: ["Kids' New Year's Eve menu", 'kids-new-year-menu-turan.pdf'] },
  { id: 'semaine', fr: ['Menu de la semaine', 'menu-semaine-turan.pdf'], en: ['Weekly menu (French only)', 'menu-semaine-turan.pdf'] },
  { id: 'demi-pension', fr: ['Menu demi-pension', 'menu-resto-turan.pdf'], en: ['Half-board menu', 'restaurant-menu-turan.pdf'] },
  { id: 'demi-pension-prix', fr: ['Menu demi-pension avec prix', 'menu-resto-prix-turan.pdf'], en: ['Half-board menu with prices', 'restaurant-menu-prices-turan.pdf'] },
  { id: 'bar', fr: ['Carte du bar', 'carte-bar-turan.pdf'], en: ['Bar menu', 'bar-menu-turan.pdf'] },
  { id: 'tapas', fr: ['Carte tapas (Le bar du village)', 'carte-tapas-turan.pdf'], en: ['Tapas menu (Le bar du village, French only)', 'carte-tapas-turan.pdf'] },
  { id: 'boissons', fr: ['Carte des boissons (Le bar du village, A4 plié en 3)', 'carte-boissons-turan.pdf'], en: ['Drinks menu (Le bar du village, folded A4, French only)', 'carte-boissons-turan.pdf'] },
  { id: 'cocktails', fr: ['Cocktails', 'carte-cocktails-turan.pdf'], en: ['Cocktails menu', 'cocktails-menu-turan.pdf'] },
  // Propositions de logo pour Le bar du village (2026-12-12) : trois options à comparer, une page A4 chacune
  { id: 'logo-bar-1', fr: ['Logo Le bar du village · option 1 (arches en dégradé)', 'logo-bar-option-1.pdf'], en: ['Le bar du village logo · option 1 (gradient arches)', 'logo-bar-option-1.pdf'] },
  { id: 'logo-bar-2', fr: ['Logo Le bar du village · option 2 (arches douces)', 'logo-bar-option-2.pdf'], en: ['Le bar du village logo · option 2 (soft arches)', 'logo-bar-option-2.pdf'] },
  { id: 'logo-bar-3', fr: ['Logo Le bar du village · option 3 (cercles)', 'logo-bar-option-3.pdf'], en: ['Le bar du village logo · option 3 (circles)', 'logo-bar-option-3.pdf'] },
  // Panneaux du buffet (2026-12-12) : 5 pages A4, grande assiette, petite assiette, bol, verre, couverts (icône, nom anglais, flèche)
  { id: 'vaisselle', fr: ['Panneaux vaisselle du buffet (5 pages)', 'signaletique-vaisselle-turan.pdf'], en: ['Buffet tableware signs (5 pages)', 'signaletique-vaisselle-turan.pdf'] },
  { id: 'regles-spa', fr: ['Règles de l’espace bien-être', 'regles-spa-turan.pdf'], en: ['Wellness area rules', 'regles-spa-turan.pdf'] },
];
const LANGUES = [['fr', 'Français'], ['en', 'English']];
let langue = 'fr';
// Numéro de version écrit par scripts/publier.sh : change l'adresse des images et PDF à chaque publication,
// pour que les navigateurs n'affichent jamais une ancienne affiche gardée en cache
const V = document.querySelector('meta[name="reception-version"]')?.content;
const v = V ? `?v=${V}` : '';

const cards = () => MENUS.map((m) => {
  const [titre, pdf] = m[langue];
  return `
      <a class="mn-card" href="menus/${pdf}${v}" target="_blank" rel="noopener">
        <div class="mn-thumb"><img src="menus/${m.id}-${langue}.jpg${v}" alt="" loading="lazy"></div>
        <p class="mn-title">${esc(titre)}</p>
        <p class="mn-open">${langue === 'fr' ? 'Ouvrir le PDF' : 'Open PDF'}</p>
      </a>`;
}).join('');

// (plus affichées depuis le 2026-12-10 : les campagnes sont dans le menu du haut, rubrique Restaurant / Bar)
// Cartes des campagnes des fêtes : un clic ouvre la page de la campagne (images des menus, mails à copier en français
// ou en anglais, suivi des envois)
const CAMPAGNES = [['noel', 'Campagne Noël', 'Christmas campaign'], ['nouvel-an', 'Campagne Nouvel An', "New Year's Eve campaign"]];
const cartesCampagnes = () => CAMPAGNES.map(([id, fr, en]) => `
      <a class="mn-card" href="#/campagne-${id}">
        <div class="mn-thumb"><img src="menus/${id}-${langue}.jpg${v}" alt="" loading="lazy"></div>
        <p class="mn-title">${esc(langue === 'fr' ? fr : en)}</p>
        <p class="mn-open">${langue === 'fr' ? 'Mails et suivi des envois' : 'Emails and follow-up'}</p>
      </a>`).join('');

const switcher = () => `<div class="mn-langs seg" role="tablist">${LANGUES.map(([id, l]) =>
  `<button type="button" class="seg__btn ${id === langue ? 'is-on' : ''}" data-langue="${id}" role="tab" aria-selected="${id === langue}">${l}</button>`).join('')}</div>`;

export function renderMenusPage() {
  return `
  <div class="view menus">
    <header class="pagehead pagehead--tight"><h1>Menus</h1></header>
    ${switcher()}
    <div class="mn-grid">${cards()}</div>
  </div>`;
}

/** Bascule français / anglais (une seule fois, sur <main>). */
export function bindMenus(main) {
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.menus')) return;
    const b = e.target.closest('[data-langue]');
    if (!b) return;
    langue = b.dataset.langue;
    main.querySelector('.mn-langs').outerHTML = switcher();
    main.querySelector('.mn-grid').innerHTML = cards();
  });
}
