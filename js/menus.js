// Page « Affiches » (ex-« Menus », renommée le 2026-12-16 ; adresse #/menu inchangée) : menus, cartes, affiches et logos du Turan
// en français et en anglais (PDF à ouvrir ou imprimer), regroupés par catégorie : Restaurant, Bar, Spa (champ cat)
import { esc } from './util.js?v=20261219125555';

const MENUS = [
  { id: 'rise-and-dine', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · affiche', 'rise-and-dine.pdf'], en: ['Rise & Dine · poster', 'rise-and-dine-en.pdf'] },
  { id: 'rise-and-dine-menu', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · menu (verso)', 'rise-and-dine-menu.pdf'], en: ['Rise & Dine · menu (back)', 'rise-and-dine-menu-en.pdf'] },
  { id: 'rise-and-dine-recto-verso', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · recto-verso à imprimer', 'rise-and-dine-recto-verso.pdf'], en: ['Rise & Dine · double-sided to print', 'rise-and-dine-recto-verso-en.pdf'] },
  { id: 'noel', cat: 'restaurant', lot: 'noel', fr: ['Menu de Noël', 'menu-noel-turan.pdf'], en: ['Christmas menu', 'christmas-menu-turan.pdf'] },
  { id: 'noel-enfant', cat: 'restaurant', lot: 'noel', fr: ['Menu de Noël enfant', 'menu-noel-enfant-turan.pdf'], en: ["Kids' Christmas menu", 'kids-christmas-menu-turan.pdf'] },
  { id: 'nouvel-an', cat: 'restaurant', lot: 'nouvel-an', fr: ['Menu du Nouvel An', 'menu-nouvel-an-turan.pdf'], en: ["New Year's Eve menu", 'new-year-menu-turan.pdf'] },
  { id: 'nouvel-an-enfant', cat: 'restaurant', lot: 'nouvel-an', fr: ['Menu du Nouvel An enfant', 'menu-nouvel-an-enfant-turan.pdf'], en: ["Kids' New Year's Eve menu", 'kids-new-year-menu-turan.pdf'] },
  { id: 'semaine', cat: 'restaurant', lot: 'skibound', fr: ['Menu Skibound', 'menu-semaine-turan.pdf'], en: ['Skibound menu (French only)', 'menu-semaine-turan.pdf'] },
  { id: 'demi-pension', cat: 'restaurant', lot: 'demi-pension', fr: ['Menu demi-pension', 'menu-resto-turan.pdf'], en: ['Half-board menu', 'restaurant-menu-turan.pdf'] },
  { id: 'demi-pension-prix', cat: 'restaurant', lot: 'demi-pension', fr: ['Menu demi-pension avec prix', 'menu-resto-prix-turan.pdf'], en: ['Half-board menu with prices', 'restaurant-menu-prices-turan.pdf'] },
  // Menu demi-pension enfant (2026-12-19, tâche de Juliette du 18/12) : même design que le menu demi-pension, source ~/menus-turan-carte (resto-enfant.html, resto-enfant-en.html)
  { id: 'demi-pension-enfant', cat: 'restaurant', lot: 'demi-pension', fr: ['Menu demi-pension enfant', 'menu-resto-enfant-turan.pdf'], en: ["Kids' half-board menu", 'kids-restaurant-menu-turan.pdf'] },
  { id: 'bar', cat: 'bar', lot: 'cartes-bar', fr: ['Carte du bar', 'carte-bar-turan.pdf'], en: ['Bar menu', 'bar-menu-turan.pdf'] },
  { id: 'tapas', cat: 'bar', lot: 'cartes-bar', fr: ['Carte tapas (Le bar du village)', 'carte-tapas-turan.pdf'], en: ['Tapas menu (Le bar du village, French only)', 'carte-tapas-turan.pdf'] },
  { id: 'boissons', cat: 'bar', lot: 'cartes-bar', fr: ['Carte des boissons (Le bar du village, A4 plié en 3)', 'carte-boissons-turan.pdf'], en: ['Drinks menu (Le bar du village, folded A4, French only)', 'carte-boissons-turan.pdf'] },
  { id: 'cocktails', cat: 'bar', lot: 'cartes-bar', fr: ['Cocktails', 'carte-cocktails-turan.pdf'], en: ['Cocktails menu', 'cocktails-menu-turan.pdf'] },
  // Logos Le bar du village : seul le · 4 (logo-bar-10) reste, les · 1, 2, 3 et 5 retirés le 2026-12-18 (PDF gardés dans menus/)
  // Versions 1, 3, 4, 5, 6, 7, 8 et 9 supprimées le 2026-12-16 (restent 2 et 10)
  // Copies avec les montagnes de l'option 2 dans l'arche intérieure (2026-12-16), source ~/menus-turan-carte/propositions/logo-bar/final (logo-montagnes.html, export.js) ; la copie de la version retenue (version 4) a été supprimée le 2026-12-16
  // Variante 10 (2026-12-16) : version 4 aux traits simplifiés (esprit 8 et 9), source ~/menus-turan-carte/propositions/logo-bar/final (logo-10.html)
  { id: 'logo-bar-10', cat: 'bar', lot: 'logos-bar', fr: ['Logo Le bar du village (V1)', 'logo-bar-10.pdf'], en: ['Le bar du village logo (V1)', 'logo-bar-10.pdf'] },   // dans le groupe des logos (2026-12-18)
  // V2 (2026-12-18) : copie de la V1 avec une seule arche autour de l'arche intérieure, source ~/menus-turan-carte/propositions/logo-bar/final (logo-12.html)
  { id: 'logo-bar-12', cat: 'bar', lot: 'logos-bar', fr: ['Logo Le bar du village (V2)', 'logo-bar-12.pdf'], en: ['Le bar du village logo (V2)', 'logo-bar-12.pdf'] },
  // V3 à V9 retirées de la page le 2026-12-18 (fichiers gardés : logo-13 à logo-19, bar-du-village-logo-v2 à v9)
  // V10 (2026-12-18) : la V9, nom à la largeur de l'arche ; source logo-20.html → bar-du-village-logo-v10.svg
  { id: 'logo-bar-20', cat: 'bar', lot: 'logos-bar', fr: ['Logo Le bar du village (V10)', 'logo-bar-20.pdf'], en: ['Le bar du village logo (V10)', 'logo-bar-20.pdf'] },
  // V11 (2026-12-18) : arche extérieure ouverte, crête simplifiée qui ferme l'arche intérieure ; source logo-21.html → bar-du-village-logo-v11.svg
  { id: 'logo-bar-21', cat: 'bar', lot: 'logos-bar', fr: ['Logo Le bar du village (V11)', 'logo-bar-21.pdf'], en: ['Le bar du village logo (V11)', 'logo-bar-21.pdf'] },
  // V12 (2026-12-18) : la V11 avec une crête alpine (sommets pointus) ; source logo-22.html → bar-du-village-logo-v12.svg
  { id: 'logo-bar-22', cat: 'bar', lot: 'logos-bar', fr: ['Logo Le bar du village (V12)', 'logo-bar-22.pdf'], en: ['Le bar du village logo (V12)', 'logo-bar-22.pdf'] },
  // Affiche Piano Bar (2026-12-16) : proposition « signature » retenue, source ~/affiche-piano-bar-turan (affiche.html, export.js)
  { id: 'piano-bar', cat: 'bar', lot: 'piano-bar', fr: ['Affiche Piano Bar (écran)', 'affiche-piano-bar.pdf'], en: ['Piano Bar poster (screen)', 'affiche-piano-bar.pdf'] },
  // Déclinaisons Piano Bar (2026-12-16) : PDF d'impression CMJN FOGRA39 avec fond perdu et traits de coupe (impression.py), post et story Instagram (export-instagram.js)
  { id: 'piano-bar-impression', cat: 'bar', lot: 'piano-bar', fr: ['Affiche Piano Bar · à l’imprimeur (CMJN, fond perdu 3 mm)', 'affiche-piano-bar-impression.pdf'], en: ['Piano Bar poster · for the printer (CMYK, 3 mm bleed)', 'affiche-piano-bar-impression.pdf'] },
  { id: 'piano-bar-instagram-post', cat: 'bar', lot: 'piano-bar', fr: ['Piano Bar · post Instagram (1080 × 1350)', 'piano-bar-instagram-post.png'], en: ['Piano Bar · Instagram post (1080 × 1350)', 'piano-bar-instagram-post.png'] },
  { id: 'piano-bar-instagram-story', cat: 'bar', lot: 'piano-bar', fr: ['Piano Bar · story Instagram (1080 × 1920)', 'piano-bar-instagram-story.png'], en: ['Piano Bar · Instagram story (1080 × 1920)', 'piano-bar-instagram-story.png'] },
  // Panneaux du buffet (2026-12-12) : 5 pages A4, grande assiette, petite assiette, bol, verre, couverts (icône, nom anglais, flèche)
  { id: 'vaisselle', cat: 'restaurant', lot: 'skibound', fr: ['Panneaux vaisselle du buffet', 'signaletique-vaisselle-turan.pdf'], en: ['Buffet tableware signs', 'signaletique-vaisselle-turan.pdf'] },
  // Panneau de caisse A5 (2026-12-17) : CB, Mastercard, Visa, paiement sans contact, refait d'après photo, source ~/affiche-paiement-cb (affiche.html, export.js)
  // Fiches accueil chambre (2026-12-18) : déplacées du menu du haut vers la rubrique Réception des Affiches
  { id: 'fiche-accueil', cat: 'reception', lot: 'fiches-accueil', page: '#/fiche-accueil', fr: ['Fiche accueil chambre (V1)', ''], en: ['Room welcome sheet (V1)', ''] },
  { id: 'fiche-accueil-v2', cat: 'reception', lot: 'fiches-accueil', page: '#/fiche-accueil-v2', fr: ['Fiche accueil chambre (V2)', ''], en: ['Room welcome sheet (V2)', ''] },
  { id: 'paiement-carte', cat: 'reception', fr: ['Panneau paiement par carte', 'panneau-paiement-carte-A4-x2.pdf'], en: ['Card payment sign', 'panneau-paiement-carte-A4-x2.pdf'] },   // planche A4 paysage (2026-12-17) : l'A5 seul sortait agrandi en A4
  // Carte des soins et tarifs (2026-12-18) : A4 paysage refaite d'après photo IMG_8313, spa à 90 € pour les clients externes, source ~/carte-soins-spa (affiche.html, export.js)
  { id: 'carte-soins-spa', cat: 'spa', fr: ['Carte des soins et tarifs', 'carte-soins-spa-turan.pdf'], en: ['Treatments and prices (French only)', 'carte-soins-spa-turan.pdf'] },
  { id: 'regles-spa', cat: 'spa', fr: ['Règles de l’espace bien-être', 'regles-spa-turan.pdf'], en: ['Wellness area rules', 'regles-spa-turan.pdf'] },
];
// Lots : les affiches qui parlent de la même chose tiennent dans un seul encart (aperçu en mosaïque) ;
// un clic sur l'encart affiche toutes ses affiches, chacune avec son lien vers le PDF (2026-12-16)
const LOTS = {
  'rise-and-dine': ['Rise & Dine', 'Rise & Dine'],
  noel: ['Menus de Noël', 'Christmas menus'],
  'nouvel-an': ['Menus du Nouvel An', "New Year's Eve menus"],
  'demi-pension': ['Menus demi-pension', 'Half-board menus'],
  skibound: ['Skibound (menu et buffet)', 'Skibound (menu and buffet)'],
  'cartes-bar': ['Cartes du bar', 'Bar menus'],
  'fiches-accueil': ['Fiches accueil chambre', 'Room welcome sheets'],   // V1 et V2 regroupées (2026-12-18)
  'logos-bar': ['Logos Le bar du village', 'Le bar du village logos'],   // tous les logos du bar regroupés (2026-12-18)
  'piano-bar': ['Piano Bar Night', 'Piano Bar Night'],   // affiche, version imprimeur, post et story (2026-12-16)
};
let lotOuvert = null;
const GROUPES = [['reception', 'Réception', 'Reception'], ['restaurant', 'Restaurant', 'Restaurant'], ['bar', 'Bar', 'Bar'], ['spa', 'Spa', 'Spa']];
const LANGUES = [['fr', 'FR'], ['en', 'EN']];
let langue = 'fr';
// Numéro de version écrit par scripts/publier.sh : change l'adresse des images et PDF à chaque publication,
// pour que les navigateurs n'affichent jamais une ancienne affiche gardée en cache
const V = document.querySelector('meta[name="reception-version"]')?.content;
const v = V ? `?v=${V}` : '';

const carte = (m) => {
  const [titre, pdf] = m[langue];
  // « page » : une page du site (ex. Fiche accueil chambre), ouverte dans l'onglet, sans aperçu image
  if (m.page) return `
      <a class="mn-card" href="${m.page}">
        <div class="mn-thumb mn-thumb--page"><iframe src="${m.page}" tabindex="-1" aria-hidden="true" title="" onload="window.apercuFiche && window.apercuFiche(this)"></iframe></div>
        <p class="mn-title">${esc(titre)}</p>
      </a>`;
  return `
      <a class="mn-card" href="menus/${pdf}${v}" target="_blank" rel="noopener">
        <div class="mn-thumb"><img src="menus/${m.id}-${langue}.jpg${v}" alt="" loading="lazy"></div>
        <p class="mn-title">${esc(titre)}</p>
      </a>`;
};

// Encart d'un lot : même taille qu'une affiche, aperçu des affiches du lot en mosaïque
// Encart d'un lot (2026-12-18) : une seule affiche en aperçu, choisie par lot (sinon la première)
const COUVERTURE = { 'fiches-accueil': (n) => 1, 'rise-and-dine': (n) => 1, 'piano-bar': (n) => 0, 'logos-bar': (n) => n - 2 };
const carteLot = (lot, membres) => {
  const [fr, en] = LOTS[lot];
  const n = membres.length;
  const m = membres[Math.max(0, Math.min(n - 1, (COUVERTURE[lot] || (() => 0))(n)))];
  const apercu = m.page
    ? `<div class="mn-thumb mn-thumb--page"><iframe src="${m.page}" tabindex="-1" aria-hidden="true" title="" onload="window.apercuFiche && window.apercuFiche(this)"></iframe></div>`
    : `<div class="mn-thumb"><img src="menus/${m.id}-${langue}.jpg${v}" alt="" loading="lazy"></div>`;
  return `
      <button type="button" class="mn-card mn-lot" data-lot="${lot}">
        ${apercu}
        <p class="mn-title mn-title--lot"><span>${esc(langue === 'fr' ? fr : en)}</span><span class="mn-rond" aria-label="${langue === 'fr' ? `${n} affiches` : `${n} posters`}">${n}</span></p>
      </button>`;
};

const LOTS_GARDES = ['piano-bar', 'demi-pension', 'logos-bar', 'cartes-bar', 'rise-and-dine', 'fiches-accueil'];
const cards = (cat) => {
  const vus = new Set();
  return MENUS.filter((m) => m.cat === cat).map((m) => {
    // Affiches dissociées (2026-12-18) : chaque affiche seule, sauf les lots Piano Bar et Menu demi-pension
    if (!m.lot || !LOTS_GARDES.includes(m.lot)) return carte(m);
    if (vus.has(m.lot)) return '';
    vus.add(m.lot);
    return carteLot(m.lot, MENUS.filter((x) => x.lot === m.lot));
  }).join('');
};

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

const groupes = () => {
  if (lotOuvert) {
    const [fr, en] = LOTS[lotOuvert];
    return `
    <section class="mn-groupe mn-groupe--lot">
      <div class="mn-lot-tete"><button type="button" class="mn-retour" data-retour aria-label="${langue === 'fr' ? 'Retour à toutes les affiches' : 'Back to all posters'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <h2 class="mn-h2">${esc(langue === 'fr' ? fr : en)}</h2></div>
      <div class="mn-grid">${MENUS.filter((m) => m.lot === lotOuvert).map(carte).join('')}</div>
    </section>`;
  }
  // une rubrique sans affiche n'est pas affichée
  // nombre de cartes de chaque rubrique (--n) : les rubriques se rangent côte à côte sur une grille de 6 colonnes
  const nb = (id) => (cards(id).match(/class="mn-card/g) || []).length;
  return GROUPES.filter(([id]) => cards(id)).map(([id, fr, en]) => `
    <section class="mn-groupe" style="--n:${nb(id)}">
      <h2 class="mn-h2">${esc(langue === 'fr' ? fr : en)}</h2>
      <div class="mn-grid">${cards(id)}</div>
    </section>`).join('');
};

const switcher = () => `<div class="mn-langs cp-moments" role="tablist">${LANGUES.map(([id, l]) =>
  `<button type="button" class="cp-moment ${id === langue ? 'is-on' : ''}" data-langue="${id}" role="tab" aria-selected="${id === langue}" aria-label="${id === 'fr' ? 'Français' : 'English'}">${l}</button>`).join('')}</div>`;

export function renderMenusPage() {
  lotOuvert = null;
  return `
  <div class="view menus">
    <header class="pagehead pagehead--tight mn-entete"><h1 class="sr-only">Affiches</h1><a class="mn-email" href="#/campagne-noel">Email Noël &amp; Nouvel An <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>${switcher()}</header>
    <div class="mn-groupes">${groupes()}</div>
  </div>`;
}

/** Bascule français / anglais, ouverture et fermeture d'un lot (une seule fois, sur <main>). */
export function bindMenus(main) {
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.menus')) return;
    const lot = e.target.closest('[data-lot]');
    const retour = e.target.closest('[data-retour]');
    const b = e.target.closest('[data-langue]');
    if (lot) lotOuvert = lot.dataset.lot;
    else if (retour) lotOuvert = null;
    else if (b) {
      langue = b.dataset.langue;
      main.querySelector('.mn-langs').outerHTML = switcher();
    } else return;
    main.querySelector('.mn-groupes').innerHTML = groupes();
    if (lot || retour) main.querySelector('.menus').scrollIntoView({ block: 'start' });
  });
}

// Aperçu des fiches accueil dans les Affiches (2026-12-18) : la page de la fiche est chargée dans un petit cadre,
// puis on n'y garde que la première fiche, réduite à la taille de la vignette
window.apercuFiche = (f) => {
  let essais = 0;
  const go = () => {
    const doc = f.contentDocument, fiche = doc?.querySelector('.fa-fiche:not(.fa-fiche--vide)');
    if (!fiche) { if (essais++ < 40) setTimeout(go, 150); return; }
    const copie = fiche.cloneNode(true);
    doc.body.innerHTML = ''; doc.body.style.cssText = 'margin:0;background:#fff;overflow:hidden';
    doc.body.append(copie);
    copie.style.margin = '0';
    const w = copie.offsetWidth || 600, h = copie.offsetHeight || 850, boite = f.parentElement;
    const k = Math.min(boite.clientWidth / w, boite.clientHeight / h);
    f.style.width = `${w}px`; f.style.height = `${h}px`;
    f.style.transform = `scale(${k})`;
    f.style.left = `${(boite.clientWidth - w * k) / 2}px`;
  };
  go();
};
