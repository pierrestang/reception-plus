// Page « Shifts » : les infos que la réception se transmet d'un shift à l'autre.
// Forme reprise du tableau des tâches de Respawn : titres de colonnes en petit, un bloc bordé d'un filet,
// une info par ligne, un « + » en haut à droite qui ouvre une fenêtre.
// Sous le titre, la date du jour affiché : les flèches reculent ou avancent d'un jour pour voir ce qui a été fait ou non.
// Enregistré dans la base partagée (js/cloud.js) : tous les postes voient les mêmes infos.
import { esc, toast, ajusterTexte } from './util.js?v=20270102185308';
import { sauver, envoyerImage, lireImage, supprimerImage } from './cloud.js?v=20270102185308';
import { ouvrirCalendrier } from './calendrier.js?v=20270102185308';
import { ouvrirMenu } from './menuliste.js?v=20270102185308';
import { checklistsHTML, bindChecklist, apresChecklists, vueChecklist, montrerShift, vueMenuHTML, pagesHTML, choixChecklistHTML } from './checklist.js?v=20270102185308';
import { nbSpaAujourdhui, DUREE_SPA, spaDansShifts } from './spa.js?v=20270102185308';
import { restoDansShifts } from './resto-service.js?v=20270102185308';

export const EQUIPE = ['Anaïs B.', 'Anaïs D.', 'Armand', 'Juliette', 'Pierre'];   // par ordre alphabétique
// Nom affiché : sans le point final (« Anaïs D » plutôt que « Anaïs D. ») ; la valeur enregistrée dans la base ne change pas
export const nomAffiche = (nom) => String(nom || '').replace(/\.$/, '');
// « Anaïs B. » → « AB » ; Pierre → « PS » et Juliette → « JL » (demandé le 2026-12-18), les autres : premières lettres
const INITIALES_FIXES = { Pierre: 'PS', Juliette: 'JL', Armand: 'AR' };   // Armand : « AR », comme la pastille du compte (js/moi.js)
export const initiales = (nom) => INITIALES_FIXES[nom] || String(nom || '').split(/[\s.]+/).filter(Boolean).map((m) => m[0].toUpperCase()).join('').slice(0, 2);
const ICONE_LIGNES = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M3 8h10M3 12h10"/></svg>';
const ICONE_HISTO = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9"/><path d="M2.5 2.5v2.6h2.6"/><path d="M8 5v3l2 1.5"/></svg>';
// Avatars colorés (2026-12-17) : une couleur pastel fixe par personne (tirée de son nom), éclair pour Urgent
const AVATARS = ['#F9D9C4', '#CFE3F7', '#DAD4F6', '#D3EED8', '#F7E3A8', '#F6D0DE', '#CDEDEA', '#E6DCCB'];
export const couleurAvatar = (nom) => PERSONNES[nom]?.[0] || (() => { let h = 0; for (const c of String(nom || '')) h = (h * 31 + c.codePointAt(0)) >>> 0; return AVATARS[h % AVATARS.length]; })();
// Nouveau design (2026-12-18) : chaque personne a son fond et sa couleur de texte (contraste ≥ 4,5:1)
const PERSONNES = {
  Juliette: ['#F6DCC4', '#6B3A12'], 'Anaïs B.': ['#F5E7B0', '#5C4A00'], Pierre: ['#DCE6F7', '#1E3F73'],
  'Anaïs D.': ['#E5DDF7', '#46307A'], Armand: ['#D6EEE8', '#1D5546'],
};
// Attribut style d'une pastille de personne : fond (--av) et texte (--av-t)
export const styleAvatar = (nom) => `--av:${couleurAvatar(nom)};--av-t:${PERSONNES[nom]?.[1] || '#1A1D24'}`;
// Info pas encore lue : rond bleu au gabarit des initiales, un « + » blanc dedans (2026-12-18)
const ICONE_PLUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>';
const pastilleNouveau = (cls) => `<span class="sh-nouveau-rond ${cls}" title="Du nouveau depuis ta dernière visite" aria-label="Non lu">${ICONE_PLUS}</span>`;
// En attente de réponse (2026-12-18) : un commentaire peut devenir une question adressée à une personne de l'équipe.
// L'info garde n.attente = { qui, par, le } jusqu'à ce que cette personne réponde dans le fil, ou qu'on clique « Réponse reçue ».
// Plusieurs personnes attribuées (2026-12-18) : n.attente.tous = [prénoms] ; n.attente.qui reste la première (anciennes tâches : qui seul)
export const attribues = (n) => (n?.attente ? (n.attente.tous?.length ? n.attente.tous : n.attente.qui ? [n.attente.qui] : []) : []);
const attenteDe = (tous, cle, par) => (tous.length ? { qui: tous[0], tous: [...tous], cle, par, le: new Date().toISOString() } : null);
const pastilleAttente = (n, cls) => `<span class="sh-attente-av ${cls}" style="${styleAvatar(n.attente.qui)}" title="En attente de la réponse de ${esc(nomAffiche(n.attente.qui))}">${esc(initiales(n.attente.qui))}</span>`;
const ICONE_ECLAIR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 1 3 9h4l-1 6 6-8H8z"/></svg>';
const ICONE_COLONNES = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3v10M8 3v10M12 3v10"/></svg>';
// Heures de début de chaque shift (la page passe au jour suivant à minuit)
export const SHIFTS = [
  { id: 'matin', libelle: 'Matin', debut: 7 },
  { id: 'aprem', libelle: 'Après-midi', debut: 13 },
  { id: 'soir', libelle: 'Soir', debut: 19 },
  { id: 'nuit', libelle: 'Nuit', debut: 23 },
];
// Catégories qu'on associe à une tâche (une seule par tâche, facultative).
export const CATEGORIES = [
  // Nouveau design (2026-12-18) : Réception bleu, Réservation vert, Bar & Restaurant violet, Spa rose ; Encaissement sable, Ménage vert d'eau, Autre gris ;
  // toutes assez claires pour un texte noir. Réparation n'apparaît que dans la page Réparations
  { id: 'infos', libelle: 'Réception', fond: '#D6E4F7', texte: '#1A1D24' },        // « Réception » (ex-Info) : simple info à faire passer, rien à faire
  { id: 'information', libelle: 'Information', fond: '#F8F0A6', texte: '#1A1D24' },   // (2027-01-02) jaune citron ; à ne pas confondre avec « infos » (= Réception)
  { id: 'reservation', libelle: 'Réservation', fond: '#D3EBD9', texte: '#1A1D24', client: true },
  { id: 'paiement', libelle: 'Encaissement', fond: '#F3E6CC', texte: '#1A1D24', client: true },
  { id: 'menage', libelle: 'Ménage', fond: '#D2ECEA', texte: '#1A1D24', client: true },
  { id: 'resto-bar', libelle: 'Bar & Restaurant', fond: '#E2DAF6', texte: '#1A1D24' },
  { id: 'spa', libelle: 'Spa', fond: '#F6DCE4', texte: '#1A1D24' },
  { id: 'autre', libelle: 'Autre', fond: '#E4E7EE', texte: '#1A1D24' },
  { id: 'technique', libelle: 'Réparation', fond: '#C8E2FB', texte: '#17212C', client: true },        // tout ce qui est cassé ou ne fonctionne pas (hôtel, chambres)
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
const EN_COURS = () => 'En cours';   // « En cours (message envoyé à Waly) » renommé « En cours » (2026-12-18)
const ETAPES_REP = ['À traiter', 'En cours', 'Terminé'];
// Exemples (titre, premier commentaire) affichés en gris dans une nouvelle info, selon la catégorie choisie : simples et courts
const EXEMPLES = {
  information: ['Coupure d\'eau demain', 'De 9h à 11h, prévenir les clients.'],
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
const exemple = (cat, i) => (cat === 'technique' && enReparation() ? (i ? 'Ex. : ne chauffe plus, client prévenu' : 'Ex. : Radiateur') : cat === 'technique' && !i ? 'Facultatif' : EXEMPLES[cat] ? `Ex. : ${EXEMPLES[cat][i]}` : i ? 'Premier commentaire…' : 'Titre de l\'info');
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
  // Titre limité à 2 lignes dans le tableau (texte complet dans la fiche et au survol)
  return t ? `<span class="sh-titre-l" title="${esc(t)}">${esc(t)}</span>` : '';   // « nouveau » : toute la carte est surlignée (classe is-nouveau)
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
  // Shifts : la chambre et le nom du client juste sous le titre
  const cl = client && avecClient(n.cat) ? [n.client?.chambre, n.client?.nom].filter(Boolean).map(esc).join(' · ') : '';
  return `${titreLigneHTML(n)}${cl || pastilles ? `<span class="sh-pastilles">${pastilles}${cl ? `<small class="sh-sous-titre">${cl}</small>` : ''}</span>` : ''}${elementsHTML(n, '')}${dernierComHTML(n)}${spaHTML(n)}${n.spa?.heure && echeanceDe(n) === n.spa.date ? '' : enReparation() ? echeanceHTML(n) : ''}`;   // Shifts : l'échéance est dans la pastille de statut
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
/** Tout ce qui est saisi l'est au nom de la personne connectée : on ne demande jamais « c'est qui ? ».
 *  Personne de connecté : on le dit et on ouvre la barre des prénoms en haut de la page. */
export function exigerMoi() {
  const m = moiActuel();
  if (!m) { toast('Connecte-toi d\'abord : touche le rond en haut de la page'); dispatchEvent(new CustomEvent('moi:demander')); }
  return m;
}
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

// Tâches terminées par les autres, pas encore lues par la personne connectée (2026-12-25) : elles restent dans les colonnes
// avec une coche « Lu » ; cochée, la carte ne se voit plus que dans l'historique. Enregistré dans l'info, donc suivi sur
// tous les postes : n.lu = { <prénom>: <date de fin lue> } (rouverte puis terminée à nouveau = à relire).
// Rien d'avant la mise en service, ni de plus de 30 jours ; ses propres tâches terminées ne sont pas à lire.
const LU_DEPUIS = new Date(2026, 11, 25).toISOString();
function aLire(n) {
  const moi = moiActuel(), le = n.traite?.le;
  if (!moi || !le || n.traite.par === moi || n.lu?.[moi] === le) return false;
  return le >= LU_DEPUIS && le >= new Date(Date.now() - 30 * 864e5).toISOString();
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
const ui = { jour: null, traiter: null, edit: null, shift: null, moi: '', cat: '', client: {}, filtres: { cat: [], statut: [], echeance: [], prio: [] }, echeance: 'asap', prio: 0, suppr: false, classer: 'statut', sens: 'asc', historique: false };
// Deux façons de voir le tableau (choix gardé sur ce poste) : « liste » (colonnes Catégorie, Info, Statut, Priorité)
// ou « categories » (un bloc par catégorie qui a des infos pas encore traitées, avec Info, Statut, Priorité)
const KEY_VUE = 'reception-plus.shifts-vue';
// Nouveau design (2026-12-18) : toujours les colonnes par service (le bouton Liste / Catégorie est retiré de l'écran)
const vueCategories = () => !enReparation();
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
// Priorité : deux niveaux, Urgent (3) ou Normal (2). Rien n'est réécrit dans la base :
// les anciennes valeurs en étoiles comptent ainsi : 3 étoiles (ou plus) = Urgent, 1 ou 2 étoiles = Normal.
const PRIORITES = [{ v: 3, nom: 'Urgent', cls: 'is-urgent' }, { v: 2, nom: 'Normal', cls: 'is-normal' }];
const prioDe = (n) => ((n.priorite || 0) >= 3 ? 3 : 2);
const prioInfo = (k) => PRIORITES.find((p) => p.v === k);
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
  // Shifts (2026-12-16) : ni nom du client ni chambre sur les cartes, seulement dans la fiche (clic sur la carte)
  const dateSt = avecDate && !echeanceAPart ? `<span class="sh-statut__date ${!n.traite && e < aujIso ? 'is-retard' : ''}" title="Échéance : ${esc(jourCourt(e))}">${e.slice(8, 10)}/${e.slice(5, 7)}</span>` : '';
  const clsDate = avecDate && !echeanceAPart ? ' sh-statut--date' : '';
  // Sur les cartes, seule l'urgence s'affiche (2026-12-16) : « Normal » est l'état par défaut, il ne se voit que dans la fiche
  const urgent = prioDe(n) === 3;
  // « Urgent » : une languette dans le coin en haut à droite de la carte (2026-12-16) ; la priorité se change dans la fiche
  // Urgent : petite pastille rouge carrée « ! » à droite, symétrique des initiales à gauche (2026-12-17)
  const coinUrgent = urgent ? `<span class="sh-coin-urgent" aria-label="Priorité urgente" title="Urgent">${ICONE_ECLAIR}</span>` : '';
  // qui a saisi l'info : sur la ligne du haut, entre le statut et « Urgent » (vue Catégorie)
  // Auteur : initiales dans un petit carré gris (2026-12-17), prénom complet au survol
  const coinAuteur = n.auteur ? `<span class="sh-coin-auteur sh-initiales" data-auteur="${esc(n.auteur)}" ${n.cree ? `data-av-quand="${esc(quand(n.cree))}"` : ''} title="Saisi par ${esc(nomAffiche(n.auteur))}" style="${styleAvatar(n.auteur)}">${esc(initiales(n.auteur))}</span>` : '';
  const ouvert = !report && ui.traiter === n.id && !n.traite;
  // Statut en jauge (2026-12-17) : 3 segments qui se remplissent + mot court (À faire, En cours, Fait)
  const jauge = (k) => `<span class="sh-jauge" aria-hidden="true">${[0, 1, 2].map((i) => `<b class="${i < k ? 'on' : ''}"></b>`).join('')}</span>`;
  const statut = report
    ? `<span class="sh-statut sh-statut--jauge is-report${clsDate}" title="Pas traitée ce jour-là : reportée au lendemain">${jauge(0)}Reportée${dateSt}</span>`
    : n.traite
    ? `<button type="button" class="sh-statut sh-statut--jauge is-done${clsDate}" data-rouvrir="${n.id}" title="Fait — cliquer pour remettre « à faire »">${jauge(3)}Fait${dateSt}</button>`
    : n.enCours
      ? `<button type="button" class="sh-statut sh-statut--jauge is-cours${clsDate} ${ouvert ? 'is-on' : ''}" data-traiter="${n.id}" title="En cours — cliquer : fait">${jauge(2)}${EN_COURS()}${dateSt}</button>`
      : `<button type="button" class="sh-statut sh-statut--jauge is-afaire${clsDate} ${ouvert ? 'is-on' : ''}" data-traiter="${n.id}" title="À faire — cliquer : en cours">${jauge(1)}À faire${dateSt}</button>`;
  // Réparation : seulement l'étape actuelle (À traiter, En cours, Terminé) ; un clic ouvre le menu des 3 étapes
  const etape = n.traite ? 2 : n.enCours ? 1 : 0;
  const avancement = enReparation() && !report
    ? `<button type="button" class="rp-etape rp-etape--${etape} is-actuelle" data-etape-menu="${n.id}" data-val="${etape}" aria-haspopup="listbox" title="${esc(ETAPES_REP[etape])} — changer l'avancement">${jauge(etape + 1)}${['À faire', 'En cours', 'Fait'][etape]}</button>` : '';
  const choix = ouvert && moiActuel() ? `
    <li class="sh-ligne sh-ligne--choix">
      <span class="sh-choix">${n.enCours ? '' : `<button type="button" class="sh-chip" data-encours="${n.id}">${enReparation() ? 'Message envoyé à Waly' : 'Je m\'en occupe'}</button>`}<button type="button" class="sh-chip" data-traite="${n.id}">Traité</button>
        ${n.enCours ? `<button type="button" class="sh-lien" data-rouvrir="${n.id}">Remettre à traiter</button>` : ''}
        <button type="button" class="sh-lien" data-traiter="">Annuler</button></span>
    </li>` : '';
  // Vue Liste : la catégorie (et chambre · client) dans un bloc à sa couleur, à gauche du texte, sur toute la hauteur de la carte ;
  // son bord droit remonte en biais, puis un liseré fin de la même couleur file en haut jusqu'au coin droit
  // Réparation : même bande, avec le lieu (pastille ardoise) à la place de la catégorie, puis le nom du client s'il y en a un
  const bandeCat = !sansCat;
  const rep = enReparation();
  const lieu = rep ? (n.client?.chambre || '').trim() : '';
  const tCl = bandeCat && rep && (n.client?.nom || '').trim() && esc(n.client.nom.trim());   // Shifts : pas de client sous la catégorie
  const couleurBande = rep ? '#DDEEFD' : catDe(n.cat)?.fond || 'var(--tint)';
  const texteBande = rep ? '#17212C' : catDe(n.cat)?.texte || 'var(--muted)';
  const titreBande = rep ? (lieu || 'Lieu ?') : catDe(n.cat)?.libelle || 'Sans catégorie';
  // Réparation : un lieu écrit en toutes lettres (« Escalier (3e étage) ») reste en minuscules, sur une ligne ; un numéro de chambre reste en capitales
  const lieuTexte = rep && lieu && !/^\d+$/.test(lieu);
  const bandeClient = bandeCat ? `<span class="sh-bande-client${lieuTexte ? ' is-lieu-texte' : ''}" style="--f:${couleurBande};--t:${texteBande}"><span title="${esc(titreBande)}">${esc(titreBande)}</span>${tCl ? `<span class="sh-bande-client__qui">${tCl}</span>` : ''}</span>` : '';
  return `
    <li class="sh-ligne ${n.traite && !report ? 'is-done' : ''} ${report ? 'is-report' : ''} ${bandeClient ? 'has-bande' : ''} ${estNouveau(n) ? 'is-nouveau' : ''}"${estNouveau(n) ? ' title="Du nouveau depuis ta dernière visite"' : ''}${bandeClient ? ` style="--f:${couleurBande}"` : ''}>${coinUrgent}${coinAuteur}${estNouveau(n) ? pastilleNouveau('sh-coin-nouveau') : ''}${bandeClient}
      ${sansCat || bandeCat ? '' : `<span class="sh-categorie">${catDe(n.cat) && !enReparation() ? `<span class="sh-cat" style="--f:${catDe(n.cat).fond};--t:${catDe(n.cat).texte}">${esc(catDe(n.cat).libelle)}</span>` : ''}${enReparation() ? clientBadges(n) : ''}</span>`}
      <button type="button" class="sh-info" data-ouvrir="${n.id}" title="Modifier">${sansCat && enReparation() ? clientBadges(n) : ''}${ligneInfoHTML(n, false)}</button>
      ${sansCat && !enReparation()
        // vue Catégorie : la priorité dans la pastille de statut, à droite
        // Double pastille (2026-12-16) : statut à gauche, priorité à droite, en bas de la carte sur toute sa largeur
        ? `${avecDate ? `<span title="Échéance : ${esc(jourCourt(e))}" class="sh-pied-echeance ${!n.traite && e < aujIso ? 'is-retard' : ''}">${e.slice(8, 10)}/${e.slice(5, 7)}</span>` : ''}<span class="sh-duo sh-duo--carte sh-duo--seul">${statut}</span>${n.attente && !n.traite ? `<span class="sh-attente">En attente${pastilleAttente(n, '')}</span>` : ''}`
        : rep
        ? `<span class="sh-col-statut">${avancement || statut}${pastilleEcheance}</span>
      <span class="sh-prio"></span>`
        // vue Liste : la double pastille à droite de la carte (colonnes Statut et Priorité réunies), l'échéance dessous
        : `<span class="sh-duo-zone"><span class="sh-duo sh-duo--seul">${statut}</span>${pastilleEcheance}</span>`}
    </li>${choix}`;
}

// ---------- Nouveau design (2026-12-18) : carte d'une colonne ----------
// Pastille de statut (clic : À faire → En cours → Fait), pastilles du créateur (gris) et de la personne attribuée,
// titre, description, puis « Ch. 214 · Gemmiti » si renseignés. Non lue : liseré (pas de fond teinté).
// Personne attribuée = la personne dont on attend la réponse (n.attente.qui) : aucune donnée nouvelle.
const ND_STATUTS = { afaire: 'À faire', cours: 'En cours', fait: 'Terminé', report: 'Reportée' };   // « Fait » renommé « Terminé » (2026-12-18)
const pastillePersonne = (nom, titre, gris = false) => `<span class="nd-pers${gris ? ' nd-pers--gris' : ''}" ${gris ? '' : `style="${styleAvatar(nom)}"`} title="${esc(titre)}" aria-label="${esc(titre)}">${esc(initiales(nom))}</span>`;
function carteHTML(n, c, lire = false) {
  const report = reportee(n, c);
  const st = report ? 'report' : n.traite ? 'fait' : n.enCours ? 'cours' : 'afaire';
  const statut = report
    ? `<span class="nd-statut nd-statut--report" title="Pas traitée ce jour-là : reportée au lendemain">${ND_STATUTS.report}</span>`
    : n.traite
    ? `<button type="button" class="nd-statut nd-statut--fait" data-rouvrir="${n.id}" title="Terminé — cliquer pour remettre « à faire »">${ND_STATUTS.fait}</button>`
    : `<button type="button" class="nd-statut nd-statut--${st}" data-traiter="${n.id}" title="${ND_STATUTS[st]} — cliquer : ${n.enCours ? 'terminé' : 'en cours'}">${ND_STATUTS[st]}</button>`;
  const tous = attribues(n);   // attribuée pendant toute la vie de la tâche (même faite), à une ou plusieurs personnes
  const createur = n.auteur && !tous.includes(n.auteur) ? pastillePersonne(n.auteur, `Créée par ${nomAffiche(n.auteur)}`, true) : '';
  const assigne = tous.map((p) => pastillePersonne(p, `Attribuée à ${nomAffiche(p)}${n.attente.par ? ` par ${nomAffiche(n.attente.par)}` : ''}`)).join('');
  const titre = titrePropre(n) || String(n.texte || '').split('\n')[0] || elementsDe(n).map((e) => e.element).filter(Boolean).join(', ') || 'Tâche';
  const aEntete = titrePropre(n);
  const desc = aEntete ? (n.texte || (n.commentaires || [])[0]?.texte || '') : (n.commentaires || [])[0]?.texte || '';
  const meta = [n.client?.chambre ? `Ch. ${String(n.client.chambre).trim()}` : '', (n.client?.nom || '').trim()].filter(Boolean).map(esc).join(' · ');
  const nouveau = estNouveau(n);
  return `
    <li class="nd-carte${nouveau ? ' is-nouveau' : ''}${st === 'fait' ? ' is-fait' : ''}">${nouveau ? '<span class="sr-only">Nouvelle tâche</span>' : ''}
      <div class="nd-carte__haut">${statut}<span class="nd-carte__qui">${createur}${assigne}${lire ? `<button type="button" class="nd-lu" data-lu="${n.id}" title="J'ai lu : ranger dans l'historique" aria-label="${esc(titre)} : j'ai lu, ranger dans l'historique"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>` : ''}</span></div>
      <button type="button" class="nd-carte__corps" data-ouvrir="${n.id}">
        <span class="nd-carte__titre">${esc(titre)}</span>
        ${desc ? `<span class="nd-carte__desc">${esc(desc)}</span>` : ''}
        ${meta ? `<span class="nd-carte__meta">${meta}</span>` : ''}
        ${lire ? `<span class="nd-carte__meta">Terminée par ${esc(nomAffiche(n.traite.par))} · ${esc(quand(n.traite.le))}</span>` : ''}
      </button>
    </li>`;
}
// Toast après « Fait » : 6 s, en bas au centre, avec « Annuler » (remet la tâche dans l'état d'avant)
let toastFaitTimer;
function toastFait(main, id, avant) {
  document.querySelector('.nd-toast')?.remove(); clearTimeout(toastFaitTimer);
  const el = document.createElement('div');
  el.className = 'nd-toast'; el.setAttribute('role', 'status');
  el.innerHTML = '<span>Tâche terminée · envoyée dans l\'historique</span><button type="button">Annuler</button>';
  el.querySelector('button').addEventListener('click', () => {
    update(id, (x) => { x.traite = null; x.enCours = avant || null; });
    el.remove(); refresh(main);
  });
  document.body.append(el);
  toastFaitTimer = setTimeout(() => el.remove(), 6000);
}

// Vue Liste des Shifts (2026-12-17, DA « Le reste du shift » du tableau de bord) : une seule carte blanche, une ligne fine par info
// séparée par un filet : jauge (clic = statut suivant), titre, catégorie, éclair si urgent, avatar
function ligneCompacte(n, c) {
  const report = reportee(n, c);
  const k = report ? 0 : n.traite ? 3 : n.enCours ? 2 : 1;
  const mot = report ? 'Reportée' : ['', 'À faire', EN_COURS(), 'Fait'][k];
  const jauge = `<span class="sh-jauge" aria-hidden="true">${[0, 1, 2].map((i) => `<b class="${i < k ? 'on' : ''}"></b>`).join('')}</span>`;
  const ouvert = !report && ui.traiter === n.id && !n.traite;
  const statut = report ? `<span class="sh-cpt__st" title="${mot}">${jauge}${mot}</span>`
    : n.traite ? `<button type="button" class="sh-cpt__st is-done" data-rouvrir="${n.id}" title="Fait — cliquer pour remettre « à faire »">${jauge}${mot}</button>`
    : `<button type="button" class="sh-cpt__st ${n.enCours ? 'is-cours' : 'is-afaire'} ${ouvert ? 'is-on' : ''}" data-traiter="${n.id}" title="${mot} — cliquer : ${n.enCours ? 'fait' : 'en cours'}">${jauge}${mot}</button>`;
  const titre = titrePropre(n) || String(n.texte || '').split('\n')[0] || (n.elements || []).map((e) => e.element).filter(Boolean).join(', ') || 'Info';
  const cat = catDe(n.cat);
  const choix = ouvert && moiActuel() ? `
    <li class="sh-cpt sh-cpt--choix"><span class="sh-choix">${n.enCours ? '' : '<button type="button" class="sh-chip" data-encours="' + n.id + '">Je m\'en occupe</button>'}<button type="button" class="sh-chip" data-traite="${n.id}">Fait</button>
      ${n.enCours ? `<button type="button" class="sh-lien" data-rouvrir="${n.id}">Remettre à faire</button>` : ''}<button type="button" class="sh-lien" data-traiter="">Annuler</button></span></li>` : '';
  return `
    <li class="sh-cpt ${estNouveau(n) ? 'is-nouveau' : ''} ${report ? 'is-report' : ''}">
      ${cat ? `<span class="sh-cpt__cat" style="--f:${cat.fond};--t:${cat.texte}">${esc(cat.libelle)}</span>` : '<span class="sh-cpt__cat sh-cpt__cat--vide"></span>'}
      <button type="button" class="sh-cpt__titre" data-ouvrir="${n.id}" title="${esc(titre)}">${estNouveau(n) ? pastilleNouveau('sh-cpt__nouveau') : ''}${n.attente ? pastilleAttente(n, 'sh-cpt__attente') : ''}${esc(titre)}</button>
      <span class="sh-cpt__u">${prioDe(n) === 3 ? `<span class="sh-cpt__urg" title="Urgent">${ICONE_ECLAIR}</span>` : ''}</span>
      ${statut}
      <span class="sh-cpt__coin">${n.auteur ? `<span class="sh-cpt__av" ${n.cree ? `data-av-quand="${esc(quand(n.cree))}"` : ''} title="Saisi par ${esc(nomAffiche(n.auteur))}" style="${styleAvatar(n.auteur)}">${esc(initiales(n.auteur))}</span>` : ''}</span>
    </li>${choix}`;
}

// ---------- Nouveau design (2026-12-18) : ligne d'une réparation ----------
// Lieu en pilule, objet en panne (description dessous), pastille de qui l'a saisie, statut en pilule (clic : menu des 3 étapes)
const ND_ETAPES = [['afaire', 'À faire'], ['cours', 'En cours'], ['fait', 'Terminé']];
function ligneRepHTML(n) {
  const etape = n.traite ? 2 : n.enCours ? 1 : 0;
  const [cls, mot] = ND_ETAPES[etape];
  const lieu = (n.client?.chambre || '').trim();
  const titre = titrePropre(n) || elementsDe(n).map((e) => e.element).filter(Boolean).join(', ') || n.titre || 'Réparation';
  // Réparation (2026-12-18) : pas de description sur la carte (elle reste dans la fiche, au clic) ; le lieu en pastille à droite du statut
  const lieuTxt = lieu ? (/^\d+$/.test(lieu) ? `Ch. ${lieu}` : lieu) : '';
  const nouveau = estNouveau(n);
  return `
    <li class="rpn-ligne ${nouveau ? 'is-nouveau' : ''}">
      <span class="rpn-lieu ${lieu ? '' : 'is-vide'}" title="${lieu ? esc(lieu) : 'Lieu non renseigné'}">${lieu ? esc(lieu) : 'Lieu ?'}</span>
      <button type="button" class="rpn-texte" data-ouvrir="${n.id}" aria-label="${esc(titre)}${lieu ? `, ${esc(lieu)}` : ''} : ouvrir">${nouveau ? '<span class="sr-only">Nouveau : </span>' : ''}<span class="rpn-titre">${esc(titre)}</span>${desc ? `<span class="rpn-desc">${esc(desc)}</span>` : ''}</button>
      <span class="rpn-droite">${n.auteur ? pastillePersonne(n.auteur, `Saisie par ${nomAffiche(n.auteur)}`, true).replace('<span class="nd-pers', `<span ${n.cree ? `data-av-quand="${esc(quand(n.cree))}" ` : ''}class="nd-pers`) : ''}
        <button type="button" class="nd-statut nd-statut--${cls}" data-etape-menu="${n.id}" data-val="${etape}" aria-haspopup="listbox" aria-label="${esc(titre)} : ${mot}, changer l'avancement" title="${esc(ETAPES_REP[etape])} — changer l'avancement">${mot}</button></span>
    </li>`;
}

// Réparations en colonnes par étage (2026-12-18) : l'étage se déduit du lieu écrit
// (numéro de chambre → son étage ; Réception, Restaurant, Bar → rez-de-chaussée ; Spa → -1 ; « 3e », « 3ème » → cet étage)
// -1 et Rez-de-chaussée retirés (2026-12-18) : leurs réparations éventuelles vont dans « Autre »
const ETAGES_REP = [['1', '1er étage', '#D3EBD9'], ['2', '2e étage', '#E2DAF6'], ['3', '3e étage', '#F3E6CC'], ['', 'Autre', '#E4E7EE']];
function etageDe(n) {
  const l = String(n.client?.chambre || '').trim().toLowerCase();
  if (!l) return '';
  const ch = l.match(/^\s*([1-3])\d{2}\b/);
  if (ch) return ch[1];
  if (/spa|hammam|sauna|jacuzzi|-\s*1|sous-sol/.test(l)) return '-1';
  if (/r[ée]cep|restau|\bbar\b|rez|rdc|hall|accueil|cuisine/.test(l)) return '0';
  const et = l.match(/\b([1-3])\s*(?:er|e|è|ème|eme)\b/);
  return et ? et[1] : '';
}
function carteRepHTML(n) {
  const etape = n.traite ? 2 : n.enCours ? 1 : 0;
  const [cls, mot] = ND_ETAPES[etape];
  const lieu = (n.client?.chambre || '').trim();
  const titre = titrePropre(n) || elementsDe(n).map((e) => e.element).filter(Boolean).join(', ') || n.titre || 'Réparation';
  // Réparation (2026-12-18) : pas de description sur la carte (elle reste dans la fiche) ; le lieu en pastille à droite du statut
  const lieuTxt = lieu ? (/^\d+$/.test(lieu) ? `Ch. ${lieu}` : lieu) : '';
  const nouveau = estNouveau(n);
  return `
    <li class="nd-carte${nouveau ? ' is-nouveau' : ''}${etape === 2 ? ' is-fait' : ''}">${nouveau ? '<span class="sr-only">Nouvelle réparation</span>' : ''}
      <div class="nd-carte__haut"><button type="button" class="nd-statut nd-statut--${cls}" data-etape-menu="${n.id}" data-val="${etape}" aria-haspopup="listbox" aria-label="${esc(titre)} : ${mot}, changer l'avancement" title="${esc(ETAPES_REP[etape])} — changer l'avancement">${mot}</button>${lieuTxt ? `<span class="nd-carte__lieu">${esc(lieuTxt)}</span>` : ''}
        <span class="nd-carte__qui">${n.auteur ? pastillePersonne(n.auteur, `Saisie par ${nomAffiche(n.auteur)}`, true) : ''}</span></div>
      <button type="button" class="nd-carte__corps" data-ouvrir="${n.id}">
        <span class="nd-carte__titre">${esc(titre)}</span>
      </button>
    </li>`;
}

// Ordre d'affichage : d'abord ce qui reste à faire (à traiter ou en cours, mêlés), puis ce qui est traité

function tableauHTML() {
  const rep = enReparation();
  const j = jourAffiche();
  const auj = rep || j === current().jour;
  const all = load().filter(duMode);
  // Ordre : ce qui reste à faire, les urgentes d'abord, puis la plus récemment saisie ;
  // les infos prévues pour une date future après (la plus proche d'abord) ; les traitées à la fin
  // « Classer par » (titres de colonnes Statut / Priorité) : statut = à traiter, en cours, traité ; priorité = la plus haute d'abord
  const rangStatut = (n) => (n.traite ? 2 : n.enCours ? 1 : 0);
  const parDate = (a, b) => (futur(a) - futur(b)) || (futur(a) && echeanceDe(a).localeCompare(echeanceDe(b))) || b.cree.localeCompare(a.cree);
  // Priorité : 1er clic = ordre croissant (faible → haute), 2e clic = décroissant (haute → faible)
  const sensPrio = ui.sens === 'desc' ? -1 : 1;
  // Shifts (2026-12-16) : toujours les urgentes en haut (les traitées restent à la fin), puis à traiter / en cours, puis la date
  const triShifts = (a, b) => ((a.traite ? 1 : 0) - (b.traite ? 1 : 0)) || (prioDe(b) - prioDe(a)) || (rangStatut(a) - rangStatut(b)) || parDate(a, b);
  const tri = !rep ? triShifts : ui.classer === 'prio'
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
  if (!rep) f.statut = []; // plus de filtre de statut dans les Shifts (bouton « Statut » retiré le 2026-12-17)
  const statutDe = (n) => (reportee(n, finJour) ? 'reportee' : n.traite ? 'traite' : n.enCours ? 'encours' : 'atraiter');
  const echeanceCle = (n) => {
    const e = echeanceDe(n); const a = iso(new Date());
    return e === 'asap' ? 'asap' : e < a ? 'retard' : e === a ? 'jour' : 'avenir';
  };
  // Filtres à cases à cocher : plusieurs choix par colonne (aucune case cochée = tout)
  const ok = (liste, v) => !liste.length || liste.includes(v);
  // Vue Liste (Shifts) : un seul filtre, les statuts affichés (bouton « Statut », comme la vue Catégorie) ; on peut aussi classer par priorité
  const liste = !rep && !vueCategories();
  // Historique (2026-12-17) : bouton vert à gauche du bouton de vue ; activé, seules les infos traitées ce jour-là s'affichent
  // (2026-12-25) toutes les tâches terminées jusqu'au jour affiché, regroupées par jour, les plus récentes en haut
  const jourFin = (n) => iso(new Date(n.traite.le));
  const dansHisto = (n) => n.traite && n.traite.le && jourFin(n) <= j;
  const histo = !rep && ui.historique;
  const nbHisto = rep ? 0 : all.filter(dansHisto).length;
  const affichees = histo ? all.filter(dansHisto).sort((a, b) => b.traite.le.localeCompare(a.traite.le))
    // Hors historique (2026-12-17) : les infos traitées n'apparaissent plus dans les Shifts (seulement dans l'historique)
    : liste ? duJourTout.filter((n) => (rep || !n.traite) && ok(f.statut, statutDe(n)))
    : [...duJourTout.filter((n) => rep || !n.traite), ...(!rep && auj ? all.filter(aLire).sort((a, b) => b.traite.le.localeCompare(a.traite.le)) : [])].filter((n) => ok(f.cat, n.cat) && ok(f.statut, statutDe(n)) && ok(f.echeance, echeanceCle(n)) && ok(f.prio, String(prioDe(n))));
  const filtre = liste ? f.statut.length : f.cat.length || f.statut.length || f.echeance.length || f.prio.length;
  // Bouton « Statut » (Liste et Catégorie) : un clic ouvre le menu des statuts à afficher (plusieurs possibles, aucun = tous)
  const STATUTS_VUE = [['atraiter', 'À traiter', ''], ['encours', EN_COURS(), 'is-cours'], ...(rep ? [['traite', 'Traité', 'is-done']] : []), ['reportee', 'Reportée', 'is-report']];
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
  const colonnes = rep ? `<div class="sh-colonnes"><span class="sh-col-info">${filtre ? `<span class="sh-filtres"><span class="sh-filtres__nb">${affichees.length} sur ${duJourTout.length}</span><button type="button" class="sh-lien" data-filtres-effacer>Effacer les filtres</button></span>` : ''}</span><span class="sh-col-auteur">Par</span><span>${boutonRep('statut', 'Avancement', [['atraiter', 'À traiter', STYLE_STATUT.atraiter], ['encours', 'En cours', STYLE_STATUT.encours], ['traite', 'Terminé', STYLE_STATUT.traite]])}</span><span>${boutonRep('prio', 'Priorité', [['3', 'Urgent', STYLE_PRIO[3]], ['2', 'Normal', STYLE_PRIO[2]]])}</span></div>` : `<div class="sh-colonnes"><span class="sh-col-info"></span><span class="sh-col-auteur">Par</span><span></span><span class="sh-col-prio-titre">Priorité</span></div>`;
  // Nouveau design : un seul bouton rond noir, fixe en bas à droite (dessiné une fois, hors des colonnes)
  const plus = '';
  const fab = `<button type="button" class="sh-fab" data-nouvelle aria-label="${rep ? 'Nouvelle réparation' : 'Nouvelle tâche'}" title="${rep ? 'Nouvelle réparation' : 'Nouvelle tâche'}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        </button>`;
  const vide = histo ? `Aucune tâche terminée${auj ? '' : " jusqu'à ce jour-là"}.` : filtre ? 'Aucune info ne correspond à ces filtres.' : rep ? 'Aucune réparation. Le + en bas à droite en ajoute une.' : `Aucune info ${auj ? "pour l'instant" : 'ce jour-là'}. Le + en bas à droite en ajoute une.`;
  // Réparations : le titre, un bouton « Plan de l'hôtel » qui fait apparaître le plan juste dessous (sans son titre), puis le tableau.
  // Le plan s'ouvre tout seul quand on arrive sur une chambre précise (#/reparation?chambre=…).
  const planOuvert = planVisible();
  // Nouveau design (2026-12-18) : onglets comme les Shifts ; filtres et plan en pilules ; un bloc blanc par avancement
  // (À faire, En cours, Terminé), en-tête en pilule avec son nombre, comme les colonnes des Shifts
  if (rep) {
    // (2026-12-18) plus de filtres Avancement / Priorité : les réparations terminées vont dans « Historique » (comme les Shifts)
    const termineesRep = all.filter((n) => n.traite).sort((a, b) => String(b.traite.le || '').localeCompare(String(a.traite.le || '')));
    const listeRep = ui.histoRep ? termineesRep : duJourTout.filter((n) => !n.traite);
    const titreHistoRep = `${termineesRep.length} réparation${termineesRep.length > 1 ? 's' : ''} terminée${termineesRep.length > 1 ? 's' : ''}`;
    const videRep = ui.histoRep ? 'Aucune réparation terminée.' : 'Aucune réparation en cours. Le + en bas à droite en ajoute une.';
    const cols = ETAGES_REP.map(([k, libelle, fond]) => ({ k, libelle, fond, l: listeRep.filter((n) => (k === '' ? !['1', '2', '3'].includes(etageDe(n)) : etageDe(n) === k)) })).filter((c) => c.l.length || (planOuvert && c.k !== ''));   // (2026-12-21) colonne vide masquée, sauf les étages quand le plan est ouvert
    return `
    <h1 class="sr-only">Réparations</h1>
    <header class="sh-onglets rpn-onglets">${vueMenuHTML('reparation')}<button type="button" class="rpn-plan rpn-plan--tete ${planOuvert ? 'is-on' : ''}" data-rp-plan aria-pressed="${planOuvert}">Plan de l'hôtel</button>${pagesHTML('reparation')}<button type="button" class="sh-onglet sh-onglet--histo ${ui.histoRep ? 'is-on' : ''}" data-rp-histo aria-pressed="${!!ui.histoRep}" title="${titreHistoRep}" aria-label="Historique : ${titreHistoRep}">Historique<span class="sh-onglet__nb" aria-hidden="true">${termineesRep.length}</span></button></header>
    ${listeRep.length ? '' : `<p class="nd-col__vide rpn-vide">${videRep}</p>`}
    <!-- (2026-12-25) plan ouvert : étages tous en gris, les couleurs sont celles des catégories ; plan fermé : une couleur par étage -->
    <!-- (2026-12-18) une colonne par étage : en-tête, puis le plan de l'étage dans un bloc blanc, puis ses réparations -->
    <div class="rpn-grille" style="--nb:${cols.length}">${planOuvert ? planReparation() : ''}
    <div class="nd-colonnes rpn-colonnes ${cols.length > 6 ? 'is-defile' : ''}" style="--nb:${Math.min(cols.length, 6)}">${cols.map((c, i) => `
      <section class="nd-col" aria-label="${c.libelle}" style="--c:${i + 1}">
        <h2 class="nd-col__tete" style="--f:${planOuvert ? '#E4E7EE' : c.fond};--t:#1A1D24"><span>${c.libelle}</span><span class="nd-col__nb">${c.l.length}<span class="sr-only"> réparation${c.l.length > 1 ? 's' : ''}</span></span></h2>
        ${c.l.length ? `<ul class="nd-cartes">${c.l.map(carteRepHTML).join('')}</ul>` : '<p class="nd-col__vide">Rien à afficher ici</p>'}
      </section>`).join('')}
    </div></div>${fab}`;
  }
  // Nouveau design : une colonne par service. Réception, Information, Réservation, Bar & Restaurant et Spa toujours (« Rien à afficher ici »
  // si vide), les autres services seulement s'ils ont des tâches. Grille auto-fit (empilée sur téléphone).
  const PRINCIPAUX = ['infos', 'information', 'reservation', 'resto-bar', 'spa'];
  const ordreCols = [...PRINCIPAUX.map(catDe), ...categoriesDuMode().filter((c) => !PRINCIPAUX.includes(c.id)), { id: '', libelle: 'Sans catégorie', fond: '#E4E7EE', texte: '#1A1D24' }];
  const colonnesDe = (infosVues) => ordreCols.map((c) => ({ c, infos: infosVues.filter((n) => (c.id ? n.cat === c.id : !catDe(n.cat))) }))
    .filter((g) => g.infos.length);   // (2026-12-21) une colonne sans tâche n'apparaît plus, même pour les services principaux
  const colonnesHTML = (colonnesND) => `
    <div class="nd-colonnes ${colonnesND.length > 6 ? 'is-defile' : ''}" style="--nb:${Math.min(colonnesND.length, 6)}">${colonnesND.map((g) => `
      <section class="nd-col" aria-label="${esc(g.c.libelle)}">
        <h2 class="nd-col__tete" style="--f:${g.c.fond};--t:${g.c.texte}"><span>${esc(g.c.libelle)}</span><span class="nd-col__nb">${g.infos.length}<span class="sr-only"> tâche${g.infos.length > 1 ? 's' : ''}</span></span></h2>
        ${g.infos.length ? `<ul class="nd-cartes">${g.infos.map((n) => carteHTML(n, finJour, !histo && !!n.traite)).join('')}</ul>` : '<p class="nd-col__vide">Rien à afficher ici</p>'}
      </section>`).join('')}
    </div>`;
  const joursHisto = histo ? [...new Set(affichees.map(jourFin))] : [];
  const titreJour = (x) => `<h2 class="nd-histo-jour">${esc(dateLongue(x, false))}</h2>`;
  const parCategorie = !affichees.length ? `<p class="nd-col__vide rpn-vide">${vide}</p>`
    : histo ? joursHisto.map((x) => `<section class="nd-histo-bloc">${titreJour(x)}${colonnesHTML(colonnesDe(affichees.filter((n) => jourFin(n) === x)))}</section>`).join('')
    : colonnesHTML(colonnesDe(affichees));
  const vueCat = vueCategories();
  // À droite de la date : seule la vue du tableau en cours (Liste ou Catégorie) avec une petite flèche ; un clic propose l'autre
  // Liste / Catégorie : un seul bouton, qui affiche la vue en cours ; un clic passe à l'autre
  // Bouton de vue (2026-12-17) : icône de la vue affichée — 3 traits horizontaux = Liste, 3 traits verticaux = Catégorie
  // Nouveau design (2026-12-18) : sous la barre du haut, les onglets (Shift, Checklist, Spa, Réparations) et « Historique » tout à droite
  // avec son compteur ; la date du jour est au centre de la barre du haut (centreTopbarHTML)
  const titreHisto = `${nbHisto} tâche${nbHisto > 1 ? 's' : ''} terminée${nbHisto > 1 ? 's' : ''} ${auj ? 'en tout' : "jusqu'à ce jour-là"}`;
  const ongletHisto = `<button type="button" class="sh-onglet sh-onglet--histo ${ui.historique ? 'is-on' : ''}" data-sh-histo aria-pressed="${ui.historique}" title="${titreHisto}" aria-label="Historique : ${titreHisto}">Historique<span class="sh-onglet__nb" aria-hidden="true">${nbHisto}</span></button>`;
  return `
    <header class="sh-onglets sh-onglets--date"><h1 class="sr-only">Shifts</h1>
    <div class="sh-date-zone">${centreTopbarHTML()}</div>
    ${vueMenuHTML()}
    ${pagesHTML()}
    ${vueChecklist() ? '' : ongletHisto}</header>
    ${checklistsHTML(j, { badge: spaBadgeHTML(), corps: () => spaDansShifts(j) }, { corps: () => restoDansShifts(j) })}
    ${vueCat ? `<div class="nd-zone" ${vueChecklist() ? 'hidden' : ''}>${parCategorie}</div>` : `
    <section class="sh-bloc sh-bloc--compact" ${vueChecklist() ? 'hidden' : ''}>
      <div class="sh-entete">${plus}</div>
      <ul class="sh-compact">${(histo ? joursHisto.map((x) => `<li>${titreJour(x)}</li>${affichees.filter((n) => jourFin(n) === x).map((n) => ligneCompacte(n, finJour)).join('')}`).join('') : affichees.map((n) => ligneCompacte(n, finJour)).join('')) || `<li class="sh-vide">${vide}</li>`}</ul>
    </section>`}
    ${vueChecklist() ? '' : fab}`;
}

// Barre du haut, au centre (nouveau design, 2026-12-18) : [‹] Vendredi 18 décembre [›], pile au centre ;
// « Aujourd'hui » juste à droite, en position absolue (ne décale pas le centrage). Moins de 640 px : « Ven. 18 déc. »
function dateCourte(j) {
  const d = new Date(j + 'T12:00:00');
  const jr = d.toLocaleDateString('fr-FR', { weekday: 'short' }), mois = d.toLocaleDateString('fr-FR', { month: 'short' });
  const point = (m) => (m.endsWith('.') ? m : `${m}.`);
  return `${point(jr[0].toUpperCase() + jr.slice(1))} ${d.getDate()} ${point(mois)}`;
}
function centreTopbarHTML() {
  const j = jourAffiche(), auj = j === current().jour;
  return `
    <nav class="sh-date sh-date--barre" aria-label="Jour affiché">
      <button type="button" class="sh-fleche" data-jour="-1" aria-label="Jour précédent" title="Jour précédent">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button type="button" class="sh-date__libelle" title="Choisir une date" aria-label="${esc(dateLongue(j))} — choisir une date">
        <span class="sh-date__jour sh-date__jour--long">${esc(dateLongue(j, false))}</span><span class="sh-date__jour sh-date__jour--court" aria-hidden="true">${esc(dateCourte(j))}</span>
      </button>
      <button type="button" class="sh-fleche" data-jour="1" aria-label="Jour suivant" title="Jour suivant">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      ${auj ? '' : '<button type="button" class="sh-auj" data-jour="0">Aujourd\'hui</button>'}
    </nav>`;
}
/** Remplit (ou vide) le centre de la barre du haut : la date seulement sur la page Shifts. */
export function majTopbar() {
  const c = document.getElementById('topbar-centre'); if (!c) return;
  // (2026-12-18) la date est sortie de la barre du haut : elle est dans la page, au-dessus des onglets
  c.innerHTML = '';
}

// Titre de colonne cliquable : classe le tableau par cette colonne (le classement actif est souligné)
// Priorité : une flèche indique le sens (↑ croissant, ↓ décroissant) ; re-cliquer inverse
const classerHTML = (k, libelle) => {
  const on = ui.classer === k, fl = on && k === 'prio' ? (ui.sens === 'desc' ? ' ↓' : ' ↑') : '';
  const titre = k === 'prio' ? (on ? (ui.sens === 'desc' ? 'Priorité décroissante — cliquer pour revenir à l\'ordre par défaut' : 'Priorité croissante — cliquer pour décroissante') : 'Classer par priorité (croissante)') : `Classer par ${libelle.toLowerCase()}`;
  return `<button type="button" class="sh-classer ${on ? 'is-on' : ''}" data-classer="${k}" aria-pressed="${on}" title="${titre}">${libelle}${fl}</button>`;
};

// Réparations : titre de colonne cliquable comme « Statut » des Shifts (menu de pastilles, plusieurs choix, aucun = tous)
function boutonRep(k, libelle, options) {
  OPTIONS_FILTRE[k] = options;
  const n = ui.filtres[k].length;
  return `<button type="button" class="sh-classer sh-barre-cat__statut ${n ? 'is-on' : ''}" data-filtre-menu="${k}" data-pastilles aria-haspopup="listbox" title="Choisir : ${libelle.toLowerCase()}">${libelle}${n ? ` · ${n}` : ''}</button>`;
}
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
// sans le jour de la semaine : « 07/12 à 21h49 »
const quand = (t) => { const d = new Date(t); return `${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${heure(t)}`; };
// Pastille ronde avec l'initiale : chaque message du fil (et le champ Répondre) commence par elle
const avatar = (nom) => `<span class="sh-avatar sh-avatar--da" aria-hidden="true" style="${styleAvatar(nom)}">${esc(initiales(nom) || '?')}</span>`;
// Prénom dans une pastille (comme en haut des cartes) ; un clic montre la date et l'heure à sa place
const pastilleNom = (nom, le, cls = '') => le
  ? `<button type="button" class="sh-nom-pill ${cls}" data-auteur="${esc(nom || '')}" data-quand title="Voir la date et l'heure">${cls ? `<span class="sh-fiche-av" style="${styleAvatar(nom)}">${esc(initiales(nom) || '?')}</span>` : ''}<span class="sh-quand-nom">${esc(nomAffiche(nom) || '?')}</span><span class="sh-quand-le">${esc(le)}</span></button>`
  : `<span class="sh-nom-pill ${cls}" data-auteur="${esc(nom || '')}">${cls ? `<span class="sh-fiche-av" style="${styleAvatar(nom)}">${esc(initiales(nom) || '?')}</span>` : ''}${esc(nomAffiche(nom) || '?')}</span>`;
const message = (nom, le, corps, cls = '') => `
          <div class="sh-msg ${cls} ${nom && nom === moiActuel() ? 'is-moi' : ''}">${avatar(nom)}<div class="sh-msg__corps"><p class="sh-msg__tete">${pastilleNom(nom, le)}</p>${corps}</div></div>`;
// Ses propres messages (même prénom que la personne connectée) : icônes Modifier (stylo) et Supprimer (poubelle).
const ICO_STYLO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.9 3.6a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L9 18.5 4 20l1.5-5z"/><path d="M14.5 6l3.5 3.5"/></svg>';
const ICO_ASSOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 19.5c.6-3.4 3.3-5.5 6.5-5.5 1.3 0 2.5.3 3.5.9M18 14v6M15 17h6"/></svg>';
const ICO_TROMBONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.5l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg>';
const ICO_POUBELLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
// Clé d'un message : 'info' pour le premier (n.texte), sinon l'heure du commentaire (c.le).
const texteMsg = (t) => esc(t).replace(/\n/g, '<br>');
// Pierre (PS) a le droit de tout modifier : il peut modifier ou supprimer les messages et commentaires de tout le monde (2026-12-17)
const ADMINS = ['Pierre'];
const estAdmin = () => ADMINS.includes(moiActuel());
// Photos jointes à un message : 'info' = n.texteImages, sinon le commentaire c.images (identifiants de la table images)
const imagesDe = (n, cle) => (cle === 'info' ? n.texteImages : (n.commentaires || []).find((c) => c.le === cle)?.images) || [];
const vignettesHTML = (ids, cle, peut) => ids.length ? `<span class="sh-pj">${ids.map((id) => `<span class="sh-pj__v"><button type="button" class="sh-pj__img" data-pj-voir="${esc(id)}" title="Agrandir"><img data-pj="${esc(id)}" alt="Photo jointe"></button>${peut ? `<button type="button" class="sh-pj__suppr" data-pj-suppr="${esc(id)}" data-pj-cle="${esc(cle)}" title="Retirer la photo" aria-label="Retirer la photo">×</button>` : ''}</span>`).join('')}</span>` : '';
function corpsMsg(n, cle, par, texte, modifie) {
  const moi = moiActuel() && (par === moiActuel() || estAdmin());
  if (moi && ui.comEdit === cle) return `
    <textarea class="sh-com-edit" data-com-cle="${esc(cle)}" rows="2" aria-label="Modifier le commentaire">${esc(texte || '')}</textarea>
    <p class="sh-com-actions"><button type="button" class="sh-lien" data-com-ok="${esc(cle)}">Enregistrer</button><button type="button" class="sh-lien" data-com-annuler>Annuler</button></p>`;
  // commentaire associé à une personne (on attend sa réponse) : sa pastille en bas à droite de la bulle
  const assoc = n.attente && n.attente.cle === cle ? `<span class="sh-bulle-assoc" style="${styleAvatar(n.attente.qui)}" title="En attente de la réponse de ${esc(nomAffiche(n.attente.qui))}">${esc(initiales(n.attente.qui))}</span>` : '';
  const corps = texte ? `<p class="sh-msg__texte${assoc ? ' has-assoc' : ''}">${texteMsg(texte)}${modifie ? ' <span class="sh-com-modif">(modifié)</span>' : ''}${assoc}</p>`
    : `<p class="sh-msg__texte sh-msg__texte--auto">Info saisie, sans détail.</p>`;
  const pj = vignettesHTML(imagesDe(n, cle), cle, moi);
  if (!moi) return corps + pj;
  // petites icônes stylo et poubelle, sur la ligne du prénom, tout à droite ; la confirmation de suppression sous le texte
  const icones = `<span class="sh-com-icones">${texte ? `<button type="button" class="sh-com-ico ${ui.comAssoc === cle ? 'is-on' : ''}" data-com-assoc="${esc(cle)}" title="Associer à une personne (en attente de sa réponse)" aria-label="Associer à une personne">${ICO_ASSOC}</button>` : ''}<button type="button" class="sh-com-ico" data-pj-ajouter="${esc(cle)}" title="Joindre une photo" aria-label="Joindre une photo">${ICO_TROMBONE}</button><button type="button" class="sh-com-ico" data-com-modifier="${esc(cle)}" title="Modifier" aria-label="Modifier">${ICO_STYLO}</button>${texte ? `<button type="button" class="sh-com-ico sh-com-ico--suppr" data-com-suppr="${esc(cle)}" title="Supprimer" aria-label="Supprimer">${ICO_POUBELLE}</button>` : ''}</span>`;
  const confirmer = ui.comSuppr === cle
    ? `<p class="sh-com-actions"><span class="sh-com-q">Supprimer ce commentaire ?</span><button type="button" class="sh-lien sh-lien--danger" data-com-suppr-ok="${esc(cle)}">Oui, supprimer</button><button type="button" class="sh-lien" data-com-annuler>Non</button></p>` : '';
  const choisir = ui.comAssoc === cle
    ? `<p class="sh-com-actions sh-assoc-choix">${EQUIPE.map((p) => `<button type="button" class="sh-assoc-qui ${n.attente?.cle === cle && n.attente.qui === p ? 'is-on' : ''}" data-assoc-qui="${esc(p)}" data-assoc-cle="${esc(cle)}" style="${styleAvatar(p)}" title="${esc(nomAffiche(p))}">${esc(initiales(p))}</button>`).join('')}${n.attente?.cle === cle ? `<button type="button" class="sh-lien" data-assoc-qui="" data-assoc-cle="${esc(cle)}">Retirer</button>` : ''}</p>` : '';
  return `${icones}${corps}${pj}${confirmer}${choisir}`;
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

// Fenêtre d'une info : le statut, modifiable comme la priorité ; tout changement est au nom de la personne connectée.
const STATUTS_FORM_ = () => [['atraiter', 'À traiter', ''], ['encours', EN_COURS(), 'is-cours'], ['traite', 'Traité', 'is-done']];
const statutActuel = (n) => (n.traite ? 'traite' : n.enCours ? 'encours' : 'atraiter');
// Priorité et statut de la fiche : une pastille avec la valeur actuelle ; un clic ouvre le menu du site pour la changer
const STYLE_PRIO = { 3: '--f:#EE6A6F;--t:#FFFFFF', 2: '--f:#FEDDC9;--t:#17212C', 1: '--f:#DCE4EF;--t:#17212C' };
const STYLE_STATUT = { atraiter: '--f:#E8F6EA;--t:#17212C', encours: '--f:#CDEBD3;--t:#17212C', traite: '--f:#B5DFBF;--t:#17212C' };
// Fiche : une seule pastille, comme le statut à côté (Urgent en rouge clair, Normal en vert clair) ; un clic passe à l'autre
function prioChoixHTML() {
  const p = prioInfo(ui.prio) || prioInfo(2), autre = p.v === 3 ? 2 : 3;
  return `<span class="sh-etoiles sh-prio-choix"><button type="button" class="sh-prio-pill ${p.cls} is-choisie" data-prio-fiche="${autre}" title="Cliquer : ${prioInfo(autre).nom.toLowerCase()}" aria-label="Priorité ${p.nom.toLowerCase()}, cliquer pour passer en ${prioInfo(autre).nom.toLowerCase()}"><span class="sh-fiche-ecl">${ICONE_ECLAIR}</span></button></span>`;
}
function statutChoixHTML() {
  const [, , cls] = STATUTS_FORM_().find(([v]) => v === ui.statut);
  // Nouvelle DA (2026-12-17) : jauge + mot court, comme sur les cartes
  const k = { atraiter: 1, encours: 2, traite: 3 }[ui.statut] || 1;
  const mot = { atraiter: 'À faire', encours: EN_COURS(), traite: 'Fait' }[ui.statut] || 'À faire';
  return `<button type="button" class="sh-statut sh-choix-pill sh-fiche-jauge ${cls} ${ui.statut === 'traite' ? 'is-fait' : ''}" data-statut-choix title="Cliquer : statut suivant"><span class="sh-jauge" aria-hidden="true">${[0, 1, 2].map((i) => `<b class="${i < k ? 'on' : ''}"></b>`).join('')}</span>${mot}</button>`;
}

// ---------- Nouveau design (2026-12-18) : fenêtre de tâche (Shifts) ----------
// Barre du service + fermer ; bloc tâche (créateur, date, bulle titre + description, pilules Chambre · Nom · Échéance,
// personne attribuée, statut) ; bloc échanges (messages, clôture, champ réponse) ; pied « Supprimer » + sauvegarde automatique.
// Tâche faite : lecture seule, pas de pied. Nouvelle tâche : mêmes blocs, bouton « Ajouter ».
const ND_ST_FICHE = { atraiter: ['afaire', 'À faire'], encours: ['cours', 'En cours'], traite: ['fait', 'Terminé'] };
const moisLong = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
// « 18 décembre à 17h30 »
const quandLong = (t) => `${moisLong(new Date(t))} à ${heure(t)}`;
// heure d'un message : « 17h30 » le jour même, sinon « 17 décembre à 17h30 »
const quandMsg = (t) => (iso(new Date(t)) === iso(new Date()) ? heure(t) : quandLong(t));
// « Jeu. 31 décembre »
function echeanceLongue(j) {
  const d = new Date(j + 'T12:00:00'), jr = d.toLocaleDateString('fr-FR', { weekday: 'short' });
  return `${jr[0].toUpperCase()}${jr.slice(1)}${jr.endsWith('.') ? '' : '.'} ${moisLong(d)}`;
}
const ICO_CHEVRON_BAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const ICO_CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const peutModifierTexte = (n) => !n || n.auteur === moiActuel() || estAdmin();

function ndStatutHTML() {
  const [cls, mot] = ND_ST_FICHE[ui.statut] || ND_ST_FICHE.atraiter;
  const suivant = ui.statut === 'encours' ? 'terminé' : 'en cours';
  return `<button type="button" class="nd-statut nd-statut--${cls}" data-nd-statut title="${mot} — cliquer : ${suivant}">${mot}</button>`;
}
function ndAttribueHTML(n, lecture) {
  const tous = n ? attribues(n) : ui.attribue;
  const par = n?.attente?.par || moiActuel();
  if (lecture) return tous.map((p) => pastillePersonne(p, `Attribuée à ${nomAffiche(p)} par ${nomAffiche(par)}`)).join('');
  return `<button type="button" class="${tous.length ? 'nd-attrib-groupe' : 'nd-attribuer'}" data-nd-attribuer aria-haspopup="listbox" ${ndAttribueAttrs(tous, n ? par : '')}>${ndAttribueContenu(tous)}</button>`;
}
// Contenu et libellés du bouton d'attribution : les pastilles des personnes, ou « + Attribuer » (pilule grise, DA Shift)
const ndAttribueContenu = (tous) => (tous.length ? tous.map((p) => `<span class="nd-pers" style="${styleAvatar(p)}" aria-hidden="true">${esc(initiales(p))}</span>`).join('') : `${ICONE_PLUS}Attribuer`);
function ndAttribueAttrs(tous, par) {
  const noms = tous.map(nomAffiche).join(', ');
  return tous.length ? `title="Attribuée à ${esc(noms)}${par ? ` par ${esc(nomAffiche(par))}` : ''} — changer" aria-label="Attribuée à ${esc(noms)}, changer"` : 'title="Attribuer à quelqu\'un" aria-label="Attribuer à quelqu\'un"';
}
function ndPillesHTML(lecture) {
  const ch = ui.client.chambre || '', nom = ui.client.nom || '', e = ui.echeance !== 'asap' ? ui.echeance : '';
  if (lecture) return `
          <span class="nd-pille ${ch ? 'is-rempli' : ''}">${ch ? `Ch. ${esc(ch)}` : 'Chambre'}</span>
          <span class="nd-pille ${nom ? 'is-rempli' : ''}">${nom ? esc(nom) : 'Nom'}</span>
          <span class="nd-pille ${e ? 'is-rempli' : ''}">${e ? esc(echeanceLongue(e)) : 'Échéance'}</span>`;
  return `
          <label class="nd-pille nd-pille--champ"><span class="nd-pille__pre">Ch.</span><input type="text" id="sh-client-chambre" value="${esc(ch)}" placeholder="Chambre" aria-label="Chambre" inputmode="numeric" size="${Math.max(ch.length, 7) + 2}" autocomplete="off"></label>
          <label class="nd-pille nd-pille--champ"><input type="text" id="sh-client-nom" value="${esc(nom)}" placeholder="Nom" aria-label="Nom du client" autocapitalize="characters" size="${Math.max(nom.length, 3) + 3}" autocomplete="off"></label>
          <span class="nd-pille nd-pille--date ${e ? 'is-rempli' : ''}"><button type="button" class="nd-pille__btn" data-nd-echeance aria-label="${e ? `Échéance : ${esc(echeanceLongue(e))}, changer` : 'Choisir une échéance'}">${e ? esc(echeanceLongue(e)) : 'Échéance'}</button>${e ? `<button type="button" class="nd-pille__x" data-nd-echeance-retirer aria-label="Retirer l'échéance" title="Retirer l'échéance">${ICO_CROIX}</button>` : ''}</span>`;
}
// Réparations : priorité en pilule (Normale / Urgente), un clic passe à l'autre
function ndPrioHTML(lecture) {
  const urg = (ui.prio || 2) >= 3, mot = urg ? 'Urgente' : 'Normale';
  if (lecture) return `<span class="nd-prio ${urg ? 'is-urgent' : ''}">${mot}</span>`;
  return `<button type="button" class="nd-prio ${urg ? 'is-urgent' : ''}" data-prio-fiche="${urg ? 2 : 3}" title="Priorité ${mot.toLowerCase()} — cliquer : ${urg ? 'normale' : 'urgente'}" aria-label="Priorité ${mot.toLowerCase()}, changer">${mot}</button>`;
}
// Réparations : le lieu en pilule (le nom du client, s'il y en a un, est gardé tel quel)
function ndLieuHTML(lecture) {
  const l = ui.client.chambre || '';
  if (lecture) return `<span class="nd-pille ${l ? 'is-rempli' : ''}">${l ? esc(l) : 'Lieu'}</span>`;
  return `<label class="nd-pille nd-pille--champ nd-pille--grand"><span class="nd-pille__pre">Lieu</span><input type="text" id="sh-client-chambre" value="${esc(l)}" placeholder="Lieu" title="Ex. : 105, restaurant, salle de séminaire" aria-label="Lieu" size="${Math.max(l.length, 15) + 2}" autocomplete="off"></label>
          <input type="hidden" id="sh-client-nom" value="${esc(ui.client.nom || '')}">`;
}
// Création : « Attribuer à » avec un grand rond par personne ; un clic choisit, re-cliquer retire
const ORDRE_ATTRIB = ['Juliette', 'Anaïs B.', 'Pierre', 'Anaïs D.', 'Armand'];
function ndAttribuerBlocHTML() {
  const equipe = [...ORDRE_ATTRIB.filter((p) => EQUIPE.includes(p)), ...EQUIPE.filter((p) => !ORDRE_ATTRIB.includes(p))];
  return `
      <section class="nd-bloc nd-attrib" aria-labelledby="nd-attrib-titre">
        <p class="nd-attrib__titre" id="nd-attrib-titre">Attribuer à</p>
        <div class="nd-attrib__noms">${equipe.map((p) => `<button type="button" class="nd-attrib__av ${ui.attribue.includes(p) ? 'is-on' : ''}" style="${styleAvatar(p)}" data-nd-attrib-qui="${esc(p)}" aria-pressed="${ui.attribue.includes(p)}" title="${esc(nomAffiche(p))}" aria-label="${esc(nomAffiche(p))}">${esc(initiales(p))}</button>`).join('')}</div>
      </section>`;
}
function ndFenetreHTML(n) {
  const fait = !!n && statutActuel(n) === 'traite' && ui.statut === 'traite';
  const lecture = fait;
  const rp = enReparation();   // Réparations : barre « Réparation » fixe, priorité, lieu ; ni attribution ni échéance
  const cat = rp ? { fond: catDe('technique')?.fond || '#E4E7EE', texte: catDe('technique')?.texte || '#1A1D24', libelle: 'Réparation' } : catDe(ui.cat);
  const createur = n ? n.auteur : moiActuel();
  const quandCree = n ? quandLong(n.cree) : 'Maintenant';
  const texteModifiable = !lecture && peutModifierTexte(n);
  const titre = n ? (n.titre || '') : (ui.titre || '');
  const desc = n ? (n.texte || '') : '';
  const titreAffiche = n ? (titrePropre(n) || titre || String(desc).split('\n')[0] || 'Tâche') : '';
  // Même forme qu'à la création (2026-12-18) : grand titre dans le bloc, le détail dans un cadre gris sous lui
  const corpsTache = !n
    ? `<textarea id="sh-titre" class="nd-nouv__titre nd-champ" rows="1" maxlength="90" placeholder="${rp ? 'Objet en panne' : 'Titre court'}" aria-label="${rp ? 'Objet en panne' : 'Titre court'}">${esc(ui.titre || '')}</textarea>
        <div class="nd-nouv__detail"><textarea id="${rp ? 'sh-description' : 'sh-texte'}" class="nd-champ" rows="3" placeholder="Description" aria-label="Description"></textarea></div>`
    : lecture
    ? `<p class="nd-nouv__titre">${esc(titreAffiche)}</p>${desc && (titre || titrePropre(n)) ? `<div class="nd-nouv__detail nd-nouv__detail--lu"><p>${texteMsg(desc)}</p></div>` : ''}`
    : `<textarea id="sh-titre" class="nd-nouv__titre nd-champ" rows="1" maxlength="90" placeholder="${rp ? 'Objet en panne' : 'Titre court'}" aria-label="${rp ? 'Objet en panne' : 'Titre'}">${esc(titre)}</textarea>
        ${texteModifiable || (rp && !lecture)
          ? `<div class="nd-nouv__detail"><textarea id="sh-description" class="nd-champ" rows="3" placeholder="Description" aria-label="Description">${esc(desc)}</textarea></div>`
          : desc ? `<div class="nd-nouv__detail nd-nouv__detail--lu"><p>${texteMsg(desc)}</p></div>` : ''}`;
  const photosInfo = n ? vignettesHTML(imagesDe(n, 'info'), 'info', !lecture && peutModifierTexte(n)) : '';
  return `
    <form class="nd-form" id="sh-form" method="dialog" autocomplete="off">
      <div class="nd-haut">
        ${lecture || rp
          ? `<span class="nd-service" style="--f:${cat?.fond || '#E4E7EE'};--t:${cat?.texte || '#1A1D24'}">${esc(cat?.libelle || 'Sans catégorie')}</span>`
          : `<button type="button" id="sh-categorie" class="nd-service" style="--f:${cat?.fond || '#E4E7EE'};--t:${cat?.texte || '#1A1D24'}" data-cat-menu aria-haspopup="listbox" aria-label="Service : ${esc(cat?.libelle || 'à choisir')}, changer">${esc(cat?.libelle || 'Choisir un service')}${ICO_CHEVRON_BAS}</button>`}
        <button type="button" class="nd-fermer" data-fermer aria-label="Fermer" title="Fermer">${ICO_CROIX}</button>
      </div>
      <h2 class="sr-only">${rp ? (n ? 'Réparation' : 'Nouvelle réparation') : n ? 'Tâche' : 'Nouvelle tâche'}</h2>
      <section class="nd-bloc nd-tache">
        <div class="nd-tache__haut">
          <span class="nd-tache__qui">${createur ? `${pastillePersonne(createur, `Créée par ${nomAffiche(createur)}`)}<span class="nd-nom">${esc(nomAffiche(createur))}</span>` : ''}<span class="nd-quand">${esc(quandCree)}</span></span>
          <span class="nd-tache__etat">${rp ? ndPrioHTML(lecture) : n ? ndAttribueHTML(n, lecture) : ''}${ndStatutHTML()}</span>
        </div>
        ${corpsTache}
        ${photosInfo ? `<div>${photosInfo}</div>` : ''}
        <div class="nd-pilles nd-pilles--nouv">${rp ? ndLieuHTML(lecture) : ndPillesHTML(lecture)}</div>
      </section>
      ${n ? `<section class="nd-bloc nd-echanges" aria-label="Échanges">${ndFilHTML(n)}</section>` : rp ? '' : ndAttribuerBlocHTML()}
      ${lecture ? '' : `<div class="nd-pied">
        ${n ? (ui.suppr
          ? '<button type="button" class="nd-btn nd-btn--danger" data-suppr-ok>Confirmer la suppression</button><button type="button" class="nd-btn" data-suppr-non>Annuler</button>'
          : '<button type="button" class="nd-btn" data-suppr>Supprimer</button>') : ''}
        ${n ? '<span class="nd-auto" role="status" aria-live="polite"></span>' : '<span class="nd-pied__fin"><button type="submit" class="nd-btn nd-btn--noir">Ajouter</button></span>'}
      </div>`}
    </form>`;
}
// Bloc échanges : messages (pastille + heure + bulle, sans prénom), clôture en vert, champ réponse.
// Ses propres messages (ou tous pour Pierre) : « Modifier · Photo · Supprimer » en texte, sous la bulle.
function ndFilHTML(n) {
  const l = [];
  if (n.traite) l.push({ t: n.traite.le, h: `
        <div class="nd-msg">
          <div class="nd-msg__tete">${pastillePersonne(n.traite.par, `Terminée par ${nomAffiche(n.traite.par)}`)}<span class="nd-nom">${esc(nomAffiche(n.traite.par))}</span><span class="nd-quand">${esc(quandMsg(n.traite.le))}</span></div>
          <p class="nd-msg__bulle nd-msg__bulle--fait">Tâche terminée</p>
        </div>` });
  for (const c of n.commentaires || []) {
    const cle = c.le, moi = moiActuel() && (c.par === moiActuel() || estAdmin());
    const edition = moi && ui.comEdit === cle;
    const corps = edition
      ? `<textarea class="sh-com-edit nd-msg__bulle nd-champ" data-com-cle="${esc(cle)}" rows="2" aria-label="Modifier le message">${esc(c.texte || '')}</textarea>
          <p class="nd-msg__actions"><button type="button" class="nd-lien" data-com-ok="${esc(cle)}">Enregistrer</button><button type="button" class="nd-lien" data-com-annuler>Annuler</button></p>`
      : `<p class="nd-msg__bulle">${texteMsg(c.texte || '')}${c.modifie ? ' <span class="nd-modif">(modifié)</span>' : ''}</p>${vignettesHTML(c.images || [], cle, moi)}
          ${moi ? (ui.comSuppr === cle
            ? `<p class="nd-msg__actions is-on"><span>Supprimer ce message ?</span><button type="button" class="nd-lien nd-lien--danger" data-com-suppr-ok="${esc(cle)}">Oui, supprimer</button><button type="button" class="nd-lien" data-com-annuler>Non</button></p>`
            : '') : ''}`;
    // ses propres messages : « Modifier · Photo · Supprimer » sur la ligne de l'heure, à droite (visibles au survol ou au clavier)
    const actions = moi && !edition && ui.comSuppr !== cle ? `<span class="nd-msg__actions"><button type="button" class="nd-lien" data-com-modifier="${esc(cle)}">Modifier</button><button type="button" class="nd-lien" data-pj-ajouter="${esc(cle)}">Photo</button><button type="button" class="nd-lien" data-com-suppr="${esc(cle)}">Supprimer</button></span>` : '';
    l.push({ t: c.le, h: `
        <div class="nd-msg">
          <div class="nd-msg__tete">${pastillePersonne(c.par, nomAffiche(c.par))}<span class="nd-nom">${esc(nomAffiche(c.par))}</span><span class="nd-quand">${esc(quandMsg(c.le))}</span>${actions}</div>
          ${corps}
        </div>` });
  }
  const fait = !!n.traite;
  return `${l.sort((a, b) => a.t.localeCompare(b.t)).map((x) => x.h).join('')}
        <textarea id="sh-commentaire" class="nd-reponse nd-champ" rows="1" aria-label="${fait ? 'Ajouter une note' : 'Répondre'}" placeholder="${fait ? 'Ajouter une note…' : 'Répondre…'}"></textarea>`;
}

function fenetreHTML() {
  const n = ui.edit ? load().find((x) => x.id === ui.edit) : null;
  return ndFenetreHTML(n);
  // ancienne fenêtre (plus affichée depuis le 2026-12-18, gardée pour mémoire)
  // eslint-disable-next-line no-unreachable
  return `
    <form class="sh-form ${enReparation() ? 'sh-form--rep' : 'sh-form--shifts'}" id="sh-form" method="dialog" autocomplete="off">
      <div class="sh-fiche-haut"><span class="sh-fiche-pills">${statutChoixHTML()}</span><span class="sh-fiche-coins">${prioChoixHTML()}${(() => { const qui = n ? n.auteur : ui.moi; return qui ? `<span class="sh-fiche-coin" style="${styleAvatar(qui)}" title="${n ? `Saisi par ${esc(nomAffiche(qui))} · ${esc(quand(n.cree))}` : esc(nomAffiche(qui))}">${esc(initiales(qui))}</span>` : ''; })()}</span></div>
      <div class="sh-form__entete">
      <h2 class="sh-form__titre">${enReparation() ? (n ? 'Modifier la réparation' : 'Nouvelle réparation') : n ? "Modifier l'info" : 'Nouvelle info'}</h2>
      </div>
      <div class="sh-groupe sh-groupe--client">
        <label ${enReparation() ? 'style="display:none"' : ''}><span class="sh-intitule sh-cache">Catégorie</span>
          <button type="button" id="sh-categorie" class="sh-select sh-select--menu ${catDe(ui.cat) ? 'has-cat' : ''}" style="${catStyle(ui.cat)}" aria-haspopup="listbox" data-cat-menu>${catDe(ui.cat) ? esc(catDe(ui.cat).libelle) : 'Catégorie'}</button></label>
        <label class="sh-titre-champ"><span class="sh-intitule ${enReparation() ? '' : 'sh-cache'}">${enReparation() ? 'Objet en panne' : 'Titre'}</span>
          <textarea id="sh-titre" class="sh-select" rows="1" placeholder="${esc(enReparation() ? 'Objet en panne' : 'Titre')}" maxlength="90" autocomplete="off" aria-label="Titre">${esc(n ? (n.titre || '') : (ui.titre || ''))}</textarea></label>
        ${enReparation() ? `<label class="sh-description-champ"><span class="sh-intitule">Description</span>
          <textarea id="sh-description" class="sh-select" rows="2" placeholder="Description">${esc(n ? (n.texte || '') : '')}</textarea></label>` : ''}
        <div class="sh-element-champ" id="sh-element-champ" ${avecElement(ui.cat) && !enReparation() ? '' : 'hidden'}><span class="sh-intitule">Qu'est-ce qui est en panne ?</span>
          <div class="sh-elements">${(ui.elements.length ? ui.elements : [{}]).map(ligneElementHTML).join('')}</div>
          <button type="button" class="sh-lien sh-elements__ajout" data-el-ajout>+ Ajouter un élément</button></div>
        <div class="sh-client-champs" id="sh-client" ${avecClient(ui.cat) ? '' : 'hidden'}>
          <label ${enReparation() ? 'hidden' : ''}><span class="sh-intitule sh-cache">Nom de famille</span><input type="text" id="sh-client-nom" class="sh-select" placeholder="Nom de famille" value="${esc(ui.client.nom || '')}" autocapitalize="characters"></label>
          <label><span class="sh-intitule ${enReparation() ? '' : 'sh-cache'}">${enReparation() ? 'Lieu' : 'Chambre'}</span><input type="text" id="sh-client-chambre" class="sh-select" value="${esc(ui.client.chambre || '')}" ${enReparation() ? 'placeholder="Lieu" title="Ex. : 105, restaurant, salle de séminaire"' : 'inputmode="numeric" placeholder="Chambre"'}></label>
        </div>
          ${enReparation() ? '' : `<div class="sh-date-champ">
          <label class="sh-chip sh-chip--date ${ui.echeance !== 'asap' ? 'is-on' : ''} ${ui.echeance !== 'asap' && ui.echeance < iso(new Date()) ? 'is-retard' : ''}" title="Échéance (facultative)" aria-label="Échéance"><span id="sh-echeance-txt">${ui.echeance !== 'asap' ? esc(jourLong(ui.echeance)) : 'Échéance'}</span><svg class="ico ico--sm" aria-hidden="true"><use href="#i-calendar"/></svg></label>
          <button type="button" class="sh-lien sh-date-retirer" data-echeance="asap" ${ui.echeance === 'asap' ? 'hidden' : ''} aria-label="Retirer la date" title="Retirer la date">×</button>
        </div>`}
      </div>
      <div class="sh-fil" ${enReparation() && !n ? 'hidden' : ''}>${filHTML(n)}</div>
      <div class="sh-actions">
        ${n ? (ui.suppr
          ? '<button type="button" class="sh-btn sh-btn--danger" data-suppr-ok>Confirmer la suppression</button>'
          : '<button type="button" class="sh-btn sh-btn--ghost sh-btn--gauche" data-suppr>Supprimer</button>') : ''}
        <button type="button" class="sh-fermer sh-fermer--bas" data-fermer aria-label="Fermer" title="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <button type="submit" class="sh-btn">${n ? 'Enregistrer' : 'Ajouter'}</button>
      </div>
    </form>`;
}

// Fil de la fenêtre : premier message (saisie de l'info), réponses, champ « Répondre »
function filHTML(n) {
  return ndFilHTML(n);
  // ancien fil (réparations avant le 2026-12-18), plus affiché
  // eslint-disable-next-line no-unreachable
  return `
        ${enReparation() ? '' : n
          // info existante : d'abord « Créé par Pierre · date », puis le premier commentaire s'il y en a un (plus de « Info saisie, sans détail »)
          ? `${n.texte || ui.comEdit === 'info' ? message(n.auteur, quand(n.cree), corpsMsg(n, 'info', n.auteur, n.texte, n.texteModifie), 'sh-msg--info') : ''}`
          : message(ui.moi, jourAffiche().split('-').reverse().slice(0, 2).join('/'), `<textarea id="sh-texte" rows="1" aria-label="Premier commentaire" placeholder="${esc(exemple(ui.cat, 1))}" title="Entrée pour enregistrer, Maj+Entrée pour aller à la ligne"></textarea>`, 'sh-msg--info')}
        ${n ? suiteFilHTML(n) : ''}
        ${n ? `<div class="sh-msg sh-msg--reponse">${avatar(moiActuel())}<textarea id="sh-commentaire" class="sh-commentaire" rows="1" aria-label="Répondre" placeholder="Répondre…"></textarea></div>` : ''}`;
}
// Modifier / supprimer un de ses messages : enregistré tout de suite (sans passer par « Enregistrer » de la fenêtre),
// puis seul le fil est redessiné (les autres champs de la fenêtre gardent ce qui a été tapé)
function redessinerFil(main) {
  const n = load().find((x) => x.id === ui.edit);
  const fil = main.querySelector('.nd-echanges, .sh-fil'); if (!fil || !n) return;
  const rep = main.querySelector('#sh-commentaire')?.value || '';
  fil.innerHTML = filHTML(n);
  const r = main.querySelector('#sh-commentaire'); if (r) r.value = rep;
  chargerVignettes(fil);
  const ed = fil.querySelector('.sh-com-edit');
  if (ed) { ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); }
}
function chargerVignettes(racine) {
  for (const img of racine.querySelectorAll('img[data-pj]:not([src])')) lireImage(img.dataset.pj).then((d) => { if (d) img.src = d; else img.alt = 'Photo introuvable'; });
}
// Photo réduite avant l'envoi : 1600 px au plus, JPEG qualité 0,8 (une photo de téléphone passe d'environ 4 Mo à 200-400 Ko)
function reduirePhoto(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.8));
    };
    im.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image')); };
    im.src = url;
  });
}
function joindrePhotos(main, cle) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.multiple = true;
  input.onchange = async () => {
    const fichiers = [...input.files]; if (!fichiers.length) return;
    toast(fichiers.length > 1 ? `Envoi de ${fichiers.length} photos…` : 'Envoi de la photo…');
    const ids = [];
    for (const f of fichiers) {
      try { const id = 'img-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); await envoyerImage(id, await reduirePhoto(f)); ids.push(id); }
      catch { toast('Photo non envoyée : vérifie la connexion'); }
    }
    if (!ids.length) return;
    update(ui.edit, (n) => {
      if (cle === 'info') n.texteImages = [...(n.texteImages || []), ...ids];
      else { const c = (n.commentaires || []).find((x) => x.le === cle); if (c) c.images = [...(c.images || []), ...ids]; }
    });
    redessinerFil(main); refresh(main);
  };
  input.click();
}
function voirPhoto(id) {
  lireImage(id).then((d) => {
    if (!d) return;
    const dl = document.createElement('dialog'); dl.className = 'sh-pj-grand';
    dl.innerHTML = `<img src="${d}" alt="Photo jointe"><button type="button" class="sh-pj-grand__fermer" aria-label="Fermer">×</button>`;
    dl.addEventListener('click', () => dl.close()); dl.addEventListener('close', () => dl.remove());
    document.body.append(dl); dl.showModal();
  });
}
function changerMessage(main, cle, texte) {
  const list = load(), n = list.find((x) => x.id === ui.edit), moi = moiActuel();
  if (!n || !moi) return;
  const le = new Date().toISOString();
  if (cle === 'info') {
    if (n.auteur !== moi && !estAdmin()) return;
    n.texte = texte; n.texteModifie = texte ? le : null;
  } else {
    const i = (n.commentaires || []).findIndex((c) => c.le === cle && (c.par === moi || estAdmin()));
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
    <dialog class="sh-fenetre nd-fenetre" id="sh-fenetre" aria-label="${m === 'reparation' ? 'Réparation' : 'Tâche'}"></dialog>
  </div>`;
}

// Vue Catégorie : titre (4 lignes au plus) + description = 5 lignes ; la description prend ce que le titre laisse (au moins 1 ligne)
export function ajusterCartes(racine) {
  // Vue Catégorie (cartes de hauteur fixe) : le titre s'affiche en entier tant qu'il tient dans la carte ;
  // la description prend les lignes qui restent (aucune s'il n'en reste pas)
  requestAnimationFrame(() => {
    // Bouton « Statut » au-dessus de la dernière colonne : même largeur qu'une colonne de catégorie
    const g = racine.querySelector('.sh-groupe'), barre = racine.querySelector('.sh-barre-cat');
    if (g) document.documentElement.style.setProperty('--col-w', `${g.getBoundingClientRect().width}px`);
    for (const li of racine.querySelectorAll('.sh-groupe .sh-ligne')) {
      const t = li.querySelector('.sh-titre-l'), d = li.querySelector('.sh-com');
      if (!t) continue;
      const cs = getComputedStyle(li), lh = parseFloat(getComputedStyle(t).lineHeight) || 19;
      const dispo = li.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      // 2026-12-17 : 4 lignes de texte au plus par carte (titre + description réunis)
      // carte en attente d'une réponse : une ligne de moins, pour le pied « En attente » en bas à droite
      const LIGNES = li.querySelector(':scope > .sh-attente') ? 3 : 4;
      const max = Math.max(1, Math.min(LIGNES, Math.floor(dispo / lh)));
      li.style.setProperty('--titre-lignes', max);
      const n = Math.round(t.getBoundingClientRect().height / lh);
      if (!d) continue;
      const reste = Math.min(LIGNES - n, Math.floor((dispo - n * lh - 7) / (parseFloat(getComputedStyle(d).lineHeight) || lh)));
      d.hidden = reste < 1;
      li.style.setProperty('--desc-lignes', Math.max(1, reste));
    }
  });
}
if (typeof window !== 'undefined') addEventListener('resize', () => { const z = document.querySelector('#sh-zone'); if (z) ajusterCartes(z); });
export const refresh = (main) => {
  const z = main.querySelector('#sh-zone'); if (!z) return;
  // un commentaire de checklist en cours de saisie garde le curseur (la base peut redessiner pendant qu'on tape)
  const a = document.activeElement, enCours = a?.classList?.contains('ck-com') ? { i: a.dataset.i, s: a.selectionStart, e: a.selectionEnd } : null;
  z.innerHTML = tableauHTML();
  majTopbar();
  apresChecklists(z);
  ajusterCartes(z);
  if (enCours) { const t = z.querySelector(`.ck-com[data-i="${enCours.i}"]`); if (t) { t.hidden = false; t.focus(); t.setSelectionRange(enCours.s, enCours.e); } }
};
const fenetre = (main) => main.querySelector('#sh-fenetre');
function redrawForm(main) {
  const t = main.querySelector('#sh-texte')?.value;
  fenetre(main).innerHTML = fenetreHTML();
  if (t !== undefined) main.querySelector('#sh-texte').value = t;
  main.querySelector('#sh-texte').focus();
}
// Avatar d'une carte : un clic affiche « Prénom · 17/12 à 21h49 » dans une bulle (sans ouvrir la carte) ; un autre clic ailleurs la ferme
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const av = e.target.closest?.('[data-av-quand]');
  document.querySelectorAll('[data-av-quand].is-quand').forEach((x) => { if (x !== av) x.classList.remove('is-quand'); });
  if (!av) return;
  e.preventDefault(); e.stopPropagation();
  av.classList.toggle('is-quand');
}, true);
// Titre de la fiche : la zone grandit avec le texte, pour qu'un titre long se lise en entier
const hauteurAuto = (t) => {
  t.style.height = 'auto'; t.style.height = t.scrollHeight + (t.offsetHeight - t.clientHeight) + 'px';
  t.closest('.sh-form')?.style.setProperty('--titre-h', `${t.offsetHeight}px`);   // fiche : la catégorie et les pastilles se placent sous le titre
};
if (typeof document !== 'undefined') document.addEventListener('input', (e) => {
  if ((e.target.id === 'sh-titre' && e.target.tagName === 'TEXTAREA') || e.target.matches?.('textarea.nd-champ')) hauteurAuto(e.target);
  if (e.target.matches?.('.nd-pille--champ input')) e.target.size = Math.max(e.target.value.length, e.target.placeholder.length) + (e.target.id === 'sh-client-nom' ? 3 : 2);
});
function ouvrir(main, id = null, shift = null) {
  if (!exigerMoi()) return;   // personne de connecté : la barre des prénoms s'ouvre en haut (plus de fenêtre « Se connecter », 2026-12-25)
  const n = id ? load().find((x) => x.id === id) : null;
  Object.assign(ui, { edit: id, suppr: false, comEdit: null, comSuppr: null, shift: n ? n.shift : shift || (jourAffiche() === current().jour ? current().shift : SHIFTS[0].id), moi: n ? n.auteur : moiActuel(), cat: n?.cat || '', client: { ...(n?.client || {}) }, echeance: n ? echeanceDe(n) : 'asap', prio: n ? prioDe(n) : 2, comAssoc: null, statut: n ? statutActuel(n) : 'atraiter', elements: n ? elementsDe(n).map((e) => ({ ...e })) : [], attribue: [], sale: false });
  if (!n && enReparation()) ui.cat = 'technique';
  else if (!n) ui.cat = 'infos';   // nouveau design : Réception par défaut, la barre du haut permet d'en changer
  if (n) { marquerVu(n.id); refresh(main); }
  const d = fenetre(main);
  d.innerHTML = fenetreHTML();
  d.onclose = () => { if (ui.sale) sauverAuto(main); };   // une modification pas encore enregistrée l'est à la fermeture
  d.showModal();
  d.querySelectorAll('textarea#sh-titre, textarea.nd-champ').forEach(hauteurAuto);
  chargerVignettes(d);
  // la fenêtre finit sa mise en page (et sa police) après l'ouverture : on remesure le titre ensuite
  const remesurer = () => d.querySelectorAll('textarea#sh-titre').forEach(hauteurAuto);
  requestAnimationFrame(remesurer); document.fonts?.ready.then(remesurer); setTimeout(remesurer, 400);
  // nouvelle réparation : « À réparer » dans le premier commentaire, et on écrit d'abord ce qui est en panne
  // (Réparation : plus de premier commentaire « À réparer » imposé, demande du 2026-12-08)
  const ta = d.querySelector(n ? '.nd-fermer' : '#sh-titre');   // nouvelle info : on écrit d'abord le titre
  if (!ta) return;
  ta.focus();
  if (ta.setSelectionRange) ta.setSelectionRange(ta.value.length, ta.value.length);
}
function enregistrer(main, { auto = false, com: avecCom = !auto } = {}) {
  // le premier commentaire ne se saisit qu'à la création ; ensuite il est figé, comme tous les commentaires
  const desc = main.querySelector('#sh-description');   // Réparation : description modifiable
  const texte = desc ? desc.value.trim() : main.querySelector('#sh-texte')?.value.trim() || '';
  const client = avecClient(ui.cat) ? { nom: main.querySelector('#sh-client-nom')?.value.trim() || '', chambre: main.querySelector('#sh-client-chambre')?.value.trim() || '' } : null;
  if (client && main.querySelector('#sh-client-chambre')) ui.client = { ...ui.client, ...client };   // la fenêtre redessinée garde ce qui a été tapé
  const elements = avecElement(ui.cat) && !enReparation() ? lireElements(main).filter((e) => e.element || e.detail) : [];
  const element = elements.map((e) => e.element).filter(Boolean).join(', ');   // ancien champ, gardé pour les écrans pas encore à jour
  const titreEl = main.querySelector('#sh-titre');
  let titre = titreEl?.value.trim() || '';
  // fenêtre d'une tâche existante : un titre vidé (ou en lecture seule) garde l'ancien
  const avant = ui.edit ? load().find((x) => x.id === ui.edit) : null;
  if (avant && !titre && (auto || !enReparation())) titre = avant.titre || '';
  // Panne : titre facultatif (le tableau affiche alors les éléments en panne) ; sinon le titre est obligatoire
  if (enReparation() && !titre) { toast('Indique l\'objet en panne'); main.querySelector('#sh-titre')?.focus(); return; }
  if (!titre && !avant && !(avecElement(ui.cat) && lireElements(main).some((e) => e.element))) {
    if (auto) return false;
    toast(avecElement(ui.cat) ? 'Indique ce qui est en panne' : 'Donne un titre à l\'info');
    main.querySelector(avecElement(ui.cat) ? '.sh-elements__ligne input' : '#sh-titre')?.focus(); return;
  }
  // Toute info est rangée dans une catégorie
  if (!ui.cat && !avant) { toast('Choisis un service'); main.querySelector('#sh-categorie')?.focus(); return; }
  const moi = exigerMoi(); if (!moi) return false;
  if (!ui.edit) ui.moi = moi;
  const list = load();
  if (ui.edit) {
    const n = list.find((x) => x.id === ui.edit);
    const com = avecCom ? main.querySelector('#sh-commentaire')?.value.trim() || '' : '';
    const leCom = new Date().toISOString();
    // (2026-12-18) la tâche reste attribuée quand la personne répond : on ne la retire qu'à la main (pastille → « Personne »)
    if (n && com) (n.commentaires ||= []).push({ par: moi, le: leCom, texte: com });
    if (n && ui.statut !== statutActuel(n)) {
      // changement de statut depuis la fenêtre : on note qui et quand (comme depuis le tableau)
      const le = new Date().toISOString();
      if (ui.statut === 'atraiter') { n.traite = null; n.enCours = null; }
      else if (ui.statut === 'encours') { n.traite = null; n.enCours = { par: moi, le }; }
      else n.traite = { par: moi, le };
    }
    // chambre et nom en lecture seule (tâche faite) : on garde ceux enregistrés
    const clientGarde = main.querySelector('#sh-client-chambre') ? client : n?.client || client;
    if (n) Object.assign(n, { shift: ui.shift, auteur: ui.moi, cat: ui.cat || null, client: clientGarde, elements, element, echeance: ui.echeance, priorite: ui.prio, titre });
    if (n && desc && desc.value.trim() !== (n.texte || '')) Object.assign(n, { texte: desc.value.trim(), texteModifie: new Date().toISOString() });
  } else {
    // L'info est rangée au jour affiché (aujourd'hui par défaut, ou le jour où l'on est revenu)
    const cree = new Date().toISOString();
    const par = { par: ui.moi, le: cree };   // statut choisi à la saisie : c'est la personne qui saisit
    // personne attribuée dès la création (nouveau design) : la tâche attend sa réponse
    const attente = ui.attribue.length ? { attente: { qui: ui.attribue[0], tous: [...ui.attribue], cle: 'info', par: ui.moi, le: cree } } : {};
    list.push({ ...attente, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), jour: jourAffiche(), shift: ui.shift, auteur: ui.moi, cat: ui.cat || null, client, elements, element, echeance: ui.echeance, priorite: ui.prio, titre, texte, cree,
      enCours: ui.statut === 'encours' ? par : null, traite: ui.statut === 'traite' ? par : null });
  }
  save(list);
  if (auto) { refresh(main); return true; }
  fenetre(main).close();
  refresh(main);
  toast(ui.edit ? 'Info enregistrée' : 'Info ajoutée');
  return true;
}
// Sauvegarde automatique (fenêtre du nouveau design) : 700 ms après la dernière frappe, ou tout de suite (statut, service,
// échéance, personne) ; « Enregistré automatiquement » s'affiche 2 s.
let autoTimer, autoMsgTimer;
function sauverAuto(main, tout = true) {
  clearTimeout(autoTimer);
  if (!ui.edit || !ui.sale && tout !== 'force') return;
  ui.sale = false;
  if (!enregistrer(main, { auto: true })) return;
  const m = main.querySelector('.nd-auto');
  if (m) { m.textContent = 'Enregistré automatiquement'; clearTimeout(autoMsgTimer); autoMsgTimer = setTimeout(() => { m.textContent = ''; }, 2000); }
}
const sauverPlusTard = (main) => { ui.sale = true; clearTimeout(autoTimer); autoTimer = setTimeout(() => sauverAuto(main), 700); };
// Redessine toute la fenêtre (après un changement de statut, de personne, de suppression…)
function redessinerFenetre(main) {
  const d = fenetre(main); if (!d.open) return;
  d.innerHTML = fenetreHTML();
  d.querySelectorAll('textarea.nd-champ').forEach(hauteurAuto);
  chargerVignettes(d);
}

function update(id, fn) { const list = load(); const n = list.find((x) => x.id === id); if (n) fn(n); save(list); }

// Choix de la catégorie dans la fenêtre (menu du site, couleurs de chaque catégorie)
function choisirCategorie(main, id) {
  if (main.querySelector('.nd-form')) {
    ui.cat = id;
    const b = main.querySelector('#sh-categorie'), c = catDe(id);
    b.style.setProperty('--f', c?.fond || '#E4E7EE'); b.style.setProperty('--t', c?.texte || '#1A1D24');
    b.innerHTML = `${esc(c?.libelle || 'Choisir un service')}${ICO_CHEVRON_BAS}`;
    b.setAttribute('aria-label', `Service : ${c?.libelle || 'à choisir'}, changer`);
    const t = main.querySelector('#sh-texte'); if (t) t.placeholder = EXEMPLES[id] ? exemple(id, 1) : 'Description';
    if (ui.edit) sauverAuto(main, 'force');
    return;
  }
  const ta = main.querySelector('#sh-texte');
  // Panne : « À réparer » proposé par défaut dans le premier commentaire (s'il est vide) ; retiré si on change de catégorie
  if (ta && !ui.edit) {
    if (id === 'technique' && !ta.value.trim() && !enReparation()) ta.value = TEXTE_PANNE;
    else if (id !== 'technique' && ta.value.trim() === TEXTE_PANNE) ta.value = '';
    ajusterTexte(ta);
  }
  ui.cat = id;
  if (!ui.edit) {
    const t = main.querySelector('#sh-titre'); if (t && enReparation()) t.placeholder = exemple(id, 0);
    if (ta) ta.placeholder = exemple(id, 1);
  }
  const b = main.querySelector('#sh-categorie');
  b.setAttribute('style', catStyle(id)); b.classList.toggle('has-cat', !!catDe(id)); b.textContent = catDe(id)?.libelle || 'Catégorie';
  main.querySelector('#sh-client').hidden = !avecClient(id);
  main.querySelector('#sh-element-champ').hidden = !avecElement(id);
  main.querySelector('#sh-titre')?.focus();
}

/** Branche les événements de la page (une seule fois, sur <main>). */
/** Affiche un autre jour dans les Shifts (liste du restaurant importée pour une autre date). */
export function allerAuJour(main, jour) { ui.jour = jour === current().jour ? null : jour; ui.traiter = null; refresh(main); }

export function bindShifts(main) {
  // Historique ouvert : un clic sur un onglet (Shift, Checklist, Spa) le referme (avant que l'onglet ne redessine)
  main.addEventListener('click', (e) => { if (e.target.closest?.('[data-ck-vue]')) ui.historique = false; }, true);
  // la date est dans la barre du haut (hors de <main>) : flèches, « Aujourd'hui » et calendrier
  document.getElementById('topbar-centre')?.addEventListener('click', (e) => {
    const lib = e.target.closest('.sh-date__libelle');
    if (lib) { ouvrirCalendrier(lib, { valeur: jourAffiche(), choisir: (d) => { ui.jour = d === current().jour ? null : d; ui.traiter = null; refresh(main); } }); return; }
    const b = e.target.closest('[data-jour]'); if (!b) return;
    const n = Number(b.dataset.jour), j = n ? decaler(jourAffiche(), n) : null;
    ui.jour = j === current().jour ? null : j; ui.traiter = null; refresh(main);
  });
  bindChecklist(main, () => refresh(main));
  addEventListener('moi:change', (e) => {
    if (!main.querySelector('#sh-zone')) return;
    // quelqu'un vient de se connecter et a des tâches terminées à lire : on lui montre le tableau du jour
    if (e.detail?.connexion && !enReparation() && load().filter(duMode).some(aLire)) { ui.jour = null; ui.historique = false; montrerShift(); }
    refresh(main);
  });
  main.addEventListener('submit', (e) => { if (e.target.id === 'sh-form') { e.preventDefault(); enregistrer(main); } });
  main.addEventListener('keydown', (e) => {
    const ed = e.target.closest?.('.sh-com-edit');
    if (ed && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); changerMessage(main, ed.dataset.comCle, ed.value.trim()); return; }
    if (ed && e.key === 'Escape') { e.preventDefault(); ui.comEdit = null; redessinerFil(main); return; }
    // nouveau design : Entrée dans la réponse publie le message (la fenêtre reste ouverte) ; dans un champ d'une tâche existante, enregistre
    if (e.target.closest?.('#sh-form.nd-form') && ui.edit && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches('#sh-commentaire, #sh-titre, #sh-description, .nd-pille input')) {
      e.preventDefault();
      if (e.target.id === 'sh-commentaire') {
        if (!e.target.value.trim()) return;
        if (enregistrer(main, { auto: true, com: true })) { ui.sale = false; redessinerFenetre(main); main.querySelector('#sh-commentaire')?.focus(); }
      } else sauverAuto(main, 'force');
      return;
    }
    if ((e.target.id === 'sh-texte' || e.target.id === 'sh-commentaire' || e.target.id === 'sh-titre') && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enregistrer(main); }
  });
  main.addEventListener('input', (e) => {
    if (ui.edit && e.target.closest?.('#sh-form.nd-form') && e.target.matches('#sh-titre, #sh-description, #sh-client-chambre, #sh-client-nom')) sauverPlusTard(main);
  });
  // Clic sur la date : calendrier pour sauter directement à un jour
  main.addEventListener('change', (e) => {

    if (e.target.id === 'sh-echeance') {
      ui.echeance = e.target.value || 'asap';
      main.querySelector('#sh-echeance-txt').textContent = ui.echeance === 'asap' ? 'Échéance' : jourLong(ui.echeance);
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
      ouvrirMenu(bf, { nd: 'nd' in bf.dataset, aGauche: true, options: OPTIONS_FILTRE[k], valeurs: ui.filtres[k], multiple: true, pastilles: 'pastilles' in bf.dataset, choisir: (vs) => { ui.filtres[k] = vs; ui.traiter = null; refresh(main); } });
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
    if (b.dataset.lu) { const moi = exigerMoi(); if (!moi) return; update(b.dataset.lu, (n) => { if (n.traite) n.lu = { ...n.lu, [moi]: n.traite.le }; }); refresh(main); return; }
    if ('shHisto' in b.dataset) { ui.historique = !ui.historique; ui.traiter = null; refresh(main); return; }
    if (b.dataset.shVue) { localStorage.setItem(KEY_VUE, b.dataset.shVue); ui.traiter = null; refresh(main); return; }
    const d = b.dataset;
    if (b.closest('#sh-form.nd-form')) {
      if ('ndStatut' in d) {
        // À faire → En cours → Fait ; sur une tâche faite, « Fait » ramène en « En cours »
        ui.statut = ui.statut === 'atraiter' ? 'encours' : ui.statut === 'encours' ? 'traite' : 'encours';
        if (ui.edit) { sauverAuto(main, 'force'); redessinerFenetre(main); main.querySelector('[data-nd-statut]')?.focus(); }
        else b.outerHTML = ndStatutHTML();
        return;
      }
      if ('ndAttribQui' in d) {
        const p = d.ndAttribQui;
        ui.attribue = ui.attribue.includes(p) ? ui.attribue.filter((x) => x !== p) : [...ui.attribue, p];
        b.parentElement.querySelectorAll('.nd-attrib__av').forEach((x) => { const on = ui.attribue.includes(x.dataset.ndAttribQui); x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
        return;
      }
      if ('ndAttribuer' in d) {
        const n = ui.edit && load().find((x) => x.id === ui.edit);
        // plusieurs personnes : cases à cocher, le menu reste ouvert ; chaque choix est enregistré tout de suite
        ouvrirMenu(b, { nd: true, multiple: true, pastilles: true, options: EQUIPE.map((p) => [p, nomAffiche(p), styleAvatar(p), initiales(p)]), valeurs: n ? attribues(n) : ui.attribue,
          choisir: (vs) => {
            const tous = EQUIPE.filter((p) => vs.includes(p));
            const maj = (par) => { b.className = tous.length ? 'nd-attrib-groupe' : 'nd-attribuer'; b.innerHTML = ndAttribueContenu(tous); const tmp = document.createElement('div'); tmp.innerHTML = `<i ${ndAttribueAttrs(tous, par)}></i>`; b.title = tmp.firstChild.title; b.setAttribute('aria-label', tmp.firstChild.getAttribute('aria-label')); };
            if (!n) { ui.attribue = tous; maj(''); return; }
            const avant = load().find((x) => x.id === ui.edit);
            const cle = avant?.attente?.cle || (avant?.commentaires || []).at(-1)?.le || 'info';
            update(ui.edit, (x) => { x.attente = attenteDe(tous, cle, x.attente?.par || moiActuel()); });
            maj(moiActuel()); refresh(main);
            const m = main.querySelector('.nd-auto'); if (m) { m.textContent = 'Enregistré automatiquement'; clearTimeout(autoMsgTimer); autoMsgTimer = setTimeout(() => { m.textContent = ''; }, 2000); }
          } });
        return;
      }
      if ('ndEcheance' in d) {
        ouvrirCalendrier(b, { valeur: ui.echeance !== 'asap' ? ui.echeance : '', min: iso(new Date()),
          choisir: (j) => { ui.echeance = j; if (ui.edit) sauverAuto(main, 'force'); main.querySelector('.nd-pilles').innerHTML = ndPillesHTML(false); main.querySelector('[data-nd-echeance]')?.focus(); } });
        return;
      }
      if ('ndEcheanceRetirer' in d) { ui.echeance = 'asap'; if (ui.edit) sauverAuto(main, 'force'); main.querySelector('.nd-pilles').innerHTML = ndPillesHTML(false); main.querySelector('[data-nd-echeance]')?.focus(); return; }
      if ('suppr' in d) { if (ui.sale) sauverAuto(main); ui.suppr = true; redessinerFenetre(main); main.querySelector('[data-suppr-ok]')?.focus(); return; }
      if ('supprNon' in d) { ui.suppr = false; redessinerFenetre(main); return; }
    }
    if ('quand' in d) { b.classList.toggle('is-ouvert'); return; }
    if ('envoyer' in d) { enregistrer(main); return; }
    if ('pjAjouter' in d) { joindrePhotos(main, d.pjAjouter); return; }
    if ('pjVoir' in d) { voirPhoto(d.pjVoir); return; }
    if ('pjSuppr' in d) {
      const id = d.pjSuppr, cle = d.pjCle, sans = (l) => (l || []).filter((x) => x !== id);
      update(ui.edit, (n) => { if (cle === 'info') n.texteImages = sans(n.texteImages); else { const c = (n.commentaires || []).find((x) => x.le === cle); if (c) c.images = sans(c.images); } });
      supprimerImage(id); redessinerFil(main); refresh(main); return;
    }
    if ('comAssoc' in d) { ui.comAssoc = ui.comAssoc === d.comAssoc ? null : d.comAssoc; ui.comEdit = null; ui.comSuppr = null; redessinerFil(main); return; }
    if ('assocQui' in d) {
      const qui = d.assocQui, cle = d.assocCle;
      update(ui.edit, (x) => { x.attente = qui ? { qui, cle, par: moiActuel(), le: new Date().toISOString() } : null; });
      ui.comAssoc = null; redessinerFil(main); refresh(main); return;
    }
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
      const txt = main.querySelector('#sh-echeance-txt'); if (txt) txt.textContent = 'Échéance';
      main.querySelector('.sh-chip--date')?.classList.remove('is-on', 'is-retard');
      b.hidden = true;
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
      ouvrirMenu(b, { options: [['3', 'Urgent', STYLE_PRIO[3]], ['2', 'Normal', STYLE_PRIO[1]]], valeur: String(n ? prioDe(n) : 0),
        choisir: (v) => { update(d.prioMenu, (x) => { x.priorite = Number(v); }); refresh(main); } });
    }
    else if ('prioFiche' in d) {
      ui.prio = Number(d.prioFiche);
      // nouvelle réparation : seule la pilule change (le texte tapé reste) ; réparation existante : enregistrée tout de suite
      if (b.closest('.nd-form')) { if (ui.edit) { sauverAuto(main, 'force'); redessinerFenetre(main); } else b.outerHTML = ndPrioHTML(false); main.querySelector('[data-prio-fiche]')?.focus(); }
      else b.parentElement.outerHTML = prioChoixHTML();
    }
    else if ('statutChoix' in d) {
      // un clic = statut suivant : À traiter → En cours → Traité → À traiter
      const ordre = STATUTS_FORM_().map(([v]) => v);
      ((v) => {
          ui.statut = v; b.outerHTML = statutChoixHTML();
      })(ordre[(ordre.indexOf(ui.statut) + 1) % ordre.length]);
    }
    else if ('statutForm' in d) {
      ui.statut = d.statutForm;
      const n = load().find((x) => x.id === ui.edit);
      b.parentElement.querySelectorAll('.sh-statut').forEach((x) => { const on = x.dataset.statutForm === ui.statut; x.classList.toggle('is-choisie', on); x.setAttribute('aria-pressed', on); });
    }
    else if ('elAjout' in d || 'elSuppr' in d) {
      const l = lireElements(main);
      if ('elAjout' in d) l.push({}); else l.splice(Number(d.elSuppr), 1);
      main.querySelector('.sh-elements').innerHTML = (l.length ? l : [{}]).map(ligneElementHTML).join('');
      const champs = main.querySelectorAll('.sh-elements__ligne [data-el-k="element"]');
      champs[champs.length - 1]?.focus();
    }
    else if ('catMenu' in d) {
      const nd = !!b.closest('.nd-form');
      ouvrirMenu(b, { nd, options: categoriesDuMode().map((c) => [c.id, c.libelle, catStyle(c.id), ...(nd ? ['pastille'] : [])]), valeur: ui.cat, pleineLargeur: true, choisir: (v) => choisirCategorie(main, v) });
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
    else if ('rpHisto' in d) { ui.histoRep = !ui.histoRep; refresh(main); }
    else if ('rpPlan' in d) { try { localStorage.setItem(CLE_PLAN, planVisible() ? '0' : '1'); } catch {} refresh(main); }
    else if ('filtresEffacer' in d) { ui.filtres = { cat: [], statut: [], echeance: [], prio: [] }; refresh(main); }
    else if ('suppr' in d) { ui.suppr = true; redrawForm(main); }
    else if ('supprOk' in d) { save(load().filter((n) => n.id !== ui.edit)); fenetre(main).close(); refresh(main); toast('Info supprimée'); }
    else if ('etapeMenu' in d) {
      const id = d.etapeMenu;
      ouvrirMenu(b, { nd: true, options: [['0', ETAPES_REP[0], '--f:#FDEBD8;--t:#7A3E0C', 'pastille'], ['1', ETAPES_REP[1], '--f:#DCE8FB;--t:#163F80', 'pastille'], ['2', ETAPES_REP[2], '--f:#DDF1E4;--t:#185C37', 'pastille']], valeur: d.val,
        choisir: (val) => {
          const v = Number(val), par = v ? exigerMoi() : moiActuel();
          if (!par && v) return;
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
      // Personne de connecté sur ce poste : on demande de se connecter (jamais « par qui ? »).
      const n = d.traiter && load().find((x) => x.id === d.traiter);
      const moi = n && !n.traite ? exigerMoi() : moiActuel();
      if (n && !n.traite && !moi) return;
      if (n && moi && !n.traite) {
        const le = new Date().toISOString();
        if (n.enCours) { const avant = n.enCours; update(n.id, (x) => { x.traite = { par: moi, le }; }); ui.traiter = null; refresh(main); toastFait(main, n.id, avant); return; }
        else { update(n.id, (x) => { x.enCours = { par: moi, le }; }); toast(`${EN_COURS()} : ${moi}`); }
        ui.traiter = null; refresh(main); return;
      }
      ui.traiter = d.traiter && ui.traiter !== d.traiter ? d.traiter : null; refresh(main);
    }
    else if ('encours' in d) { const par = exigerMoi(); if (!par) return; update(d.encours, (n) => { n.enCours = { par, le: new Date().toISOString() }; }); ui.traiter = null; refresh(main); toast(`${EN_COURS()} : ${par}`); }
    else if ('traite' in d) { const par = exigerMoi(); if (!par) return; update(d.traite, (n) => { n.traite = { par, le: new Date().toISOString() }; }); ui.traiter = null; refresh(main); toast(`Traité par ${par}`); }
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
