// Pages « Campagne Noël » et « Campagne Nouvel An » : les clients présents pour chaque fête, à qui la réception écrit.
// Chaque page a ses 2 mails (mail + relance), ses 2 menus JPEG, sa liste de clients et ses propres cases.
// Listes importées du PMS par scripts/campagne/import.py : data/campagne.json (Noël), data/campagne-nouvel-an.json.
// Suivi par cases à cocher : mail envoyé, relance envoyée (avec leur date : celle du jour en cochant, modifiable),
// formulaire complété.
// Cases et liste des clients dans la base partagée (js/cloud.js) : tous les postes voient le même suivi.
// La liste part du Mac (data/campagne.json) ; le site en ligne, publié sans clients, la reçoit de la base.
import { esc, toast } from './util.js?v=20261205123035';
import { sauver, publierListe, listeLocale } from './cloud.js?v=20261205123035';

const KEY = 'reception-plus.campagne';
const ETAPES = [['mail', 'Mail envoyé'], ['relance', 'Relance envoyée'], ['form', 'Formulaire complété']];
// Étapes datées : la valeur enregistrée est la date (AAAA-MM-JJ) ; true = cochée avant l'ajout des dates
const DATEES = new Set(['mail', 'relance']);
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Les deux fêtes. Cases : Noël garde les clés d'origine (réf|e-mail), Nouvel An les préfixe « na| ».
// Sans liste du Nouvel An importée, la page reprend les clients de la liste de Noël présents le soir du 31.
export const FETES = {
  noel: { id: 'noel', titre: 'Noël', fichier: 'data/campagne.json', liste: 'cp-liste', prefixe: '', mails: ['noel', 'relance-noel'], reponses: '' },
  // reponses : lien vers les réponses du Google Form de la fête (onglet « Réponses » du formulaire), à renseigner
  'nouvel-an': { id: 'nouvel-an', titre: 'Nouvel An', fichier: 'data/campagne-nouvel-an.json', liste: 'cp-liste-na', prefixe: 'na|', mails: ['nouvel-an', 'relance-nouvel-an'], reponses: '' },
};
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

/** Après une relecture de la base : les listes peuvent avoir changé (poste sans les fichiers de clients). */
export function rafraichirListe() {
  for (const f of Object.values(FETES)) if (!data[f.id]?.source) data[f.id] = { ...data[f.id], reservations: listeLocale(f.liste) };
}

export async function loadCampagne() {
  for (const f of Object.values(FETES)) {
    if (!data[f.id]) data[f.id] = await fetch(f.fichier, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { reservations: [] })).catch(() => ({ reservations: [] }));
    if (data[f.id].reservations?.length) publierListe(data[f.id].reservations, f.liste);
    else data[f.id].reservations = listeLocale(f.liste);
  }
  if (!mails.length) mails = await fetch('data/mails.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => []);
}

function caseEtape(k, e, l, v) {
  const ck = `<input type="checkbox" aria-label="${l}" data-cle="${esc(k)}" data-etape="${e}"${v ? ' checked' : ''}>`;
  if (!DATEES.has(e)) return `<label class="cp-ck cp-ck--${e}">${ck}</label>`;
  const date = v ? `<input type="date" class="cp-date" aria-label="Date : ${l}" data-cle="${esc(k)}" data-date="${e}" value="${typeof v === 'string' ? v : ''}">` : '';
  return `<span class="cp-ck cp-ck--${e} cp-ck--date"><label>${ck}</label>${date}</span>`;
}

function ligne(f, r, st) {
  const k = cle(f, r);
  const mail = r.email
    ? `<a class="cp-mail" href="mailto:${esc(r.email)}">${esc(r.email)}</a>`
    : '<span class="cp-mail cp-vide">—</span>';
  return `
      <li class="sh-ligne cp-ligne ${st[k]?.form ? 'is-done' : ''}">
        <span class="cp-sejour">${jour(r.arrivee)} → ${jour(r.depart)}</span>
        <span class="cp-nom">${esc(r.nom)} <small>(${r.personnes})</small></span>
        ${mail}
        ${ETAPES.map(([e, l]) => caseEtape(k, e, l, st[k]?.[e])).join('')}
      </li>`;
}

function compteur(f, st) {
  const r = clients(f).liste;
  const c = (e) => r.filter((x) => st[cle(f, x)]?.[e]).length;
  return `${c('mail')}/${r.length} mails envoyés · ${c('relance')} relance${c('relance') > 1 ? 's' : ''} · ${c('form')}/${r.length} formulaires complétés`;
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
  const { repli, liste } = clients(f);
  const st = load();
  const menus = [['fr', 'Français'], ['en', 'English']];
  return `
  <div class="view cp" data-fete="${f}">
    <header class="pagehead pagehead--tight"><h1>Campagne ${FETES[f].titre}</h1></header>
    <nav class="plans__tabs cp-fetes" aria-label="Fête">
      ${Object.values(FETES).map((x) => `<a class="fchip ${x.id === f ? 'is-on' : ''}" href="#/campagne-${x.id}"${x.id === f ? ' aria-current="page"' : ''}>${x.titre}</a>`).join('')}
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
    <section class="sh-bloc">
      <div class="sh-entete">
        <div class="sh-colonnes cp-colonnes" aria-hidden="true"><span>Séjour</span><span>Client (pers.)</span><span>E-mail</span>${ETAPES.map(([, l]) => `<span class="cp-ck">${l}</span>`).join('')}</div>
        <button type="button" class="sh-plus cp-copier" data-copier title="Copier tous les e-mails" aria-label="Copier tous les e-mails"><svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg></button>
      </div>
      <ul class="sh-tableau">${liste.map((x) => ligne(f, x, st)).join('') || '<li class="sh-vide">Aucune réservation importée.</li>'}</ul>
    </section>
  </div>`;
}

export function bindCampagne(main) {
  main.addEventListener('change', (e) => {
    const d = e.target.closest('.cp input[data-date]');
    if (d) {
      const st = load();
      (st[d.dataset.cle] ||= {})[d.dataset.date] = d.value || true;
      save(st);
      return;
    }
    const b = e.target.closest('.cp input[data-etape]');
    if (!b) return;
    const st = load();
    const et = b.dataset.etape;
    (st[b.dataset.cle] ||= {})[et] = b.checked && (DATEES.has(et) ? aujourdhui() : true);
    save(st);
    if (DATEES.has(et)) b.closest('.cp-ck').outerHTML = caseEtape(b.dataset.cle, et, b.getAttribute('aria-label'), st[b.dataset.cle][et]);
    if (b.dataset.etape === 'form') b.closest('li').classList.toggle('is-done', b.checked);
    main.querySelector('#cp-compteur').textContent = compteur(b.closest('.cp').dataset.fete, st);
  });
  main.addEventListener('click', (e) => {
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
