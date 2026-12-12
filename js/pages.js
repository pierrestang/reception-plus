// Pages catégories et menu
import { esc, icon, today } from './util.js?v=20261212155209';
import { band, bullets, numbersRow, eventRow, placesList, placesOf, catMap, bounds } from './components.js?v=20261212155209';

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
  const eur = (v) => v ? `${v.toFixed(2).replace('.', ',').replace(',00', '')} €` : 'Gratuit';
  return `<div class="forfaits"><table>
      <thead><tr><th></th>${f.colonnes.map((c) => { const [n, a = ''] = c.split('|'); return `<th>${esc(n)}<small>${esc(a)}</small></th>`; }).join('')}</tr></thead>
      <tbody>${f.lignes.map((l, i) => `<tr><th>${esc(l)}</th>${per.prix[i].map((v) => `<td>${eur(v)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
}

function forfaitsHTML(f) {
  if (!f) return '';
  const jour = today(); const iso = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, '0')}-${String(jour.getDate()).padStart(2, '0')}`;
  const per = f.periodes.find((p) => p.du <= iso && iso <= p.au) || f.periodes[0];
  const eur = (v) => v ? `${v.toFixed(2).replace('.', ',').replace(',00', '')} €` : 'Gratuit';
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
      // Centre d'information : des fiches en intercalaires (details), fermées par défaut : on ne voit que leurs onglets ; un clic ouvre la fiche
      const num = (u) => `<button type="button" class="ic-num" data-copy="${esc(u.numero)}" title="Copier le numéro"><span>${esc(u.label)}</span><b>${esc(u.numero)}</b></button>`;
      // Urgences et santé : lien vers le lieu sur le plan de la station
      // Fiche courte : un intitulé (pas de question), une ou deux phrases, et un petit tableau quand il y a des prix
      const qa = (f) => `<div class="ic-qa" id="faq-${content.faq.indexOf(f) + 1}"><p class="ic-q">${esc(f.q)}</p><p class="ic-r">${esc(f.r)}${f.categorie === 'urgences' && f.lieu ? ` <a class="ic-lien" href="#/plan?voir=${esc(f.lieu)}">Voir sur le plan</a>` : ''}</p>${f.tableau ? `<table class="ic-tab">${f.tableau.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>` : ''}</div>`;
      const de = (...ids) => content.faq.filter((f) => ids.includes(f.categorie));
      // Restaurants et bars : la liste à jour de la légende du plan de la station, avec la ligne de description (genre) de chaque lieu
      const legende = content.plans.find((pl) => pl.id === 'station')?.index?.groupes || [];
      const duPlan = (titre) => (legende.find((g) => g.titre === titre)?.items || [])
        .map((it) => ({ nom: it.nom, pl: state.places.find((pl) => pl.id === it.entrees?.[0]?.lieux?.[0]) })).filter((x) => x.pl);
      // le nom affiché est celui de la légende du plan (ex. « Chalet Mounier »)
      const lieu = ({ nom, pl }) => `<a class="ic-lieu" href="#/plan?voir=${esc(pl.id)}" title="Voir sur le plan"><b>${esc(nom)}</b>${pl.genre ? `<span>${esc(pl.genre)}</span>` : ''}</a>`;
      // Événement de la station : une case comme les autres (titre, puis date et description)
      const evt = (e) => `<div class="ic-qa" id="evt-${esc(e.id)}"><p class="ic-q">${esc(e.titre)}</p><p class="ic-r"><b class="ic-date">${esc(e.date_label)}</b> · ${esc(e.description || '')}</p></div>`;
      const ligne = (t) => `<div class="ic-num ic-num--info"><span>${esc(t.label)}</span><b>${esc(t.prix)}</b></div>`;
      // Une teinte de la palette par fiche (comme les catégories des Shifts) : l'onglet en pastille à sa couleur ; restaurants et bars en violet comme « Bar & Restaurant »
      const RUBRIQUES = [
        { titre: 'Horaires', c: 'orange', infos: content.infos?.horaires || [] },
        { titre: 'Prix', c: 'jaune', infos: content.infos?.prix || [] },
        { titre: 'Urgences', c: 'rouge', numeros: content.urgences, faq: de('urgences') },
        { titre: 'Voiture', c: 'bleu', faq: de('acces') },
        { titre: 'Navettes', c: 'bleu', faq: de('navettes') },
        { titre: 'Enfants & ski', c: 'rose', faq: de('enfants', 'ecoles') },   // fusion Enfants + Écoles de ski
        { titre: 'Activités', c: 'vert', faq: de('activites'), evts: content.evenements.filter((e) => bounds(e).end >= today()) },   // + les événements à venir (l'ancienne page Événements)
        { titre: 'Restaurants', c: 'violet', lieux: duPlan('Restaurants') },
        { titre: 'Bars', c: 'violet', lieux: duPlan('Bars') },
        { titre: 'Services', c: 'indigo', faq: de('services') },
      ];
      // Annuaire : les numéros importants réunis (urgences et santé avec le téléphone des lieux de santé, puis taxis) ;
      // un même numéro n'apparaît qu'une fois, sous le premier nom rencontré (les autres noms s'y ajoutent)
      // Seulement les numéros importants (demande du 2026-12-08) : urgences, santé, office de tourisme, taxis ; pas les restos, bars, activités…
      const GROUPES_ANNUAIRE = [['urgences', 'Urgences et santé'], ['office', 'Office de tourisme'], ['taxis', 'Taxis']];
      const vus = new Map();
      const groupes = GROUPES_ANNUAIRE.map(([id, titre]) => {
        const brut = id === 'urgences' ? [...content.urgences, ...state.places.filter((pl) => pl.categorie === id && pl.telephone).map((pl) => ({ label: pl.nom, numero: pl.telephone }))]
          : id === 'taxis' ? content.taxis?.numeros || []
          : id === 'office' ? state.places.filter((pl) => pl.id === 'office-de-tourisme' && pl.telephone).map((pl) => ({ label: 'Office de tourisme', numero: pl.telephone }))
          : state.places.filter((pl) => pl.categorie === id && pl.telephone).map((pl) => ({ label: pl.nom, numero: pl.telephone }));
        const items = [];
        for (const u of brut) {
          const deja = vus.get(u.numero);
          if (!deja) { const it = { ...u }; vus.set(u.numero, it); items.push(it); continue; }
          if (!deja.label.includes(u.label) && !u.label.includes(deja.label)) deja.label += ` · ${u.label}`;
        }
        return { titre, items };
      }).filter((g) => g.items.length);
      // Le Centre d'information est un classeur : des intercalaires empilés, chacun avec son onglet de couleur.
      // Un clic sur un onglet ramène sa page au-dessus de la pile (elle est déjà « ouverte » : tout son contenu se voit).
      // Sans JavaScript : un bouton radio par page, la page cochée passe devant (règles générées ci-dessous).
      const forfaits = content.pages.domaine?.forfaits;
      const pages = [
        { id: 'annuaire', titre: 'Annuaire', c: 'ardoise', corps: `<div class="ic-page__colonnes"><div class="ic-nums">${groupes.flatMap((g) => g.items).map(num).join('')}</div></div>` },   // liste unique, sans catégories
        ...(forfaits ? [{ id: 'forfaits', titre: 'Forfaits', c: 'jaune', corps: `<p class="ic-r ic-externe"><a class="ic-lien" href="${esc(forfaits.source)}" target="_blank" rel="noopener">Site officiel ↗</a></p>
          ${grilleForfaits(forfaits)}` }] : []),
        ...RUBRIQUES.filter((r) => r.numeros?.length || r.faq?.length || r.lieux?.length || r.infos?.length || r.evts?.length).map((r) => ({
          titre: r.titre, c: r.c, corps: `<div class="ic-page__colonnes">
            ${r.infos?.length ? `<div class="ic-nums">${r.infos.map(ligne).join('')}</div>` : ''}
            ${r.numeros?.length ? `<div class="ic-nums">${r.numeros.map(num).join('')}</div>` : ''}
            ${r.lieux?.length ? `<div class="ic-lieux">${r.lieux.map(lieu).join('')}</div>` : ''}
            ${(r.faq || []).map(qa).join('')}
            ${(r.evts || []).map(evt).join('')}</div>` })),
      ];
      const teinte = (t) => `--f:var(--c-${t}-f);--t:var(--c-${t}-t);--c:var(--c-${t}-v)`;
      const regles = pages.map((pg, k) => `#ic-r${k}:checked ~ .ic-onglets [for="ic-r${k}"] { --on: 1; }
        #ic-r${k}:checked ~ .ic-pile .ic-page[data-k="${k}"] { display: block; }`).join('\n');
      return `
      <div class="ic-classeur">
        <style>${regles}</style>
        ${pages.map((pg, k) => `<input type="radio" name="ic-classeur" id="ic-r${k}" class="ic-radio"${k ? '' : ' checked'}>`).join('')}
        <div class="ic-onglets" role="tablist">${pages.map((pg, k) => `<label for="ic-r${k}" class="ic-onglet" style="${teinte(pg.c)}" role="tab">${esc(pg.titre)}</label>`).join('')}</div>
        <div class="ic-pile">${pages.map((pg, k) => `
          <section class="ic-page" data-k="${k}" data-radio="ic-r${k}"${pg.id ? ` id="${pg.id}"` : ''} style="${teinte(pg.c)}">
            ${pg.corps}
          </section>`).join('')}</div>
      </div>`;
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
    <a href="${c.lien ? esc(c.lien) : `#/${c.id}`}"${c.lien ? ' target="_blank" rel="noopener"' : ''} role="menuitem" class="menu__item ${c.id === current ? 'is-current' : ''} ${c.a_faire ? 'is-a-faire' : ''}" style="--c:${c.couleur}"${c.a_faire ? ' title="Page à faire"' : ''}>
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
    ? `${esc(cat.libelle)} ${icon('chevron', 'ico--sm')}`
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
    <figure class="plan" data-plan="${esc(p.id)}" ${i ? 'hidden' : ''}>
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

export function renderStationPage(state, id = 'station') {
  // un seul plan par page, sans titre : #/plan = plan de la station, #/pistes = plan des pistes (affiché en entier au départ)
  const ordre = [id];
  return `
  <div class="view mappage">
    ${plansHTML(ordre.map((id) => state.content.plans.find((p) => p.id === id)).filter(Boolean))}
  </div>`;
}
