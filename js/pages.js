// Pages catégories et menu
import { esc, icon, today } from './util.js?v=20261205123035';
import { band, bullets, numbersRow, eventRow, placesList, placesOf, catMap } from './components.js?v=20261205123035';

export { placesOf };

// « avec_lieux » : les lieux de la rubrique s'affichent dans ce bloc (et plus dans un bloc « Lieux » à part)
function sectionBand(s, i, lieux = '', voir = '') {
  const body = s.tarifs
    ? `<table class="tarifs"><tbody>${s.tarifs.map((t) => `<tr><th>${esc(t.label)}</th><td>${esc(t.prix)}</td></tr>`).join('')}</tbody></table>`
    : s.sans_puces ? bullets(s.items || []).replace('class="bullets"', 'class="bullets bullets--nues"') : bullets(s.items || []);   // sans_puces : liste sans tiret devant
  const avec = s.avec_lieux && lieux;
  return band(s.titre, (avec ? `<div class="band__lieux">${lieux}</div>` : '') + body, { id: `bloc-${i}`, ...(avec && voir ? { more: [voir, 'Voir sur la carte'] } : {}) });
}

// Tarifs des forfaits : la grille de la période en cours (elle change toute seule selon la date)
// Tableau des tarifs de la période en cours (la grille change toute seule selon la date)
function grilleForfaits(f) {
  const jour = today(); const iso = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, '0')}-${String(jour.getDate()).padStart(2, '0')}`;
  const per = f.periodes.find((p) => p.du <= iso && iso <= p.au) || f.periodes[0];
  const eur = (v) => `${v.toFixed(2).replace('.', ',').replace(',00', '')} €`;
  return `<div class="forfaits"><table>
      <thead><tr><th></th>${f.colonnes.map((c) => { const [n, a = ''] = c.split('|'); return `<th>${esc(n)}<small>${esc(a)}</small></th>`; }).join('')}</tr></thead>
      <tbody>${f.lignes.map((l, i) => `<tr><th>${esc(l)}</th>${per.prix[i].map((v) => `<td>${eur(v)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
}

function forfaitsHTML(f) {
  if (!f) return '';
  const jour = today(); const iso = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, '0')}-${String(jour.getDate()).padStart(2, '0')}`;
  const per = f.periodes.find((p) => p.du <= iso && iso <= p.au) || f.periodes[0];
  const eur = (v) => `${v.toFixed(2).replace('.', ',').replace(',00', '')} €`;
  // titre au-dessus, tableau dessous ; la grille suit la date du jour toute seule
  return `<section class="band band--full" id="forfaits">
    <div class="forfaits"><table>
      <thead><tr><th></th>${f.colonnes.map((c) => { const [n, a = ''] = c.split('|'); return `<th>${esc(n)}<small>${esc(a)}</small></th>`; }).join('')}</tr></thead>
      <tbody>${f.lignes.map((l, i) => `<tr><th>${esc(l)}</th>${per.prix[i].map((v) => `<td>${eur(v)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <p class="forfaits__note"><a href="${esc(f.source)}" target="_blank" rel="noopener">Voir la grille complète</a></p>
  </section>`;
}

// Navette pour les clients du Turan : arrêts Village 1800 / La Meije, horaires du jour par heure,
// prochain passage mis en évidence
function navetteTuranHTML(t) {
  const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
  const m = (hhmm) => { const [h, mi] = hhmm.split(':').map(Number); return h * 60 + mi; };
  const bloc = (b) => {
    const next = b.horaires.find((h) => m(h) >= mins);
    const heures = [...new Set(b.horaires.map((h) => h.slice(0, 2)))];
    return `
      <article class="nav">
        <h3>${esc(b.titre)}</h3>
        <p class="nav__from">${esc(b.depuis)}</p>
        ${next ? `<p class="nav__next">Prochaine navette <b>${next.replace(':', 'h')}</b></p>` : '<p class="nav__next">Plus de navette aujourd\'hui</p>'}
        <table class="nav__grid"><tbody>${heures.map((hh) => `
          <tr><th>${+hh}h</th><td>${b.horaires.filter((h) => h.startsWith(hh)).map((h) => `<span${h === next ? ' class="is-next"' : ''}>${h.slice(3)}</span>`).join('')}</td></tr>`).join('')}
        </tbody></table>
        <p class="nav__arr">${esc(b.arrivee)}</p>
      </article>`;
  };
  return `
  <section class="band band--full">
    <div class="nav__cols nav__cols--one">${bloc(t.descendre)}</div>
    <p class="nav__note">${esc(t.note)} <a href="${esc(t.source)}" target="_blank" rel="noopener">Horaires officiels</a></p>
  </section>`;
}

// Blocs propres à certaines catégories
function specials(state, cat, cats) {
  const { content } = state;
  const page = content.pages[cat.id] || {};
  switch (cat.id) {
    case 'urgences':
      // Page « Numéros » : première rubrique, les urgences
      return band('Urgences', numbersRow(content.urgences))
        + (content.taxis ? band('Taxi', numbersRow(content.taxis.numeros).replace('class="numbers"', 'class="numbers numbers--taxis"')) : '');
    case 'navettes':
      return page.turan ? navetteTuranHTML(page.turan) : '';
    case 'domaine':
      // page « Forfaits » : uniquement le tableau des tarifs du moment
      return forfaitsHTML(page.forfaits);
    case 'evenements':
      // sans titre de bloc : les cartes d'événements directement sous le titre de la page
      return `<div class="ecards">${content.evenements.map((e) => eventRow(e)).join('')}</div>`;
    case 'faq': {
      // Centre d'information : des cases claires par rubrique (numéros utiles et questions du comptoir), en 3 colonnes
      const num = (u) => `<button type="button" class="ic-num" data-copy="${esc(u.numero)}" title="Copier le numéro"><span>${esc(u.label)}</span><b>${esc(u.numero)}</b></button>`;
      const qa = (f) => `<div class="ic-qa" id="faq-${content.faq.indexOf(f) + 1}"><p class="ic-q">${esc(f.q)}</p><p class="ic-r">${esc(f.r)}</p></div>`;
      const de = (...ids) => content.faq.filter((f) => ids.includes(f.categorie));
      // Restaurants et bars : la liste à jour de la légende du plan de la station, avec la ligne de description (genre) de chaque lieu
      const legende = content.plans.find((pl) => pl.id === 'station')?.index?.groupes || [];
      const duPlan = (titre) => (legende.find((g) => g.titre === titre)?.items || [])
        .map((it) => ({ nom: it.nom, pl: state.places.find((pl) => pl.id === it.entrees?.[0]?.lieux?.[0]) })).filter((x) => x.pl);
      // le nom affiché est celui de la légende du plan (ex. « Chalet Mounier »)
      const lieu = ({ nom, pl }) => `<a class="ic-lieu" href="#/plan?voir=${esc(pl.id)}" title="Voir sur le plan"><b>${esc(nom)}</b>${pl.genre ? `<span>${esc(pl.genre)}</span>` : ''}</a>`;
      const ligne = (t) => `<div class="ic-num ic-num--info"><span>${esc(t.label)}</span><b>${esc(t.prix)}</b></div>`;
      const RUBRIQUES = [
        { titre: 'Horaires', c: '#191816', infos: content.infos?.horaires || [] },
        { titre: 'Prix', c: '#191816', infos: content.infos?.prix || [] },
        { titre: 'Urgences et santé', c: '#C2410C', numeros: content.urgences, faq: de('urgences') },
        { titre: 'Taxis', c: '#475569', numeros: content.taxis?.numeros || [] },
        { titre: 'Voiture et parking', c: '#475569', faq: de('acces') },
        { titre: 'Navettes', c: '#2F6F9F', faq: de('navettes') },
        { titre: 'Écoles de ski', c: '#0369A1', faq: de('ecoles') },
        { titre: 'Enfants', c: '#DB2777', faq: de('enfants') },
        { titre: 'Activités', c: '#15803D', faq: de('activites') },
        { titre: 'Restaurants', c: '#A97D52', lieux: duPlan('Restaurants') },
        { titre: 'Bars', c: '#7C3AED', lieux: duPlan('Bars') },
        { titre: 'Services', c: '#5B6B7F', faq: de('services') },
      ];
      // Forfaits de ski : grille du moment en pleine largeur au-dessus des cases (elle répond à « Combien coûte le forfait ? »)
      const forfaits = content.pages.domaine?.forfaits;
      const caseForfaits = forfaits ? `
        <section class="ic-case ic-case--large" id="forfaits" style="--c:#8277BF">
          <h2 class="ic-titre"><i></i>Forfaits de ski</h2>
          ${grilleForfaits(forfaits)}
          <p class="ic-r">${esc(forfaits.note || '')} <a class="ic-lien" href="${esc(forfaits.source)}" target="_blank" rel="noopener">Grille complète</a></p>
        </section>` : '';
      return `${caseForfaits}<div class="ic-grille">${RUBRIQUES.filter((r) => r.numeros?.length || r.faq?.length || r.lieux?.length || r.infos?.length).map((r) => `
        <section class="ic-case" style="--c:${r.c}">
          <h2 class="ic-titre"><i></i>${esc(r.titre)}</h2>
          ${r.infos?.length ? `<div class="ic-nums">${r.infos.map(ligne).join('')}</div>` : ''}
          ${r.numeros?.length ? `<div class="ic-nums">${r.numeros.map(num).join('')}</div>` : ''}
          ${r.lieux?.length ? `<div class="ic-lieux">${r.lieux.map(lieu).join('')}</div>` : ''}
          ${(r.faq || []).map(qa).join('')}
        </section>`).join('')}</div>`;
    }
    default:
      return '';
  }
}

export function renderCategory(state, cat) {
  const cats = catMap(state.categories);
  const page = state.content.pages[cat.id] || {};
  const list = cat.sans_lieux ? [] : placesOf(state.places, cat.id);
  const lieuxDansBloc = list.length && (page.sections || []).some((s) => s.avec_lieux);
  const lieux = lieuxDansBloc ? placesList(list, cats, cat.id) : '';
  // « Voir sur la carte » : ouvre le plan de la station sur le lieu (s'il y en a un seul)
  const voir = lieuxDansBloc && list.length === 1 ? `#/plan?voir=${list[0].id}` : '';
  const text = specials(state, cat, cats) + (page.sections || []).map((s, i) => sectionBand(s, i, lieux, voir)).join('');

  const mapLink = `#/carte?cat=${cat.id}`;
  let body;
  if (!list.length || lieuxDansBloc) body = text;
  else if (cat.mise_en_page === 'texte') body = text + band('Lieux', placesList(list, cats, cat.id), CARTE_SANS.has(cat.id) ? {} : { more: [mapLink, 'Voir sur la carte'] });
  else body = (CARTE_SANS.has(cat.id) ? '' : `<div class="listhead"><a class="band__more" href="${mapLink}">Voir sur la carte ${icon('arrow', 'ico--sm')}</a></div>`) + placesList(list, cats, cat.id) + text;

  // Le résumé de la catégorie sert d'accroche ; l'intro de la page la complète si elle existe
  return `
  <div class="view catpage" style="--c:${cat.couleur}">
    <header class="pagehead">
      ${!cat.sans_accroche && (cat.resume || list.length) ? `<span class="kicker"><span class="dot"></span>${esc(cat.resume)}${list.length ? ` · ${list.length} lieu${list.length > 1 ? 'x' : ''}` : ''}</span>` : ''}
      <h1>${esc(cat.libelle)}</h1>
      ${page.intro ? `<p>${esc(page.intro)}</p>` : ''}
    </header>
    ${body}
  </div>`;
}

/** Rubriques du menu dans l'ordre affiché : d'abord celles sans partie, puis chaque partie (ex. « Restaurant / Bar »). */
export function menuOrdre(state) {
  const visibles = state.categories.filter((c) => !c.cache);
  const parties = [...new Set(visibles.map((c) => c.partie).filter(Boolean))];
  return [visibles.filter((c) => !c.partie), ...parties.map((p) => visibles.filter((c) => c.partie === p))];
}

export function menuHTML(state, current) {
  let i = 0;
  const item = (c) => `
    <a href="#/${c.id}" role="menuitem" class="menu__item ${c.id === current ? 'is-current' : ''} ${c.a_faire ? 'is-a-faire' : ''}" style="--c:${c.couleur}"${c.a_faire ? ' title="Page à faire"' : ''}>
      <span class="dot"></span>
      <span class="menu__label">${esc(c.libelle)}</span>
      ${i++ < 9 ? `<kbd title="Raccourci quand le menu est ouvert">${i}</kbd>` : ''}
    </a>`;
  const [libres, ...parties] = menuOrdre(state);
  return `${libres.length ? `<div class="menu__grid">${libres.map(item).join('')}</div>` : ''}${parties.map((g) => `
    <p class="menu__partie">${esc(g[0].partie)}</p>
    <div class="menu__grid">${g.map(item).join('')}</div>`).join('')}`;
}

export function menuButtonLabel(cat) {
  return cat
    ? `<span class="dot" style="--c:${cat.couleur}"></span>${esc(cat.libelle)} ${icon('chevron', 'ico--sm')}`
    : `Catégories ${icon('chevron', 'ico--sm')}`;
}

// ---------- Page Carte : tous les lieux, filtrés par catégorie ----------
// La page Carte n'a plus de carte des lieux : aucune catégorie n'y renvoie (liens et recherche vont aux pages catégories)
export const CARTE_SANS = new Set(['urgences', 'acces', 'domaine', 'ecoles', 'enfants', 'activites', 'services', 'restaurants', 'bars']);



// Légende et index des numéros d'un plan (hôtels, résidences…), classés par numéro
function planIndexHTML(idx, planId) {
  // Seules les rubriques s'affichent ; un clic sur une rubrique déplie ses propositions
  const mark = (g, it) => it.icone
    ? `<img class="planidx__ico" src="${esc(it.icone)}" alt="">`
    : `<b style="--c:${it.couleur || g.couleur}">${it.n ?? ''}</b>`;
  const li = (g, it) => `
          <li${it.pos ? ` class="is-focusable" tabindex="0" role="button" data-focus-plan="${esc(planId)}" data-pts="${esc(JSON.stringify(it.pos))}"${it.icone ? '' : ' data-round="1"'}${it.entrees ? ` data-entrees="${esc(JSON.stringify(it.entrees))}"` : ''} data-groupe="${esc(g.titre)}" data-nom="${esc(it.nom)}" title="Voir sur le plan"` : ''}>${mark(g, it)}<span>${esc(it.nom)}</span>${it.case ? `<small>${esc(it.case)}</small>` : ''}</li>`;
  return `
  <div class="planidx">
    <div class="rubs" aria-label="Rubriques">${idx.groupes.map((g, k) => `
      <button type="button" class="rub" data-rub="${k}" aria-expanded="false" style="--c:${g.couleur}">
        ${g.rubrique ? `<img src="${esc(g.rubrique)}" alt="">` : ''}<span>${esc(g.titre)}</span>
      </button>`).join('')}
    </div>${idx.groupes.map((g, k) => `
    <div class="rubcol rubpanel${g.items.length > 4 ? ' rubcol--2' : ''}" data-rub="${k}" style="--c:${g.couleur}" aria-label="${esc(g.titre)}" hidden>
      <ol>${g.items.map((it) => li(g, it)).join('')}
      </ol>
    </div>`).join('')}
  </div>`;
}

// Plans officiels (pistes, station) en pleine largeur, un onglet par plan
export function plansHTML(plans = [], autres = []) {
  if (!plans.length) return '';
  // Onglets seulement s'il y a plusieurs plans sur la page ; « autres » : onglets à contenu libre (plan de l'hôtel)
  return `
  <section class="plans" id="plans">${plans.length + autres.length > 1 ? `
    <div class="plans__tabs" role="tablist" aria-label="Plans">${[...plans, ...autres].map((p, i) => `
      <button class="fchip ${i ? '' : 'is-on'}" role="tab" data-plan="${esc(p.id)}" aria-selected="${!i}">${esc(p.titre)}</button>`).join('')}
    </div>` : ''}${plans.map((p, i) => `
    <figure class="plan" data-plan="${esc(p.id)}" ${i ? 'hidden' : ''}>${plans.length + autres.length > 1 ? '' : `
      <p class="plan__titre">${esc(p.titre)}</p>`}
      <div class="pzwrap">
        <div class="pz" data-src="${esc(p.grand)}" data-w="${p.w}" data-h="${p.h}"${p.vue ? ` data-vue="${esc(JSON.stringify(p.vue))}"` : ''}${p.entier ? ' data-entier="1"' : ''} style="--ratio:${p.w / p.h}" role="img" aria-label="${esc(p.legende)}"></div>
        <aside class="pzcard" hidden aria-live="polite"></aside>
      </div>
      ${p.sans_legende ? '' : `<figcaption>${esc(p.legende)} · molette ou clic pour zoomer, glisser pour se déplacer · <a href="${esc(p.source)}" target="_blank" rel="noopener">source</a></figcaption>`}
      ${p.index ? planIndexHTML(p.index, p.id) : ''}
    </figure>`).join('')}${autres.map((a) => `
    <figure class="plan" data-plan="${esc(a.id)}" hidden>${a.html}</figure>`).join('')}
  </section>`;
}

export function renderStationPage(state) {
  // deux petites pastilles en haut : « Plan de la station » (cochée à l'arrivée) et « Plan des pistes » (le plan de l'hôtel a sa rubrique dans Réception)
  const ordre = ['station', 'pistes'];
  return `
  <div class="view mappage">
    ${plansHTML(ordre.map((id) => state.content.plans.find((p) => p.id === id)).filter(Boolean))}
  </div>`;
}
