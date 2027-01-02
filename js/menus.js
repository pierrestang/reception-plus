// Page « Affiches » (ex-« Menus », renommée le 2026-12-16 ; adresse #/menu inchangée) : menus, cartes, affiches et logos du Turan
// en français et en anglais (PDF à ouvrir ou imprimer), regroupés par catégorie : Restaurant, Bar, Spa (champ cat)
import { esc } from './util.js?v=20270102185308';

const MENUS = [
  { id: 'rise-and-dine', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · affiche', 'rise-and-dine.pdf'], en: ['Rise & Dine · poster', 'rise-and-dine-en.pdf'] },
  { id: 'rise-and-dine-menu', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · menu (verso)', 'rise-and-dine-menu.pdf'], en: ['Rise & Dine · menu (back)', 'rise-and-dine-menu-en.pdf'] },
  { id: 'rise-and-dine-recto-verso', cat: 'restaurant', lot: 'rise-and-dine', fr: ['Rise & Dine · recto-verso à imprimer', 'rise-and-dine-recto-verso.pdf'], en: ['Rise & Dine · double-sided to print', 'rise-and-dine-recto-verso-en.pdf'] },
  // V2 (2026-12-19) : DA du menu demi-pension en rouge, textes du chef inchangés ; source ~/menu-noel-turan/v2 (gen-v2.py, export-v2.js)
  // 2026-12-25 : Noël et Nouvel An sur une seule page, comme le menu demi-pension (adulte à gauche, enfant à droite, recto français / verso anglais) ;
  // source ~/menu-noel-turan/une-page (gen-fetes.py, export-fetes.js, vers-reception.sh). Anciens PDF V2 gardés dans menus/
  { id: 'noel-une-page', cat: 'restaurant', lot: 'noel', fr: ['Menu de Noël', 'menu-noel-une-page-turan.pdf'], en: ['Christmas menu', 'christmas-menu-one-page-turan.pdf'] },
  // Menu de Noël V1 retiré de la page le 2026-12-22 (PDF gardé) : seule la V2 reste
  // Noël enfant V2 : regroupé en page 2 du PDF « Menu de Noël V2 » (2026-12-19, fusion des PDF dans Réception+)
  // Menu de Noël enfant (V1) : regroupé en page 2 du PDF « Menu de Noël » (2026-12-19)
  { id: 'nouvel-an-une-page', cat: 'restaurant', lot: 'nouvel-an', fr: ['Menu du Nouvel An', 'menu-nouvel-an-une-page-turan.pdf'], en: ["New Year's Eve menu", 'new-year-menu-one-page-turan.pdf'] },
  // Menu du Nouvel An V1 retiré de la page le 2026-12-22 (PDF gardé) : seule la V2 reste
  // Nouvel An enfant V2 : regroupé en page 2 du PDF « Menu du Nouvel An V2 » (2026-12-19)
  // Menu du Nouvel An enfant (V1) : regroupé en page 2 du PDF « Menu du Nouvel An » (2026-12-19)
  // V2 (2026-12-19) : DA typographique du bar du village (Gilda Display, cuivre), sans illustration, textes inchangés ; source ~/menus-turan-carte/semaine-v2.html + semaine-v2.css
  // Menus Skibound (V1 et V2) retirés de la page le 2026-12-25 (PDF gardés : menu-semaine-turan.pdf, menu-semaine-turan-v2.pdf)
  // 2026-12-22 : menu adulte et menu enfant sur une seule page (A4 portrait, deux colonnes) au lieu du recto-verso ;
  // recto-verso français / anglais (le PDF anglais commence par l’anglais), source ~/menus-turan-carte/gen-une-page.py. Anciens PDF recto-verso gardés dans menus/ : menu-resto-turan.pdf, menu-resto-prix-turan.pdf (+ en)
  { id: 'demi-pension', cat: 'restaurant', lot: 'demi-pension', fr: ['Menu DP', 'menu-resto-une-page-turan.pdf'], en: ['Half-board menu', 'restaurant-menu-one-page-turan.pdf'] },
  { id: 'demi-pension-prix', cat: 'restaurant', lot: 'demi-pension', fr: ['Menu DP avec prix', 'menu-resto-prix-une-page-turan.pdf'], en: ['Half-board menu with prices', 'restaurant-menu-prices-one-page-turan.pdf'] },
  // Menu demi-pension enfant (2026-12-19, tâche de Juliette du 18/12) : même design que le menu demi-pension, source ~/menus-turan-carte (resto-enfant.html, resto-enfant-en.html)
  // Menu demi-pension enfant : déjà en page 2 des PDF « Menu demi-pension » et « avec prix » (export-pdf.js, verso) ; carte retirée le 2026-12-19
  // Version imprimée (28/11, commit 1ce6fa0), affichée à la demande le 2026-12-19
  // Menu demi-pension · version imprimée (28/11) retiré de la page le 2026-12-22 (PDF gardé) : seule la version une page reste
  // Cartes du bar dans un ordre fixe, choisi le 2026-12-19 : boissons V2 (montagne en couverture seule), boissons V1, carte du bar (bar + cocktails) ; l'autre boissons V2 est retirée le 2026-12-26 (PDF gardé dans menus/)
  // Variante (2026-12-25) : montagne sur la couverture seulement, pas sous « À partager » (même source, export-pdf.js)
  { id: 'boissons-v2-couverture', cat: 'bar', lot: 'cartes-bar', fr: ['Carte des boissons V2 · montagne en couverture seule', 'carte-boissons-v2-couverture-turan.pdf'], en: ['Drinks menu V2 · mountain on cover only', 'drinks-menu-v2-cover-turan.pdf'] },
  { id: 'boissons', cat: 'bar', lot: 'cartes-bar', fr: ['Carte des boissons V1', 'carte-boissons-turan.pdf'], en: ['Drinks menu V1', 'drinks-menu-turan.pdf'] },
  // « Carte du bar » (bar + cocktails) retirée de la page le 2026-12-25 (PDF gardés : carte-bar-cocktails-turan.pdf, bar-cocktails-menu-turan.pdf)
  // Carte du bar et carte des cocktails fusionnées en un seul PDF de 2 pages (2026-12-19) ; carte tapas retirée : son contenu est déjà au dos de la carte des boissons pliée
  // V2 (2026-12-19) : même contenu, logo Le bar du village 1800 (V11, celui de l'affiche Piano Bar) + code visuel du menu demi-pension ; source ~/menus-turan-carte/boissons-pliee-v2.html + boissons-v2.css
  // Logos Le bar du village : seul le · 4 (logo-bar-10) reste, les · 1, 2, 3 et 5 retirés le 2026-12-18 (PDF gardés dans menus/)
  // Versions 1, 3, 4, 5, 6, 7, 8 et 9 supprimées le 2026-12-16 (restent 2 et 10)
  // Copies avec les montagnes de l'option 2 dans l'arche intérieure (2026-12-16), source ~/menus-turan-carte/propositions/logo-bar/final (logo-montagnes.html, export.js) ; la copie de la version retenue (version 4) a été supprimée le 2026-12-16
  // Variante 10 (2026-12-16) : version 4 aux traits simplifiés (esprit 8 et 9), source ~/menus-turan-carte/propositions/logo-bar/final (logo-10.html)
  // 2026-12-19 : l'ancienne V11 passe en tête et s'appelle V2 (fichiers logo-bar-21 inchangés) ; la logo-bar-10 reste la V1
  { id: 'logo-bar-21', cat: 'bar', fr: ['Logo Le bar du village', 'logo-bar-21.pdf'], en: ['Le bar du village logo', 'logo-bar-21.pdf'] },
  // V3 (2026-12-19) : sans les arches, montagne du V2 prolongée et refermée en triangle (les deux sommets en haut) ; source logo-24.html
  // V3 retirée de la page le 2026-12-19 (PDF gardé, source logo-24.html)
  // logo-bar-10 (V1) retiré de la page le 2026-12-19 (PDF gardé) : seul reste le logo V2
  // V2 (2026-12-18) : copie de la V1 avec une seule arche autour de l'arche intérieure, source ~/menus-turan-carte/propositions/logo-bar/final (logo-12.html)
  // V2, V10 et V12 retirées de la page le 2026-12-19 (PDF gardés dans menus/)
  // V3 à V9 retirées de la page le 2026-12-18 (fichiers gardés : logo-13 à logo-19, bar-du-village-logo-v2 à v9)
  // V10 (2026-12-18) : la V9, nom à la largeur de l'arche ; source logo-20.html → bar-du-village-logo-v10.svg
  // V11 (2026-12-18) : arche extérieure ouverte, crête simplifiée qui ferme l'arche intérieure ; source logo-21.html → bar-du-village-logo-v11.svg
  // V13 (2026-12-19) : la V1 avec la crête de la V11 dans l'arche intérieure ; source logo-23.html → bar-du-village-logo-v13 ; retirée de la page le 2026-12-19 (PDF gardé dans menus/)
  // V12 (2026-12-18) : la V11 avec une crête alpine (sommets pointus) ; source logo-22.html → bar-du-village-logo-v12.svg
  // Affiche Piano Bar (2026-12-16) : proposition « signature » retenue, source ~/affiche-piano-bar-turan (affiche.html, export.js)
  // Déclinaisons Piano Bar (2026-12-16) : PDF d'impression CMJN FOGRA39 avec fond perdu et traits de coupe (impression.py), post et story Instagram (export-instagram.js)
  // 2026-12-19 : affiche écran, post et story Instagram retirés de la page (fichiers gardés) ; seule reste la version imprimeur, appelée « Affiche Piano Bar »
  { id: 'piano-bar-impression', cat: 'bar', fr: ['Affiche Piano Bar', 'affiche-piano-bar-impression.pdf'], en: ['Piano Bar poster', 'affiche-piano-bar-impression.pdf'] },
  // Panneaux du buffet (2026-12-12) : 5 pages A4, grande assiette, petite assiette, bol, verre, couverts (icône, nom anglais, flèche)
  // Panneaux vaisselle du buffet retirés de la page le 2026-12-19 (PDF gardé)
  // Panneau de caisse A5 (2026-12-17) : CB, Mastercard, Visa, paiement sans contact, refait d'après photo, source ~/affiche-paiement-cb (affiche.html, export.js)
  // Fiches accueil chambre (2026-12-18) : déplacées du menu du haut vers la rubrique Réception des Affiches
  // Fiche accueil chambre V1 retirée de la page le 2026-12-19 (page #/fiche-accueil gardée) ; la V2 s'appelle maintenant « Fiche chambre »
  { id: 'fiche-accueil-v2', cat: 'reception', page: '#/fiche-accueil-v2', fr: ['Fiche chambre', ''], en: ['Room sheet', ''] },
  // Affichette « Ascenseur en panne » (2026-12-20) : en anglais seulement (« Lift out of order », excuses), design des menus demi-pension, A4 coupée en deux (deux A5 paysage), source ~/affiche-ascenseur-panne (affiche.html, export.js)
  { id: 'ascenseur-panne', cat: 'reception', fr: ['Ascenseur en panne', 'ascenseur-en-panne-A4.pdf'], en: ['Lift out of order', 'ascenseur-en-panne-A4.pdf'] },
  // Carte de Noël de Lucien, le chef (2026-12-24) : cadeau location PS5 7 jours, « Welcome to Vice City, baby » ; deux variantes sur une A4 à couper au milieu, source ~/carte-noel-lucien (carte.html, export.js)
  // retirée des Affiches le 2026-12-24 (PDF gardé dans menus/) : { id: 'noel-lucien', cat: 'reception', fr: ['Carte de Noël · Lucien, PS5 (2 variantes)', 'carte-noel-lucien.pdf'], en: ['Christmas card · Lucien, PS5 (2 options, French only)', 'carte-noel-lucien.pdf'] },
  // Carte de bienvenue générique (2026-12-25) : « Monsieur et Madame X », deux cartes A5 identiques sur une A4 à couper au milieu, source ~/carte-bienvenue (carte.html, export.js)
  { id: 'bienvenue', cat: 'reception', fr: ['Carte de bienvenue', 'carte-bienvenue-turan.pdf'], en: ['Welcome card', 'welcome-card-turan.pdf'] },
  // Affichette « Coffre-fort » (2026-12-21) : notice des coffres des chambres refaite, texte d'origine à l'identique, A4 coupée en deux, source ~/affiche-coffre-fort
  { id: 'coffre-fort', cat: 'reception', fr: ['Coffre-fort', 'coffre-fort-A4.pdf'], en: ['Safe', 'coffre-fort-A4.pdf'] },
  // Papiers « Casier à skis » (2026-12-31) : dix papiers à découper par A4, une feuille par langue, textes simplifiés, casier libéré à 10 h le jour du départ, source ~/affiche-casier-ski (affiche.html, export.js)
  { id: 'casier-ski', cat: 'reception', fr: ['Casier à skis', 'casier-ski-A4.pdf'], en: ['Ski locker', 'ski-locker-A4.pdf'] },
  // Panneau paiement par carte retiré de la page le 2026-12-19 (PDF gardé)
  // Carte des soins et tarifs (2026-12-18) : A4 paysage refaite d'après photo IMG_8313, spa à 90 € pour les clients externes, source ~/carte-soins-spa (affiche.html, export.js)
  { id: 'carte-soins-spa', cat: 'spa', fr: ['Carte des soins et tarifs', 'carte-soins-spa-turan.pdf'], en: ['Treatments and prices', 'spa-treatments-turan.pdf'] },
  { id: 'regles-spa', cat: 'spa', fr: ['Règles de l’espace bien-être', 'regles-spa-turan.pdf'], en: ['Wellness area rules', 'regles-spa-turan.pdf'] },
];
// Lots : les affiches qui parlent de la même chose tiennent dans un seul encart (aperçu en mosaïque) ;
// un clic sur l'encart affiche toutes ses affiches, chacune avec son lien vers le PDF (2026-12-16)
const LOTS = {
  'rise-and-dine': ['Rise & Dine', 'Rise & Dine'],
  noel: ['Menus de Noël', 'Christmas menus'],
  'nouvel-an': ['Menus du Nouvel An', "New Year's Eve menus"],
  'demi-pension': ['Menus DP', 'Half-board menus'],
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

// Ordre des affiches (2026-12-19) : dans chaque rubrique, les plus récentes ou modifiées le plus récemment en tête.
// menus/dates.json = date de modification de chaque fichier (calculé par scripts/serve.py en local, écrit par publier.sh en ligne)
let DATES = {};
try { DATES = await (await fetch(`menus/dates.json${v || `?t=${Date.now()}`}`, { cache: 'no-store' })).json(); } catch { DATES = {}; }
const dateAffiche = (m) => m.page
  ? Math.max(DATES['js/accueil.js'] || 0, DATES['data/accueil.json'] || 0)
  : Math.max(...['fr', 'en'].flatMap((l) => [DATES[m[l][1]] || 0, DATES[`${m.id}-${l}.jpg`] || 0]));
// Lots à ordre fixe (2026-12-19) : l'ordre de MENUS est gardé, pas de tri par date à l'intérieur
const ORDRE_FIXE = ['cartes-bar', 'logos-bar'];
const recentes = (liste) => ORDRE_FIXE.includes(liste[0]?.lot) ? liste : liste.map((m, i) => [m, i]).sort((a, b) => dateAffiche(b[0]) - dateAffiche(a[0]) || a[1] - b[1]).map(([m]) => m);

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
const EN_TETE = { restaurant: ['demi-pension', 'noel-v2', 'nouvel-an-v2'] };
const cards = (cat) => {
  const vus = new Set();
  // une unité = une affiche seule ou un lot ; un lot prend la date de son affiche la plus récente
  const unites = [];
  MENUS.filter((m) => m.cat === cat).forEach((m) => {
    // Affiches dissociées (2026-12-18) : chaque affiche seule, sauf les lots Piano Bar et Menu demi-pension
    if (!m.lot || !LOTS_GARDES.includes(m.lot)) return unites.push({ cle: m.id, date: dateAffiche(m), html: () => carte(m) });
    if (vus.has(m.lot)) return;
    vus.add(m.lot);
    const membres = MENUS.filter((x) => x.lot === m.lot);   // ordre d'origine : l'aperçu choisi par COUVERTURE ne change pas
    unites.push({ cle: m.lot, date: Math.max(...membres.map(dateAffiche)), html: () => carteLot(m.lot, membres) });
  });
  // Têtes de rubrique fixes (2026-12-19) : Restaurant = demi-pension, Noël V2, Nouvel An V2 ; le reste par date
  const tete = (u) => { const k = (EN_TETE[cat] || []).indexOf(u.cle); return k < 0 ? 99 : k; };
  return unites.map((u, i) => [u, i]).sort((a, b) => tete(a[0]) - tete(b[0]) || b[0].date - a[0].date || a[1] - b[1]).map(([u]) => u.html()).join('');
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
      <div class="mn-grid">${recentes(MENUS.filter((m) => m.lot === lotOuvert)).map(carte).join('')}</div>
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
