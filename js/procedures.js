// Bibliothèque des procédures (#/procedures) : une liste de procédures rangées par thème, chacune dépliable.
// Données : data/procedures.json → { intro, procedures: [{ id, titre, theme, resume?, etapes: [{ titre, texte, cas?, details?, lien? }], notes? }] }.
// Structure commune (2026-12-09) : chaque procédure = des étapes numérotées, chacune avec un titre court ; ce qui sert à plusieurs
// procédures (facture, garantie PLBS) a sa propre procédure, et les autres y renvoient par « lien » au lieu de le recopier.
// Une procédure peut aussi être découpée en parties : groupes: [{ titre, etapes }] à la place de etapes.
// Lien direct vers une procédure : #/procedures/proc-<id> : elle s'ouvre et s'affiche.
// Les procédures « checklist: true » (checklists des shifts) ne sont pas listées ici : voir js/checklist.js (#/checklist).
import { esc } from './util.js?v=20261212155209';

const ui = { q: '' };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Une étape = un texte, ou { texte, details: { titre, items }, lien } : le détail se déplie sous l'étape (petit menu déroulant),
// « lien » = id d'une autre procédure, ouverte par un petit lien à la fin de l'étape
const titres = {};
export const noterTitres = (data) => (data?.procedures || []).forEach((p) => { titres[p.id] = p.titre; });
// un élément du détail = un texte, ou { cas, texte } (le cas en gras devant)
// Étape structurée (2026-12-08) : { titre, texte, cas: [{ cas, texte }], details } — un titre court en gras puis la phrase
// du fil principal ; « cas » = les cas particuliers (HotelBeds, groupe, no-show…), affichés dessous, tous de la même façon.
// « texte » (de l'étape ou d'un cas) peut être une liste : plusieurs actions → une ligne à tiret par action
const plat = (t) => (Array.isArray(t) ? t.join(' ') : t || '');
const tirets = (t, cls) => (Array.isArray(t) ? `<ul class="pr-tirets ${cls}">${t.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : t ? `<span class="${cls}">${esc(t)}</span>` : '');
export const texteEtape = (e) => (typeof e === 'string' ? e : [e.titre, plat(e.texte), ...(e.cas || []).map((x) => `${x.cas} ${plat(x.texte)}`), e.details?.titre, ...(e.details?.items || []).map((x) => (typeof x === 'string' ? x : `${x.cas} ${x.texte}`))].join(' '));
export function etapeHTML(e) {
  if (typeof e === 'string') return esc(e);
  const lien = e.lien ? ` <a class="pr-lien" href="#/procedures/proc-${esc(e.lien)}">Procédure ${esc(titres[e.lien] || '')} →</a>` : '';
  // « doc » = [libellé, fichier] : un document à imprimer (PDF), ouvert dans un nouvel onglet
  const doc = e.doc ? ` <a class="pr-lien" href="${esc(e.doc[1])}" target="_blank" rel="noopener">${esc(e.doc[0])} →</a>` : '';
  const cas = e.cas?.length ? `<ul class="pr-cas">${e.cas.map((x) => `<li><span class="pr-cas__si">${esc(x.cas)}</span>${tirets(x.texte, 'pr-cas__texte')}</li>`).join('')}</ul>` : '';
  return `${e.titre ? `<b class="pr-etape__titre">${esc(e.titre)}</b>` : ''}${tirets(e.texte, 'pr-etape__texte')}${lien}${doc}${cas}${e.details ? `
    <details class="pr-detail"><summary>${esc(e.details.titre)}</summary>
      <ul>${e.details.items.map((x) => `<li>${typeof x === 'string' ? esc(x) : `<b>${esc(x.cas)}</b> ${esc(x.texte)}`}</li>`).join('')}</ul></details>` : ''}`;
}

const nbEtapes = (p) => (p.groupes ? p.groupes.reduce((n, g) => n + g.etapes.length, 0) : (p.etapes || []).length);
// Procédure encore vide ou notée « à compléter » : étiquette jaune dans la liste
const aCompleter = (p) => !nbEtapes(p) || /à compléter/i.test(p.notes || '');

function procHTML(p, ouvert) {
  // « puces: true » : liste à puces au lieu d'étapes numérotées
  const [o, f] = p.puces ? ['<ul class="pr-etapes pr-etapes--puces">', '</ul>'] : ['<ol class="pr-etapes">', '</ol>'];
  const li = (e) => `<li>${etapeHTML(e)}</li>`;
  return `
    <details class="pr-proc" id="proc-${esc(p.id)}" ${ouvert ? 'open' : ''}>
      <summary>
        <span class="pr-proc__titre">${esc(p.titre)}${aCompleter(p) ? ' <span class="pr-afaire">À compléter</span>' : ''}</span>
        ${p.resume ? `<span class="pr-proc__resume">${esc(p.resume)}</span>` : ''}
      </summary>
      ${p.groupes
        ? p.groupes.map((g) => `<p class="pr-groupe">${esc(g.titre)}</p>${o}${g.etapes.map(li).join('')}${f}`).join('')
        : `${o}${(p.etapes || []).map(li).join('')}${f}`}
      ${p.notes ? `<p class="pr-notes">${esc(p.notes)}</p>` : ''}
    </details>`;
}

function listeHTML(data, cible) {
  noterTitres(data);
  const q = norm(ui.q);
  const procs = (data?.procedures || []).filter((p) => !p.checklist).filter((p) => !q || norm([p.titre, p.theme, p.resume, ...(p.etapes || p.groupes?.flatMap((g) => [g.titre, ...g.etapes]) || []).map(texteEtape)].join(' ')).includes(q));
  if (!data?.procedures?.length) return '<p class="pr-vide">La bibliothèque est vide pour l\'instant : les procédures arrivent bientôt.</p>';
  if (!procs.length) return '<p class="pr-vide">Aucune procédure ne correspond.</p>';
  // Un groupe par moment du séjour (Réservation, Spa, Arrivée, Garantie et facture, Départ, Fin de shift, Sécurité),
  // son nom en pastille au-dessus de ses procédures (comme les parties de la Checklist)
  const themes = [...new Set(procs.map((p) => p.theme || 'Autres'))];
  return themes.map((t) => `
    <section class="pr-theme" aria-label="${esc(t)}">
      <p class="pr-theme__titre">${esc(t)}</p>
      ${procs.filter((p) => (p.theme || 'Autres') === t).map((p) => procHTML(p, `proc-${p.id}` === cible)).join('')}
    </section>`).join('');
}

export function renderProceduresPage(data, cible = '') {
  return `
  <div class="view procedures">
    <header class="pagehead pagehead--tight"><h1>Procédures</h1>${data?.intro ? `<p>${esc(data.intro)}</p>` : ''}</header>
    ${data?.procedures?.length ? `<input type="search" id="pr-recherche" class="sh-select pr-recherche" placeholder="Chercher une procédure…" value="${esc(ui.q)}">` : ''}
    <div id="pr-liste">${listeHTML(data, cible)}</div>
    <p class="pr-plus"><a class="pr-bouton" href="#/objets-trouves">Objets trouvés →</a></p>
  </div>`;
}

export function bindProcedures(main, getData) {
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'pr-recherche') return;
    ui.q = e.target.value;
    main.querySelector('#pr-liste').innerHTML = listeHTML(getData());
  });
}
