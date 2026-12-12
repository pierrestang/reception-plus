// Briques partagées par l'accueil et les pages : une info = un composant = un seul rendu
import { esc, icon, badge, phone, today, parseDay, daysBetween } from './util.js?v=20261212155209';

// Toutes les adresses sont aux Deux Alpes : inutile de le répéter
export const shortAddr = (a) => String(a || '').replace(/,?\s*38860 Les Deux Alpes$/i, '');

export const catMap = (categories) => Object.fromEntries(categories.map((c) => [c.id, c]));
export const placesOf = (places, id) => places.filter((p) => p.categorie === id || (p.aussi || []).includes(id));

/** Bandeau éditorial : libellé à gauche, contenu à droite. */
export const band = (label, body, { more, id } = {}) => `
  <section class="band"${id ? ` id="${esc(id)}"` : ''}>
    <h2 class="band__label">${esc(label)}${more ? `<a class="band__more" href="${more[0]}">${esc(more[1])} ${icon('arrow', 'ico--sm')}</a>` : ''}</h2>
    <div class="band__body">${body}</div>
  </section>`;

export const bullets = (items) => `<ul class="bullets">${items.map((it) => typeof it === 'string'
  ? `<li>${esc(it)}</li>`
  : `<li>${it.lien ? `<a class="bullets__lien" href="${esc(it.lien)}">${esc(it.texte)} →</a>` : esc(it.texte)} ${it.a_verifier ? badge() : ''}</li>`).join('')}</ul>`;   // lien : l'élément renvoie vers une page ou une procédure

/** Numéros d'urgence (accueil et page Urgences). Un clic copie le numéro. */
export const numbersRow = (urgences) => `<div class="numbers">${urgences.map((u) => `
  <button class="number ${u.numero.length > 9 ? 'number--small' : ''}" data-copy="${esc(u.numero)}" title="Copier le numéro">
    <span class="number__value">${esc(u.numero)}</span>
    <span class="number__label">${esc(u.label)} ${u.a_verifier ? badge(u.note) : ''}</span>
  </button>`).join('')}</div>`;

// ---------- Événements ----------
export function bounds(e) {
  // « Jusqu'au 4 décembre » : déjà en cours ; « tri » classe seulement ceux sans date précise
  const start = e.debut ? parseDay(e.debut) : e.tri ? parseDay(e.tri) : e.fin ? new Date(0) : null;
  const end = parseDay(e.fin || e.tri || e.debut);
  return { start, end };
}

// Carte d'événement, mise en page reprise de Radar (~/Radar, cartes « Prochain ») :
// encart de la couleur de l'événement, date en petit, titre en serif, description sur 2 lignes, compte à rebours à droite
function countdown(e) {
  const t = today();
  const { start, end } = bounds(e);
  if (end < t) return '';
  if (start <= t) return '<div class="ecard__count"><span class="ecard__now">En cours</span></div>';
  if (!e.debut) return '';
  const d = daysBetween(t, start);
  return `<div class="ecard__count"><b>${d}</b><span>${d > 1 ? 'jours' : 'jour'}</span></div>`;
}

export function eventRow(e) {
  const past = bounds(e).end < today();
  return `
  <article class="ecard ${past ? 'is-past' : ''}" id="evt-${esc(e.id)}" style="--card:${esc(e.couleur || '#0278B6')}">
    <p class="ecard__date">${esc(e.date_label)}${e.a_verifier ? ' ' + badge(e.a_verifier_note) : ''}</p>
    <h3 class="ecard__title">${esc(e.titre)}</h3>
    ${e.description ? `<p class="ecard__desc">${esc(e.description)}</p>` : ''}
    ${e.conseil ? `<p class="ecard__tip">${esc(e.conseil)}</p>` : ''}
    ${countdown(e)}
  </article>`;
}

// ---------- Fiche d'un lieu ----------
// Champs affichés, dans l'ordre. Une catégorie peut en choisir moins (champ « fiche » de categories.json).
const FICHE = ['description', 'adresse', 'telephone', 'horaires', 'prix', 'conseil'];

export function placeCard(p, cats, pageId, { onMapPage = false } = {}) {
  // catégorie retirée du site (ex. « restaurants ») : on prend celle de la page, sinon une fiche complète
  const c = cats[p.categorie] || cats[pageId] || { libelle: '', couleur: 'var(--muted)' };
  const fiche = c.fiche || FICHE;
  const show = (f) => fiche.includes(f) && p[f];
  const note = p.a_verifier_note || '';
  const fieldBadge = (re) => (p.a_verifier && re.test(note) ? ' ' + badge(note) : '');
  const metaOf = {
    adresse: () => `<span>${icon('pin', 'ico--sm')}${esc(shortAddr(p.adresse))}</span>`,
    telephone: () => `<span>${icon('phone', 'ico--sm')}${phone(p.telephone)}${fieldBadge(/t[ée]l/)}</span>`,
    horaires: () => `<span>${icon('clock', 'ico--sm')}${esc(p.horaires)}${fieldBadge(/horaire/)}</span>`,
    prix: () => `<span>${icon('tag', 'ico--sm')}${esc(p.prix)}</span>`,
  };
  const meta = fiche.filter((f) => metaOf[f] && p[f]).map((f) => metaOf[f]());
  const nameBadge = p.a_verifier && !/t[ée]l|horaire/.test(note) ? badge(note) : '';
  const dot = p.lat == null ? 'is-off' : p.geo === 'nom' ? 'is-approx' : '';
  const dotTitle = p.lat == null ? 'Pas encore sur la carte' : p.geo === 'nom' ? 'Position à confirmer' : 'Sur la carte';

  return `
  <article class="place ${p.lat != null ? 'has-geo' : ''}" id="lieu-${esc(p.id)}" data-id="${esc(p.id)}" tabindex="0" style="--c:${c.couleur}">
    <header class="place__head">
      <span class="place__dot ${dot}" title="${dotTitle}"></span>
      <h3 class="place__name">${esc(p.nom)} ${nameBadge}</h3>
      ${onMapPage ? `<span class="place__cat">${esc(c.court || c.libelle)}</span>`
        : pageId && p.categorie !== pageId ? `<span class="place__cat">${esc(c.libelle)}</span>` : ''}
    </header>
    ${show('description') ? `<p class="place__desc">${esc(p.description)}</p>` : ''}
    ${meta.length ? `<p class="place__meta ${c.fiche ? 'place__meta--list' : ''}">${meta.join('')}</p>` : ''}
    ${p.remise && p.remise.length ? `<p class="place__remise">${p.remise.map((r) => `<span class="remise__pill"><b>${esc(r.taux)}</b>${esc(r.quand)}</span>`).join('')}</p>` : ''}
    ${show('conseil') ? `<p class="place__tip">${esc(p.conseil)}</p>` : ''}
  </article>`;
}

/** Liste de lieux d'une catégorie (sans carte : un clic ouvre la page Carte). */
export const placesList = (list, cats, pageId) =>
  `<div class="places places--grid">${list.map((p) => placeCard(p, cats, pageId)).join('')}</div>`;
