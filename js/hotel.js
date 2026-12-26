// Page « Plan de l'hôtel » : les niveaux du Turan (d'après le plan d'intervention) et, sur chaque chambre,
// ce qu'il faut savoir au comptoir : terrasse, salle de bain PMR, deux salles de bain, lit bébé…
// Données : data/hotel.json (positions en % du cadre de chaque niveau).
import { esc } from './util.js?v=20261226142846';
import { tachesChambre, historiqueChambre, elementsDe, titrePropre } from './shifts.js?v=20261226142846';
import { configurer3D } from './hotel3d.js?v=20261226142846';

// Catégories de chambres sur Thaïs (2026-12-25) : champ `categorie` de data/hotel.json, mêmes couleurs que la procédure « Thaïs vs Booking »
const CATS_THAIS = [['bleu', 'Chambre évolutive 4 personnes bunk'], ['vert', 'Chambre évolutive vue montagne 4 personnes'], ['orange', 'Chambre évolutive vue glacier + balcon'], ['violet', 'Chambre évolutive vue glacier + balcon / PMR']];
const catThais = (c) => CATS_THAIS.find(([k]) => k === c.categorie)?.[1] || '';

const ui = { chambre: null, histo: false, mode3d: false, niveau: null };   // mode3d : plan des Réparations ; niveau : null = l'hôtel en 3D   // les 3 étages (data/hotel.json) sont affichés côte à côte : 1er, 2e, 3e

// Petites étiquettes posées sur la chambre
function badges(c) {
  const b = [];
  // plan des Réparations : pas de mention PMR, la couleur violette et la légende le disent déjà (2026-12-25)
  if (c.sdb === 'PMR' && !ui.mode3d) b.push('<span class="hp-b hp-b--pmr">PMR</span>');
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
function planHTML(nv, troisD = false) {
  // vue 3D : 6 px de vide autour de chaque pièce (les cubes ne se touchent pas) ; plan à plat : 2 px
  const g = troisD ? 6 : 2;
  const at = (r) => `left:calc(${r[0]}% + ${g}px);top:calc(${r[1]}% + ${g}px);width:calc(${r[2]}% - ${2 * g}px);height:calc(${r[3]}% - ${2 * g}px)`;
  // pièce haute et étroite (Lingerie, Skis) : nom écrit à la verticale
  const zones = nv.zones.map((z) => `<div class="hp-z hp-z--${z.type}${z.r[2] < 8 && z.r[3] / nv.ratio > z.r[2] * 2.5 ? ' is-vertical' : ''}" style="${at(z.r)}" ${z.nom ? `title="${esc(z.nom)}"` : ''}>${z.nom === 'Escalier' ? ICO_ESCALIER : z.nom ? `<span>${esc(z.nom)}</span>` : ''}</div>`).join('');
  const ch = nv.chambres.map((c) => c.r.map((r) => `
    <button type="button" class="hp-ch ${c.terrasse ? 'is-terrasse' : ''} ${ui.chambre === c.n ? 'is-sel' : ''} ${aIntervention(c.n) ? 'is-interv' : ''} ${c.categorie ? `hp-cat--${esc(c.categorie)}` : ''}"
      style="${at(r)}" data-chambre="${esc(c.n)}" title="Chambre ${esc(c.n)}${catThais(c) ? ` · ${esc(catThais(c))}` : ''}">
      ${compteHTML(c.n)}${pointsHTML(c.n)}<span class="hp-n">${esc(c.n)}</span>${badges(c) ? `<span class="hp-bs">${badges(c)}</span>` : ''}
    </button>`).join('')).join('');
  return `<div class="hp-cadre" style="--ratio:${nv.ratio}">${zones}${terrassesHTML(nv, at, troisD)}${ch}</div>`;
}

// Terrasse posée contre la chambre : côté sud (en bas) pour les x01, x03, x05,
// côté gauche pour les autres (x11, x15, x18, 311, 312). « terrasse_cote » dans data/hotel.json peut l'imposer.
// En bas : un peu plus étroite que la chambre ; à gauche : sur le bas de la chambre (pas de chevauchement au coin).
const coteTerrasse = (c) => c.terrasse_cote || ([1, 3, 5].includes(Number(c.n) % 100) ? 'bas' : 'gauche');
// vue 3D : la terrasse colle au mur de la chambre (qui a 6 px de vide autour d'elle)
const terr3D = (r, cote) => (cote === 'bas'
  ? `left:${r[0]}%;top:calc(${r[1]}% - 6px);width:${r[2]}%;height:${r[3]}%`
  : `left:calc(${r[0]}% + 6px);top:${r[1]}%;width:${r[2]}%;height:${r[3]}%`);
// troisD (vue 3D des Réparations) : la terrasse fait environ 2/3 du mur de la chambre, centrée
function terrassesHTML(nv, at, troisD = false) {
  const T = 8;   // profondeur, en % de la hauteur du cadre
  return nv.chambres.filter((c) => c.terrasse === true).map((c) => {
    const [x, y, w, h] = c.r[0], cote = coteTerrasse(c), tw = T / nv.ratio;
    // Deux terrasses qui se rejoignent dans l'angle (101 + 111, sous la lingerie) : chacune garde toute sa longueur
    // et l'angle commun est partagé en diagonale, depuis le coin de la lingerie (même dimension pour les deux)
    const coin = cote === 'gauche' && nv.chambres.some((o) => o.terrasse === true && coteTerrasse(o) === 'bas'
      && Math.abs(o.r[0][1] + o.r[0][3] - y) < 0.5 && o.r[0][0] < x && o.r[0][0] + o.r[0][2] > x - tw);
    const coinBas = cote === 'bas' && nv.chambres.some((o) => o.terrasse === true && coteTerrasse(o) === 'gauche'
      && Math.abs(o.r[0][1] - (y + h)) < 0.5 && o.r[0][0] - T / nv.ratio > x && o.r[0][0] - T / nv.ratio < x + w && Math.abs(o.r[0][0] - (x + w)) < 0.5);
    const r = troisD ? (cote === 'bas' ? [x + w / 6, y + h, w * 2 / 3, T] : [x - tw, y + h / 6, tw, h * 2 / 3])
      : cote === 'bas' ? [x, y + h, w, T] : [x - tw, y, tw, h];
    const g = 2.5;   // demi-jour le long de la diagonale, en px
    const clip = troisD ? '' : coinBas ? `clip-path:polygon(0 0,calc(100% - ${g}px) 0,calc(100% - ${(tw / w * 100).toFixed(3)}% - ${g}px) 100%,0 100%);`
      : coin ? `clip-path:polygon(100% ${g}px,100% 100%,0 100%,0 calc(${(T / h * 100).toFixed(3)}% + ${g}px));` : '';
    return `<button type="button" class="hp-z hp-z--service hp-terr ${cote === 'gauche' ? 'is-vertical' : ''}${coin || coinBas ? ' is-coin' : ''}" style="${troisD ? terr3D(r, cote) : `${at(r)};${clip}`}" data-chambre="${esc(c.n)}" title="Terrasse de la chambre ${esc(c.n)}" aria-label="Terrasse de la chambre ${esc(c.n)}"><span>T</span></button>`;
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
const STATUTS = { attente: ['À traiter', ''], cours: ['En cours', 'is-cours'], traite: ['Traité', 'is-done'] };   // mêmes mots que la page Réparation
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
      ${catThais(c) ? `<p class="hp-fiche__cat"><span class="prn-nom prn-nom--${esc(c.categorie)}">${esc(catThais(c))}</span></p>` : ''}
      ${desc ? `<dl><dt>Description</dt><dd>${desc}</dd></dl>` : ''}
      ${historiqueHTML(c.n) ? `<div class="hp-taches">${historiqueHTML(c.n)}</div>` : ''}
    </div>`;
}

// Colonnes proportionnelles au rapport largeur/hauteur de chaque étage : les 3 plans ont la même hauteur,
// donc la même échelle (une chambre a la même taille d'un étage à l'autre)
function corpsHTML(hotel) {
  if (ui.mode3d) return corps3DHTML(hotel);
  // de gauche à droite : 1er, 2e, 3e étage (data/hotel.json les range du 3e au 1er)
  const etages = [...hotel.niveaux].sort((a, b) => Number(a.id) - Number(b.id));
  const avecChambres = hotel.niveaux.some((n) => n.chambres.length);
  return `
    <div class="hp-plan">
      <div class="hp-etages" style="--cols:${etages.map((nv) => `minmax(0, ${nv.ratio}fr)`).join(' ')}">${etages.map((nv) => `
        <section class="hp-etage" style="--part:${(nv.ratio / Math.max(...etages.map((e) => e.ratio))).toFixed(4)}"><h3 class="hp-etage__titre">${esc(nv.nom)}</h3>${planHTML(nv)}</section>`).join('')}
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
  ui.mode3d = false;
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
    const niv = e.target.closest('[data-hp-niveau]');
    if (niv) { ui.niveau = niv.dataset.hpNiveau === '' ? null : niv.dataset.hpNiveau; ui.chambre = null; ui.histo = false; box.innerHTML = corpsHTML(getHotel()); return; }
    const el = e.target.closest('[data-chambre]');
    if (!el) return;
    ui.chambre = ui.chambre === el.dataset.chambre ? null : el.dataset.chambre;
    ui.histo = false;
    box.innerHTML = corpsHTML(getHotel());
  });
}

// ---------- Réparations (2026-12-18) : l'hôtel en 3D, niveau par niveau ----------
// 5 niveaux empilés en perspective (-1, rez-de-chaussée, 1er, 2e, 3e), aux couleurs des colonnes ;
// le -1 et le rez-de-chaussée n'ont pas encore de plan. Un clic sur un niveau (ou sur sa pilule) l'affiche à plat,
// avec ses chambres cliquables et la fiche ; « Vue 3D » revient à l'hôtel entier.
const NIVEAUX_3D = [
  { id: '3', nom: '3e étage', court: '3e', fond: '#F3E6CC' },
  { id: '2', nom: '2e étage', court: '2e', fond: '#E2DAF6' },
  { id: '1', nom: '1er étage', court: '1er', fond: '#D3EBD9' },
  { id: '0', nom: 'Rez-de-chaussée', court: 'RDC', fond: '#D6E4F7' },
  { id: '-1', nom: '-1', court: '-1', fond: '#F6DCE4' },
];
// Modèle de la maquette 3D : les 5 niveaux (du -1 au 3e), chaque pièce avec son rectangle (en % du cadre)
let dernierHotel = null;
function modele3D(hotel) {
  const bas = [...NIVEAUX_3D].reverse();
  return { niveaux: bas.map((x) => {
    const nv = hotel?.niveaux.find((n) => String(n.id) === x.id);
    if (!nv) return { id: x.id, nom: x.nom, fond: x.fond, ratio: 1, pieces: [] };
    const pieces = [
      ...nv.zones.map((z) => ({ kind: z.nom === 'Escalier' ? 'escalier' : /terrasse/i.test(z.nom || '') || z.type === 'terrasse' ? 'terrasse' : z.type === 'couloir' ? 'couloir' : 'service', nom: z.nom || '', cote: 'zone', r: z.r })),
      ...nv.chambres.flatMap((c) => c.r.map((r) => ({ kind: 'chambre', n: c.n, r, interv: aIntervention(c.n) }))),
      // terrasses : environ 2/3 du mur de la chambre, centrées, collées au mur
      ...nv.chambres.filter((c) => c.terrasse === true).map((c) => {
        const [xx, y, w, h] = c.r[0], cote = coteTerrasse(c), T = 8, tw = T / nv.ratio;
        return { kind: 'terrasse', n: c.n, cote, r: cote === 'bas' ? [xx + w / 6, y + h, w * 2 / 3, T] : [xx - tw, y + h / 6, tw, h * 2 / 3] };
      }),
    ];
    return { id: x.id, nom: x.nom, fond: x.fond, ratio: nv.ratio, pieces };
  }) };
}
configurer3D({
  modele: () => modele3D(dernierHotel),
  // clic sur une chambre : son niveau à plat, la fiche ouverte ; clic ailleurs sur un niveau : ce niveau à plat
  onChambre: (n) => { focusChambre(dernierHotel, n); ui.histo = false; redessiner(); },
  onNiveau: (id) => { ui.niveau = id; ui.chambre = null; ui.histo = false; redessiner(); },
  bulle: (n) => {
    const c = dernierHotel?.niveaux.flatMap((x) => x.chambres).find((x) => x.n === n);
    const k = tachesChambre(n).filter((t) => t.cat === 'technique').length;
    return `<b>Chambre ${esc(n)}</b>${c && atouts(c).length ? `<span>${esc(atouts(c).join(' · '))}</span>` : ''}${k ? `<span class="h3g-bulle__rep">${k} réparation${k > 1 ? 's' : ''} à faire</span>` : ''}<small>Clic : voir la fiche</small>`;
  },
  bulleNiveau: (id) => { const x = NIVEAUX_3D.find((y) => y.id === id); return x ? `<b>${esc(x.nom)}</b><small>${dernierHotel?.niveaux.some((n) => String(n.id) === id) ? 'Clic : voir le plan à plat' : 'Plan à venir'}</small>` : ''; },
});
function redessiner() {
  const box = document.querySelector('#hp-corps');
  if (box && dernierHotel) box.innerHTML = corpsHTML(dernierHotel);
}
function corps3DHTML(hotel) {
  dernierHotel = hotel;
  const nv = (id) => hotel.niveaux.find((n) => String(n.id) === id);
  const nbInterv = (id) => (nv(id)?.chambres || []).filter((c) => aIntervention(c.n)).length;
  // Plan de l'hôtel (2026-12-18) : plus de vue 3D, plus de RDC ni de -1 ; les trois étages côte à côte (1er, 2e, 3e)
  const legende = `<ul class="hp-legende"><li><span class="hp-ech is-interv"></span>Réparation à faire</li><li><span class="hp-compte hp-compte--legende">1</span>Historique</li><li><span class="hp-terr-legende">T</span>Terrasse</li></ul>`;
  const etages = ['1', '2', '3'].map((id) => NIVEAUX_3D.find((y) => y.id === id));
  const ouverte = ui.chambre && etages.some((x) => nv(x.id)?.chambres.some((c) => c.n === ui.chambre));
  return `<div class="hp-plan h3d h3d--trois">
      <div class="h3d-trois">${etages.map((x) => { const n = nv(x.id); return `
        <section class="h3d-plat" style="--f:${x.fond};--c:${Number(x.id)}" aria-label="${esc(x.nom)}">
          <h3 class="hp-etage__titre h3d-plat__titre">${esc(x.nom)}${nbInterv(x.id) ? ` · ${nbInterv(x.id)}` : ''}</h3>
          ${n ? `<div class="h3d-plat__plan">${planHTML(n)}</div>` : '<p class="nd-col__vide h3d-plat__vide">Le plan de ce niveau n\'est pas encore dessiné.</p>'}
        </section>`; }).join('')}
      </div>
      <ul class="hp-cats" aria-label="Catégories sur Thaïs">${CATS_THAIS.map(([k, l]) => `<li class="prn-nom prn-nom--${k}">${l}</li>`).join('')}<li class="hp-cats__rep">Réparation à faire</li></ul>
      ${ouverte ? `<aside class="hp-cote">${ficheHTML(hotel)}</aside>` : ''}
    </div>`;
}

/** Plan de l'hôtel dans la page Réparation (mêmes clics que la page Plan de l'hôtel : bindHotel). */
export function planHotelHTML(hotel) {
  ui.mode3d = true;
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
  const nv = hotel?.niveaux.find((x) => x.chambres.some((c) => c.n === n));
  if (nv) { ui.chambre = n; ui.niveau = String(nv.id); }
}
