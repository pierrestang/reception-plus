// Pages « Campagne Noël » et « Campagne Nouvel An » : les clients présents pour chaque fête, à qui la réception écrit.
// Chaque page a ses 2 mails (mail + relance), ses 2 menus JPEG, sa liste de clients et ses propres cases.
// Listes importées du PMS par scripts/campagne/import.py : data/campagne.json (Noël), data/campagne-nouvel-an.json.
// Suivi par cases à cocher : mail envoyé, relance envoyée, appel réalisé (avec leur date : celle du jour en cochant, modifiable),
// formulaire complété ; puis « Réponse » oui / non (badge, clé rep).
// Cases et liste des clients dans la base partagée (js/cloud.js) : tous les postes voient le même suivi.
// La liste part du Mac (data/campagne.json) ; le site en ligne, publié sans clients, la reçoit de la base.
import { esc, toast } from './util.js?v=20261212155209';
import { sauver, publierListe, listeLocale } from './cloud.js?v=20261212155209';

const KEY = 'reception-plus.campagne';
const ETAPES = [['mail', 'Mail envoyé'], ['relance', 'Relance envoyée'], ['appel', 'Appel 1 réalisé'], ['appel2', 'Appel 2 réalisé'], ['form', 'Formulaire complété']];
// Étapes datées : la valeur enregistrée est la date (AAAA-MM-JJ) ; true = cochée avant l'ajout des dates
const DATEES = new Set(['mail', 'relance', 'appel', 'appel2']);
// Mail et relance réunis dans une seule colonne « Envois » (2026-12-10)
const ENVOIS = new Set(['mail', 'relance']);
// 2026-12-10 : les clients ne sont plus en tableau mais en cartes, sur des colonnes comme la vue Catégorie des Shifts.
// Une colonne par étape ; chaque carte est dans la colonne de la dernière étape franchie (cocher la suivante la fait avancer).
const NOMS_ETAPE = { mail: 'Mail', relance: 'Relance', appel: 'Appel 1', appel2: 'Appel 2', form: 'Formulaire' };
const COLONNES_CP = [
  ['atraiter', 'À contacter', 'ardoise'],
  ['mail', 'Premier mail envoyé', 'bleu'],
  ['relance', 'Première relance réalisée', 'indigo'],
  ['appel', 'Appel 1 réalisé', 'jaune'],
  ['appel2', 'Appel 2 réalisé', 'orange'],
  ['rep', 'Réponse', 'vert'],
];
const etapeDe = (e = {}) => (valeurDp(e.rep) ? 'rep' : e.appel2 ? 'appel2' : e.appel ? 'appel' : e.relance ? 'relance' : e.mail ? 'mail' : 'atraiter');
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Les deux fêtes. Cases : Noël garde les clés d'origine (réf|e-mail), Nouvel An les préfixe « na| ».
// Sans liste du Nouvel An importée, la page reprend les clients de la liste de Noël présents le soir du 31.
export const FETES = {
  noel: { id: 'noel', titre: 'Noël', fichier: 'data/campagne.json', liste: 'cp-liste', prefixe: '', mails: ['noel', 'relance-noel'], reponses: 'https://docs.google.com/forms/d/1ssBtwxz7Y0j0URa_iS6kCAxm5lZJ6FW-BGIdPIIZtnY/edit#responses', dp: true },
  // reponses : lien vers les réponses du Google Form de la fête (onglet « Réponses » du formulaire), à renseigner
  'nouvel-an': { id: 'nouvel-an', titre: 'Nouvel An', fichier: 'data/campagne-nouvel-an.json', liste: 'cp-liste-na', prefixe: 'na|', mails: ['nouvel-an', 'relance-nouvel-an'], reponses: '' },
};
// dp : colonne « Demi-pension » (case à cocher à droite du client), enregistrée avec les autres cases (clé dp)
// Menus en JPEG (à joindre aux mails) : miniature = menus/<id>.jpg, pleine définition = menus/hd/
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const data = {};  // par fête : { source, reservations }
let mails = [];   // les 4 templates (data/mails.json), textes à copier tels quels dans la messagerie
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (s) => sauver('campagne', s);
// Clé de suivi fixée à l'import (référence + e-mail : plusieurs chambres d'un même client = une ligne)
const cle = (f, r) => FETES[f].prefixe + r.cle;
const present31 = (r) => r.arrivee <= `${r.arrivee.slice(0, 4)}-12-31` && r.depart > `${r.arrivee.slice(0, 4)}-12-31`;
/** Clients d'une fête ; repli du Nouvel An sur la liste de Noël tant que sa liste n'est pas importée. */
function clients(f) {
  const r = data[f]?.reservations || [];
  if (f === 'nouvel-an' && !r.length) return { repli: true, liste: (data.noel?.reservations || []).filter(present31) };
  return { repli: false, liste: r };
}
const jour = (s) => { const [, m, d] = s.split('-').map(Number); return `${d} ${MOIS[m - 1]}`; };
// Séjour compact : « 19 → 26 déc. » si même mois, sinon « 28 déc. → 3 janv. »
const sejour = (a, b) => (a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(8))} → ${jour(b)}` : `${jour(a)} → ${jour(b)}`);

/** Après une relecture de la base : les listes peuvent avoir changé (poste sans les fichiers de clients). */
export function rafraichirListe() {
  for (const f of Object.values(FETES)) if (!data[f.id]?.source) data[f.id] = { ...data[f.id], reservations: listeLocale(f.liste) };
}

export async function loadCampagne() {
  // listes de clients des fêtes et modèles de mails : chargés en même temps
  await Promise.all([...Object.values(FETES).map(async (f) => {
    if (!data[f.id]) data[f.id] = await fetch(f.fichier, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { reservations: [] })).catch(() => ({ reservations: [] }));
    if (data[f.id].reservations?.length) publierListe(data[f.id].reservations, f.liste);
    else data[f.id].reservations = listeLocale(f.liste);
  }), mails.length ? null : fetch('data/mails.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []).then((m) => { mails = m; })]);
}

// Commentaire libre sous chaque client (clé note) ; appel 1 / appel 2 (2026-12-11) : un petit commentaire sous la date (clés appelNote, appel2Note), enregistré en quittant le champ
function caseEtape(k, e, l, v, note = '') {
  const ck = `<input type="checkbox" aria-label="${l}" data-cle="${esc(k)}" data-etape="${e}"${v ? ' checked' : ''}>`;
  if (!DATEES.has(e)) return `<label class="cp-ck cp-ck--${e}">${ck}<span class="cp-et">${NOMS_ETAPE[e]}</span></label>`;
  // Date courte (« 29 nov. ») cliquable : ouvre le calendrier d'un champ date caché pour la corriger
  const d = typeof v === 'string' ? v : '';
  const date = v ? `<label class="cp-date-txt" title="Changer la date">${d ? jour(d) : 'date ?'}<input type="date" class="cp-date" aria-label="Date : ${l}" data-cle="${esc(k)}" data-date="${e}" value="${d}"></label>` : '';
  const com = v && (e === 'appel' || e === 'appel2') ? `<textarea class="cp-com" rows="2" aria-label="Commentaire : ${NOMS_ETAPE[e].toLowerCase()}" placeholder="Commentaire…" data-cle="${esc(k)}" data-note="${e}Note">${esc(note)}</textarea>` : '';
  const nom = `<span class="cp-et">${NOMS_ETAPE[e]}</span>`;
  return `<span class="cp-ck cp-ck--${e} cp-ck--date"><label class="cp-ck__case">${ck}${nom}</label>${date}${com}</span>`;
}

// Demi-pension : badge à trois états, un clic fait défiler rien → Oui (vert) → Non (rouge) → rien
// (true = coché avec l'ancienne case, lu comme « oui »)
const DP_SUIVANT = { '': 'oui', oui: 'non', non: '' };
const valeurDp = (v) => (v === true || v === 'oui' ? 'oui' : v === 'non' ? 'non' : '');
// Même badge pour la colonne « Réponse » (dernière colonne, les deux fêtes) : le client a-t-il répondu ? (clé rep)
const LIBELLES_BADGE = { dp: 'Demi-pension', rep: 'Réponse' };
function badgeDp(k, v, champ = 'dp') {
  const d = valeurDp(v);
  return `<button type="button" class="cp-ck cp-ck--${champ} cp-dp ${d ? `is-${d}` : ''}" data-cle="${esc(k)}" data-dp="${d}" data-champ="${champ}" aria-label="${LIBELLES_BADGE[champ]} : ${d || 'non renseigné'}" title="Cliquer pour changer">${d === 'oui' ? 'Oui' : d === 'non' ? 'Non' : '—'}</button>`;
}

// Filtre du tableau par statut (plusieurs choix possibles, aucun = tout) :
// à traiter = rien d'envoyé ; en attente = mail, relance ou appel faits mais pas encore de réponse ; traité = réponse Oui / Non
// (2026-12-10 : plus de « Formulaire complété » à part, une réponse Oui / Non veut dire formulaire complété)
const STATUTS_CP = [['atraiter', 'À traiter'], ['attente', 'En attente'], ['traite', 'Traités']];
const filtreCp = new Set();
const statutDe = (e = {}) => (valeurDp(e.rep) ? 'traite' : e.mail || e.relance || e.appel || e.appel2 ? 'attente' : 'atraiter');
const filtreHTML = (f, st) => {
  const n = (s) => clients(f).liste.filter((r) => statutDe(st[cle(f, r)]) === s).length;
  return `<div class="cp-filtre" role="group" aria-label="Afficher">${STATUTS_CP.map(([s, l]) => `<button type="button" class="cp-filtre__btn cp-filtre__btn--${s} ${filtreCp.has(s) ? 'is-on' : ''}" data-cp-filtre="${s}" aria-pressed="${filtreCp.has(s)}">${l} <span>${n(s)}</span></button>`).join('')}</div>`;
};
/** Recalcule le statut de chaque ligne, masque celles hors filtre et met à jour les boutons du filtre. */
function appliquerFiltre(main) {
  const cp = main.querySelector('.cp'); if (!cp) return;
  const f = cp.dataset.fete; const st = load();
  cp.querySelectorAll('li.cp-carte[data-cle]').forEach((li) => {
    li.dataset.statut = statutDe(st[li.dataset.cle]);
    li.hidden = filtreCp.size > 0 && !filtreCp.has(li.dataset.statut);
  });
  cp.querySelector('.cp-filtre').outerHTML = filtreHTML(f, st);
}

/** Carte d'un client : nom, séjour, e-mail, commentaire, les étapes datées, demi-pension et réponse.
 *  Colonne Réponse : champ « Menu » (clé menu) pour les clients qui envoient leurs choix en direct plutôt que par le formulaire. */
function carte(f, r, st) {
  const k = cle(f, r); const e = st[k] || {};
  const rp = valeurDp(e.rep);
  const statut = statutDe(e);
  return `
      <li data-cle="${esc(k)}" data-statut="${statut}" ${filtreCp.size && !filtreCp.has(statut) ? 'hidden' : ''} class="cp-carte ${rp === 'non' ? 'is-refus' : rp === 'oui' ? 'is-accord' : ''}">
        <span class="cp-nom">${esc(r.nom)}</span>
        <span class="cp-sejour">${sejour(r.arrivee, r.depart)}</span>
        <span class="cp-pers">${r.personnes ? `${r.personnes} personne${r.personnes > 1 ? 's' : ''}${r.enfants ? ` dont ${r.enfants} enfant${r.enfants > 1 ? 's' : ''}` : ''}` : ''}</span>
        ${r.email ? `<a class="cp-mail" href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ''}
        <span class="cp-etapes">${ETAPES.filter(([x]) => x !== 'form').map(([x, l]) => caseEtape(k, x, l, e[x], e[`${x}Note`])).join('')}</span>
        <span class="cp-badges">${FETES[f].dp ? `<span class="cp-badge"><span>Demi-pension</span>${badgeDp(k, e.dp)}</span>` : ''}<span class="cp-badge"><span>Réponse</span>${badgeDp(k, e.rep, 'rep')}</span></span>
        ${rp === 'oui' ? `<label class="cp-menu-saisie"><span>Menu</span><textarea class="cp-com cp-com--menu" rows="3" aria-label="Menu choisi par le client" placeholder="Choix envoyés en direct…" data-cle="${esc(k)}" data-note="menu">${esc(e.menu || '')}</textarea></label>` : ''}
        <textarea class="cp-com cp-com--client" rows="1" aria-label="Commentaire sur le client" placeholder="Commentaire…" data-cle="${esc(k)}" data-note="note">${esc(e.note || '')}</textarea>
      </li>`;
}

/** Les colonnes (une par étape), cartes rangées par date d'arrivée. */
function tableau(f, st) {
  const liste = clients(f).liste;
  if (!liste.length) return '<div class="cp-board"><p class="sh-vide">Aucune réservation importée.</p></div>';
  return `<div class="sh-colonnes-cat cp-board">${COLONNES_CP.map(([id, titre, c]) => {
    const r = liste.filter((x) => etapeDe(st[cle(f, x)]) === id);
    return `
      <section class="sh-groupe cp-col cp-col--${id}">
        <h2 class="sh-groupe__titre"><span class="sh-cat" style="--f:var(--c-${c}-f);--t:var(--c-${c}-t)">${titre} <b>${r.length}</b></span></h2>
        <ul class="cp-cartes">${r.map((x) => carte(f, x, st)).join('')}</ul>
      </section>`;
  }).join('')}</div>`;
}

/** Après un changement : les cartes changent de colonne, le compteur et le filtre se mettent à jour. */
function redessiner(main) {
  const cp = main.querySelector('.cp'); if (!cp) return;
  const st = load(); const f = cp.dataset.fete;
  cp.querySelector('.cp-board').outerHTML = tableau(f, st);
  cp.querySelector('#cp-compteur').textContent = compteur(f, st);
  appliquerFiltre(main);
}

function compteur(f, st) {
  const r = clients(f).liste;
  const c = (e) => r.filter((x) => st[cle(f, x)]?.[e]).length;
  return `${c('mail')}/${r.length} mails envoyés · ${c('relance')} relance${c('relance') > 1 ? 's' : ''} · ${c('appel')} appel 1 · ${c('appel2')} appel 2 · ${r.filter((x) => valeurDp(st[cle(f, x)]?.rep)).length}/${r.length} réponses`;
}

// Aperçu du mail dans son encart (la partie française, sans « English version below » ni lien) :
// l'encart prend la hauteur des menus à côté, le texte s'efface en bas
function apercu(texte = '') {
  const fr = texte.replace(/^English version below\s*/i, '').split(/\n[─—-]{6,}\n/)[0];
  const paras = fr.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p && !/^https?:/.test(p));
  return `<span class="cp-tpl__apercu">${paras.map((p) => `<span>${esc(p).replace(/\n/g, '<br>')}</span>`).join('')}</span>`;
}

export function renderCampagnePage(fete) {
  const f = FETES[fete] ? fete : 'noel';
  const { repli } = clients(f);
  const st = load();
  const menus = [['fr', 'Français'], ['en', 'English']];
  return `
  <div class="view cp ${FETES[f].dp ? 'cp--dp' : ''}" data-fete="${f}">
    <header class="pagehead pagehead--tight"><h1>Campagne ${FETES[f].titre}</h1></header>
    <nav class="cp-fetes seg" aria-label="Fête">
      ${Object.values(FETES).map((x) => `<a class="seg__btn ${x.id === f ? 'is-on' : ''}" href="#/campagne-${x.id}"${x.id === f ? ' aria-current="page"' : ''}>${x.titre}</a>`).join('')}
    </nav>
    <div class="cp-barre">
      <p class="sh-compteur" id="cp-compteur">${compteur(f, st)}</p>
      ${FETES[f].reponses
        ? `<a class="cp-reponses" href="${esc(FETES[f].reponses)}" target="_blank" rel="noopener">Consulter les réponses du formulaire <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg></a>`
        : '<span class="cp-reponses is-attente" title="Lien des réponses du Google Form à renseigner">Consulter les réponses du formulaire · lien à renseigner</span>'}
    </div>
    <section class="cp-templates" aria-label="Templates">
      ${mails.filter((m) => FETES[f].mails.includes(m.id)).map((m) => `<button type="button" class="cp-tpl" data-tpl="${esc(m.id)}"><span class="cp-tpl__titre">${esc(m.titre)}</span><span class="cp-tpl__objet">${esc(m.fr?.objet || m.objet)}</span>${apercu(m.fr?.texte || m.texte)}<span class="cp-tpl__ouvrir">Ouvrir le mail</span></button>`).join('')}
      ${menus.map(([l, langue]) => {
        const id = `${f}-${l}`; const hd = `menus/hd/menu-${id}-turan.jpg`;
        return `<figure class="cp-menu">
          <a href="${hd}" target="_blank" rel="noopener" title="Ouvrir en grand"><img src="menus/${id}.jpg" alt="Menu ${FETES[f].titre} (${langue})" loading="lazy"></a>
          <figcaption><span class="cp-menu__titre">Menu <small>${langue}</small></span>
            <a class="cp-menu__dl" href="${hd}" download="menu-${id}-turan.jpg">Télécharger</a></figcaption>
        </figure>`;
      }).join('')}
    </section>
    ${repli ? '<p class="cp-note">Liste du Nouvel An pas encore importée : en attendant, voici les clients de la liste de Noël présents le soir du 31 décembre.</p>' : ''}
    <dialog class="sh-fenetre cp-fenetre" id="cp-fenetre"></dialog>
    <div class="cp-filtre-barre">${filtreHTML(f, st)}<button type="button" class="sh-plus cp-copier" data-copier title="Copier tous les e-mails" aria-label="Copier tous les e-mails"><svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg></button></div>
    ${tableau(f, st)}
  </div>`;
}

export function bindCampagne(main) {
  main.addEventListener('change', (e) => {
    const n = e.target.closest('.cp textarea[data-note]');
    if (n) {
      const st = load();
      (st[n.dataset.cle] ||= {})[n.dataset.note] = n.value.trim();
      save(st);
      return;
    }
    const d = e.target.closest('.cp input[data-date]');
    if (d) {
      const st = load();
      (st[d.dataset.cle] ||= {})[d.dataset.date] = d.value || true;
      save(st);
      redessiner(main);
      return;
    }
    const b = e.target.closest('.cp input[data-etape]');
    if (!b) return;
    const st = load();
    const et = b.dataset.etape;
    (st[b.dataset.cle] ||= {})[et] = b.checked && (DATEES.has(et) ? aujourdhui() : true);
    save(st);
    redessiner(main);
  });
  main.addEventListener('click', (e) => {
    const fb = e.target.closest('.cp [data-cp-filtre]');
    if (fb) { const v = fb.dataset.cpFiltre; if (filtreCp.has(v)) filtreCp.delete(v); else filtreCp.add(v); appliquerFiltre(main); return; }
    // Date courte : ouvre le calendrier du champ caché
    const dt = e.target.closest('.cp .cp-date-txt');
    if (dt) { e.preventDefault(); const i = dt.querySelector('input'); try { i.showPicker(); } catch { i.focus(); } return; }
    const b = e.target.closest('.cp [data-dp]');
    if (b) {
      const st = load();
      const v = DP_SUIVANT[b.dataset.dp];
      const champ = b.dataset.champ || 'dp';
      if (v) (st[b.dataset.cle] ||= {})[champ] = v; else if (st[b.dataset.cle]) delete st[b.dataset.cle][champ];
      save(st);
      // Réponse « Non » : carte rouge ; « Oui » : verte (dans la colonne Réponse)
      redessiner(main);
      return;
    }
    const t = e.target.closest('.cp [data-tpl]');
    const d = main.querySelector('#cp-fenetre');
    // Fenêtre d'un mail : version française ou anglaise (champs fr / en de data/mails.json), objet et texte à copier séparément
    const ouvrirMail = (id, l) => {
      const m = mails.find((x) => x.id === id);
      const v = m[l] || m;
      d.innerHTML = `
        <div class="sh-form" data-mail="${esc(id)}" data-langue-mail="${l}">
          <h2 class="sh-form__titre">${esc(m.titre)}</h2>
          <div class="sh-chips cp-langues">${[['fr', 'Français'], ['en', 'English']].map(([k, n]) => `<button type="button" class="sh-chip ${k === l ? 'is-on' : ''}" data-mail-langue="${k}">${n}</button>`).join('')}</div>
          <div><p class="sh-intitule">Objet</p><p class="cp-objet">${esc(v.objet)}</p></div>
          <div><p class="sh-intitule">Texte</p><div class="cp-texte">${esc(v.texte)}</div></div>
          <div class="sh-actions">
            <button type="button" class="sh-btn sh-btn--ghost sh-btn--gauche" data-fermer>Fermer</button>
            <button type="button" class="sh-btn sh-btn--ghost" data-copie="objet">Copier l'objet</button>
            <button type="button" class="sh-btn" data-copie="texte">Copier le texte</button>
          </div>
        </div>`;
      d.querySelector('.cp-texte').scrollTop = 0;
    };
    if (t) { ouvrirMail(t.dataset.tpl, 'fr'); d.showModal(); return; }
    const ml = e.target.closest('.cp [data-mail-langue]');
    if (ml) { ouvrirMail(ml.closest('[data-mail]').dataset.mail, ml.dataset.mailLangue); return; }
    const c = e.target.closest('.cp [data-copie]');
    if (c) {
      const f = c.closest('[data-mail]');
      const m = mails.find((x) => x.id === f.dataset.mail);
      const v = m[f.dataset.langueMail] || m;
      navigator.clipboard.writeText(v[c.dataset.copie]).then(() => toast(c.dataset.copie === 'objet' ? 'Objet copié' : 'Texte copié'));
      return;
    }
    if (e.target.closest('.cp [data-fermer]') || e.target.id === 'cp-fenetre') { d.close(); return; }
    if (!e.target.closest('.cp [data-copier]')) return;
    const adresses = [...new Set(clients(main.querySelector('.cp').dataset.fete).liste.map((r) => r.email).filter(Boolean))];
    navigator.clipboard.writeText(adresses.join('; ')).then(() => toast(`${adresses.length} e-mails copiés`));
  });
}
