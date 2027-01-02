// Onglet « Restaurant » des Shifts : qui mange, à quel service, à combien.
// Depuis le 2027-01-01, plus de saisie à la main : on dépose l'export Thaïs « resto_booking_list_AAAA-MM-JJ.csv »
// (colonnes meal, date, time, state, nb_persons, customer, booking…) et la liste se fait toute seule.
//   - une ligne par réservation : les chambres d'une même réservation (même n° TRN) sont additionnées dans chaque service ;
//   - petits déjeuners et lignes annulées ignorés ; réservation à 0 personne : signalée sous la liste (« À vérifier »), jamais comptée.
// Enregistrement dans la base partagée (js/cloud.js), magasin des checklists, une ligne par jour :
//   « ck:resto-liste.<jour> » = { repas: { « Dîner »: { services: [{ heure: '19:00' | '', resas: [{ nom, pax, com? }] }], aVerifier: [nom] } }, fusions?: [{ repas, heure, cles: [clé, clé…] }], le }
//   fusions = tables réunies à la main (clé = nom tel que dans Thaïs, « nom#2 » pour un homonyme) ; gardées quand la liste est remplacée.
//   Modifications à la main (2027-01-02, un clic sur une réservation) : la réservation garde « orig » = { heure, nom, pax, com } tel que dans
//   Thaïs, « ajout: true » si elle a été ajoutée ici ; « supprimes » (par repas) = [{ nom, heure }] retirées ici (heure null : « À vérifier »).
//   Quand la liste est remplacée, elles sont reprises (reprendre) ; une valeur changée entre-temps dans Thaïs l'emporte.
//   Seuls le nom, le nombre de personnes et le commentaire (com) sont gardés : ni e-mail, ni téléphone, ni chambre, ni tarif.
// Les anciennes réservations saisies à la main (« ck:resto-resa.<id> ») restent dans la base mais ne sont plus affichées.
import { esc, toast } from './util.js?v=20270102185308';
import { sauver, checklistsLocales } from './cloud.js?v=20270102185308';
import { decodeBytes, parseCSV } from './fiche-menage-logic.js?v=20270102185308';
import { ouvrirMenu } from './menuliste.js?v=20270102185308';

const PRE = 'resto-liste.';
const ORDRE = ['Dîner', 'Déjeuner'];   // le dîner d'abord : c'est lui qu'on consulte aux Shifts
const ignore = (repas) => /petit.?d[ée]jeuner/i.test(repas);   // petits déjeuners : jamais importés ni affichés
const lire = (jour) => checklistsLocales()[PRE + jour] || null;
const ecrire = (lots) => sauver('checklists', { ...checklistsLocales(), ...Object.fromEntries(Object.entries(lots).map(([j, v]) => [PRE + j, v])) });
const s = (n) => (n > 1 ? 's' : '');
const couverts = (l) => l.reduce((t, r) => t + r.pax, 0);
// Totaux d'un service, en pastilles à droite de son titre : « 25 personnes » « 6 tables » (une réservation = une table)
const totaux = (l) => `<span class="rs-totaux"><b>${couverts(l)} personne${s(couverts(l))}</b><b>${l.length} table${s(l.length)}</b></span>`;
const court = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
// Le 2e service est saisi à 20:00 dans Thaïs mais commence à 20h15
const HEURES = { '20:00': '20:15' };
const heureTexte = (x) => { const h = HEURES[x] || x; const [a, b] = h.split(':'); return `${Number(a)}h${b === '00' ? '' : b}`; };
const titreService = (repas, sv, seul) => (sv.heure ? `${repas} ${heureTexte(sv.heure)}` : seul ? repas : `${repas}, heure non précisée`);
const repasDe = (d) => Object.entries(d.repas).filter(([r]) => !ignore(r)).sort(([a], [b]) => (ORDRE.indexOf(a) + 1 || 9) - (ORDRE.indexOf(b) + 1 || 9));

// « Prénom NOM ». Thaïs donne un seul champ : si une partie seulement est en capitales, c'est le nom ; sinon le 1er mot est le prénom,
// tout le reste le nom (noms composés gardés entiers). Un seul mot : le nom. Civilités retirées.
export function nomPropre(brut) {
  const mots = brut.trim().split(/\s+/), civ = /^(m|mr|mrs|ms|mme|mlle|monsieur|madame|mademoiselle)\.?$/i;
  while (mots.length > 1 && civ.test(mots[0])) mots.shift();
  if (mots.length === 1) return mots[0].toLocaleUpperCase('fr');
  const capitales = (m) => m.length > 1 && m === m.toLocaleUpperCase('fr') && m !== m.toLocaleLowerCase('fr');
  const caps = mots.filter(capitales), mixte = caps.length && caps.length < mots.length;
  const prenom = mixte ? mots.filter((m) => !capitales(m)) : mots.slice(0, 1), nom = mixte ? caps : mots.slice(1);
  const maj = (m) => (capitales(m) ? m.toLocaleLowerCase('fr') : m).replace(/(^|[-'’])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('fr'));
  return `${prenom.map(maj).join(' ')} ${nom.join(' ').toLocaleUpperCase('fr')}`;
}

// Commentaire « à régler » : pastille verte avec un euro ; le reste du commentaire suit, sauf l'heure du service, déjà dans le titre.
// « rien à régler », « pas à régler » : laissé en texte.
const A_REGLER = /(?<!\p{L})[àa]\s+r[ée]gler(?!\p{L})/iu, NEGATION = /(?<!\p{L})(rien|pas|plus|non)\s+[àa]\s+r[ée]gler/iu;
export function lireCommentaire(com = '', heure = '') {
  if (!A_REGLER.test(com) || NEGATION.test(com)) return { regler: false, texte: com };
  const bord = /^[\s,;:.·\-–/]+|[\s,;:·\-–/]+$/g;
  let texte = com.replace(new RegExp(A_REGLER.source, 'giu'), ' ').replace(/\s+/g, ' ').replace(bord, '');
  const h = texte.match(/^(\d{1,2})\s*[h:]\s*(\d{2})?$/i);
  if (h && heure && [heure, HEURES[heure]].includes(`${h[1].padStart(2, '0')}:${h[2] || '00'}`)) texte = '';
  return { regler: true, texte };
}
const ICO_EURO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6.5A7 7 0 1 0 18 17.5M4 10.5h9M4 13.5h9"/></svg>';
function comHTML(x, heure) {
  const { regler, texte } = lireCommentaire(x.com, heure);
  return `${regler ? ` <span class="rs-regler">À régler${ICO_EURO}</span>` : ''}${texte ? ` <span class="rs-com">${esc(texte)}</span>` : ''}`;
}

/** Les lignes du CSV (parseCSV) → { jour: { repas: … } } ; null si ce n'est pas l'export des réservations. */
export function lireListe(lignes) {
  if (!lignes.length || !['meal', 'date', 'nb_persons', 'customer'].every((c) => c in lignes[0])) return null;
  const groupes = new Map();
  lignes.forEach((l, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date) || /annul|cancel/i.test(l.state || '') || ignore(l.meal)) return;
    const heure = /^\d{1,2}:\d{2}/.test(l.time || '') ? l.time.slice(0, 5).padStart(5, '0') : '', repas = l.meal || 'Repas';
    const k = JSON.stringify([l.date, repas, heure, l.booking || `ligne ${i}`]);
    const g = groupes.get(k) || { jour: l.date, repas, heure, nom: l.customer.replace(/\s+/g, ' ') || 'Sans nom', pax: 0, coms: new Set() };
    g.pax += parseInt(l.nb_persons, 10) || 0;
    const com = (l.comment || '').replace(/\s+/g, ' ').trim(); if (com) g.coms.add(com);   // même commentaire sur plusieurs chambres : une seule fois
    groupes.set(k, g);
  });
  const jours = {};
  for (const { jour, repas, heure, nom, pax, coms } of groupes.values()) {
    const r = ((jours[jour] ||= { repas: {} }).repas[repas] ||= { services: [], aVerifier: [] });
    if (!pax) { r.aVerifier.push(nom); continue; }
    let sv = r.services.find((x) => x.heure === heure);
    if (!sv) r.services.push(sv = { heure, resas: [] });
    sv.resas.push({ nom, pax, ...(coms.size ? { com: [...coms].join(' · ') } : {}) });
  }
  for (const d of Object.values(jours)) for (const r of Object.values(d.repas)) {
    r.services.sort((a, b) => (a.heure || '99').localeCompare(b.heure || '99'));
    for (const sv of r.services) sv.resas.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
  }
  return jours;
}

// ---------- Tables fusionnées ----------
/** Les tables d'un service : une par réservation, sauf celles réunies à la main. → [{ cles, resas, pax }] */
export function tablesDe(d, repas, sv) {
  const vus = {}, resas = sv.resas.map((x) => { const n = vus[x.nom] = (vus[x.nom] || 0) + 1; return { ...x, cle: n > 1 ? `${x.nom}#${n}` : x.nom }; });
  const groupes = (d.fusions || []).filter((f) => f.repas === repas && f.heure === sv.heure), faites = new Set(), tables = [];
  for (const x of resas) {
    if (faites.has(x.cle)) continue;
    const g = groupes.find((f) => f.cles.includes(x.cle)), l = g ? resas.filter((y) => g.cles.includes(y.cle)) : [x];
    l.forEach((y) => faites.add(y.cle));
    tables.push({ cles: l.map((y) => y.cle), resas: l, pax: couverts(l) });
  }
  return tables;
}
// ---------- Modifications à la main ----------
const avecCles = (sv) => { const vus = {}; return sv.resas.map((x) => { const n = vus[x.nom] = (vus[x.nom] || 0) + 1; return [n > 1 ? `${x.nom}#${n}` : x.nom, x]; }); };
const ranger = (r) => {
  r.services = r.services.filter((sv) => sv.resas.length).sort((a, b) => (a.heure || '99').localeCompare(b.heure || '99'));
  for (const sv of r.services) sv.resas.sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
};
const placer = (r, heure, x) => { let sv = r.services.find((y) => y.heure === heure); if (!sv) r.services.push(sv = { heure, resas: [] }); sv.resas.push(x); };
/** Copie du jour passée à fn, qui la change ; les tables fusionnées suivent leurs réservations (nouveau nom, suppression, autre service). */
export function avecModifs(jour, fn) {
  const d = structuredClone(jour), groupes = (d.fusions || []).map((f) => {
    const sv = d.repas[f.repas]?.services.find((x) => x.heure === f.heure);
    return { f, l: sv ? avecCles(sv).filter(([k]) => f.cles.includes(k)).map(([, x]) => x) : [] };
  });
  fn(d);
  Object.values(d.repas).forEach(ranger);
  d.fusions = groupes.flatMap(({ f, l }) => (d.repas[f.repas]?.services || []).flatMap((sv) => {
    const cles = avecCles(sv).filter(([, x]) => l.includes(x)).map(([k]) => k);
    return cles.length > 1 ? [{ repas: f.repas, heure: sv.heure, cles }] : [];
  }));
  return d;
}
const valeurs = (x, heure) => ({ heure, nom: x.nom, pax: x.pax, com: x.com || '' });
const memes = (a, b) => ['heure', 'nom', 'pax', 'com'].every((k) => a[k] === b[k]);
const resaDe = (v, plus = {}) => ({ nom: v.nom, pax: v.pax, ...(v.com ? { com: v.com } : {}), ...plus });
/** Nouvelle liste d'un repas (r, modifiée sur place) : on y remet les modifications à la main de l'ancienne. */
export function reprendre(ancien, r) {
  if (!ancien) return r;
  const aPlacer = [], retirer = (sv, x) => sv.resas.splice(sv.resas.indexOf(x), 1);
  for (const { nom, heure } of ancien.supprimes || []) {
    if (heure === null) { const i = r.aVerifier.indexOf(nom); if (i >= 0) r.aVerifier.splice(i, 1); continue; }
    const sv = r.services.find((x) => x.heure === heure), x = sv?.resas.find((y) => y.nom === nom);
    if (x) retirer(sv, x);
  }
  if (ancien.supprimes?.length) r.supprimes = ancien.supprimes;
  for (const sv of ancien.services) for (const x of sv.resas) {
    const main = valeurs(x, sv.heure);
    if (x.ajout) {
      // entre-temps saisie dans Thaïs (même nom, même service) : pas de doublon
      const meme = (y) => nomPropre(y.nom).toLowerCase() === nomPropre(x.nom).toLowerCase();
      if (!r.services.find((y) => y.heure === sv.heure)?.resas.some(meme)) aPlacer.push([sv.heure, x]);
      continue;
    }
    if (!x.orig) continue;
    const o = x.orig, note = (v) => (v.heure === o.heure ? 4 : 0) + (v.pax === o.pax ? 2 : 0) + (v.com === o.com ? 1 : 0);
    const cands = r.services.flatMap((s2) => s2.resas.filter((y) => y.nom === o.nom).map((y) => ({ v: valeurs(y, s2.heure), oter: () => retirer(s2, y) })));
    const i = r.aVerifier.indexOf(o.nom);
    if (i >= 0) cands.push({ v: { heure: '', nom: o.nom, pax: 0, com: '' }, oter: () => r.aVerifier.splice(i, 1) });
    const c = cands.sort((a, b) => note(b.v) - note(a.v))[0];
    if (!c) continue;   // plus dans Thaïs (annulée) : elle disparaît
    const v = Object.fromEntries(Object.keys(main).map((k) => [k, c.v[k] === o[k] ? main[k] : c.v[k]]));
    if (!v.pax) continue;
    c.oter();
    aPlacer.push([v.heure, resaDe(v, memes(v, c.v) ? {} : { orig: c.v })]);
  }
  for (const [heure, x] of aPlacer) placer(r, heure, x);
  ranger(r);
  return r;
}

// Fenêtre d'une réservation : celle du Spa (js/spa.js), mêmes classes et mêmes champs
const PAX_MENU = 24;
const ICO_FERMER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
// cible : { repas, heure, cle } (une réservation), { repas, averifier: nom } (0 personne dans Thaïs) ou null (nouvelle)
function trouverResa(d, c) {
  const r = d?.repas[c.repas]; if (!r) return null;
  if (c.averifier != null) return r.aVerifier.includes(c.averifier) ? { nom: c.averifier, pax: 0 } : null;
  const sv = r.services.find((x) => x.heure === c.heure);
  return (sv && avecCles(sv).find(([k]) => k === c.cle)?.[1]) || null;
}
// Services proposés : ceux du jour, plus les deux services du dîner. Une réservation existante reste dans son repas.
function servicesDe(d, repas) {
  const l = [];
  const ajouter = (rep, heure) => { const titre = titreService(rep, { heure }, false); if (!l.some((x) => x.titre === titre)) l.push({ repas: rep, heure, titre }); };
  for (const [rep, r] of repasDe(d)) if (!repas || rep === repas) r.services.forEach((sv) => ajouter(rep, sv.heure));
  if (!repas || repas === 'Dîner') ['19:00', '20:00'].forEach((h) => ajouter('Dîner', h));
  return l.sort((a, b) => (ORDRE.indexOf(a.repas) + 1 || 9) - (ORDRE.indexOf(b.repas) + 1 || 9) || (a.heure || '99').localeCompare(b.heure || '99'));
}
function ouvrirResa(main, jour, cible) {
  const d0 = lire(jour), x = cible && trouverResa(d0, cible);
  if (!d0 || (cible && !x)) { redessiner(main); return; }
  const services = servicesDe(d0, cible?.repas), nom0 = x ? nomPropre(x.nom) : '', com0 = lireCommentaire(x?.com, cible?.heure);
  const e = { service: cible && cible.averifier == null ? services.find((y) => y.heure === cible.heure) : services.length === 1 ? services[0] : null, pax: x?.pax || 0, regler: com0.regler };
  const dl = document.createElement('dialog');
  dl.className = 'sh-fenetre nd-fenetre rs-fenetre'; dl.setAttribute('aria-label', x ? 'Modifier la réservation' : 'Nouvelle réservation');
  dl.innerHTML = `<form class="nd-form sp-form" method="dialog" autocomplete="off">
      <div class="nd-haut"><span class="nd-service" style="--f:#E2DAF6;--t:#1A1D24">Restaurant</span>
        <button type="button" class="nd-fermer" data-rf="fermer" aria-label="Fermer" title="Fermer">${ICO_FERMER}</button></div>
      <section class="nd-bloc nd-tache">
        <input type="text" id="sp-nom" class="nd-nouv__titre nd-champ" value="${esc(nom0)}" placeholder="Nom du client" aria-label="Nom du client" maxlength="80" autocomplete="off">
        <div class="nd-nouv__detail"><textarea id="sp-texte" class="nd-champ" rows="2" placeholder="Commentaire…" aria-label="Commentaire">${esc(com0.texte)}</textarea></div>
        <div class="nd-pilles nd-pilles--nouv">
          <label class="nd-pille nd-pille--champ is-rempli"><span class="nd-pille__pre">Service</span><input type="text" data-rf="service" inputmode="none" readonly placeholder="Choisir" aria-label="Service" size="12"></label>
          <label class="nd-pille nd-pille--champ is-rempli"><span class="nd-pille__pre">Pers.</span><input type="text" data-rf="pax" inputmode="none" readonly placeholder="Choisir" aria-label="Nombre de personnes" size="7"></label>
          <button type="button" class="nd-pille rs-pille-regler" data-rf="regler">À régler${ICO_EURO}</button>
        </div>
      </section>
      <div class="nd-pied">${x ? '<button type="button" class="nd-btn" data-rf="suppr">Supprimer</button>' : ''}
        <span class="nd-pied__fin"><button type="submit" class="nd-btn nd-btn--noir">${x ? 'Enregistrer' : 'Ajouter'}</button></span></div>
    </form>`;
  const q = (n) => dl.querySelector(`[data-rf="${n}"]`), nom = dl.querySelector('#sp-nom'), texte = dl.querySelector('#sp-texte');
  const montrer = () => { q('service').value = e.service?.titre || ''; q('pax').value = e.pax || ''; q('regler').classList.toggle('is-on', e.regler); q('regler').setAttribute('aria-pressed', e.regler); };
  // On repart de la liste du moment (un autre poste a pu la changer pendant que la fenêtre était ouverte)
  const enregistrer = (fn, message) => {
    const d = lire(jour);
    if (!d || (cible && !trouverResa(d, cible))) { dl.close(); redessiner(main); toast('Cette réservation a changé entre-temps : recommence'); return; }
    ecrire({ [jour]: avecModifs(d, fn) });
    dl.close(); redessiner(main); toast(message);
  };
  const oter = (d) => {
    const r = d.repas[cible.repas], y = trouverResa(d, cible);
    if (cible.averifier != null) r.aVerifier.splice(r.aVerifier.indexOf(cible.averifier), 1);
    else { const sv = r.services.find((z) => z.heure === cible.heure); sv.resas.splice(sv.resas.indexOf(y), 1); }
    return y;
  };
  dl.addEventListener('click', (ev) => {
    if (ev.target === dl) { dl.close(); return; }
    const b = ev.target.closest('[data-rf]'); if (!b) return;
    const a = b.dataset.rf;
    if (a === 'fermer') dl.close();
    else if (a === 'regler') { e.regler = !e.regler; montrer(); }
    else if (a === 'service') ouvrirMenu(b, { nd: true, aGauche: true, valeur: String(services.indexOf(e.service)), options: services.map((y, i) => [String(i), y.titre]), choisir: (i) => { e.service = services[i]; montrer(); } });
    else if (a === 'pax') ouvrirMenu(b, { nd: true, aGauche: true, classe: 'mliste--nombres', valeur: String(e.pax || ''), options: [...Array.from({ length: PAX_MENU }, (_, i) => i + 1), ...(e.pax > PAX_MENU ? [e.pax] : [])].map((n) => [String(n), String(n)]), choisir: (n) => { e.pax = Number(n); montrer(); } });
    else if (a === 'suppr') {
      if (!b.classList.contains('nd-btn--danger')) { b.classList.add('nd-btn--danger'); b.textContent = 'Confirmer la suppression'; return; }
      enregistrer((d) => {
        const y = oter(d), r = d.repas[cible.repas];
        if (!y.ajout) (r.supprimes ||= []).push(y.orig?.pax === 0 || cible.averifier != null ? { nom: y.orig?.nom ?? y.nom, heure: null } : { nom: y.orig?.nom ?? y.nom, heure: y.orig?.heure ?? cible.heure });
      }, 'Réservation supprimée');
    }
  });
  dl.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const n = nom.value.replace(/\s+/g, ' ').trim(), tx = texte.value.replace(/\s+/g, ' ').trim();
    if (!n) { toast('Indique le nom du client'); nom.focus(); return; }
    if (!e.service) { toast('Choisis le service'); q('service').focus(); return; }
    if (!e.pax) { toast('Indique le nombre de personnes'); q('pax').focus(); return; }
    // rien de changé dans un champ : le texte exact de Thaïs est gardé
    const com = x && e.regler === com0.regler && tx === com0.texte ? x.com || '' : [e.regler && 'À régler', tx].filter(Boolean).join(', ');
    const v = { heure: e.service.heure, nom: n === nom0 ? x.nom : n, pax: e.pax, com };
    enregistrer((d) => {
      const r = d.repas[e.service.repas] ||= { services: [], aVerifier: [] };
      if (!cible) { placer(r, v.heure, resaDe(v, { ajout: true })); return; }
      const y = oter(d), orig = y.orig || valeurs(y, cible.heure ?? '');
      // même objet, pour que sa table fusionnée le suive
      Object.assign(y, { nom: v.nom, pax: v.pax }); delete y.com; delete y.orig; if (v.com) y.com = v.com;
      if (!y.ajout && !memes(v, orig)) y.orig = orig;
      placer(r, v.heure, y);
    }, x ? 'Réservation modifiée' : 'Réservation ajoutée');
  });
  dl.addEventListener('close', () => dl.remove());
  document.body.append(dl); montrer(); dl.showModal();
  if (x) dl.querySelector('.nd-fermer').focus(); else nom.focus();
}

// Choix en cours : bouton « Fusionner », puis un clic sur chacune des deux tables (du même service)
let choix = null;   // { jour, premier?: { repas, heure, cle } }
const enChoix = (jour) => (choix?.jour === jour ? choix : null);
const memeService = (a, b) => a.repas === b.repas && a.heure === b.heure;
function redessiner(main) { const z = main.querySelector('.rs-zone'); if (z) z.outerHTML = restoDansShifts(z.dataset.rsJour); }
function trouver(d, { repas, heure, cle }) {
  const sv = d?.repas[repas]?.services.find((x) => x.heure === heure);
  return sv && tablesDe(d, repas, sv).find((x) => x.cles.includes(cle));
}
const sansCles = (d, t, cles) => (d.fusions || []).filter((f) => !(memeService(f, t) && f.cles.some((c) => cles.includes(c))));
const nomsDe = (table) => table.resas.map((x) => nomPropre(x.nom)).join(' + ');
function choisirTable(main, jour, t) {
  const c = enChoix(jour), d = lire(jour); if (!c || !d) return;
  const b = trouver(d, t), a = c.premier && trouver(d, c.premier);
  if (!b) { redessiner(main); return; }
  if (!a) { c.premier = t; redessiner(main); return; }
  if (a.cles.includes(t.cle)) { delete c.premier; redessiner(main); return; }   // recliquer la même table l'enlève
  const cles = [...a.cles, ...b.cles];
  choix = null;
  ecrire({ [jour]: { ...d, fusions: [...sansCles(d, t, cles), { repas: t.repas, heure: t.heure, cles }] } });
  redessiner(main);
  toast(`Tables fusionnées : ${nomsDe(trouver(lire(jour), t))}`);
}
function separer(main, jour, t) {
  const d = lire(jour), table = trouver(d, t); if (!table) return;
  ecrire({ [jour]: { ...d, fusions: sansCles(d, t, table.cles) } });
  redessiner(main); toast('Tables séparées');
}

// ---------- Affichage ----------
const champ = '<input type="file" class="sr-only" accept=".csv,text/csv" data-rs-fichier>';

const nomsHTML = (table, heure, bouton = (x, h) => h) => table.resas.map((x) => bouton(x, `${esc(nomPropre(x.nom))}${comHTML(x, heure)}`)).join(' <span class="rs-plus">+</span> ');
function ligne(table, repas, sv, c) {
  const cible = `data-repas="${esc(repas)}" data-heure="${esc(sv.heure)}" data-cle="${esc(table.cles[0])}"`, p = c?.premier;
  const pris = !!p && memeService(p, { repas, heure: sv.heure }) && table.cles.includes(p.cle), possible = c && (!p || memeService(p, { repas, heure: sv.heure }));
  // un clic sur une réservation ouvre sa fenêtre ; table seule : toute la ligne est cliquable, tables fusionnées : chaque nom
  const modifiable = c ? undefined : (x, h) => `<button type="button" class="rs-modif" data-rs-modifier data-repas="${esc(repas)}" data-heure="${esc(sv.heure)}" data-cle="${esc(x.cle)}" title="Modifier${x.orig || x.ajout ? ' (déjà modifiée à la main)' : ''}">${h}</button>`;
  return `<li class="rs-ligne ${!c && table.resas.length === 1 ? 'is-seule' : ''} ${possible ? 'is-choix' : ''} ${pris ? 'is-pris' : ''}">
      <span class="rs-nom">${nomsHTML(table, sv.heure, modifiable)}</span>
      <span class="rs-droite">${table.resas.length > 1 && !c ? `<button type="button" class="ckn-pille rs-separer" data-rs-separer ${cible} title="Séparer ces tables">Séparer</button>` : ''}<span class="ckn-pille rs-pax">${table.pax} pers.</span></span>
      ${possible ? `<button type="button" class="rs-choisir" data-rs-choisir ${cible} aria-pressed="${pris}" aria-label="${pris ? 'Ne plus choisir' : 'Choisir'} ${esc(nomsDe(table))}"></button>` : ''}
    </li>`;
}

/** L'onglet Restaurant pour le jour affiché par les Shifts. */
export function restoDansShifts(jour) {
  const d = lire(jour);
  if (!d) return `<div class="rs-zone" data-rs-jour="${esc(jour)}">
      <div class="fm-bloc--import"><label class="fm-drop rs-depot">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>
        <strong>Glisse la liste des réservations ici</strong>
        <span>ou clique pour l'importer</span>${champ}
      </label></div>
    </div>`;
  const c = enChoix(jour);
  const blocs = repasDe(d).map(([repas, r]) => {
    const seul = r.services.length === 1;
    const cols = r.services.map((sv) => {
      const titre = titreService(repas, sv, seul), tables = tablesDe(d, repas, sv);
      return `
      <section class="rs-col" aria-label="${esc(titre)}">
        <h2 class="nd-col__tete rs-tete ${sv.heure >= '20:00' ? 'rs-tete--2' : ''}"><span>${esc(titre)}</span>${totaux(tables)}</h2>
        <ul class="ckn-carte rs-liste">${tables.map((x) => ligne(x, repas, sv, c)).join('')}</ul>
      </section>`;
    }).join('');
    return `<div class="rs-repas">
      <div class="rs-cols">${cols}</div>
      ${r.aVerifier.length ? `<p class="rs-verif"><b>À vérifier dans Thaïs</b> (${esc(repas.toLowerCase())}, 0 personne indiquée) : ${r.aVerifier.map((n) => `<button type="button" class="rs-modif rs-modif--verif" data-rs-modifier data-repas="${esc(repas)}" data-averifier="${esc(n)}" title="Indiquer le nombre de personnes">${esc(nomPropre(n))}</button>`).join(', ')}</p>` : ''}
    </div>`;
  }).join('');
  const le = new Date(d.le), quand = `${le.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} à ${le.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}`;
  // même barre que la Fiche ménage : ce qui est importé et « Remplacer » à gauche, l'imprimante à droite
  return `<div class="rs-zone" data-rs-jour="${esc(jour)}">
      <div class="rs-barre">
        <div class="fm-deposes"><ul class="fm-files"><li class="is-jour rs-importee"><b>Importée le ${esc(quand)}</b></li></ul><label class="fm-remplacer">Remplacer${champ}</label></div>
        <span class="rs-actions">${c ? `<span class="rs-aide" role="status">${c.premier ? 'Clique sur la 2e table' : 'Clique sur la 1re table'}</span>` : '<button class="ckn-pille rs-fusionner" type="button" data-rs-ajouter>Ajouter</button>'}<button class="ckn-pille rs-fusionner ${c ? 'is-on' : ''}" type="button" data-rs-fusionner aria-pressed="${!!c}">${c ? 'Annuler' : 'Fusionner'}</button>
        <button class="fm-btn fm-btn--icone" type="button" data-rs-imprimer aria-label="Imprimer la liste" title="Imprimer la liste"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7z"/></svg></button></span>
      </div>
      ${blocs}
    </div>`;
}

// ---------- Import ----------
async function importer(main, fichier, allerAu) {
  if (!fichier) return;
  if (!/\.csv$/i.test(fichier.name)) { toast('Il faut le fichier CSV des réservations de Thaïs'); return; }
  let jours;
  try { jours = lireListe(parseCSV(decodeBytes(new Uint8Array(await fichier.arrayBuffer())))); } catch (e) { console.error(e); jours = null; }
  const dates = Object.keys(jours || {}).sort();
  if (!dates.length) { toast(jours ? 'Aucune réservation dans ce fichier' : 'Ce n\'est pas la liste des réservations de Thaïs'); return; }
  // un repas absent du fichier (export du dîner seul, par exemple) garde sa liste précédente
  const le = new Date().toISOString();
  for (const j of dates) for (const [rep, r] of Object.entries(jours[j].repas)) reprendre(lire(j)?.repas[rep], r);   // modifications à la main gardées
  ecrire(Object.fromEntries(dates.map((j) => [j, { repas: { ...lire(j)?.repas, ...jours[j].repas }, fusions: lire(j)?.fusions || [], le }])));
  const affiche = main.querySelector('.rs-zone')?.dataset.rsJour;
  if (affiche) allerAu(main, jours[affiche] ? affiche : dates[0]);
  toast(`Liste importée : ${dates.map(court).join(', ')}`);
}

// ---------- Feuille à imprimer : A4 portrait, tous les services du jour ----------
// Page à part dans un cadre caché : les styles d'impression du site (fiche ménage, fiches chambre) ne la touchent pas.
function feuilleHTML(jour) {
  const d = lire(jour), liste = repasDe(d).filter(([, r]) => r.services.length), titre = liste.length === 1 ? liste[0][0] : 'Restaurant';
  const t = new Date(jour + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const m = new Date(), imprimee = `Imprimée le ${m.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${m.getHours()}h${String(m.getMinutes()).padStart(2, '0')}`;   // comme la Fiche ménage
  const polices = [...document.querySelectorAll('link[rel="stylesheet"]')].filter((x) => /font/i.test(x.href)).map((x) => x.outerHTML).join('');
  const cols = liste.flatMap(([repas, r]) => r.services.map((sv) => { const tables = tablesDe(d, repas, sv); return `<section class="${sv.heure >= '20:00' ? 's2' : ''}"><h2>${esc(titreService(repas, sv, r.services.length === 1))}${totaux(tables)}</h2>
      <ul>${tables.map((x) => `<li><span>${nomsHTML(x, sv.heure)}</span><b>${x.pax}</b></li>`).join('')}</ul></section>`; })).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)} ${esc(jour)}</title>${polices}<style>
    /* marge de page à 0 : le navigateur n'a plus la place d'écrire son titre, l'adresse et « 1/1 » ; les marges sont dans le tableau, répétées à chaque page */
    @page { size: A4 portrait; margin: 0; }
    .page { width: 100%; border-collapse: collapse; } .page > * > tr > td { padding: 0 16mm; } .marge { height: 15mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font: 500 12pt/1.35 Inter, system-ui, Arial, sans-serif; color: #1A1D24; }
    header { display: flex; align-items: baseline; justify-content: space-between; margin: 0 1mm 8mm; }
    h1 { font: 400 30pt/1.1 Newsreader, Georgia, serif; letter-spacing: -.02em; }
    header p { font-size: 11pt; color: #5B6270; }
    section { --f: #E2DAF6; --d: #F3EFFB; } section.s2 { --f: #DDF1E4; --d: #EFF8F2; }
    section + section { margin-top: 9mm; }
    h2 { display: flex; align-items: center; justify-content: space-between; break-after: avoid; padding: 2.6mm 3mm 2.6mm 5mm; border-radius: 8mm; background: var(--f); font-size: 14pt; font-weight: 600; line-height: 1.2; }
    .rs-totaux { display: flex; gap: 2mm; } .rs-totaux b { padding: 1.2mm 3.5mm; border-radius: 5mm; background: #FFFFFF; font-weight: 600; font-size: 11pt; }
    ul { list-style: none; margin-top: 1.5mm; padding: 0 3mm 0 5mm; }
    li { display: flex; align-items: center; justify-content: space-between; gap: 5mm; padding: 1.7mm 0; break-inside: avoid; }
    li + li { border-top: .2mm solid #E6E8EE; }
    li > span { min-width: 0; overflow-wrap: anywhere; }
    li > b { flex: none; min-width: 11mm; padding: 1mm 2mm; border-radius: 5mm; background: var(--d); text-align: center; font-weight: 600; }
    .rs-plus { color: #8A91A0; }
    .rs-regler { display: inline-flex; align-items: center; gap: 1mm; margin-left: 3mm; padding: .6mm 2.5mm; border-radius: 5mm; background: #DDF1E4; color: #185C37; font-weight: 600; font-size: 10pt; white-space: nowrap; }
    .rs-regler svg { width: 3.2mm; height: 3.2mm; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
    .rs-com { margin-left: 3mm; font-weight: 400; font-size: 10.5pt; color: #5B6270; }
  </style></head><body><table class="page"><thead><tr><td><div class="marge"></div></td></tr></thead><tfoot><tr><td><div class="marge"></div></td></tr></tfoot><tbody><tr><td><header><h1>${esc(t[0].toUpperCase() + t.slice(1))}</h1><p>${esc(imprimee)}</p></header>${cols}</td></tr></tbody></table></body></html>`;
}
function imprimer(jour) {
  document.querySelector('.rs-impression')?.remove();
  const c = document.createElement('iframe');
  c.className = 'rs-impression'; c.title = 'Feuille à imprimer'; c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  c.onload = async () => {
    const w = c.contentWindow;
    await Promise.race([w.document.fonts.ready, new Promise((ok) => { setTimeout(ok, 1500); })]);
    w.addEventListener('afterprint', () => setTimeout(() => c.remove(), 500));
    w.focus(); w.print();
  };
  c.srcdoc = feuilleHTML(jour);
  document.body.append(c);
}

/** Branche le dépôt du fichier, la fusion des tables et l'impression (une seule fois, sur <main>). allerAu(main, jour) : affiche ce jour dans les Shifts. */
export function bindRestoService(main, allerAu) {
  main.addEventListener('change', (e) => { const f = e.target.closest('[data-rs-fichier]'); if (f) { importer(main, f.files[0], allerAu); f.value = ''; } });
  for (const t of ['dragover', 'dragleave', 'drop']) main.addEventListener(t, (e) => {
    const z = e.target.closest?.('.rs-zone'); if (!z) return;
    e.preventDefault(); z.classList.toggle('is-over', t === 'dragover');
    if (t === 'drop') importer(main, e.dataTransfer.files[0], allerAu);
  });
  main.addEventListener('click', (e) => {
    const zone = e.target.closest('.rs-zone'); if (!zone) return;
    const jour = zone.dataset.rsJour, t = e.target.closest('[data-rs-choisir], [data-rs-separer]');
    if (t) { const { repas, heure, cle } = t.dataset; (t.matches('[data-rs-separer]') ? separer : choisirTable)(main, jour, { repas, heure, cle }); return; }
    const m = e.target.closest('[data-rs-modifier]');
    if (m) { const { repas, heure, cle, averifier } = m.dataset; ouvrirResa(main, jour, averifier != null ? { repas, averifier } : { repas, heure, cle }); return; }
    if (e.target.closest('[data-rs-ajouter]')) { ouvrirResa(main, jour, null); return; }
    if (e.target.closest('[data-rs-fusionner]')) { choix = enChoix(jour) ? null : { jour }; redessiner(main); main.querySelector('[data-rs-fusionner]')?.focus({ preventScroll: true }); return; }
    const b = e.target.closest('[data-rs-imprimer]');
    if (b) imprimer(b.closest('.rs-zone').dataset.rsJour);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && choix) { choix = null; redessiner(main); } });
}
