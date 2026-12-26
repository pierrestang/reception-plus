// Base partagée (Supabase) : les Shifts et la Campagne mail sont les mêmes sur tous les postes
// (Mac, PC de la réception, téléphones). Accès protégé par un code d'équipe, demandé une fois par appareil.
//
// Fonctionnement : le navigateur garde une copie (localStorage) pour que la page s'affiche tout de suite
// et marche même sans réseau. Chaque modification part dans une file d'attente envoyée à la base ;
// toutes les 15 s (et au retour sur l'onglet) on relit la base, puis on réapplique ce qui n'est pas encore parti.
// La base range une ligne par info de shift (« shift:<id> »), par client de la campagne (« cp:<clé> ») et par checklist du jour (« ck:<id>.<jour> »),
// pour que deux postes qui écrivent en même temps ne s'écrasent pas. « cp-liste » = la liste des clients.
import { CLOUD } from './cloud-config.js?v=20261226142846';

const K = { shifts: 'reception-plus.shifts', campagne: 'reception-plus.campagne', chambres: 'reception-plus.chambres', objets: 'reception-plus.objets', checklists: 'reception-plus.checklists', fiches: 'reception-plus.fiches-menage', lits: 'reception-plus.lits-bebe' };
// Checklists des shifts : une ligne « ck:<procédure>.<jour> » par checklist et par jour (historique gardé)
export const checklistsLocales = () => lireJSON(K.checklists, {});
// Remarques des chambres (plan de l'hôtel) : une ligne « ch:<numéro> » par chambre modifiée
export const remarquesLocales = () => lireJSON(K.chambres, {});
// Fiches ménage validées (coche verte) : une ligne « fm:<AAAA-MM-JJ> » par jour de fiche, pour l'imprimer depuis n'importe quel poste
// Séjours avec lit bébé créés dans Réception+ (2026-12-19) : une ligne « lb:<id> » par séjour
export const litsLocaux = () => Object.fromEntries(Object.entries(lireJSON(K.lits, {})).filter(([, v]) => v));
export const fichesLocales = () => Object.fromEntries(Object.entries(lireJSON(K.fiches, {})).filter(([, v]) => v));
// Listes de clients : une par fête (« cp-liste » = Noël, « cp-liste-na » = Nouvel An), copiées localement
const kListe = (cle) => `reception-plus.campagne-${cle.slice(3)}`;   // cp-liste → reception-plus.campagne-liste
const K_CODE = 'reception-plus.code';
const K_FILE = 'reception-plus.file';      // modifications pas encore envoyées
const K_INIT = 'reception-plus.cloud-init'; // les données locales d'avant la base ont été envoyées une fois

export const actif = () => !!(CLOUD.url && CLOUD.key);
// Code d'équipe : celui gardé sur cet appareil, sinon le code écrit dans le site (cloud-config.js, codeAuto)
const leCode = () => localStorage.getItem(K_CODE) || CLOUD.codeAuto || null;
export const aLeCode = () => !actif() || !!leCode();

const lireJSON = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const file = () => lireJSON(K_FILE, []);

async function rpc(fn, args) {
  const h = { apikey: CLOUD.key, 'Content-Type': 'application/json' };
  if (!CLOUD.key.startsWith('sb_')) h.Authorization = `Bearer ${CLOUD.key}`;
  const r = await fetch(`${CLOUD.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(args) });
  if (!r.ok) { const t = await r.text(); const e = new Error(t); e.code = /28000/.test(t) ? 'code' : 'reseau'; throw e; }
  return r.status === 204 ? null : r.json();
}

// ---------- Écriture : diff entre l'ancien et le nouvel état, en lignes de la base ----------
function enFile(ops) {
  if (!ops.length) return;
  const f = file().filter((o) => !ops.some((n) => n.cle === o.cle)); // la dernière valeur d'une ligne suffit
  localStorage.setItem(K_FILE, JSON.stringify([...f, ...ops]));
  envoyer();
}
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Enregistre les Shifts (tableau d'infos) ou l'état de la Campagne (objet par client), localement puis dans la base. */
export function sauver(type, valeur) {
  const liste = type === 'shifts' || type === 'objets';   // tableaux d'éléments avec un id ; le reste = objets par clé
  const avant = lireJSON(K[type], liste ? [] : {});
  localStorage.setItem(K[type], JSON.stringify(valeur));
  if (!actif()) return;
  const ops = [];
  if (liste) {
    const pre = type === 'shifts' ? 'shift:' : 'obj:';   // objets trouvés : une ligne « obj:<id> » par objet
    const parId = new Map(avant.map((n) => [n.id, n]));
    for (const n of valeur) if (!egal(parId.get(n.id), n)) ops.push({ cle: `${pre}${n.id}`, valeur: n });
    const ids = new Set(valeur.map((n) => n.id));
    for (const n of avant) if (!ids.has(n.id)) ops.push({ cle: `${pre}${n.id}`, valeur: null });
  } else {
    const pre = type === 'chambres' ? 'ch:' : type === 'checklists' ? 'ck:' : type === 'fiches' ? 'fm:' : type === 'lits' ? 'lb:' : 'cp:';
    for (const k of Object.keys(valeur)) if (!egal(avant[k], valeur[k])) ops.push({ cle: `${pre}${k}`, valeur: valeur[k] });
  }
  enFile(ops);
}

/** Une liste de clients importée sur le Mac (data/campagne*.json) : envoyée à la base si elle a changé. */
export function publierListe(reservations, cle = 'cp-liste') {
  if (!reservations?.length) return;
  if (egal(lireJSON(kListe(cle), null), reservations)) return;
  localStorage.setItem(kListe(cle), JSON.stringify(reservations));
  if (actif()) enFile([{ cle, valeur: reservations }]);
}
export const listeLocale = (cle = 'cp-liste') => lireJSON(kListe(cle), []);

let envoiEnCours = null;
async function envoyer() {
  const code = leCode();
  if (!actif() || !code || envoiEnCours) return envoiEnCours;
  const ops = file();
  if (!ops.length) return;
  envoiEnCours = rpc('ecrire', { p_code: code, p_ops: ops })
    .then(() => {
      // on retire de la file ce qui vient de partir (sauf si la ligne a été remodifiée entre-temps)
      const reste = file().filter((o) => !ops.some((e) => e.cle === o.cle && egal(e.valeur, o.valeur)));
      localStorage.setItem(K_FILE, JSON.stringify(reste));
      etat('ok');
    })
    .catch((e) => etat(e.code === 'code' ? 'code' : 'horsligne'))
    .finally(() => { envoiEnCours = null; });
  return envoiEnCours;
}

// ---------- Lecture : la base fait foi, puis on rejoue la file locale par-dessus ----------
async function relire() {
  const code = leCode();
  if (!actif() || !code) return;
  await envoyer();
  let rows;
  try { rows = await rpc('lire', { p_code: code }); } catch (e) { etat(e.code === 'code' ? 'code' : 'horsligne'); return; }
  etat('ok');
  const lignes = new Map(rows.map((r) => [r.cle, r.valeur]));
  for (const o of file()) lignes.set(o.cle, o.valeur);
  const shifts = []; const campagne = {}; const listes = {}; const chambres = {}; const objets = []; const checklists = {}; const fiches = {}; const lits = {};
  for (const [cle, v] of lignes) {
    if (v == null) continue;
    if (cle.startsWith('shift:')) shifts.push(v);
    else if (cle.startsWith('cp:')) campagne[cle.slice(3)] = v;
    else if (cle.startsWith('ch:')) chambres[cle.slice(3)] = v;
    else if (cle.startsWith('obj:')) objets.push(v);
    else if (cle.startsWith('ck:')) checklists[cle.slice(3)] = v;
    else if (cle.startsWith('fm:')) fiches[cle.slice(3)] = v;
    else if (cle.startsWith('lb:')) lits[cle.slice(3)] = v;
    else if (cle.startsWith('cp-liste')) listes[cle] = v;
  }
  shifts.sort((a, b) => a.cree.localeCompare(b.cree));
  objets.sort((a, b) => a.cree.localeCompare(b.cree));
  const change = !egal(lireJSON(K.shifts, []), shifts) || !egal(lireJSON(K.campagne, {}), campagne) || !egal(lireJSON(K.chambres, {}), chambres) || !egal(lireJSON(K.objets, []), objets) || !egal(lireJSON(K.checklists, {}), checklists) || !egal(fichesLocales(), fiches) || !egal(litsLocaux(), lits)
    || Object.entries(listes).some(([c, l]) => !egal(listeLocale(c), l));
  localStorage.setItem(K.shifts, JSON.stringify(shifts));
  localStorage.setItem(K.campagne, JSON.stringify(campagne));
  localStorage.setItem(K.chambres, JSON.stringify(chambres));
  localStorage.setItem(K.objets, JSON.stringify(objets));
  localStorage.setItem(K.checklists, JSON.stringify(checklists));
  localStorage.setItem(K.fiches, JSON.stringify(fiches));
  localStorage.setItem(K.lits, JSON.stringify(lits));
  for (const [c, l] of Object.entries(listes)) localStorage.setItem(kListe(c), JSON.stringify(l));
  if (change) dispatchEvent(new CustomEvent('cloud:maj'));
}

// Première connexion de ce poste : ce qu'il avait déjà en local part dans la base (rien n'est perdu)
function premiereFois() {
  if (localStorage.getItem(K_INIT)) return;
  const ops = [
    ...lireJSON(K.shifts, []).map((n) => ({ cle: `shift:${n.id}`, valeur: n })),
    ...Object.entries(lireJSON(K.campagne, {})).map(([k, v]) => ({ cle: `cp:${k}`, valeur: v })),
  ];
  for (const c of ['cp-liste', 'cp-liste-na']) { const l = listeLocale(c); if (l.length) ops.push({ cle: c, valeur: l }); }
  localStorage.setItem(K_INIT, '1');
  enFile(ops);
}

/** Le code d'équipe a-t-il déjà été choisi ? (sinon le premier poste le choisit) */
export async function codeDefini() { try { return await rpc('code_defini', {}); } catch { return true; } }
/** Premier poste : choisit le code d'équipe, puis s'y connecte. */
export async function choisirCode(code) {
  try { await rpc('definir_code', { p_code: code }); } catch (e) { return /court/.test(e.message) ? 'court' : e.code === 'code' ? 'deja' : 'reseau'; }
  return essayerCode(code);
}

/** Vérifie le code d'équipe auprès de la base ; s'il est bon, il est gardé sur cet appareil. */
export async function essayerCode(code) {
  try { await rpc('lire', { p_code: code }); } catch (e) { return e.code === 'code' ? 'faux' : 'reseau'; }
  localStorage.setItem(K_CODE, code);
  premiereFois();
  await relire();
  return 'ok';
}

// Petit voyant d'état (en bas de page des Shifts et de la Campagne)
let dernierEtat = '';
function etat(e) {
  if (e === 'code') localStorage.removeItem(K_CODE);
  if (e === dernierEtat) return;
  dernierEtat = e;
  dispatchEvent(new CustomEvent('cloud:etat', { detail: e }));
  if (e === 'code') dispatchEvent(new CustomEvent('cloud:maj'));
}

export function demarrer() {
  if (!actif()) return;
  if (leCode()) { premiereFois(); relire(); }
  setInterval(() => { if (document.visibilityState === 'visible') relire(); }, 15000);
  addEventListener('focus', relire);
  addEventListener('online', relire);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') relire(); });
}

// ---------- Photos jointes aux infos (table « images », supabase/images.sql) ----------
// Hors du magasin relu toutes les 15 s : une photo ne se télécharge qu'à l'ouverture de la fiche, puis reste en mémoire.
const photos = new Map();
export async function envoyerImage(id, data) {
  if (!actif()) throw new Error('pas de base');
  await rpc('image_ecrire', { p_code: leCode(), p_id: id, p_data: data });
  photos.set(id, data);
}
export function lireImage(id) {
  if (!photos.has(id)) photos.set(id, rpc('image_lire', { p_code: leCode(), p_id: id }).catch(() => { photos.delete(id); return null; }));
  return Promise.resolve(photos.get(id));
}
export function supprimerImage(id) { photos.delete(id); return actif() ? rpc('image_supprimer', { p_code: leCode(), p_id: id }).catch(() => {}) : Promise.resolve(); }
