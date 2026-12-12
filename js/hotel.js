// Page « Plan de l'hôtel » : les niveaux du Turan (d'après le plan d'intervention) et, sur chaque chambre,
// ce qu'il faut savoir au comptoir : terrasse, salle de bain PMR, deux salles de bain, lit bébé…
// Données : data/hotel.json (positions en % du cadre de chaque niveau).
import { esc } from './util.js?v=20261212155209';
import { tachesChambre, historiqueChambre, elementsDe, titrePropre } from './shifts.js?v=20261212155209';

const ui = { chambre: null, histo: false };   // les 3 étages (data/hotel.json) sont affichés côte à côte : 1er, 2e, 3e

// Petites étiquettes posées sur la chambre
function badges(c) {
  const b = [];
  if (c.sdb === 'PMR') b.push('<span class="hp-b hp-b--pmr">PMR</span>');
  if (/bébé/i.test(note(c))) b.push('<span class="hp-b">Bébé</span>');
  return b.join('');
}
// Salle de bain particulière (PMR, deux salles de bain) : écrite en tête de la remarque
// Description d'une chambre : terrasse, salle de bain PMR, deux salles de bain (en gras), puis la remarque de data/hotel.json
const atouts = (c) => [c.terrasse === true && 'Terrasse', c.sdb === 'PMR' && 'Salle de bain PMR', c.sdb === '2 SDB' && 'Deux salles de bain'].filter(Boolean);
// Remarque d'une chambre : uniquement celle de data/hotel.json (pas modifiable depuis le site)
const note = (c) => c.note || '';

// Plan redessiné à angles droits d'après le plan d'intervention : chaque pièce est un rectangle
// (en % du cadre du niveau), avec un petit écart régulier entre les pièces
// Une réparation à traiter ou en cours sur la chambre : la case de la chambre passe en rouge
const aIntervention = (n) => tachesChambre(n).some((t) => t.cat === 'technique');
// Escalier : une petite icône de marches à la place du mot
const ICO_ESCALIER = '<svg class="hp-ico" viewBox="0 0 24 24" role="img" aria-label="Escalier"><path d="M3 20h5v-5h5v-5h5V5h3"/></svg>';
function planHTML(nv) {
  const at = (r) => `left:calc(${r[0]}% + 2px);top:calc(${r[1]}% + 2px);width:calc(${r[2]}% - 4px);height:calc(${r[3]}% - 4px)`;
  // pièce haute et étroite (Lingerie, Skis) : nom écrit à la verticale
  const zones = nv.zones.map((z) => `<div class="hp-z hp-z--${z.type}${z.r[2] < 8 && z.r[3] / nv.ratio > z.r[2] * 2.5 ? ' is-vertical' : ''}" style="${at(z.r)}" ${z.nom ? `title="${esc(z.nom)}"` : ''}>${z.nom === 'Escalier' ? ICO_ESCALIER : z.nom ? `<span>${esc(z.nom)}</span>` : ''}</div>`).join('');
  const ch = nv.chambres.map((c) => c.r.map((r) => `
    <button type="button" class="hp-ch ${c.terrasse ? 'is-terrasse' : ''} ${ui.chambre === c.n ? 'is-sel' : ''} ${aIntervention(c.n) ? 'is-interv' : ''}"
      style="${at(r)}" data-chambre="${esc(c.n)}" title="Chambre ${esc(c.n)}">
      ${compteHTML(c.n)}${pointsHTML(c.n)}<span class="hp-n">${esc(c.n)}</span>${badges(c) ? `<span class="hp-bs">${badges(c)}</span>` : ''}
    </button>`).join('')).join('');
  return `<div class="hp-cadre" style="--ratio:${nv.ratio}">${zones}${terrassesHTML(nv, at)}${ch}</div>`;
}

// Terrasse posée contre la chambre : côté sud (en bas) pour les x01, x03, x05,
// côté gauche pour les autres (x11, x15, x18, 311, 312). « terrasse_cote » dans data/hotel.json peut l'imposer.
// En bas : un peu plus étroite que la chambre ; à gauche : sur le bas de la chambre (pas de chevauchement au coin).
const coteTerrasse = (c) => c.terrasse_cote || ([1, 3, 5].includes(Number(c.n) % 100) ? 'bas' : 'gauche');
function terrassesHTML(nv, at) {
  const T = 8;   // profondeur, en % de la hauteur du cadre
  return nv.chambres.filter((c) => c.terrasse === true).map((c) => {
    const [x, y, w, h] = c.r[0], cote = coteTerrasse(c), tw = T / nv.ratio;
    // de côté : toute la hauteur de la chambre, sauf si une terrasse sud occupe déjà le coin au-dessus (111 sous 101)
    const coin = cote === 'gauche' && nv.chambres.some((o) => o.terrasse === true && coteTerrasse(o) === 'bas'
      && Math.abs(o.r[0][1] + o.r[0][3] - y) < 0.5 && o.r[0][0] < x && o.r[0][0] + o.r[0][2] > x - tw);
    const r = cote === 'bas' ? [x, y + h, w, T] : coin ? [x - tw, y + T, tw, h - T] : [x - tw, y, tw, h];
    // même style que les autres pièces du plan (comme Lingerie), marquée d'un « T » (voir la légende)
    return `<button type="button" class="hp-z hp-z--service hp-terr ${cote === 'gauche' ? 'is-vertical' : ''}" style="${at(r)}" data-chambre="${esc(c.n)}" title="Terrasse de la chambre ${esc(c.n)}" aria-label="Terrasse de la chambre ${esc(c.n)}"><span>T</span></button>`;
  }).join('');
}

// En haut à gauche : nombre de remontées techniques traitées sur la chambre (rien tant qu'aucune n'est traitée)
function compteHTML(n) {
  const k = historiqueChambre(n).filter((x) => x.traite).length;
  return k ? `<span class="hp-compte" title="${k} réparation${k > 1 ? 's' : ''} traitée${k > 1 ? 's' : ''}">${k}</span>` : '';
}
// Tâches en attente (Shifts) sur la chambre : point rouge = technique, point bleu = ménage
function pointsHTML(n) {
  // pastille rouge = nombre d'interventions (Pannes à traiter ou en cours) ; point bleu = tâche ménage
  const t = tachesChambre(n);
  const k = t.filter((x) => x.cat === 'technique').length;
  const menage = t.some((x) => x.cat === 'menage');
  if (!k && !menage) return '';
  return `<span class="hp-points">${k ? `<i class="hp-point hp-point--technique" title="${k} intervention${k > 1 ? 's' : ''} à faire">${k}</i>` : ''}${menage ? '<i class="hp-point hp-point--menage" title="Tâche ménage"></i>' : ''}</span>`;
}
const jj = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
// Fiche d'une chambre : les remontées techniques encore ouvertes (en attente, en cours) ; le bouton « Voir l'historique »
// déplie la liste de tout ce qui s'est passé sur la chambre (traitées comprises), de la plus récente à la plus ancienne
const STATUTS = { attente: ['À traiter', ''], cours: ['En cours (message envoyé à Waly)', 'is-cours'], traite: ['Traité', 'is-done'] };   // mêmes mots que la page Réparation
const statutDe = (x) => (x.traite ? 'traite' : x.enCours ? 'cours' : 'attente');
function remonteeHTML(x) {
  // une ligne = le titre et la description ; un clic ouvre l'info complète dans Shifts (journal, réponses…)
  const st = statutDe(x);
  return `
    <li class="${st === 'traite' ? 'is-done' : ''}">
      ${st === 'traite' ? '' : `<span class="sh-statut hp-histo__statut ${STATUTS[st][1]}">${STATUTS[st][0]}</span>`}
      <a class="hp-histo__lien" href="#/reparation/${encodeURIComponent(x.id)}" title="Voir l'info">
        ${titrePropre(x) ? `<p><b>${esc(titrePropre(x))}</b></p>` : ''}
        ${elementsDe(x).map((e) => `<p class="hp-taches__desc"><b>${esc(e.element || 'À réparer')}</b>${e.detail ? ` · ${esc(e.detail)}` : ''}</p>`).join('')}
        ${(x.titre || elementsDe(x).length) && x.texte ? `<p class="hp-taches__desc">${esc(x.texte).replace(/\n/g, '<br>')}</p>` : ''}
      </a>
      ${st === 'traite' ? '<span class="sh-statut hp-histo__statut is-done hp-histo__fait">Traité</span>' : ''}
    </li>`;
}
function historiqueHTML(n) {
  const h = historiqueChambre(n);
  const faites = h.filter((x) => x.traite);
  if (ui.histo && faites.length) return `<ul class="hp-histo">${faites.map(remonteeHTML).join('')}</ul>`;
  const ouvertes = h.filter((x) => !x.traite);
  return ouvertes.length
    ? `<p class="hp-histo__titre">Réparations à traiter ou en cours (${ouvertes.length})</p><ul class="hp-histo">${ouvertes.map(remonteeHTML).join('')}</ul>`
    : '';
}
// En haut à droite de la fiche : « Historique » (remontées techniques traitées) et leur nombre (pastille bleue)
function boutonHistoHTML(n) {
  const k = historiqueChambre(n).filter((x) => x.traite).length;   // l'historique = les remontées traitées
  if (!k) return '';
  return `<button type="button" class="hp-histo__bouton ${ui.histo ? 'is-on' : ''}" data-hp-histo aria-pressed="${ui.histo}">Historique <span class="hp-histo__nb">${k}</span></button>`;
}

function ficheHTML(hotel) {
  const c = hotel.niveaux.flatMap((n) => n.chambres).find((x) => x.n === ui.chambre);
  if (!c) return '';
  // pas de description (ni terrasse, ni salle de bain particulière, ni remarque) : la ligne n'apparaît pas
  const desc = [...atouts(c), ...(note(c) ? [esc(note(c))] : [])].join(' / ');
  return `
    <div class="hp-fiche">
      <div class="hp-fiche__tete"><p class="hp-fiche__n">Chambre ${esc(c.n)}</p>${boutonHistoHTML(c.n)}</div>
      ${desc ? `<dl><dt>Description</dt><dd>${desc}</dd></dl>` : ''}
      ${historiqueHTML(c.n) ? `<div class="hp-taches">${historiqueHTML(c.n)}</div>` : ''}
    </div>`;
}

// Colonnes proportionnelles au rapport largeur/hauteur de chaque étage : les 3 plans ont la même hauteur,
// donc la même échelle (une chambre a la même taille d'un étage à l'autre)
function corpsHTML(hotel) {
  // de gauche à droite : 1er, 2e, 3e étage (data/hotel.json les range du 3e au 1er)
  const etages = [...hotel.niveaux].sort((a, b) => Number(a.id) - Number(b.id));
  const avecChambres = hotel.niveaux.some((n) => n.chambres.length);
  return `
    <div class="hp-plan">
      <div class="hp-etages" style="--cols:${etages.map((nv) => `minmax(0, ${nv.ratio}fr)`).join(' ')}">${etages.map((nv) => `
        <section class="hp-etage"><h3 class="hp-etage__titre">${esc(nv.nom)}</h3>${planHTML(nv)}</section>`).join('')}
      </div>
      ${avecChambres ? `<ul class="hp-legende">
        <li><span class="hp-ech is-interv"></span>Réparation à faire</li>
        <li><span class="hp-compte hp-compte--legende">1</span>Historique</li>
        <li><span class="hp-terr-legende">T</span>Terrasse</li>
      </ul>` : ''}
      ${ui.chambre ? `<aside class="hp-cote">${ficheHTML(hotel)}</aside>` : ''}
    </div>`;
}


export function renderHotelPage(hotel) {
  if (!hotel) return '<div class="view"><header class="pagehead"><h1>Plan de l\'hôtel</h1></header><p>Données introuvables (data/hotel.json).</p></div>';
  return `
  <div class="view hp">
    <header class="pagehead"><h1>Plan de l'hôtel</h1></header>
    <div id="hp-corps">${corpsHTML(hotel)}</div>
  </div>`;
}

/** Branche les clics (une seule fois, sur <main>). */
export function bindHotel(main, getHotel) {
  main.addEventListener('click', (e) => {
    const box = main.querySelector('#hp-corps');
    if (!box) return;
    if (e.target.closest('[data-hp-histo]')) { ui.histo = !ui.histo; box.innerHTML = corpsHTML(getHotel()); return; }
    const el = e.target.closest('[data-chambre]');
    if (!el) return;
    ui.chambre = ui.chambre === el.dataset.chambre ? null : el.dataset.chambre;
    ui.histo = false;
    box.innerHTML = corpsHTML(getHotel());
  });
}

/** Plan de l'hôtel dans la page Réparation (mêmes clics que la page Plan de l'hôtel : bindHotel). */
export function planHotelHTML(hotel) {
  return hotel ? `<section class="rp-plan" aria-labelledby="rp-plan-titre">
      <h2 class="rp-plan-titre" id="rp-plan-titre">Plan de l'hôtel</h2>
      <div class="hp" id="hp-corps">${corpsHTML(hotel)}</div>
    </section>` : '';
}

/** Remarques modifiées sur un autre poste : on redessine le plan de l'hôtel (sauf pendant une saisie). */
export function refreshHotel(main, hotel) {
  const box = main.querySelector('#hp-corps');
  if (box) box.innerHTML = corpsHTML(hotel);
}

/** #/hotel/<chambre> : ouvre le bon niveau sur cette chambre (ex. depuis la recherche). */
export function focusChambre(hotel, n) {
  if (hotel?.niveaux.some((x) => x.chambres.some((c) => c.n === n))) ui.chambre = n;
}
