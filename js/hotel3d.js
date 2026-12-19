// Vue 3D de l'hôtel (Réparations → Plan de l'hôtel), façon maquette de promoteur : les niveaux écartés,
// chaque pièce avec son sol et ses murs, terrasses en bois avec garde-corps vitré, ombres douces ;
// on tourne autour à la souris (ou au doigt), on zoome à la molette ; survol = la chambre s'allume et une bulle
// donne ses infos ; clic = le niveau s'ouvre à plat sur la fiche de la chambre.
// WebGL : Three.js (MIT, vendor/three), chargé seulement quand la vue 3D s'affiche.
// Le plan vient du même modèle que le plan à plat (data/hotel.json) : voir modele3D() dans hotel.js.
//
// <hotel-3d> : élément posé par hotel.js. La page est souvent redessinée (synchro des Shifts) : le moteur, la scène
// et la caméra restent en mémoire et l'élément ne fait que reprendre le canevas ; la scène n'est refaite que si le modèle change.

let config = null;       // { modele: () => modèle, onChambre(n), onNiveau(id) }
export const configurer3D = (c) => { config = c; };

const S = 0.1;           // 1 % du cadre = 0,1 unité
const ECART = 2.9;       // écart entre deux niveaux (vue « éclatée »)
const ECART_SERRE = 0.95;
const MUR = 0.46, EP = 0.06, DALLE = 0.14;
const VUE = [-18, 29, 22];   // position de départ de la caméra (vue de trois quarts, d'en haut)

let T = null;            // module Three (chargé à la demande)
let moteur = null;       // { renderer, scene, camera, controls, ... } : gardé d'un affichage à l'autre
let charge = null;

const chargerThree = () => (charge ||= import('../vendor/three/three-hotel.min.js').then((m) => { T = m; }));

class Hotel3D extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<div class="h3g-attente">Chargement de la maquette…</div>`;
    chargerThree().then(() => this.monter()).catch((e) => { console.error(e); this.innerHTML = '<p class="h3g-erreur">La vue 3D n\'est pas disponible sur cet appareil. Choisis un niveau ci-dessus pour voir son plan.</p>'; });
  }
  disconnectedCallback() { if (moteur) { moteur.actif = false; moteur.hote = null; } }
  monter() {
    if (!this.isConnected) return;
    try { if (!moteur) moteur = creerMoteur(); } catch (e) { console.error(e); this.innerHTML = '<p class="h3g-erreur">La vue 3D n\'est pas disponible sur cet appareil. Choisis un niveau ci-dessus pour voir son plan.</p>'; return; }
    this.innerHTML = '';
    this.append(moteur.cadre);
    moteur.hote = this;
    const m = config.modele();
    const sig = JSON.stringify(m);
    if (sig !== moteur.sig) { construire(m); moteur.sig = sig; }
    redimensionner();
    if (!moteur.actif) { moteur.actif = true; requestAnimationFrame(boucle); }
  }
}
if (!customElements.get('hotel-3d')) customElements.define('hotel-3d', Hotel3D);

// ---------- moteur (une seule fois) ----------
function creerMoteur() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, 0.5, 300);
  camera.position.set(...VUE);

  scene.add(new T.HemisphereLight(0xffffff, 0xc9d1dd, 1.6));
  const soleil = new T.DirectionalLight(0xfff4e6, 2.4);
  soleil.position.set(-9, 22, 12);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  soleil.shadow.camera.left = -12; soleil.shadow.camera.right = 12; soleil.shadow.camera.top = 12; soleil.shadow.camera.bottom = -12;
  soleil.shadow.camera.near = 1; soleil.shadow.camera.far = 60;
  soleil.shadow.bias = -0.0004; soleil.shadow.radius = 4;
  scene.add(soleil);

  // sol : socle rond clair + ombre portée
  const sol = new T.Mesh(new T.CircleGeometry(40, 64), new T.ShadowMaterial({ color: 0x1a1d24, opacity: 0.12 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = -0.2; sol.receiveShadow = true;
  scene.add(sol);

  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 16; controls.maxDistance = 70;
  controls.maxPolarAngle = Math.PI * 0.46; controls.minPolarAngle = Math.PI * 0.08;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
  controls.target.set(0, 4.4, 0);
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  // cadre : canevas + bulle + boutons
  const cadre = document.createElement('div');
  cadre.className = 'h3g';
  cadre.innerHTML = `
    <div class="h3g-bulle" hidden></div>
    <div class="h3g-outils">
      <button type="button" class="h3g-btn" data-h3g="ecart" aria-pressed="true">Rassembler les étages</button>
      <button type="button" class="h3g-btn" data-h3g="vue">Recentrer</button>
    </div>
    <p class="h3g-aide">Glisse pour tourner · molette ou pincement pour zoomer · clic sur une chambre pour sa fiche</p>`;
  cadre.prepend(renderer.domElement);
  renderer.domElement.className = 'h3g-canevas';

  const m = {
    renderer, scene, camera, controls, cadre, bulle: cadre.querySelector('.h3g-bulle'),
    groupe: null, niveaux: [], cibles: [], marqueurs: [], survol: null, niveauSurvol: null,
    ecart: ECART, ecartCible: ECART, actif: false, hote: null, sig: '', t0: performance.now(),
    souris: new T.Vector2(-9, -9), rayon: new T.Raycaster(), appui: null,
  };

  cadre.addEventListener('click', (e) => {
    const b = e.target.closest('[data-h3g]');
    if (!b) return;
    if (b.dataset.h3g === 'ecart') {
      m.ecartCible = m.ecartCible === ECART ? ECART_SERRE : ECART;
      const eclate = m.ecartCible === ECART;
      b.textContent = eclate ? 'Rassembler les étages' : 'Écarter les étages';
      b.setAttribute('aria-pressed', eclate);
    } else {
      camera.position.set(...VUE); controls.autoRotate = true;
    }
  });
  const pos = (e) => { const r = renderer.domElement.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
  renderer.domElement.addEventListener('pointermove', (e) => {
    const [x, y, r] = pos(e);
    m.souris.set((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    m.bulleXY = [x, y];
  });
  renderer.domElement.addEventListener('pointerleave', () => { m.souris.set(-9, -9); });
  renderer.domElement.addEventListener('pointerdown', (e) => { m.appui = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!m.appui || Math.hypot(e.clientX - m.appui[0], e.clientY - m.appui[1]) > 6) return;   // c'était un glisser
    const [x, y, r] = pos(e);
    m.souris.set((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const h = viser();
    if (h?.chambre) config.onChambre(h.chambre);
    else if (h?.niveau != null) config.onNiveau(h.niveau);
  });
  addEventListener('resize', () => moteur?.actif && redimensionner());
  return m;
}

function redimensionner() {
  const m = moteur, el = m.cadre;
  const w = el.clientWidth || 800, h = el.clientHeight || 600;
  m.renderer.setSize(w, h, false);
  m.camera.aspect = w / h;
  // plus loin sur un écran étroit, pour que l'hôtel tienne en largeur
  m.controls.minDistance = w < 640 ? 24 : 16;
  // écran étroit : la caméra recule pour que l'hôtel tienne en largeur
  if (w < 640 && !m.recule) { m.camera.position.multiplyScalar(1.3); m.recule = true; }
  m.etroit = w < 640;
  m.camera.updateProjectionMatrix();
}

// ---------- construction de la maquette ----------
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

function etiquette(texte, { taille = 64, fond = null, couleur = '#1A1D24', poids = 600, padX = 28, h = 104 } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `${poids} ${taille}px Inter, -apple-system, system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(texte).width + padX * 2);
  c.width = w; c.height = h;
  ctx.font = `${poids} ${taille}px Inter, -apple-system, system-ui, sans-serif`;
  if (fond) { ctx.fillStyle = fond; ctx.beginPath(); ctx.roundRect(0, 0, w, h, h / 2); ctx.fill(); }
  ctx.fillStyle = couleur; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(texte, w / 2, h / 2 + 2);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, ratio: w / h };
}

function construire(modele) {
  const m = moteur;
  if (m.groupe) { m.scene.remove(m.groupe); m.groupe.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
  m.groupe = new T.Group(); m.niveaux = []; m.cibles = []; m.marqueurs = [];
  m.scene.add(m.groupe);

  // centre et échelle : le cadre commun des niveaux dessinés
  const dessines = modele.niveaux.filter((n) => n.pieces.length);
  const ratio = dessines[0]?.ratio || 1;
  const W = 100 * S, D = (100 / ratio) * S;
  const ox = -W / 2, oz = -D / 2;
  const R = (r) => ({ x: ox + r[0] * S, z: oz + (r[1] / ratio) * S, w: r[2] * S, d: (r[3] / ratio) * S });
  // emprise (pour les niveaux pas encore dessinés) : celle du 1er étage
  const empreinte = (dessines.find((n) => n.id === '1') || dessines[0])?.pieces.filter((p) => p.kind !== 'terrasse') || [];

  const boite = (g, x, y, z, w, h, d, materiau, ombre = true) => {
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), materiau);
    b.position.set(x + w / 2, y + h / 2, z + d / 2);
    b.castShadow = ombre; b.receiveShadow = false;
    g.add(b); return b;
  };

  modele.niveaux.forEach((nv, i) => {
    const g = new T.Group();
    g.userData = { index: i, id: nv.id, base: i, lift: 0 };
    m.groupe.add(g);
    m.niveaux.push(g);
    const teinte = new T.Color(nv.fond);
    const vide = !nv.pieces.length;

    // dalle
    const matDalle = vide ? mat(teinte, { transparent: true, opacity: 0.6 }) : mat(0xc9cfd9);
    (vide ? empreinte : nv.pieces).forEach((p) => {
      const r = R(p.r);
      const d = boite(g, r.x, -DALLE, r.z, r.w, DALLE, r.d, matDalle, !vide);
      d.userData = { niveau: nv.id };
      m.cibles.push(d);
    });

    if (vide) {
      const { tex, ratio: rr } = etiquette('Plan à venir', { taille: 52, couleur: '#3F4654', poids: 600 });
      const pl = new T.Mesh(new T.PlaneGeometry(2.2 * rr * 0.5, 1.1), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      pl.rotation.x = -Math.PI / 2; pl.position.y = 0.02;
      g.add(pl);
    }

    const matMur = mat(0xfbfcfd, { roughness: 0.9 });
    for (const p of nv.pieces) {
      const r = R(p.r);
      if (p.kind === 'terrasse') {
        // plancher bois + garde-corps vitré sur les bords extérieurs
        const bois = boite(g, r.x, 0, r.z, r.w, 0.08, r.d, mat(0xd8b88a, { roughness: 0.7 }));
        bois.userData = { chambre: p.n, niveau: nv.id, terrasse: true };
        m.cibles.push(bois);
        const verre = new T.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1, depthWrite: false });
        const hV = 0.32;
        if (p.cote === 'bas') { boite(g, r.x, 0.08, r.z + r.d - 0.02, r.w, hV, 0.02, verre, false); boite(g, r.x, 0.08, r.z, 0.02, hV, r.d, verre, false); boite(g, r.x + r.w - 0.02, 0.08, r.z, 0.02, hV, r.d, verre, false); }
        else if (p.cote === 'zone') { boite(g, r.x, 0.08, r.z + r.d - 0.02, r.w, hV, 0.02, verre, false); boite(g, r.x + r.w - 0.02, 0.08, r.z, 0.02, hV, r.d, verre, false); }
        else { boite(g, r.x, 0.08, r.z, 0.02, hV, r.d, verre, false); boite(g, r.x, 0.08, r.z, r.w, hV, 0.02, verre, false); boite(g, r.x, 0.08, r.z + r.d - 0.02, r.w, hV, 0.02, verre, false); }
        continue;
      }
      if (p.kind === 'couloir') {
        const c = boite(g, r.x, 0, r.z, r.w, 0.03, r.d, mat(0xe9ecf1));
        c.userData = { niveau: nv.id }; m.cibles.push(c);
        continue;
      }
      if (p.kind === 'escalier') {
        // marches
        const n = 6, horiz = r.w >= r.d;
        for (let k = 0; k < n; k++) {
          const h = (k + 1) * (MUR / n);
          const s = horiz ? boite(g, r.x + (k * r.w) / n, 0, r.z, r.w / n, h, r.d, mat(0xcfd5df)) : boite(g, r.x, 0, r.z + (k * r.d) / n, r.w, h, r.d / n, mat(0xcfd5df));
          s.userData = { niveau: nv.id }; m.cibles.push(s);
        }
        continue;
      }
      // chambre ou pièce de service (linge…) : sol + 4 murs
      const chambre = p.kind === 'chambre';
      const couleurSol = chambre ? (p.interv ? new T.Color('#F4A261') : teinte.clone().multiplyScalar(0.9)) : new T.Color('#d7dce5');
      const matSol = mat(couleurSol, { roughness: 0.8 });
      const sol = boite(g, r.x + EP / 2, 0, r.z + EP / 2, r.w - EP, 0.04, r.d - EP, matSol, false);
      const murs = [
        boite(g, r.x, 0, r.z, r.w, MUR, EP, matMur),
        boite(g, r.x, 0, r.z + r.d - EP, r.w, MUR, EP, matMur),
        boite(g, r.x, 0, r.z, EP, MUR, r.d, matMur),
        boite(g, r.x + r.w - EP, 0, r.z, EP, MUR, r.d, matMur),
      ];
      const info = chambre ? { chambre: p.n, niveau: nv.id, sol, couleur: couleurSol.clone() } : { niveau: nv.id };
      [sol, ...murs].forEach((o) => { o.userData = info; m.cibles.push(o); });
      // nom posé au sol
      const texte = chambre ? p.n : p.nom;
      if (texte) {
        const { tex, ratio: rr } = etiquette(texte, { taille: chambre ? 60 : 44, couleur: chambre ? '#1A1D24' : '#4B5263' });
        const h = Math.min(chambre ? 0.62 : 0.4, r.d * 0.4, (r.w * 0.82) / rr);
        const pl = new T.Mesh(new T.PlaneGeometry(h * rr, h), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
        pl.rotation.x = -Math.PI / 2;
        if (!chambre && r.d > r.w * 1.6) pl.rotation.z = Math.PI / 2;
        pl.position.set(r.x + r.w / 2, 0.05, r.z + r.d / 2);
        pl.renderOrder = 2;
        g.add(pl);
      }
      // réparation à faire : losange orange qui flotte au-dessus
      if (chambre && p.interv) {
        const losange = new T.Mesh(new T.OctahedronGeometry(0.2), mat(0xe8742a, { emissive: 0xe8742a, emissiveIntensity: 0.35, roughness: 0.4 }));
        losange.position.set(r.x + r.w / 2, MUR + 0.55, r.z + r.d / 2);
        losange.castShadow = true;
        losange.userData = info;
        g.add(losange); m.cibles.push(losange); m.marqueurs.push(losange);
      }
    }

    // nom du niveau : pastille à sa couleur, à gauche de l'étage
    const { tex, ratio: rr } = etiquette(nv.nom, { taille: 46, fond: nv.fond, couleur: '#1A1D24', padX: 30, h: 84 });
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(0.62 * rr, 0.62, 1);
    sp.position.set(-W / 2 - 0.4 - 0.31 * rr, 0.3, D / 2 + 0.4);
    sp.renderOrder = 10;
    sp.userData = { niveau: nv.id };
    g.add(sp); m.cibles.push(sp);
    g.userData.etiquette = sp; g.userData.demiLargeur = Math.max(W, D) * 0.62 + 0.31 * rr;
  });
}

// ---------- survol, clic, animation ----------
function viser() {
  const m = moteur;
  m.rayon.setFromCamera(m.souris, m.camera);
  const hit = m.rayon.intersectObjects(m.cibles, false)[0];
  return hit ? hit.object.userData : null;
}

function boucle() {
  const m = moteur;
  if (!m || !m.actif) return;
  requestAnimationFrame(boucle);
  const t = (performance.now() - m.t0) / 1000;

  const h = viser();
  const ch = h?.chambre || null;
  const nivSurvol = h?.niveau ?? null;
  if (ch !== m.survol) {
    // chambre éclairée
    m.cibles.forEach((o) => { const u = o.userData; if (u.sol) u.sol.material.color.copy(u.couleur); });
    if (ch) m.cibles.forEach((o) => { const u = o.userData; if (u.sol && u.chambre === ch) u.sol.material.color.copy(u.couleur).lerp(new T.Color('#5B8DEF'), 0.45); });
    m.survol = ch;
  }
  m.renderer.domElement.style.cursor = h ? 'pointer' : 'grab';
  // bulle
  const b = m.bulle;
  if (h && m.bulleXY) {
    const txt = ch ? config.bulle(ch) : config.bulleNiveau(nivSurvol);
    if (b.innerHTML !== txt) b.innerHTML = txt;
    b.hidden = false;
    const [x, y] = m.bulleXY;
    b.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y + 14)}px)`;
  } else b.hidden = true;

  // écart des niveaux + niveau survolé légèrement soulevé
  m.ecart += (m.ecartCible - m.ecart) * 0.08;
  m.niveaux.forEach((g) => {
    const lift = g.userData.id === nivSurvol ? 0.28 : 0;
    g.userData.lift += (lift - g.userData.lift) * 0.15;
    g.position.y = g.userData.base * m.ecart + g.userData.lift;
  });
  m.controls.target.y = (m.niveaux.length - 1) * m.ecart * 0.5;
  // étiquettes des niveaux : toujours à gauche de leur étage, à sa hauteur (selon l'angle de la caméra)
  const droite = new T.Vector3().setFromMatrixColumn(m.camera.matrixWorld, 0).setY(0).normalize();
  m.niveaux.forEach((g) => { const sp = g.userData.etiquette; if (sp) { const k = m.etroit ? 0.62 : 1; sp.position.set(-droite.x * g.userData.demiLargeur * k, 0.2, -droite.z * g.userData.demiLargeur * k); } });
  m.marqueurs.forEach((o, k) => { o.position.y = MUR + 0.55 + Math.sin(t * 2.2 + k) * 0.09; o.rotation.y = t * 1.4; });

  m.controls.update();
  m.renderer.render(m.scene, m.camera);
}
