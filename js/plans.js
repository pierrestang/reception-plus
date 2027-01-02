// Plans officiels (pistes, station) zoomables dans leur cadre, avec Leaflet en mode image :
// molette ou pincement pour zoomer, glisser pour se déplacer, clic pour zoomer à cet endroit,
// boutons + / − / vue entière.
/* global L */

let maps = [];
let pickHandler = null;
export const setPlanPickHandler = (fn) => { pickHandler = fn; };
const byPlan = new Map();   // id du plan → { map, w, h }
let halo = null;

export function destroyPlans() {
  maps.forEach((m) => m.remove());
  maps = [];
  byPlan.clear();
  halo = null;
}

const Fit = L.Control.extend({
  options: { position: 'topright' },
  onAdd(map) {
    const b = L.DomUtil.create('button', 'pzfit');
    b.type = 'button';
    b.title = 'Vue entière';
    b.setAttribute('aria-label', 'Vue entière');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.on(b, 'click', () => map.flyToBounds(map.options.maxBounds, { duration: 0.4 }));
    return b;
  },
});

function mountOne(el) {
  const w = +el.dataset.w, h = +el.dataset.h;
  const bounds = L.latLngBounds([0, 0], [h, w]);
  const map = L.map(el, {
    crs: L.CRS.Simple,
    attributionControl: false,
    zoomControl: false,
    zoomSnap: 0.1,
    zoomDelta: 0.75,
    wheelPxPerZoomLevel: 90,
    maxBounds: bounds,
    maxBoundsViscosity: 1,
    bounceAtZoomLimits: false,
    doubleClickZoom: true,
    // plan des pistes affiché en entier sur toute la largeur (cadre aux proportions du plan) : la molette fait défiler la page
    scrollWheelZoom: !el.dataset.entier,
  });
  L.imageOverlay(el.dataset.src, bounds).addTo(map);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);
  new Fit().addTo(map);
  // Vue de départ : l'image remplit le cadre (le plan des pistes démarre en haut, à pleine largeur) ;
  // on peut dézoomer jusqu'à voir le plan entier.
  const fit = () => {
    map.invalidateSize();
    const size = map.getSize();
    const zw = Math.log2(size.x / w), zh = Math.log2(size.y / h);
    const zmin = Math.min(zw, zh), zcover = Math.max(zw, zh);
    map.setMinZoom(zmin);
    map.setMaxZoom(zcover + 4);
    // Vue par défaut fixée dans les données (content.json, champ vue) : centre + largeur visible
    const vue = el.dataset.vue ? JSON.parse(el.dataset.vue) : null;
    if (vue) {
      const z = Math.max(zmin, Math.min(zcover + 4, Math.log2(size.x / vue.largeur)));
      map.setView(L.latLng(h - vue.cy, vue.cx), z, { animate: false });
      return;
    }
    // plan affiché en entier au départ
    if (el.dataset.entier) { map.setView(bounds.getCenter(), zmin, { animate: false }); return; }
    const center = zw > zh
      ? L.latLng(h - (size.y / 2) / 2 ** zcover, w / 2)   // plan en hauteur : on montre le haut
      : bounds.getCenter();
    map.setView(center, zcover, { animate: false });
  };
  fit();
  // Un clic zoome à l'endroit cliqué (un glisser ne déclenche pas de clic)
  // Clic sur un picto du plan : il s'agrandit et sa fiche s'affiche ; ailleurs, le clic zoome
  // (2026-12-18) Plus de « loupe » : un clic sur le fond ne zoome plus (molette, + / − ou double-clic pour zoomer).
  // Chaque picto du plan reçoit un point cliquable au design du site : liseré blanc, ombre douce, nom au survol.
  const planId = el.closest('figure.plan')?.dataset.plan;
  map.on('click', (e) => {
    const tol = Math.max(34, 14 / 2 ** map.getZoom());
    if (pickHandler) pickHandler(planId, e.latlng.lng, h - e.latlng.lat, tol);
  });
  map.doubleClickZoom.enable();
  const fig = el.closest('figure.plan');
  const points = L.layerGroup().addTo(map);
  fig?.querySelectorAll(`.planidx li[data-focus-plan="${planId}"]`).forEach((li) => {
    const entrees = li.dataset.entrees ? JSON.parse(li.dataset.entrees) : JSON.parse(li.dataset.pts).map((pos) => ({ pos }));
    const couleur = getComputedStyle(li.closest('.rubpanel') || li).getPropertyValue('--c').trim() || '#123266';
    entrees.forEach((en) => {
      if (!en.pos) return;
      const [x, y] = en.pos;
      const c = L.circle(L.latLng(h - y, x), { radius: 36, className: 'pzpoint', color: '#FFFFFF', weight: 3, fillColor: couleur, fillOpacity: 0, interactive: true });
      c.bindTooltip(en.nom || li.dataset.nom || '', { direction: 'top', offset: [0, -14], className: 'pztip', opacity: 1 });
      c.on('click', (ev) => { L.DomEvent.stop(ev); if (pickHandler) pickHandler(planId, x, y, 40); });
      c.on('mouseover', () => c.setStyle({ weight: 5, fillOpacity: 0.12 }));
      c.on('mouseout', () => c.setStyle({ weight: 3, fillOpacity: 0 }));
      points.addLayer(c);
    });
  });
  el._fit = fit;
  maps.push(map);
  byPlan.set(el.closest('figure.plan')?.dataset.plan, { map, w, h, src: el.dataset.src });
}

/** Monte les plans visibles ; les plans cachés (onglet) sont montés à leur première ouverture. */
export function mountPlans(root) {
  destroyPlans();
  root.querySelectorAll('figure.plan:not([hidden]) .pz').forEach(mountOne);
}

export function showPlan(fig) {
  const el = fig.querySelector('.pz');
  if (!el) return;
  if (!el.classList.contains('leaflet-container')) mountOne(el);
  else el._fit();
}

/** Centre et zoome le plan sur un ou plusieurs points (pixels de l'image),
 *  puis agrandit la pastille ou le picto lui-même, sans cercle autour. */
let haloSeq = 0;
export function focusPlan(planId, pts) {
  const entry = byPlan.get(planId);
  if (!entry || !pts?.length) return;
  const { map, h, src } = entry;
  const ll = pts.map(([x, y]) => L.latLng(h - y, x));
  clearHalo(map);
  // La pastille agrandie est une couche « image » du plan : elle suit le zoom et le déplacement
  // de la caméra, donc elle grossit pendant le mouvement, pas après.
  const R = 28;      // rayon d'une pastille, en pixels de l'image
  const k = 1.8;     // facteur d'agrandissement
  const NS = 'http://www.w3.org/2000/svg';
  halo = L.layerGroup(pts.map(([x, y]) => {
    const id = `pzclip${++haloSeq}`;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${x - R} ${y - R} ${2 * R} ${2 * R}`);
    svg.innerHTML = `<defs><clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${R}"/></clipPath></defs>
      <g class="pzgrow-g" style="transform-origin:${x}px ${y}px"><image href="${src}" x="0" y="0" width="${entry.w}" height="${h}" clip-path="url(#${id})"/></g>`;
    return L.svgOverlay(svg, L.latLngBounds([h - y - R * k, x - R * k], [h - y + R * k, x + R * k]), { interactive: false, className: 'pzgrow-svg' });
  })).addTo(map);
  const target = map.getMinZoom() + 1.9;
  // Une fois arrivé, si l'utilisateur zoome ou se déplace, la pastille reprend sa taille.
  // On ne retire que CETTE pastille : sinon l'écouteur d'un clic précédent effaçait la nouvelle.
  const mine = halo;
  map.once('moveend', () => map.once('zoomstart movestart', () => { if (halo === mine) clearHalo(map); }));
  if (ll.length === 1) map.flyTo(ll[0], Math.max(target, map.getZoom()), { duration: 0.5 });
  else map.flyToBounds(L.latLngBounds(ll).pad(0.15), { maxZoom: target, duration: 0.5 });
}

function clearHalo(map) {
  if (halo) { halo.remove(); halo = null; }
}
