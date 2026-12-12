// Page « Shifts » : les infos que la réception se transmet d'un shift à l'autre.
// Forme reprise du tableau des tâches de Respawn : titres de colonnes en petit, un bloc bordé d'un filet,
// une info par ligne, un « + » en haut à droite qui ouvre une fenêtre.
// Sous le titre, la date du jour affiché : les flèches reculent ou avancent d'un jour pour voir ce qui a été fait ou non.
// Enregistré dans la base partagée (js/cloud.js) : tous les postes voient les mêmes infos.
import { esc, toast, ajusterTexte } from './util.js?v=20261212155209';
import { sauver } from './cloud.js?v=20261212155209';
import { ouvrirCalendrier } from './calendrier.js?v=20261212155209';
import { ouvrirMenu } from './menuliste.js?v=20261212155209';
import { checklistsHTML, bindChecklist, apresChecklists, vueChecklist, vueMenuHTML, choixChecklistHTML } from './checklist.js?v=20261212155209';
import { nbSpaAujourdhui, DUREE_SPA, spaDansShifts } from './spa.js?v=20261212155209';

export const EQUIPE = ['Anaïs B.', 'Anaïs D.', 'Armand', 'Juliette', 'Pierre'];   // par ordre alphabétique
// Heures de début de chaque shift (la page passe au jour suivant à minuit)
export const SHIFTS = [
  { id: 'matin', libelle: 'Matin', debut: 7 },
  { id: 'aprem', libelle: 'Après-midi', debut: 13 },
  { id: 'soir', libelle: 'Soir', debut: 19 },
  { id: 'nuit', libelle: 'Nuit', debut: 23 },
];
// Catégories qu'on associe à une tâche (une seule par tâche, facultative).
// Palette commune du site (css/style.css, jetons --c-*) : caisse = vert, réparation = rouge, ménage = indigo, réservation = bleu,
// bar = violet, spa = jaune, infos = rose, autre = ardoise. Valeurs = niveaux -f (fond) et -t (texte) de chaque teinte.
export const CATEGORIES = [
  { id: 'paiement', libelle: 'Encaissement', fond: '#ADE7BA', texte: '#015D2D', client: true },
  { id: 'technique', libelle: 'Réparation', fond: '#FEC6C1', texte: '#7E302D', client: true },        // tout ce qui est cassé ou ne fonctionne pas (hôtel, chambres)
  { id: 'menage', libelle: 'Ménage', fond: '#CCD3FE', texte: '#404488', client: true },
  { id: 'reservation', libelle: 'Réservation', fond: '#AFDCFF', texte: '#03527D', client: true },
  { id: 'resto-bar', libelle: 'Bar & Restaurant', fond: '#EEC5FA', texte: '#653773' },
  { id: 'spa', libelle: 'Spa', fond: '#F5DE87', texte: '#684A09' },
  { id: 'infos', libelle: 'Réception', fond: '#FEC3D7', texte: '#792F4F' },        // « Réception » (ex-Info) : simple info à faire passer, rien à faire
  { id: 'autre', libelle: 'Autre', fond: '#CAD7E9', texte: '#424E5E' },
];
const catDe = (id) => CATEGORIES.find((c) => c.id === id);
// Deux pages sur le même tableau : « shifts » (toutes les infos sauf les réparations) et « reparation » (onglet Réparation,
// les réparations seulement : on ne les saisit plus dans Shifts)
let mode = 'shifts';
const enReparation = () => mode === 'reparation';
// Plan de l'hôtel affiché dans la page Réparation (fourni par app.js : les données de l'hôtel y sont chargées)
let planReparation = () => '';
export function definirPlanReparation(fn) { planReparation = fn; }
// Plan de l'hôtel replié par défaut dans Réparations ; le choix est retenu sur ce poste
const CLE_PLAN = 'reception-plus.rp-plan';
const planVisible = () => /[?&]chambre=/.test(location.hash) || (() => { try { return localStorage.getItem(CLE_PLAN) === '1'; } catch { return false; } })();
const duMode = (n) => (enReparation() ? n.cat === 'technique' : n.cat !== 'technique');
const categoriesDuMode = () => CATEGORIES.filter((c) => (enReparation() ? c.id === 'technique' : c.id !== 'technique'));
// Panne : on note en champ libre ce qui est en panne ou cassé (radiateur, lampe, lit…)
const avecElement = (id) => id === 'technique';
const TEXTE_PANNE = 'À réparer';
// Réparation : le statut « En cours » précise qu'un message a été envoyé à Waly (qui s'occupe des réparations)
const EN_COURS = () => (enReparation() ? 'En cours (message envoyé à Waly)' : 'En cours');
const ETAPES_REP = ['À traiter', 'En cours (message envoyé à Waly)', 'Terminé'];
// Exemples (titre, premier commentaire) affichés en gris dans une nouvelle info, selon la catégorie choisie : simples et courts
const EXEMPLES = {
  paiement: ['Solde à encaisser', 'Le client règle le reste au check-out.'],
  technique: ['', 'Ne s\'allume plus.'],
  menage: ['Lit bébé à installer', 'Pour l\'arrivée de ce soir.'],
  reservation: ['Réservation à confirmer', 'Le client rappelle demain matin.'],
  'resto-bar': ['Allergie au gluten', 'Prévenir la cuisine avant le dîner.'],
  spa: ['Serviettes à commander', 'Il en reste pour 2 jours.'],
  autre: ['Colis à remettre', 'Le client passe le récupérer à la réception.'],
};
// Réparation (demande du 2026-12-08) : le titre est l'objet en panne, la description (texte de l'info) est juste dessous ;
// plus de lignes « Qu'est-ce qui est en panne ? » (élément + information) dans la fenêtre.
const exemple = (cat, i) => (cat === 'technique' && enReparation() ? (i ? 'Ex. : ne chauffe plus, client prévenu' : 'Ex. : Radiateur') : cat === 'technique' && !i ? 'Facultatif' : EXEMPLES[cat] ? `Ex. : ${EXEMPLES[cat][i]}` : i ? 'Premier commentaire (facultatif)…' : 'Titre de l\'info');
// Chaque info a un titre court (affiché dans le tableau) ; son texte est le premier commentaire, celui de la personne qui la saisit.
// Les anciennes infos sans titre affichent leur texte à la place.
// Titre à afficher en tête d'une info. Pour une réparation, rien si le titre est vide ou ne fait que redire le nom
// d'un élément (ou de tous) : les éléments s'affichent déjà dessous (pas de répétition).
const normal = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
export function titrePropre(n) {
  if (avecElement(n.cat) && elementsDe(n).length) {
    const noms = elementsDe(n).map((e) => normal(e.element)).filter(Boolean);
    const t = normal(n.titre);
    if (!t || noms.includes(t) || t === noms.join(', ')) return '';
    return n.titre;
  }
  return titreDe(n);
}
export const titreDe = (n) => n.titre
  || (n.cat === 'technique' ? (n.elements?.length ? n.elements.map((e) => e.element).filter(Boolean).join(', ') : n.element) : '')
  || n.texte || '';
// Le champ Catégorie de la fenêtre prend la couleur de la catégorie choisie
const catStyle = (id) => (catDe(id) ? `--f:${catDe(id).fond};--t:${catDe(id).texte}` : '');
// « client: true » : catégorie liée à un client ou à une chambre → on renseigne son nom de famille et son numéro de chambre
// Toutes les catégories : on peut renseigner la chambre et le nom du client (facultatifs)
const avecClient = () => true;
// Panne : plusieurs éléments, chacun avec son information (« Radiateur » · « ne chauffe plus »).
// Les anciennes infos n'avaient qu'un champ « element » : il devient le premier élément.
export const elementsDe = (n) => (n.elements?.length ? n.elements : n.element ? [{ element: n.element, detail: '' }] : []);
function elementsHTML(n, point = '') {
  // Réparation : les éléments en colonne, un par ligne (nom), avec leur description juste en dessous.
  // Un élément sans nom s'affiche « À réparer » (sa description ne doit pas sembler appartenir à l'élément du dessus).
  const l = (avecElement(n.cat) ? elementsDe(n) : []).filter((e) => e.element || e.detail);
  return l.length ? `<span class="sh-elts">${l.map((e, i) => `<span class="sh-elt"><span class="sh-elt__nom">${i ? '' : point}${esc(e.element || TEXTE_PANNE)}</span>${e.detail ? `<span class="sh-elt__desc">${esc(e.detail)}</span>` : ''}</span>`).join('')}</span>` : '';
}
// Ligne du tableau, colonne Info : le titre (s'il apporte quelque chose), les éléments en panne, le premier commentaire, l'échéance.
// Une réparation sans titre propre n'affiche que ses éléments (pas de répétition du nom).
function titreLigneHTML(n) {
  // pas de titre propre : rien ici, le point « nouveau » va sur le premier élément (voir ligneInfoHTML)
  const t = titrePropre(n);
  return t ? `<span>${estNouveau(n) ? '<i class="sh-nouveau" title="Du nouveau depuis ta dernière visite"></i>' : ''}${esc(t)}</span>` : '';
}
// Anciennes réservations spa saisies dans Shifts (avant la page Spa) : l'horaire sous le titre (« Spa à 14h00 – 14h55 »)
function spaHTML(n) {
  if (n.cat !== 'spa' || !n.spa?.heure) return '';
  const [h, m] = n.spa.heure.split(':').map(Number); const fin = h * 60 + m + DUREE_SPA;
  const hh = (x) => `${Math.floor(x / 60)}h${String(x % 60).padStart(2, '0')}`;
  const jour = n.spa.date === iso(new Date()) ? '' : ` le ${jourCourt(n.spa.date)}`;
  return `<small class="sh-spa-horaire">Spa${jour} à ${hh(h * 60 + m)} – ${hh(fin)}</small>`;
}
// Pastille du bouton « Spa » : nombre de rendez-vous aujourd'hui (turquoise), rien s'il n'y en a pas
function spaBadgeHTML() {
  const k = nbSpaAujourdhui();
  return k ? `<span class="sh-interv sh-spa-nb" title="${k} rendez-vous spa aujourd'hui">${k}</span>` : '<span class="sh-interv sh-interv--rien sh-spa-nb--rien" title="Aucun rendez-vous spa aujourd\'hui"></span>';
}
// Colonne Info d'une ligne : titre, éléments en panne, premier commentaire, échéance
// « 12 décembre » : l'échéance comme sur les cartes de la vue Liste
const jourLong = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
function ligneInfoHTML(n, client = false, pastilles = '') {
  const sansTitre = !titrePropre(n) && avecElement(n.cat) && elementsDe(n).some((e) => e.element || e.detail);
  // Shifts : la chambre et le nom du client juste sous le titre
  const cl = client && avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '';
  return `${titreLigneHTML(n)}${cl || pastilles ? `<span class="sh-pastilles">${pastilles}${cl ? `<small class="sh-sous-titre">${cl}</small>` : ''}</span>` : ''}${elementsHTML(n, sansTitre && estNouveau(n) ? '<i class="sh-nouveau" title="Du nouveau depuis ta dernière visite"></i>' : '')}${dernierComHTML(n)}${spaHTML(n)}${n.spa?.heure && echeanceDe(n) === n.spa.date ? '' : enReparation() ? echeanceHTML(n) : ''}`;   // Shifts : l'échéance est dans la pastille de statut
}
const ligneElementHTML = (e, i) => `
          <div class="sh-elements__ligne">
            <input type="text" class="sh-select" data-el-k="element" value="${esc(e.element || '')}" placeholder="Élément (ex. : radiateur)" aria-label="Élément" autocomplete="off">
            <input type="text" class="sh-select" data-el-k="detail" value="${esc(e.detail || '')}" placeholder="Information (ex. : ne chauffe plus)" aria-label="Information sur l'élément" autocomplete="off">
            <button type="button" class="sh-elements__suppr" data-el-suppr="${i}" aria-label="Retirer cet élément" title="Retirer">×</button>
          </div>`;
// Lit les lignes d'éléments de la fenêtre (on garde celles où quelque chose est écrit)
const lireElements = (main) => [...main.querySelectorAll('.sh-elements__ligne')].map((l) => ({
  element: l.querySelector('[data-el-k="element"]').value.trim(), detail: l.querySelector('[data-el-k="detail"]').value.trim() }));
// Shifts : chambre · client dans la pastille de catégorie, sous son nom (pas en gras)
const clientCat = (n) => {
  const t = avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '';
  return t ? `<span class="sh-cat__client">${t}</span>` : '';
};
// Sous la catégorie, en petit, sur une seule ligne : la chambre puis le nom du client (seulement ce qui est renseigné)
const clientBadges = (n) => {
  const t = avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '';
  return t ? `<span class="sh-client">${t}</span>` : enReparation() ? '<span class="sh-client rp-sans" title="Lieu non renseigné">—</span>' : '';
};
const KEY = 'reception-plus.shifts';

const lireTaches = () => { try { return JSON.parse(localStorage.getItem('reception-plus.shifts')) || []; } catch { return []; } };
const chiffres = (v) => String(v || '').replace(/\D/g, '');
// Le numéro de chambre est cité dans le texte (« 105 : … », « ch. 105 ») ; pas un prix (« 116€ ») ni un morceau d'un autre nombre
const citee = (texte, numero) => new RegExp(`(^|[^\\d])${numero}(?![\\d,.]?\\d|\\s*(€|euros?|%))`, 'i').test(texte || '');

/** Tâches pas encore traitées d'une chambre, pour les points du plan de l'hôtel (numéro de chambre renseigné sur la tâche). */
export function tachesChambre(numero, cats = ['technique', 'menage']) {
  return lireTaches().filter((n) => !n.traite && cats.includes(n.cat) && chiffres(n.client?.chambre) && chiffres(n.client.chambre) === chiffres(numero))
    .map((n) => ({ ...n, categorie: catDe(n.cat) }));
}

/** Historique d'une chambre : l'état de la chambre (tâches Technique : ce qui est cassé, réparé), pas ses clients.
 *  En cours et traitées, de la plus récente à la plus ancienne. Compte la chambre renseignée sur la tâche,
 *  et à défaut le numéro cité dans le texte (anciennes tâches). */
export function historiqueChambre(numero, cats = ['technique']) {
  const num = chiffres(numero);
  if (!num) return [];
  return lireTaches()
    .filter((n) => cats.includes(n.cat))
    .filter((n) => (chiffres(n.client?.chambre) ? chiffres(n.client.chambre) === num : citee(`${n.titre || ''} ${n.texte || ''}`, num)))
    .sort((a, b) => b.cree.localeCompare(a.cree))
    .map((n) => ({ ...n, categorie: catDe(n.cat) || null }));
}
const KEY_MOI = 'reception-plus.moi';
// Personne connectée sur cet appareil (choisie dans la barre du haut, js/moi.js) : plus besoin de la redemander
// Elias a été renommé Armand : un poste resté connecté en « Elias » passe automatiquement en « Armand »
if (localStorage.getItem(KEY_MOI) === 'Elias') localStorage.setItem(KEY_MOI, 'Armand');
export const moiActuel = () => localStorage.getItem(KEY_MOI) || '';
// Nouveautés (repère discret) : une info qu'un collègue a créée, commentée ou fait avancer depuis la dernière fois
// qu'on l'a ouverte sur cet appareil. Au premier passage, tout compte comme déjà vu.
const KEY_VU = 'reception-plus.vu';
const vus = () => { try { return JSON.parse(localStorage.getItem(KEY_VU)) || null; } catch { return null; } };
if (typeof localStorage !== 'undefined' && !vus()) localStorage.setItem(KEY_VU, JSON.stringify({ _depuis: new Date().toISOString() }));
function marquerVu(id) { const v = vus() || {}; v[id] = new Date().toISOString(); localStorage.setItem(KEY_VU, JSON.stringify(v)); }
function estNouveau(n) {
  const moi = moiActuel();
  const evts = [[n.auteur, n.cree], [n.enCours?.par, n.enCours?.le], [n.traite?.par, n.traite?.le], ...(n.commentaires || []).map((c) => [c.par, c.le])]
    .filter(([par, le]) => le && par !== moi).map(([, le]) => le);
  if (!evts.length) return false;
  const v = vus() || {};
  return evts.sort().at(-1) > (v[n.id] || v._depuis || '');
}

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (list) => sauver('shifts', list);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Le shift en cours et le jour affiché par défaut : le jour du calendrier, dès minuit (avant 7h, le shift est la nuit). */
function current(now = new Date()) {
  const h = now.getHours();
  if (h < SHIFTS[0].debut) return { shift: 'nuit', jour: iso(now) };
  return { shift: [...SHIFTS].reverse().find((x) => h >= x.debut).id, jour: iso(now) };
}

// État de la page : jour affiché (null = aujourd'hui), ligne dont on choisit « traité par », fenêtre ouverte
const ui = { jour: null, traiter: null, edit: null, shift: null, moi: '', cat: '', client: {}, filtres: { cat: [], statut: [], echeance: [], prio: [] }, echeance: 'asap', prio: 0, suppr: false, classer: 'statut', sens: 'asc' };
// Deux façons de voir le tableau (choix gardé sur ce poste) : « liste » (colonnes Catégorie, Info, Statut, Priorité)
// ou « categories » (un bloc par catégorie qui a des infos pas encore traitées, avec Info, Statut, Priorité)
const KEY_VUE = 'reception-plus.shifts-vue';
const vueCategories = () => !enReparation() && localStorage.getItem(KEY_VUE) === 'categories';
const jourAffiche = () => ui.jour || current().jour;
const decaler = (j, n) => { const d = new Date(j + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };

const heure = (t) => { const d = new Date(t); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
const jourCourt = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
// avecAnnee = false : en-tête de la page (« Dimanche 29 novembre », tient à côté du titre ; l'année est dans le calendrier)
function dateLongue(j, avecAnnee = true) {
  const s = new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(avecAnnee ? { year: 'numeric' } : {}) });
  return s[0].toUpperCase() + s.slice(1);
}
const ordreShift = (id) => SHIFTS.findIndex((s) => s.id === id);
// Report d'un shift à l'autre : une info reste visible à partir du shift où elle a été saisie,
// puis sur chaque shift suivant tant qu'elle n'est pas traitée (jusqu'au shift en cours).
// Une info traitée s'arrête au shift où elle l'a été. Un créneau = jour + rang du shift, comparable en texte.
const creneau = (jour, shift) => `${jour}|${ordreShift(shift)}`;
// Une info traitée entre minuit et 7h l'a été pendant la nuit commencée la veille : elle compte pour la veille
// (ex. traitée le 29 à 0h46 → traitée pendant la nuit du 28)
const creneauDe = (t) => {
  const d = new Date(t);
  if (d.getHours() < SHIFTS[0].debut) { d.setDate(d.getDate() - 1); return creneau(iso(d), 'nuit'); }
  const c = current(d); return creneau(c.jour, c.shift);
};
const premier = (n) => creneau(n.jour, n.shift);
function dernier(n) {
  const fin = n.traite ? creneauDe(n.traite.le) : creneau(current().jour, current().shift);
  return fin > premier(n) ? fin : premier(n);
}
// Sur ce créneau, l'info a été reportée au shift suivant (ce n'est pas son dernier créneau)
const reportee = (n, c) => c < dernier(n);

// Échéance : « asap » ou une date (AAAA-MM-JJ). Les anciennes tâches sans échéance sont traitées comme ASAP.
const echeanceDe = (n) => n.echeance || 'asap';
// Par défaut une info est à traiter tout de suite (rien d'affiché) ; une date n'apparaît que si on en a choisi une
function echeanceHTML(n) {
  const e = echeanceDe(n);
  if (e === 'asap') return '';
  const auj = iso(new Date());
  const cls = n.traite ? 'sh-pour--fini' : e < auj ? 'sh-pour--retard' : e === auj ? 'sh-pour--jour' : '';
  return `<small class="sh-pour ${cls}">${e === auj ? "Pour aujourd'hui" : `Pour le ${esc(jourCourt(e))}`}${!n.traite && e < auj ? ' · en retard' : ''}</small>`;
}
// Priorité : Haute (3), Moyenne (2), Faible (1), ou aucune (0). Les anciennes valeurs en étoiles (4, 5) comptent comme Haute.
// Affichée en étoiles : 3 = haute, 2 = moyenne, 1 = faible
const PRIORITES = [{ v: 3, libelle: '★★★', nom: 'Haute', cls: 'is-haute' }, { v: 2, libelle: '★★☆', nom: 'Moyenne', cls: 'is-moyenne' }, { v: 1, libelle: '★☆☆', nom: 'Faible', cls: 'is-faible' }];
const prioDe = (n) => Math.min(n.priorite || 0, 3);
const prioInfo = (k) => PRIORITES.find((p) => p.v === k);
function prioHTML(n) {
  const p = prioInfo(prioDe(n));
  // 3 étoiles cliquables : un clic sur la 1re, 2e ou 3e étoile = priorité faible, moyenne ou haute (plus de « sans priorité »)
  const k = prioDe(n);
  return `<span class="sh-etoiles" role="group" aria-label="Priorité ${p ? p.nom.toLowerCase() : 'aucune'}">${[1, 2, 3].map((v) =>
    `<button type="button" class="sh-etoile ${v <= k ? 'is-pleine' : ''}" data-prio-set="${n.id}" data-val="${v}" title="Priorité ${prioInfo(v).nom.toLowerCase()}" aria-label="Priorité ${prioInfo(v).nom.toLowerCase()}">★</button>`).join('')}</span>`;
}
// Pour le tri : les infos pour une date future passent après les autres (la plus proche d'abord)
const futur = (n) => echeanceDe(n) !== 'asap' && echeanceDe(n) > iso(new Date());

function ligne(n, jour, c, sansCat = false) {
  // Trois statuts : À traiter → En cours (quelqu'un s'en occupe) → Traité.
  // Sur un shift déjà passé où l'info n'a pas été traitée : « Reportée » (on la traite sur le dernier shift où elle apparaît).
  const report = reportee(n, c);
  // Échéance : juste la date (JJ/MM) sous le statut, dans la même pastille (en rouge si en retard)
  const e = echeanceDe(n), aujIso = iso(new Date());
  const avecDate = e !== 'asap' && !(n.spa?.heure && e === n.spa.date);
  // Vue Liste : l'échéance dans sa propre pastille, sous le statut (verte si la date n'est pas passée, orange si elle l'est)
  const echeanceAPart = !enReparation();
  const retard = avecDate && !n.traite && e < aujIso;
  const pastilleEcheance = echeanceAPart && avecDate ? `<span class="sh-echeance ${retard ? 'is-retard' : ''}" title="Échéance : ${esc(jourCourt(e))}${retard ? ' (dépassée)' : ''}">${new Date(e + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>` : '';
  // Vue Catégorie : chambre · client en pastille grise tout en bas de la carte (sous statut, échéance et priorité)
  const ch = sansCat && !enReparation() && avecClient(n.cat) ? (n.client?.chambre || '').trim() : '';
  const nom = sansCat && !enReparation() && avecClient(n.cat) ? (n.client?.nom || '').trim() : '';
  const qui = sansCat && !enReparation() && avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '';
  // Sans échéance, la case du milieu (entre statut et étoiles) prend la chambre, sinon le nom ; s'il y a les deux, le nom reste en bas
  const milieu = !avecDate ? (ch || nom) : '';
  const enBas = avecDate ? qui : ch && nom ? esc(nom) : '';
  const clientMilieu = milieu ? `<small class="sh-sous-titre sh-milieu" title="${esc(milieu)}">${esc(milieu)}</small>` : '';
  const clientCarte = enBas ? `<span class="sh-pied-client"><small class="sh-sous-titre">${enBas}</small></span>` : '';
  // Vue Catégorie : la même pastille en abrégé (« 7 déc. »), en haut de la carte entre le statut et les étoiles
  const echeanceCourte = pastilleEcheance && sansCat ? pastilleEcheance.replace(/>[^<]*<\/span>$/, `>${new Date(e + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>`) : '';
  const dateSt = avecDate && !echeanceAPart ? `<span class="sh-statut__date ${!n.traite && e < aujIso ? 'is-retard' : ''}" title="Échéance : ${esc(jourCourt(e))}">${e.slice(8, 10)}/${e.slice(5, 7)}</span>` : '';
  const clsDate = avecDate && !echeanceAPart ? ' sh-statut--date' : '';
  const ouvert = !report && ui.traiter === n.id && !n.traite;
  const statut = report
    ? `<span class="sh-statut is-report${clsDate}" title="Pas traitée ce jour-là : reportée au lendemain">Reportée${dateSt}</span>`
    : n.traite
    ? `<button type="button" class="sh-statut is-done${clsDate}" data-rouvrir="${n.id}" title="Remettre « à traiter »">Traité${dateSt}</button>`
    : n.enCours
      ? `<button type="button" class="sh-statut is-cours${clsDate} ${ouvert ? 'is-on' : ''}" data-traiter="${n.id}" title="Cliquer : traité">${EN_COURS()}${dateSt}</button>`
      : `<button type="button" class="sh-statut${clsDate} ${ouvert ? 'is-on' : ''}" data-traiter="${n.id}" title="Cliquer : en cours">À traiter${dateSt}</button>`;
  // Réparation : seulement l'étape actuelle (À traiter, En cours, Terminé) ; un clic ouvre le menu des 3 étapes
  const etape = n.traite ? 2 : n.enCours ? 1 : 0;
  const avancement = enReparation() && !report
    ? `<button type="button" class="rp-etape rp-etape--${etape} is-actuelle" data-etape-menu="${n.id}" data-val="${etape}" aria-haspopup="listbox" title="${esc(ETAPES_REP[etape])} — changer l'avancement">${['À traiter', 'En cours', 'Terminé'][etape]}</button>` : '';
  const noms = (attr) => EQUIPE.map((p) => `<button type="button" class="sh-chip" ${attr}="${n.id}" data-par="${esc(p)}">${esc(p)}</button>`).join('');
  const choix = ouvert ? `
    <li class="sh-ligne sh-ligne--choix">
      ${moiActuel()
        ? `<span class="sh-choix">${n.enCours ? '' : `<button type="button" class="sh-chip" data-encours="${n.id}" data-par="${esc(moiActuel())}">${enReparation() ? 'Message envoyé à Waly' : 'Je m\'en occupe'}</button>`}<button type="button" class="sh-chip" data-traite="${n.id}" data-par="${esc(moiActuel())}">Traité</button>`
        : `${n.enCours ? '' : `<span class="sh-choix">${EN_COURS()} par ${noms('data-encours')}</span>`}
      <span class="sh-choix">Traité par ${noms('data-traite')}`}
        ${n.enCours ? `<button type="button" class="sh-lien" data-rouvrir="${n.id}">Remettre à traiter</button>` : ''}
        <button type="button" class="sh-lien" data-traiter="">Annuler</button></span>
    </li>` : '';
  // Vue Liste : la catégorie (et chambre · client) dans un bloc à sa couleur, à gauche du texte, sur toute la hauteur de la carte ;
  // son bord droit remonte en biais, puis un liseré fin de la même couleur file en haut jusqu'au coin droit
  // Réparation : même bande, avec le lieu (pastille ardoise) à la place de la catégorie, puis le nom du client s'il y en a un
  const bandeCat = !sansCat;
  const rep = enReparation();
  const lieu = rep ? (n.client?.chambre || '').trim() : '';
  const tCl = bandeCat && (rep ? (n.client?.nom || '').trim() && esc(n.client.nom.trim()) : avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '');
  const couleurBande = rep ? 'var(--c-ardoise-f)' : catDe(n.cat)?.fond || 'var(--tint)';
  const texteBande = rep ? 'var(--c-ardoise-t)' : catDe(n.cat)?.texte || 'var(--muted)';
  const titreBande = rep ? (lieu || 'Lieu ?') : catDe(n.cat)?.libelle || 'Sans catégorie';
  const bandeClient = bandeCat ? `<span class="sh-bande-client" style="--f:${couleurBande};--t:${texteBande}"><span title="${esc(titreBande)}">${esc(titreBande)}</span>${tCl ? `<span class="sh-bande-client__qui">${tCl}</span>` : ''}</span>` : '';
  return `
    <li class="sh-ligne ${n.traite && !report ? 'is-done' : ''} ${report ? 'is-report' : ''} ${bandeClient ? 'has-bande' : ''}"${bandeClient ? ` style="--f:${couleurBande}"` : ''}>${bandeClient}
      ${sansCat || bandeCat ? '' : `<span class="sh-categorie">${catDe(n.cat) && !enReparation() ? `<span class="sh-cat" style="--f:${catDe(n.cat).fond};--t:${catDe(n.cat).texte}">${esc(catDe(n.cat).libelle)}</span>` : ''}${enReparation() ? clientBadges(n) : ''}</span>`}
      <button type="button" class="sh-info" data-ouvrir="${n.id}" title="Modifier">${sansCat && enReparation() ? clientBadges(n) : ''}${ligneInfoHTML(n, false)}</button>
      ${sansCat && !enReparation()
        // vue Catégorie : les étoiles dans la pastille de statut, à droite
        ? `${avecDate ? `<span title="Échéance : ${esc(jourCourt(e))}" class="sh-pied-echeance ${!n.traite && e < aujIso ? 'is-retard' : ''}">${e.slice(8, 10)}/${e.slice(5, 7)}</span>` : ''}<span class="sh-col-statut sh-haut-carte">${statut}${echeanceCourte}${clientMilieu}<span class="sh-etoiles-haut">${prioHTML(n)}</span></span>${clientCarte}`
        : `<span class="sh-col-statut">${avancement || statut}${pastilleEcheance}</span>
      <span class="sh-prio">${prioHTML(n)}</span>`}
    </li>${choix}`;
}

// Ordre d'affichage : d'abord ce qui reste à faire (à traiter ou en cours, mêlés), puis ce qui est traité

function tableauHTML() {
  const rep = enReparation();
  const j = jourAffiche();
  const auj = rep || j === current().jour;
  const all = load().filter(duMode);
  // Ordre : ce qui reste à faire, les plus prioritaires (étoiles) d'abord, puis la plus récemment saisie ;
  // les infos prévues pour une date future après (la plus proche d'abord) ; les traitées à la fin
  // « Classer par » (titres de colonnes Statut / Priorité) : statut = à traiter, en cours, traité ; priorité = la plus haute d'abord
  const rangStatut = (n) => (n.traite ? 2 : n.enCours ? 1 : 0);
  const parDate = (a, b) => (futur(a) - futur(b)) || (futur(a) && echeanceDe(a).localeCompare(echeanceDe(b))) || b.cree.localeCompare(a.cree);
  // Priorité : 1er clic = ordre croissant (faible → haute), 2e clic = décroissant (haute → faible)
  const sensPrio = ui.sens === 'desc' ? -1 : 1;
  const tri = ui.classer === 'prio'
    ? (a, b) => (sensPrio * (prioDe(a) - prioDe(b))) || (rangStatut(a) - rangStatut(b)) || parDate(a, b)
    : (a, b) => (rangStatut(a) - rangStatut(b)) || (prioDe(b) - prioDe(a)) || parDate(a, b);
  // Une seule liste par jour : les infos visibles sur au moins un shift du jour (dont celles reportées des jours d'avant).
  // Le statut est celui de la fin du jour : « Reportée » si l'info est passée au lendemain sans être traitée.
  // Réparation : toutes, sans notion de jour (ni « Reportée »)
  const debutJour = creneau(j, SHIFTS[0].id);
  const finJour = rep ? '9999' : creneau(j, SHIFTS[SHIFTS.length - 1].id);
  const duJourTout = all.filter((n) => rep || (premier(n) <= finJour && dernier(n) >= debutJour))
    .sort((a, b) => (reportee(a, finJour) - reportee(b, finJour)) || tri(a, b));
  // Filtres (catégorie, statut, échéance) : le compteur reste celui du jour, la liste ne montre que ce qui correspond
  const f = ui.filtres;
  const statutDe = (n) => (reportee(n, finJour) ? 'reportee' : n.traite ? 'traite' : n.enCours ? 'encours' : 'atraiter');
  const echeanceCle = (n) => {
    const e = echeanceDe(n); const a = iso(new Date());
    return e === 'asap' ? 'asap' : e < a ? 'retard' : e === a ? 'jour' : 'avenir';
  };
  // Filtres à cases à cocher : plusieurs choix par colonne (aucune case cochée = tout)
  const ok = (liste, v) => !liste.length || liste.includes(v);
  // Vue Liste (Shifts) : un seul filtre, les statuts affichés (bouton « Statut », comme la vue Catégorie) ; on peut aussi classer par priorité
  const liste = !rep && !vueCategories();
  const affichees = liste ? duJourTout.filter((n) => ok(f.statut, statutDe(n)))
    : duJourTout.filter((n) => ok(f.cat, n.cat) && ok(f.statut, statutDe(n)) && ok(f.echeance, echeanceCle(n)) && ok(f.prio, String(prioDe(n))));
  const filtre = liste ? f.statut.length : f.cat.length || f.statut.length || f.echeance.length || f.prio.length;
  // Bouton « Statut » (Liste et Catégorie) : un clic ouvre le menu des statuts à afficher (plusieurs possibles, aucun = tous)
  const STATUTS_VUE = [['atraiter', 'À traiter', ''], ['encours', EN_COURS(), 'is-cours'], ['traite', 'Traité', 'is-done'], ['reportee', 'Reportée', 'is-report']];
  OPTIONS_FILTRE.statut = STATUTS_VUE.map(([k, l]) => [k, l, STYLE_STATUT[k] || '--f:var(--c-ardoise-f);--t:var(--c-ardoise-t)']);
  const nbSt = f.statut.length;
  const boutonStatut = `<button type="button" class="sh-classer sh-barre-cat__statut ${nbSt ? 'is-on' : ''}" data-filtre-menu="statut" data-pastilles aria-haspopup="listbox" title="Choisir les statuts affichés">Statut${nbSt ? ` · ${nbSt}` : ''}</button>`;
  const visibles = duJourTout;
  // Compteur du jour affiché : une info reportée au lendemain compte comme « reportée », même si elle a été traitée plus tard
  const reportees = visibles.filter((n) => reportee(n, finJour)).length;
  const duJour = visibles.filter((n) => !reportee(n, finJour));
  const ouvertes = duJour.filter((n) => !n.traite && !n.enCours).length;
  const enCours = duJour.filter((n) => !n.traite && n.enCours).length;
  const faites = duJour.filter((n) => n.traite).length;
  const pl = (k, mot) => `${k} ${mot}${k > 1 ? 's' : ''}`;
  // Compteur en badges, aux couleurs des statuts : à traiter (jaune), en cours (bleu), traitées (vert), reportées (gris)
  // Compteurs = filtres : un clic n'affiche que ce statut (re-cliquer l'enlève)
  const badge = (k, cls, texte, st) => (k ? `<button type="button" class="sh-statut sh-compte ${cls} ${f.statut.length === 1 && f.statut[0] === st ? 'is-filtre' : ''}" data-compte-statut="${st}" title="N'afficher que celles-ci">${texte}</button>` : '');
  const compteur = !visibles.length ? `<span class="sh-compte__vide">${rep ? 'Aucune réparation' : auj ? 'Rien à traiter' : 'Aucune info ce jour-là'}</span>`
    : [badge(ouvertes, '', `${ouvertes} à traiter`, 'atraiter'), badge(enCours, 'is-cours', `${enCours} en cours`, 'encours'),
      badge(faites, 'is-done', pl(faites, 'traitée') + (auj ? '' : ' ce jour-là'), 'traite'), badge(reportees, 'is-report', pl(reportees, 'reportée') + ' au lendemain', 'reportee'),
      ouvertes || enCours || reportees ? '' : '<span class="sh-compte__vide">rien en attente</span>'].filter(Boolean).join('');
  const colonnes = rep ? `<div class="sh-colonnes"><span class="sh-col-info">${filtre ? `<span class="sh-filtres"><span class="sh-filtres__nb">${affichees.length} sur ${duJourTout.length}</span><button type="button" class="sh-lien" data-filtres-effacer>Effacer les filtres</button></span>` : ''}</span><span>${classerHTML('statut', rep ? 'Avancement' : 'Statut')}${selectFiltre('statut', rep ? 'Avancement' : 'Statut', [['atraiter', 'À traiter'], ['encours', EN_COURS()], ['traite', rep ? 'Terminé' : 'Traité'], ...(rep ? [] : [['reportee', 'Reportée']])])}</span><span>${classerHTML('prio', 'Priorité')}${selectFiltre('prio', 'Priorité', [['3', '★★★'], ['2', '★★☆'], ['1', '★☆☆']])}</span></div>` : `<div class="sh-colonnes"><span class="sh-col-info"></span><span>${boutonStatut}</span><span>${classerHTML('prio', 'Priorité')}</span></div>`;
  const plus = `<button type="button" class="sh-plus" data-nouvelle aria-label="${rep ? 'Nouvelle réparation' : 'Nouvelle info'}" title="${rep ? 'Nouvelle réparation' : 'Nouvelle info'}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        </button>`;
  const vide = filtre ? 'Aucune info ne correspond à ces filtres.' : rep ? 'Aucune réparation. Le + en haut à droite en ajoute une.' : `Aucune info ${auj ? "pour l'instant" : 'ce jour-là'}. Le + en haut à droite en ajoute une.`;
  // Réparations : le titre, un bouton « Plan de l'hôtel » qui fait apparaître le plan juste dessous (sans son titre), puis le tableau.
  // Le plan s'ouvre tout seul quand on arrive sur une chambre précise (#/reparation?chambre=…).
  const planOuvert = planVisible();
  if (rep) return `
    <header class="pagehead pagehead--tight rp-tete"><h1>Réparations</h1>
      <button type="button" class="rp-plan-btn ${planOuvert ? 'is-on' : ''}" data-rp-plan aria-expanded="${planOuvert}">${planOuvert ? 'Masquer le plan' : "Plan de l'hôtel"}</button></header>
    ${planOuvert ? planReparation() : ''}
    <section class="sh-bloc">
      <div class="sh-entete">${colonnes}${plus}</div>
      <ul class="sh-tableau">${affichees.map((n) => ligne(n, j, finJour)).join('') || `<li class="sh-vide">${vide}</li>`}</ul>
    </section>`;
  // Vue par catégorie : un bloc par catégorie où il reste au moins une info pas traitée (ou reportée), dans l'ordre des catégories ;
  // les infos sans catégorie à la fin. Dans chaque bloc : Info, Statut, Priorité (mêmes lignes que la liste).
  const groupes = [...categoriesDuMode(), { id: '', libelle: 'Sans catégorie', fond: '#CAD7E9', texte: '#424E5E' }]
    .map((c) => ({ c, infos: affichees.filter((n) => (c.id ? n.cat === c.id : !catDe(n.cat))) }))
    .filter((g) => g.infos.length && (f.statut.length || g.infos.some((n) => !n.traite || reportee(n, finJour))));
  // Vue Catégorie : barre au-dessus des colonnes = choix des statuts affichés (plusieurs possibles, aucun = tous)
  // et classement par priorité (croissant / décroissant), comme le titre de colonne de la liste
  const barreCat = `<div class="sh-barre-cat">${boutonStatut}${classerHTML('prio', 'Priorité')}</div>`;
  // Une colonne par catégorie, côte à côte ; dans chaque colonne, une ligne par info (info, puis statut et priorité)
  const parCategorie = groupes.length ? `
    <div class="sh-entete sh-entete--groupes">${plus}</div>
    ${barreCat}
    <div class="sh-colonnes-cat">${groupes.map((g) => `
      <section class="sh-groupe">
        <h2 class="sh-groupe__titre"><span class="sh-cat" style="--f:${g.c.fond};--t:${g.c.texte}">${esc(g.c.libelle)}</span></h2>
        <ul class="sh-tableau">${g.infos.map((n) => ligne(n, j, finJour, true)).join('')}</ul>
      </section>`).join('')}
    </div>` : `
    ${f.statut.length ? barreCat : ''}<section class="sh-bloc"><div class="sh-entete">${plus}</div><ul class="sh-tableau"><li class="sh-vide">${filtre ? 'Aucune info ne correspond à ces filtres.' : `Rien en attente ${auj ? "pour l'instant" : 'ce jour-là'}. Le + en haut à droite en ajoute une.`}</li></ul></section>`;
  const vueCat = vueCategories();
  // À droite de la date : seule la vue du tableau en cours (Liste ou Catégorie) avec une petite flèche ; un clic propose l'autre
  // Liste / Catégorie : sélecteur segmenté, un seul clic pour basculer
  const basculeVue = vueChecklist() ? `<div class="sh-droite">${choixChecklistHTML()}</div>` : `<div class="sh-droite"><span class="seg" role="group" aria-label="Affichage du tableau">${[['liste', 'Liste'], ['categories', 'Catégorie']].map(([k, l]) => {
    const on = (k === 'categories') === vueCat;
    return `<button type="button" class="seg__btn ${on ? 'is-on' : ''}" data-sh-vue="${k}" aria-pressed="${on}">${l}</button>`; }).join('')}</span></div>`;
  // En-tête : la date du jour, en grand, centrée, flèches de part et d'autre (pas de titre « Shifts »)
  return `
    <header class="pagehead pagehead--tight sh-tete"><h1 class="sr-only">Shifts</h1>
    <div class="sh-gauche">${vueMenuHTML()}</div>
    <nav class="sh-date" aria-label="Jour affiché">
      <button type="button" class="sh-fleche" data-jour="-1" aria-label="Jour précédent" title="Jour précédent">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <label class="sh-date__libelle" title="Choisir une date">
        <span class="sh-date__jour" title="${esc(dateLongue(j))}">${esc(dateLongue(j, false))}</span>
      </label>
      <button type="button" class="sh-fleche" data-jour="1" aria-label="Jour suivant" title="Jour suivant">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      ${auj ? '' : '<button type="button" class="sh-auj-lien" data-jour="0">Revenir à aujourd\'hui</button>'}
    </nav>
    ${basculeVue}</header>
    ${checklistsHTML(j, { badge: spaBadgeHTML(), corps: () => spaDansShifts(j) })}
    ${vueCat ? `<div class="sh-groupes" ${vueChecklist() ? 'hidden' : ''}>${parCategorie}</div>` : `
    <section class="sh-bloc" ${vueChecklist() ? 'hidden' : ''}>
      <div class="sh-entete">${colonnes}${plus}</div>
      <ul class="sh-tableau">${affichees.map((n) => ligne(n, j, finJour)).join('') || `<li class="sh-vide">${vide}</li>`}</ul>
    </section>`}`;
}

// Titre de colonne cliquable : classe le tableau par cette colonne (le classement actif est souligné)
// Priorité : une flèche indique le sens (↑ croissant, ↓ décroissant) ; re-cliquer inverse
const classerHTML = (k, libelle) => {
  const on = ui.classer === k, fl = on && k === 'prio' ? (ui.sens === 'desc' ? ' ↓' : ' ↑') : '';
  const titre = k === 'prio' ? (on ? (ui.sens === 'desc' ? 'Priorité décroissante — cliquer pour revenir à l\'ordre par défaut' : 'Priorité croissante — cliquer pour décroissante') : 'Classer par priorité (croissante)') : `Classer par ${libelle.toLowerCase()}`;
  return `<button type="button" class="sh-classer ${on ? 'is-on' : ''}" data-classer="${k}" aria-pressed="${on}" title="${titre}">${libelle}${fl}</button>`;
};

// Petit bouton à droite du titre de colonne : ouvre le menu de Réception+ (js/menuliste.js) pour choisir le filtre
function selectFiltre(k, libelle, options) {
  OPTIONS_FILTRE[k] = options;
  const on = ui.filtres[k];
  const choix = options.filter(([v]) => on.includes(v)).map(([, l]) => l).join(', ');
  return `<button type="button" class="sh-col-filtre ${on.length ? 'is-on' : ''}" data-filtre-menu="${k}" aria-haspopup="listbox"
    aria-label="Filtrer par ${libelle.toLowerCase()}${choix ? ` (${esc(choix)})` : ''}" title="${choix ? esc(choix) : `Filtrer : ${libelle.toLowerCase()}`}">
    ${on.length ? `<b>${on.length}</b>` : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'}</button>`;
}
const OPTIONS_FILTRE = {};

const chips = (name, items, on) => items.map(([v, l]) =>
  `<button type="button" class="sh-chip ${v === on ? 'is-on' : ''}" data-${name}="${esc(v)}" aria-pressed="${v === on}">${esc(l)}</button>`).join('');

// Fil d'une info, comme une conversation : l'information en premier message (toujours en haut, modifiable),
// puis, dans l'ordre de l'heure, les réponses (bulles) et les changements de statut (petites lignes)
// sans le jour de la semaine : « 07/12 21h49 »
const quand = (t) => { const d = new Date(t); return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} ${heure(t)}`; };
// Pastille ronde avec l'initiale : chaque message du fil (et le champ Répondre) commence par elle
const avatar = (nom) => `<span class="sh-avatar" aria-hidden="true">${esc((nom || '?')[0])}</span>`;
const message = (nom, le, corps, cls = '') => `
          <div class="sh-msg ${cls}">${avatar(nom)}<div class="sh-msg__corps"><p class="sh-msg__tete"><b>${esc(nom || '')}</b>${le ? ` · ${esc(le)}` : ''}</p>${corps}</div></div>`;
// Ses propres messages (même prénom que la personne connectée) : icônes Modifier (stylo) et Supprimer (poubelle).
const ICO_STYLO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.9 3.6a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L9 18.5 4 20l1.5-5z"/><path d="M14.5 6l3.5 3.5"/></svg>';
const ICO_POUBELLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
// Clé d'un message : 'info' pour le premier (n.texte), sinon l'heure du commentaire (c.le).
const texteMsg = (t) => esc(t).replace(/\n/g, '<br>');
function corpsMsg(n, cle, par, texte, modifie) {
  const moi = moiActuel() && par === moiActuel();
  if (moi && ui.comEdit === cle) return `
    <textarea class="sh-com-edit" data-com-cle="${esc(cle)}" rows="2" aria-label="Modifier le commentaire">${esc(texte || '')}</textarea>
    <p class="sh-com-actions"><button type="button" class="sh-lien" data-com-ok="${esc(cle)}">Enregistrer</button><button type="button" class="sh-lien" data-com-annuler>Annuler</button></p>`;
  const corps = texte ? `<p class="sh-msg__texte">${texteMsg(texte)}${modifie ? ' <span class="sh-com-modif">(modifié)</span>' : ''}</p>`
    : `<p class="sh-msg__texte sh-msg__texte--auto">Info saisie, sans détail.</p>`;
  if (!moi) return corps;
  // petites icônes stylo et poubelle, sur la ligne du prénom, tout à droite ; la confirmation de suppression sous le texte
  const icones = `<span class="sh-com-icones"><button type="button" class="sh-com-ico" data-com-modifier="${esc(cle)}" title="Modifier" aria-label="Modifier">${ICO_STYLO}</button>${texte ? `<button type="button" class="sh-com-ico sh-com-ico--suppr" data-com-suppr="${esc(cle)}" title="Supprimer" aria-label="Supprimer">${ICO_POUBELLE}</button>` : ''}</span>`;
  const confirmer = ui.comSuppr === cle
    ? `<p class="sh-com-actions"><span class="sh-com-q">Supprimer ce commentaire ?</span><button type="button" class="sh-lien sh-lien--danger" data-com-suppr-ok="${esc(cle)}">Oui, supprimer</button><button type="button" class="sh-lien" data-com-annuler>Non</button></p>` : '';
  return `${icones}${corps}${confirmer}`;
}
function suiteFilHTML(n) {
  const l = [];
  // (le passage « En cours » n'est pas affiché dans le fil : seule la pastille de statut l'indique)
  if (n.traite) l.push({ t: n.traite.le, h: `<p class="sh-msg__tete sh-evt sh-evt--fait"><b>Traité par ${esc(n.traite.par)}</b> · ${esc(quand(n.traite.le))}</p>` });
  for (const c of n.commentaires || []) {
    l.push({ t: c.le, h: message(c.par, quand(c.le), corpsMsg(n, c.le, c.par, c.texte, c.modifie)) });
  }
  return l.sort((a, b) => a.t.localeCompare(b.t)).map((x) => x.h).join('');
}
// Dans le tableau, sous le titre : le premier commentaire, en petit
function dernierComHTML(n) {
  // tableau : seulement le premier commentaire (le texte de la personne qui a saisi l'info), sans nom ni heure.
  // Le texte de l'info est ce premier commentaire dès que l'info a un titre ou des éléments en panne.
  const aEntete = n.titre || (avecElement(n.cat) && elementsDe(n).length);
  const c = aEntete ? (n.texte || (n.commentaires || [])[0]?.texte) : (n.commentaires || [])[0]?.texte;
  // Réparation : pas de description dans le tableau (elle reste dans la fiche)
  return c && !enReparation() ? `<small class="sh-com">${esc(c)}</small>` : '';
}

// Fenêtre d'une info : le statut, modifiable comme la priorité. Sur une info existante, passer « En cours » ou « Traité »
// demande qui ; sur une nouvelle info, c'est la personne qui la saisit.
const STATUTS_FORM_ = () => [['atraiter', 'À traiter', ''], ['encours', EN_COURS(), 'is-cours'], ['traite', 'Traité', 'is-done']];
const statutActuel = (n) => (n.traite ? 'traite' : n.enCours ? 'encours' : 'atraiter');
function statutFormHTML(n) {
  const besoinPar = !!n && !moiActuel() && ui.statut !== statutActuel(n) && ui.statut !== 'atraiter';
  return `
        <div class="sh-reglage sh-statut-par" ${besoinPar ? '' : 'hidden'}><span class="sh-intitule">C'est qui ?</span>
          <div class="sh-chips">${EQUIPE.map((p) => `<button type="button" class="sh-chip ${ui.statutPar === p ? 'is-on' : ''}" data-statut-par="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>`;
}
// Priorité et statut de la fiche : une pastille avec la valeur actuelle ; un clic ouvre le menu du site pour la changer
const STYLE_PRIO = { 3: '--f:#FEC6C1;--t:#7E302D', 2: '--f:#FFC9A9;--t:#793800', 1: '--f:#CAD7E9;--t:#424E5E' };
const STYLE_STATUT = { atraiter: '--f:#FFC9A9;--t:#793800', encours: '--f:#AFDCFF;--t:#03527D', traite: '--f:#ADE7BA;--t:#015D2D' };
// Fiche : priorité en 3 étoiles cliquables (comme sur la ligne du tableau), pas de menu déroulant
function prioChoixHTML() {
  const p = prioInfo(ui.prio);
  return `<span class="sh-etoiles sh-etoiles--fiche" role="group" aria-label="Priorité ${p ? p.nom.toLowerCase() : 'aucune'}">${[1, 2, 3].map((v) =>
    `<button type="button" class="sh-etoile ${v <= ui.prio ? 'is-pleine' : ''}" data-prio-fiche="${v}" title="Priorité ${prioInfo(v).nom.toLowerCase()}" aria-label="Priorité ${prioInfo(v).nom.toLowerCase()}">★</button>`).join('')}</span>`;
}
function statutChoixHTML() {
  const [, l, cls] = STATUTS_FORM_().find(([v]) => v === ui.statut);
  return `<button type="button" class="sh-statut sh-choix-pill ${cls}" data-statut-choix title="Cliquer : statut suivant">${l}</button>`;
}

function fenetreHTML() {
  const n = ui.edit ? load().find((x) => x.id === ui.edit) : null;
  // Nouvelle info sans personne connectée : « Se connecter » (un clic sur son prénom), puis la fenêtre de la tâche
  if (!n && !ui.moi) {
    return `
    <div class="sh-form sh-qui">
      <button type="button" class="sh-fermer" data-fermer aria-label="Fermer" title="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <h2 class="sh-form__titre">Se connecter</h2>
      <p class="sh-form__date">Choisis ton prénom, il restera en haut de la page.</p>
      <div class="sh-qui__noms">${EQUIPE.map((p) => `<button type="button" class="sh-qui__nom" data-moi="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    </div>`;
  }
  return `
    <form class="sh-form" id="sh-form" method="dialog" autocomplete="off">
      <button type="button" class="sh-fermer" data-fermer aria-label="Fermer" title="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <h2 class="sh-form__titre">${enReparation() ? (n ? 'Modifier la réparation' : 'Nouvelle réparation') : n ? "Modifier l'info" : 'Nouvelle info'}</h2>
      <div class="sh-groupe sh-groupe--client">
        <label ${enReparation() ? 'style="display:none"' : ''}><span class="sh-intitule">Catégorie</span>
          <button type="button" id="sh-categorie" class="sh-select sh-select--menu ${catDe(ui.cat) ? 'has-cat' : ''}" style="${catStyle(ui.cat)}" aria-haspopup="listbox" data-cat-menu>${catDe(ui.cat) ? esc(catDe(ui.cat).libelle) : 'Choisir…'}</button></label>
        <label class="sh-titre-champ"><span class="sh-intitule">${enReparation() ? 'Objet en panne' : 'Titre'}</span>
          <input type="text" id="sh-titre" class="sh-select" value="${esc(n ? (n.titre || '') : (ui.titre || ''))}" placeholder="${esc(exemple(ui.cat, 0))}" autocomplete="off"></label>
        ${enReparation() ? `<label class="sh-description-champ"><span class="sh-intitule">Description</span>
          <textarea id="sh-description" class="sh-select" rows="2" placeholder="${esc(exemple(ui.cat, 1))}">${esc(n ? (n.texte || '') : '')}</textarea></label>` : ''}
        <div class="sh-element-champ" id="sh-element-champ" ${avecElement(ui.cat) && !enReparation() ? '' : 'hidden'}><span class="sh-intitule">Qu'est-ce qui est en panne ?</span>
          <div class="sh-elements">${(ui.elements.length ? ui.elements : [{}]).map(ligneElementHTML).join('')}</div>
          <button type="button" class="sh-lien sh-elements__ajout" data-el-ajout>+ Ajouter un élément</button></div>
        <div class="sh-client-champs" id="sh-client" ${avecClient(ui.cat) ? '' : 'hidden'}>
          <label ${enReparation() ? 'hidden' : ''}><span class="sh-intitule">Nom de famille</span><input type="text" id="sh-client-nom" class="sh-select" placeholder="Nom" value="${esc(ui.client.nom || '')}" autocapitalize="characters"></label>
          <label><span class="sh-intitule">${enReparation() ? 'Lieu' : 'Chambre'}</span><input type="text" id="sh-client-chambre" class="sh-select" value="${esc(ui.client.chambre || '')}" ${enReparation() ? 'placeholder="105, restaurant, salle de séminaire…"' : 'inputmode="numeric"'}></label>
        </div>
      </div>
      <div class="sh-fil" ${enReparation() && !n ? 'hidden' : ''}>${filHTML(n)}</div>
      <div class="sh-groupe sh-reglages-ligne">
        <div class="sh-reglage-col" ${enReparation() ? 'hidden' : ''}><span class="sh-intitule">Échéance</span><div class="sh-date-champ">
          <label class="sh-chip sh-chip--date ${ui.echeance !== 'asap' ? 'is-on' : ''} ${ui.echeance !== 'asap' && ui.echeance < iso(new Date()) ? 'is-retard' : ''}" title="Choisir une date (facultatif)"><span id="sh-echeance-txt">${ui.echeance !== 'asap' ? esc(jourLong(ui.echeance)) : 'Facultative'}</span><svg class="ico ico--sm" aria-hidden="true"><use href="#i-calendar"/></svg></label>
          <button type="button" class="sh-lien sh-date-retirer" data-echeance="asap" ${ui.echeance === 'asap' ? 'hidden' : ''} aria-label="Retirer la date" title="Retirer la date">×</button>
        </div></div>
        <div class="sh-reglage-col"><span class="sh-intitule">Statut</span>${statutChoixHTML()}</div>
        <div class="sh-reglage-col"><span class="sh-intitule">Priorité</span>${prioChoixHTML()}</div>
      </div>
      ${statutFormHTML(n)}
      <div class="sh-actions">
        ${n ? (ui.suppr
          ? '<button type="button" class="sh-btn sh-btn--danger" data-suppr-ok>Confirmer la suppression</button>'
          : '<button type="button" class="sh-btn sh-btn--ghost sh-btn--gauche" data-suppr>Supprimer</button>') : ''}
        <button type="submit" class="sh-btn">${n ? 'Enregistrer' : 'Ajouter'}</button>
      </div>
    </form>`;
}

// Fil de la fenêtre : premier message (saisie de l'info), réponses, champ « Répondre »
function filHTML(n) {
  return `
        ${enReparation() ? '' : n
          // info existante : d'abord « Créé par Pierre · date », puis le premier commentaire s'il y en a un (plus de « Info saisie, sans détail »)
          ? `<p class="sh-msg__tete sh-cree"><b>Créé par ${esc(n.auteur || '?')}</b> · ${esc(quand(n.cree))}</p>${n.texte || ui.comEdit === 'info' ? message(n.auteur, quand(n.cree), corpsMsg(n, 'info', n.auteur, n.texte, n.texteModifie), 'sh-msg--info') : ''}`
          : message(ui.moi, jourAffiche().split('-').reverse().slice(0, 2).join('/'), `<textarea id="sh-texte" rows="1" aria-label="Premier commentaire" placeholder="${esc(exemple(ui.cat, 1))}" title="Entrée pour enregistrer, Maj+Entrée pour aller à la ligne"></textarea>`, 'sh-msg--info')}
        ${n ? suiteFilHTML(n) : ''}
        ${n ? `<div class="sh-msg sh-msg--reponse">${avatar(moiActuel())}<textarea id="sh-commentaire" class="sh-commentaire" rows="1" aria-label="Répondre" placeholder="Répondre… (ex. : fait, client prévenu)"></textarea></div>` : ''}`;
}
// Modifier / supprimer un de ses messages : enregistré tout de suite (sans passer par « Enregistrer » de la fenêtre),
// puis seul le fil est redessiné (les autres champs de la fenêtre gardent ce qui a été tapé)
function redessinerFil(main) {
  const n = load().find((x) => x.id === ui.edit);
  const fil = main.querySelector('.sh-fil'); if (!fil || !n) return;
  const rep = main.querySelector('#sh-commentaire')?.value || '';
  fil.innerHTML = filHTML(n);
  const r = main.querySelector('#sh-commentaire'); if (r) r.value = rep;
  const ed = fil.querySelector('.sh-com-edit');
  if (ed) { ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); }
}
function changerMessage(main, cle, texte) {
  const list = load(), n = list.find((x) => x.id === ui.edit), moi = moiActuel();
  if (!n || !moi) return;
  const le = new Date().toISOString();
  if (cle === 'info') {
    if (n.auteur !== moi) return;
    n.texte = texte; n.texteModifie = texte ? le : null;
  } else {
    const i = (n.commentaires || []).findIndex((c) => c.le === cle && c.par === moi);
    if (i < 0) return;
    if (texte) Object.assign(n.commentaires[i], { texte, modifie: le });
    else n.commentaires.splice(i, 1);
  }
  save(list);
  ui.comEdit = null; ui.comSuppr = null;
  redessinerFil(main); refresh(main);
}

export function renderShiftsPage(m = 'shifts') {
  mode = m;
  return `
  <div class="view shifts${m === 'reparation' ? ' reparation' : ''}">
    <div id="sh-zone">${tableauHTML()}</div>
    <dialog class="sh-fenetre" id="sh-fenetre"></dialog>
  </div>`;
}

export const refresh = (main) => {
  const z = main.querySelector('#sh-zone'); if (!z) return;
  // un commentaire de checklist en cours de saisie garde le curseur (la base peut redessiner pendant qu'on tape)
  const a = document.activeElement, enCours = a?.classList?.contains('ck-com') ? { i: a.dataset.i, s: a.selectionStart, e: a.selectionEnd } : null;
  z.innerHTML = tableauHTML();
  apresChecklists(z);
  if (enCours) { const t = z.querySelector(`.ck-com[data-i="${enCours.i}"]`); if (t) { t.hidden = false; t.focus(); t.setSelectionRange(enCours.s, enCours.e); } }
};
const fenetre = (main) => main.querySelector('#sh-fenetre');
function redrawForm(main) {
  const t = main.querySelector('#sh-texte')?.value;
  fenetre(main).innerHTML = fenetreHTML();
  if (t !== undefined) main.querySelector('#sh-texte').value = t;
  main.querySelector('#sh-texte').focus();
}
function ouvrir(main, id = null, shift = null) {
  const n = id ? load().find((x) => x.id === id) : null;
  Object.assign(ui, { edit: id, suppr: false, comEdit: null, comSuppr: null, shift: n ? n.shift : shift || (jourAffiche() === current().jour ? current().shift : SHIFTS[0].id), moi: n ? n.auteur : moiActuel(), cat: n?.cat || '', client: { ...(n?.client || {}) }, echeance: n ? echeanceDe(n) : 'asap', prio: n ? prioDe(n) : 2, statut: n ? statutActuel(n) : 'atraiter', statutPar: moiActuel(), elements: n ? elementsDe(n).map((e) => ({ ...e })) : [] });
  if (!n && enReparation()) ui.cat = 'technique';
  if (n) { marquerVu(n.id); refresh(main); }
  const d = fenetre(main);
  d.innerHTML = fenetreHTML();
  d.showModal();
  // nouvelle réparation : « À réparer » dans le premier commentaire, et on écrit d'abord ce qui est en panne
  // (Réparation : plus de premier commentaire « À réparer » imposé, demande du 2026-12-08)
  const ta = d.querySelector(n ? '#sh-commentaire' : enReparation() ? '.sh-elements__ligne input' : '#sh-titre');   // nouvelle info : on écrit d'abord le titre
  if (!ta) return;   // étape « Qui es-tu ? »
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}
function enregistrer(main) {
  // le premier commentaire ne se saisit qu'à la création ; ensuite il est figé, comme tous les commentaires
  const desc = main.querySelector('#sh-description');   // Réparation : description modifiable
  const texte = desc ? desc.value.trim() : main.querySelector('#sh-texte')?.value.trim() || '';
  const client = avecClient(ui.cat) ? { nom: main.querySelector('#sh-client-nom')?.value.trim() || '', chambre: main.querySelector('#sh-client-chambre')?.value.trim() || '' } : null;
  const elements = avecElement(ui.cat) && !enReparation() ? lireElements(main).filter((e) => e.element || e.detail) : [];
  const element = elements.map((e) => e.element).filter(Boolean).join(', ');   // ancien champ, gardé pour les écrans pas encore à jour
  const titre = main.querySelector('#sh-titre')?.value.trim() || '';
  // Panne : titre facultatif (le tableau affiche alors les éléments en panne) ; sinon le titre est obligatoire
  if (enReparation() && !titre) { toast('Indique l\'objet en panne'); main.querySelector('#sh-titre')?.focus(); return; }
  if (!titre && !(avecElement(ui.cat) && lireElements(main).some((e) => e.element))) {
    toast(avecElement(ui.cat) ? 'Indique ce qui est en panne' : 'Donne un titre à l\'info');
    main.querySelector(avecElement(ui.cat) ? '.sh-elements__ligne input' : '#sh-titre')?.focus(); return;
  }
  // Toute info est rangée dans une catégorie
  if (!ui.cat) { toast('Choisis une catégorie'); main.querySelector('#sh-categorie')?.focus(); return; }
  if (!ui.moi) { toast('Choisis qui saisit l\'info'); return; }
  const list = load();
  if (ui.edit) {
    const n = list.find((x) => x.id === ui.edit);
    const com = main.querySelector('#sh-commentaire')?.value.trim() || '';
    if (n && (com || (ui.statut !== statutActuel(n) && ui.statut !== 'atraiter')) && !ui.statutPar) { toast('Choisis qui tu es'); main.querySelector('.sh-statut-par')?.removeAttribute('hidden'); return; }
    if (n && com) (n.commentaires ||= []).push({ par: ui.statutPar, le: new Date().toISOString(), texte: com });
    if (n && ui.statut !== statutActuel(n)) {
      // changement de statut depuis la fenêtre : on note qui et quand (comme depuis le tableau)
      if (ui.statut !== 'atraiter' && !ui.statutPar) { toast('Choisis qui'); return; }
      const le = new Date().toISOString();
      if (ui.statut === 'atraiter') { n.traite = null; n.enCours = null; }
      else if (ui.statut === 'encours') { n.traite = null; n.enCours = { par: ui.statutPar, le }; }
      else n.traite = { par: ui.statutPar, le };
    }
    if (n) Object.assign(n, { shift: ui.shift, auteur: ui.moi, cat: ui.cat || null, client, elements, element, echeance: ui.echeance, priorite: ui.prio, titre });
    if (n && desc && desc.value.trim() !== (n.texte || '')) Object.assign(n, { texte: desc.value.trim(), texteModifie: new Date().toISOString() });
  } else {
    // L'info est rangée au jour affiché (aujourd'hui par défaut, ou le jour où l'on est revenu)
    const cree = new Date().toISOString();
    const par = { par: ui.moi, le: cree };   // statut choisi à la saisie : c'est la personne qui saisit
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), jour: jourAffiche(), shift: ui.shift, auteur: ui.moi, cat: ui.cat || null, client, elements, element, echeance: ui.echeance, priorite: ui.prio, titre, texte, cree,
      enCours: ui.statut === 'encours' ? par : null, traite: ui.statut === 'traite' ? par : null });
    localStorage.setItem(KEY_MOI, ui.moi);
  }
  save(list);
  fenetre(main).close();
  refresh(main);
  toast(ui.edit ? 'Info enregistrée' : 'Info ajoutée');
}
function update(id, fn) { const list = load(); const n = list.find((x) => x.id === id); if (n) fn(n); save(list); }

// Choix de la catégorie dans la fenêtre (menu du site, couleurs de chaque catégorie)
function choisirCategorie(main, id) {
  const ta = main.querySelector('#sh-texte');
  // Panne : « À réparer » proposé par défaut dans le premier commentaire (s'il est vide) ; retiré si on change de catégorie
  if (ta && !ui.edit) {
    if (id === 'technique' && !ta.value.trim() && !enReparation()) ta.value = TEXTE_PANNE;
    else if (id !== 'technique' && ta.value.trim() === TEXTE_PANNE) ta.value = '';
    ajusterTexte(ta);
  }
  ui.cat = id;
  if (!ui.edit) {
    const t = main.querySelector('#sh-titre'); if (t) t.placeholder = exemple(id, 0);
    if (ta) ta.placeholder = exemple(id, 1);
  }
  const b = main.querySelector('#sh-categorie');
  b.setAttribute('style', catStyle(id)); b.classList.toggle('has-cat', !!catDe(id)); b.textContent = catDe(id)?.libelle || 'Choisir…';
  main.querySelector('#sh-client').hidden = !avecClient(id);
  main.querySelector('#sh-element-champ').hidden = !avecElement(id);
  main.querySelector('#sh-titre')?.focus();
}

/** Branche les événements de la page (une seule fois, sur <main>). */
export function bindShifts(main) {
  bindChecklist(main, () => refresh(main));
  addEventListener('moi:change', () => { if (main.querySelector('#sh-zone')) refresh(main); });
  main.addEventListener('submit', (e) => { if (e.target.id === 'sh-form') { e.preventDefault(); enregistrer(main); } });
  main.addEventListener('keydown', (e) => {
    const ed = e.target.closest?.('.sh-com-edit');
    if (ed && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); changerMessage(main, ed.dataset.comCle, ed.value.trim()); return; }
    if (ed && e.key === 'Escape') { e.preventDefault(); ui.comEdit = null; redessinerFil(main); return; }
    if ((e.target.id === 'sh-texte' || e.target.id === 'sh-commentaire' || e.target.id === 'sh-titre') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enregistrer(main); }
  });
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'sh-commentaire') return;
    const n = load().find((x) => x.id === ui.edit);
    const par = main.querySelector('.sh-statut-par');
    if (par && n) par.hidden = !!moiActuel() || (!e.target.value.trim() && (ui.statut === statutActuel(n) || ui.statut === 'atraiter'));
  });
  // Clic sur la date : calendrier pour sauter directement à un jour
  main.addEventListener('change', (e) => {

    if (e.target.id === 'sh-echeance') {
      ui.echeance = e.target.value || 'asap';
      main.querySelector('#sh-echeance-txt').textContent = ui.echeance === 'asap' ? 'Pour une date' : jourLong(ui.echeance);
      const chips = e.target.closest('.sh-chips').querySelectorAll('.sh-chip');
      chips.forEach((c) => c.classList.toggle('is-on', c.classList.contains('sh-chip--date') === (ui.echeance !== 'asap')));
      return;
    }
    if (e.target.id !== 'sh-choix-date' || !e.target.value) return;
    ui.jour = e.target.value === current().jour ? null : e.target.value; ui.traiter = null; refresh(main);
  });
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.shifts')) return;
    // Bouton de filtre dans un titre de colonne : menu des choix
    const bf = e.target.closest('[data-filtre-menu]');
    if (bf) {
      const k = bf.dataset.filtreMenu;
      ouvrirMenu(bf, { options: OPTIONS_FILTRE[k], valeurs: ui.filtres[k], multiple: true, majuscules: k === 'cat', pastilles: 'pastilles' in bf.dataset, choisir: (vs) => { ui.filtres[k] = vs; ui.traiter = null; refresh(main); } });
      return;
    }
    // Pastille « Date » de l'échéance : ouvre le calendrier de Réception+ (js/calendrier.js)
    const pastille = e.target.closest('.sh-chip--date');
    if (pastille) {
      e.preventDefault();
      ouvrirCalendrier(pastille, {
        valeur: ui.echeance !== 'asap' ? ui.echeance : '', min: iso(new Date()),
        choisir: (d) => {
          ui.echeance = d;
          main.querySelector('#sh-echeance-txt').textContent = jourLong(d);
          pastille.classList.add('is-on'); pastille.classList.toggle('is-retard', d < iso(new Date()));
          const r = main.querySelector('.sh-date-champ [data-echeance]'); if (r) r.hidden = false;
          main.querySelector('#sh-texte')?.focus();
        },
      });
      return;
    }
    // Clic sur la date sous le titre : calendrier pour sauter directement à un jour
    const libelle = e.target.closest('.sh-date__libelle');
    if (libelle) {
      e.preventDefault();
      ouvrirCalendrier(libelle, { valeur: jourAffiche(), choisir: (d) => { ui.jour = d === current().jour ? null : d; ui.traiter = null; refresh(main); } });
      return;
    }
    // Clic sur le voile autour de la fenêtre : on la ferme
    if (e.target.id === 'sh-fenetre') { e.target.close(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.shVue) { localStorage.setItem(KEY_VUE, b.dataset.shVue); ui.traiter = null; refresh(main); return; }
    const d = b.dataset;
    if ('comModifier' in d) { ui.comEdit = d.comModifier; ui.comSuppr = null; redessinerFil(main); return; }
    if ('comSuppr' in d) { ui.comSuppr = d.comSuppr; ui.comEdit = null; redessinerFil(main); return; }
    if ('comAnnuler' in d) { ui.comEdit = null; ui.comSuppr = null; redessinerFil(main); return; }
    if ('comOk' in d) { changerMessage(main, d.comOk, main.querySelector('.sh-com-edit')?.value.trim() || ''); return; }
    if ('comSupprOk' in d) { changerMessage(main, d.comSupprOk, ''); return; }
    if ('nouvelle' in d) ouvrir(main, null, d.nouvelle || null);
    else if ('ouvrir' in d) ouvrir(main, d.ouvrir);
    else if ('fermer' in d) fenetre(main).close();
    else if ('echeance' in d) {
      ui.echeance = 'asap';
      const txt = main.querySelector('#sh-echeance-txt'); if (txt) txt.textContent = 'Facultative';
      main.querySelector('.sh-chip--date')?.classList.remove('is-on', 'is-retard');
      b.hidden = true;
    }
    else if ('moi' in d && !ui.edit && !main.querySelector('#sh-texte')) {
      ui.moi = d.moi; ui.statutPar = d.moi;
      localStorage.setItem(KEY_MOI, ui.moi);
      dispatchEvent(new CustomEvent('moi:change'));
      fenetre(main).innerHTML = fenetreHTML();
      main.querySelector(enReparation() ? '.sh-elements__ligne input' : '#sh-titre').focus();

    }
    else if ('shift' in d || 'moi' in d) {
      // On allume la pastille sans redessiner la fenêtre : le curseur reste dans le texte, Entrée enregistre
      const k = 'shift' in d ? 'shift' : 'moi';
      ui[k] = d[k];
      b.parentElement.querySelectorAll('.sh-chip').forEach((c) => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', on); });
      main.querySelector('#sh-texte')?.focus();
    }
    else if ('classer' in d) {
      // Priorité : 1er clic croissant, 2e décroissant, 3e retour à l'ordre par défaut (statut)
      if (d.classer === 'prio' && ui.classer === 'prio' && ui.sens === 'desc') { ui.classer = 'statut'; ui.sens = 'asc'; }
      else if (d.classer === 'prio') { ui.sens = ui.classer === 'prio' ? 'desc' : 'asc'; ui.classer = 'prio'; }
      else ui.classer = d.classer;
      refresh(main);
    }
    else if ('filtreStatut' in d) {
      const st = d.filtreStatut, l = ui.filtres.statut;
      ui.filtres.statut = l.includes(st) ? l.filter((x) => x !== st) : [...l, st];
      ui.traiter = null; refresh(main);
    }
    else if ('prioSet' in d) {
      const v = Number(d.val);
      update(d.prioSet, (x) => { x.priorite = v; }); refresh(main);
    }
    else if ('prioMenu' in d) {
      // priorité sur la ligne : petit menu Haute / Moyenne / Faible / Aucune, enregistré tout de suite
      const n = load().find((x) => x.id === d.prioMenu);
      ouvrirMenu(b, { options: [['3', '★★★', STYLE_PRIO[3]], ['2', '★★☆', STYLE_PRIO[2]], ['1', '★☆☆', STYLE_PRIO[1]]], valeur: String(n ? prioDe(n) : 0),
        choisir: (v) => { update(d.prioMenu, (x) => { x.priorite = Number(v); }); refresh(main); } });
    }
    else if ('prioFiche' in d) { ui.prio = Number(d.prioFiche); b.parentElement.outerHTML = prioChoixHTML(); }
    else if ('statutChoix' in d) {
      // un clic = statut suivant : À traiter → En cours → Traité → À traiter
      const ordre = STATUTS_FORM_().map(([v]) => v);
      ((v) => {
          ui.statut = v; b.outerHTML = statutChoixHTML();
          const n = load().find((x) => x.id === ui.edit);
          const par = main.querySelector('.sh-statut-par');
          const com = main.querySelector('#sh-commentaire')?.value.trim();
          if (par) par.hidden = !n || !!moiActuel() || (!com && (ui.statut === statutActuel(n) || ui.statut === 'atraiter'));
      })(ordre[(ordre.indexOf(ui.statut) + 1) % ordre.length]);
    }
    else if ('statutForm' in d) {
      ui.statut = d.statutForm;
      const n = load().find((x) => x.id === ui.edit);
      b.parentElement.querySelectorAll('.sh-statut').forEach((x) => { const on = x.dataset.statutForm === ui.statut; x.classList.toggle('is-choisie', on); x.setAttribute('aria-pressed', on); });
      const par = main.querySelector('.sh-statut-par');
      const com = main.querySelector('#sh-commentaire')?.value.trim();
      if (par) par.hidden = !n || !!moiActuel() || (!com && (ui.statut === statutActuel(n) || ui.statut === 'atraiter'));
    }
    else if ('statutPar' in d) {
      ui.statutPar = d.statutPar;
      b.parentElement.querySelectorAll('.sh-chip').forEach((c) => c.classList.toggle('is-on', c === b));
    }
    else if ('elAjout' in d || 'elSuppr' in d) {
      const l = lireElements(main);
      if ('elAjout' in d) l.push({}); else l.splice(Number(d.elSuppr), 1);
      main.querySelector('.sh-elements').innerHTML = (l.length ? l : [{}]).map(ligneElementHTML).join('');
      const champs = main.querySelectorAll('.sh-elements__ligne [data-el-k="element"]');
      champs[champs.length - 1]?.focus();
    }
    else if ('catMenu' in d) {
      ouvrirMenu(b, { options: categoriesDuMode().map((c) => [c.id, c.libelle, catStyle(c.id)]), valeur: ui.cat, majuscules: true, choisir: (v) => choisirCategorie(main, v) });
    }
    else if ('prioForm' in d) {
      // une priorité est toujours choisie (moyenne par défaut)
      const v = Number(d.val);
      ui.prio = v;
      b.parentElement.querySelectorAll('.sh-prio-pill').forEach((x) => { const on = Number(x.dataset.val) === ui.prio; x.classList.toggle('is-choisie', on); x.setAttribute('aria-pressed', on); });
    }
    else if ('compteStatut' in d) {
      const st = d.compteStatut;
      ui.filtres.statut = ui.filtres.statut.length === 1 && ui.filtres.statut[0] === st ? [] : [st];
      ui.traiter = null; refresh(main);
    }
    else if ('rpPlan' in d) { try { localStorage.setItem(CLE_PLAN, planVisible() ? '0' : '1'); } catch {} refresh(main); }
    else if ('filtresEffacer' in d) { ui.filtres = { cat: [], statut: [], echeance: [], prio: [] }; refresh(main); }
    else if ('suppr' in d) { ui.suppr = true; redrawForm(main); }
    else if ('supprOk' in d) { save(load().filter((n) => n.id !== ui.edit)); fenetre(main).close(); refresh(main); toast('Info supprimée'); }
    else if ('etapeMenu' in d) {
      const id = d.etapeMenu;
      ouvrirMenu(b, { options: [['0', ETAPES_REP[0], '--f:#FFC9A9;--t:#793800'], ['1', ETAPES_REP[1], '--f:#AFDCFF;--t:#03527D'], ['2', ETAPES_REP[2], '--f:#ADE7BA;--t:#015D2D']], valeur: d.val,
        choisir: (val) => {
          // sans personne connectée : on passe par le choix « par qui » habituel
          const v = Number(val), par = moiActuel();
          if (!par && v) { ui.traiter = id; refresh(main); return; }
          const le = new Date().toISOString();
          update(id, (n) => {
            if (v === 0) { n.traite = null; n.enCours = null; }
            if (v === 1) { n.traite = null; n.enCours = n.enCours || { par, le }; }
            if (v === 2) { n.traite = { par, le }; }
          });
          ui.traiter = null; refresh(main);
        } });
    }
    else if ('traiter' in d) {
      // Un clic sur le statut passe au suivant : À traiter → En cours → Traité (au nom de la personne connectée).
      // Personne de connectée sur ce poste : la ligne « par qui ? » s'ouvre comme avant.
      const n = d.traiter && load().find((x) => x.id === d.traiter);
      const moi = moiActuel();
      if (n && moi && !n.traite) {
        const le = new Date().toISOString();
        if (n.enCours) { update(n.id, (x) => { x.traite = { par: moi, le }; }); toast(`Traité par ${moi}`); }
        else { update(n.id, (x) => { x.enCours = { par: moi, le }; }); toast(`${EN_COURS()} : ${moi}`); }
        ui.traiter = null; refresh(main); return;
      }
      ui.traiter = d.traiter && ui.traiter !== d.traiter ? d.traiter : null; refresh(main);
    }
    else if ('encours' in d) { update(d.encours, (n) => { n.enCours = { par: d.par, le: new Date().toISOString() }; }); ui.traiter = null; refresh(main); toast(`${EN_COURS()} : ${d.par}`); }
    else if ('traite' in d) { update(d.traite, (n) => { n.traite = { par: d.par, le: new Date().toISOString() }; }); ui.traiter = null; refresh(main); toast(`Traité par ${d.par}`); }
    else if ('rouvrir' in d) { update(d.rouvrir, (n) => { n.traite = null; n.enCours = null; }); ui.traiter = null; refresh(main); }
    else if ('jour' in d) {
      const n = Number(d.jour);
      const j = n ? decaler(jourAffiche(), n) : null;
      ui.jour = j === current().jour ? null : j; ui.traiter = null; refresh(main);
    }
  });
}

/** À l'ouverture de la page : retour à aujourd'hui, rien de déplié. */
export function resetShiftsUI(id, m = 'shifts') {
  if (m !== mode) ui.filtres = { cat: [], statut: [], echeance: [], prio: [] };
  mode = m;
  ui.traiter = null; ui.jour = null;
  if (m === 'reparation') return;
  // ouverture d'une info précise : le tableau se place sur son jour
  const n = id ? load().find((x) => x.id === id) : null;
  if (n && n.jour !== current().jour) ui.jour = n.jour;
}
/** Ouvre la fiche d'une info (lien #/shifts/<id>, ex. depuis l'historique d'une chambre). */
export function ouvrirInfo(main, id) { if (load().some((x) => x.id === id)) ouvrir(main, id); }
