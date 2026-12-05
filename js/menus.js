// Page « Menus » : les menus du Turan en français et en anglais (PDF à ouvrir ou imprimer pour les clients)
import { esc } from './util.js?v=20261205123035';

const MENUS = [
  { id: 'rise-and-dine', fr: ['Rise & Dine · affiche', 'rise-and-dine.pdf'], en: ['Rise & Dine · poster', 'rise-and-dine-en.pdf'] },
  { id: 'rise-and-dine-menu', fr: ['Rise & Dine · menu (verso)', 'rise-and-dine-menu.pdf'], en: ['Rise & Dine · menu (back)', 'rise-and-dine-menu-en.pdf'] },
  { id: 'rise-and-dine-recto-verso', fr: ['Rise & Dine · recto-verso à imprimer', 'rise-and-dine-recto-verso.pdf'], en: ['Rise & Dine · double-sided to print', 'rise-and-dine-recto-verso-en.pdf'] },
  { id: 'rise-and-dine-recto-verso-variante', fr: ['Rise & Dine · recto-verso, variante couleur', 'rise-and-dine-recto-verso-variante.pdf'], en: ['Rise & Dine · double-sided, colour variant', 'rise-and-dine-recto-verso-variante-en.pdf'] },
  { id: 'noel', fr: ['Menu de Noël', 'menu-noel-turan.pdf'], en: ['Christmas menu', 'christmas-menu-turan.pdf'] },
  { id: 'nouvel-an', fr: ['Menu du Nouvel An', 'menu-nouvel-an-turan.pdf'], en: ["New Year's Eve menu", 'new-year-menu-turan.pdf'] },
  { id: 'demi-pension', fr: ['Menu demi-pension', 'menu-resto-turan.pdf'], en: ['Half-board menu', 'restaurant-menu-turan.pdf'] },
  { id: 'demi-pension-prix', fr: ['Menu demi-pension avec prix', 'menu-resto-prix-turan.pdf'], en: ['Half-board menu with prices', 'restaurant-menu-prices-turan.pdf'] },
  { id: 'bar', fr: ['Carte du bar', 'carte-bar-turan.pdf'], en: ['Bar menu', 'bar-menu-turan.pdf'] },
  { id: 'cocktails', fr: ['Cocktails', 'carte-cocktails-turan.pdf'], en: ['Cocktails menu', 'cocktails-menu-turan.pdf'] },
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

// Cartes des campagnes des fêtes : un clic ouvre la page de la campagne (images des menus, mails à copier en français
// ou en anglais, suivi des envois)
const CAMPAGNES = [['noel', 'Campagne Noël', 'Christmas campaign'], ['nouvel-an', 'Campagne Nouvel An', "New Year's Eve campaign"]];
const cartesCampagnes = () => CAMPAGNES.map(([id, fr, en]) => `
      <a class="mn-card" href="#/campagne-${id}">
        <div class="mn-thumb"><img src="menus/${id}-${langue}.jpg${v}" alt="" loading="lazy"></div>
        <p class="mn-title">${esc(langue === 'fr' ? fr : en)}</p>
        <p class="mn-open">${langue === 'fr' ? 'Mails et suivi des envois' : 'Emails and follow-up'}</p>
      </a>`).join('');

const switcher = () => `<div class="mn-langs" role="tablist">${LANGUES.map(([id, l]) =>
  `<button type="button" class="sh-chip ${id === langue ? 'is-on' : ''}" data-langue="${id}" role="tab" aria-selected="${id === langue}">${l}</button>`).join('')}</div>`;

export function renderMenusPage() {
  return `
  <div class="view menus">
    <header class="pagehead pagehead--tight"><h1>Menus</h1></header>
    ${switcher()}
    <div class="mn-grid">${cards()}${cartesCampagnes()}</div>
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
    main.querySelector('.mn-grid').innerHTML = cards() + cartesCampagnes();
  });
}
