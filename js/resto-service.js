// Onglet « Restaurant » des Shifts (2026-12-20, d'après la feuille papier IMG_8319) : les réservations du dîner du jour
// affiché par les Shifts (même date, mêmes flèches), en deux services côte à côte — 19h-19h30 et 20h30-21h.
// Pour chaque réservation : le nom du client et le nombre de personnes ; total des couverts par service.
// Enregistrement dans la base partagée (js/cloud.js), magasin des checklists, comme les réservations spa :
//   « ck:resto-resa.<id> » = { id, date, service, nom, pax, cree } (null = supprimée)
// Séjour (2026-12-26) : + arrivee, depart (facultatifs). La réservation est alors reportée chaque soir, dans le même service,
//   de « date » (1er soir) à la veille du départ. sauf: [jours] = soirs sans dîner ; stop = plus de dîner à partir de ce jour.
// Personnes (2026-12-26) : pax = total ; + adultes, enfants (anciennes réservations : pax seul, compté en adultes).
//   Sans dates de séjour : seulement le soir de « date », comme avant.
import { esc, toast } from './util.js?v=20261226142846';
import { sauver, checklistsLocales } from './cloud.js?v=20261226142846';
import { ouvrirPlage } from './calendrier.js?v=20261226142846';
import { ouvrirMenu } from './menuliste.js?v=20261226142846';

const SERVICES = [['s1', 'Service 19h – 19h30'], ['s2', 'Service 20h30 – 21h']];
const PRE = 'resto-resa.';
const toutes = () => Object.entries(checklistsLocales()).filter(([k, v]) => k.startsWith(PRE) && v).map(([, v]) => v);
const dine = (r, jour) => (r.depart ? r.date <= jour && jour < r.depart && !(r.stop && jour >= r.stop) && !r.sauf?.includes(jour) : r.date === jour);
const duService = (jour, s) => toutes().filter((r) => r.service === s && dine(r, jour)).sort((a, b) => String(a.cree).localeCompare(String(b.cree)));
const ecrire = (r) => sauver('checklists', { ...checklistsLocales(), [PRE + r.id]: r });
const effacer = (id) => sauver('checklists', { ...checklistsLocales(), [PRE + id]: null });
const couverts = (l) => l.reduce((t, r) => t + (Number(r.pax) || 0), 0);

const isoJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const court = (j) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
// Premier soir du séjour : l'arrivée ; si elle est déjà passée, on ne remplit pas les soirs passés (à partir du jour affiché)
const premierSoir = (arrivee, jour) => { const a = isoJour(new Date()), d = jour < a ? jour : a; return arrivee > d ? arrivee : d; };
// Mêmes éléments que la Checklist et les Shifts (2026-12-26) : lignes dans une carte blanche, pastilles grises, rond de validation
const ICO_CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICO_COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const pilles = (r) => `<span class="rs-pilles"><button type="button" class="ckn-pille rs-pille ${r.pax ? 'is-rempli' : ''}" data-rs-pax title="Choisir le nombre de personnes" aria-haspopup="listbox">${esc(textePax(r))}</button><button type="button" class="ckn-pille rs-pille ${r.depart ? 'is-rempli' : ''}" data-rs-sejour title="Dates du séjour : arrivée puis départ">${r.depart ? `${esc(court(r.arrivee))} – ${esc(court(r.depart))}` : 'Dates du séjour'}</button></span>`;
const enfantsDe = (r) => Number(r.enfants) || 0;
const adultesDe = (r) => (Number(r.pax) || 0) - enfantsDe(r);
// Comme au Spa : « Personnes », puis « Pers. 4 » ; avec des enfants : « Pers. 4 (2 ad. + 2 enf.) »
const texteDetail = (r) => [adultesDe(r) && `${adultesDe(r)} ad.`, `${enfantsDe(r)} enf.`].filter(Boolean).join(' + ');
const textePax = (r) => (r.pax ? `Pers. ${r.pax}${enfantsDe(r) ? ` (${texteDetail(r)})` : ''}` : 'Personnes');
const texteTotal = (l) => { const n = couverts(l), e = l.reduce((t, r) => t + enfantsDe(r), 0), a = n - e, s = (x) => (x > 1 ? 's' : '');
  return `${n} couvert${s(n)}${e ? ` (${a} adulte${s(a)}, ${e} enfant${s(e)})` : ''} · ${l.length} table${s(l.length)}`; };
const pret = (b) => !!(b.nom.trim() && b.pax);

// Saisie en cours, par service : gardée si la page est redessinée ; oubliée quand on change de jour
let brouillon = { jour: '' };
const saisie = (jour, s) => { if (brouillon.jour !== jour) brouillon = { jour }; return (brouillon[s] ||= { nom: '', pax: 0, arrivee: '', depart: '' }); };
let aSupprimer = '';   // séjour dont on demande quels soirs supprimer

function ligne(r) {
  return `<li class="rs-ligne" data-rs-id="${esc(r.id)}">
      <input class="rs-nom" type="text" value="${esc(r.nom)}" maxlength="60" aria-label="Nom du client" data-rs-champ="nom">
      ${aSupprimer === r.id ? '<span class="rs-pilles"><button type="button" class="ckn-pille rs-pille rs-pille--non" data-rs-suppr-soir>Ce soir seulement</button><button type="button" class="ckn-pille rs-pille rs-pille--non" data-rs-suppr-suite>Ce soir et les suivants</button></span>' : pilles(r)}
      <button type="button" class="rs-rond rs-suppr ${aSupprimer === r.id ? 'is-on' : ''}" data-rs-suppr="${esc(r.id)}" aria-label="${aSupprimer === r.id ? 'Ne pas supprimer' : 'Supprimer'} ${esc(r.nom)}" title="${aSupprimer === r.id ? 'Ne pas supprimer' : 'Supprimer'}">${ICO_CROIX}</button>
    </li>`;
}

/** L'onglet Restaurant pour le jour affiché par les Shifts. */
export function restoDansShifts(jour) {
  const cols = SERVICES.map(([s, titre]) => {
    const l = duService(jour, s), n = couverts(l), b = saisie(jour, s);
    return `
    <section class="rs-col" data-rs-service="${s}" aria-label="${esc(titre)}">
      <h2 class="nd-col__tete rs-tete"><span>${esc(titre)}</span><span class="nd-col__nb" title="${n} couvert${n > 1 ? 's' : ''}">${n}</span></h2>
      <div class="ckn-carte rs-carte">
        <ul class="rs-liste">${l.map(ligne).join('')}</ul>
        <form class="rs-ligne rs-ajout" data-rs-ajout="${s}" autocomplete="off">
          <input class="rs-nom" type="text" name="nom" value="${esc(b.nom)}" maxlength="60" placeholder="Nom du client" aria-label="Nom du client">
          ${pilles(b)}
          <button type="submit" class="rs-rond rs-valider ${pret(b) ? 'is-pret' : ''}" aria-label="Valider la réservation" title="Valider la réservation">${ICO_COCHE}</button>
        </form>
      </div>
      <p class="rs-total">${texteTotal(l)}</p>
    </section>`;
  }).join('');
  return `<div class="rs-zone" data-rs-jour="${esc(jour)}">${cols}</div>`;
}

function redessiner(main, focusService) {
  const z = main.querySelector('.rs-zone'); if (!z) return;
  z.outerHTML = restoDansShifts(z.dataset.rsJour);
  if (focusService) main.querySelector(`[data-rs-ajout="${focusService}"] input[name="nom"]`)?.focus();
}

// Nombre de personnes : adultes et enfants, de 1 à 8 en un clic comme au Spa (recliquer un nombre l'enlève) ; la coche valide
function choisirPax(main, champ) {
  const f = champ.closest('[data-rs-ajout]'), id = champ.closest('[data-rs-id]')?.dataset.rsId, jour = champ.closest('.rs-zone').dataset.rsJour;
  const x = f ? saisie(jour, f.dataset.rsAjout) : toutes().find((y) => y.id === id); if (!x) return;
  const options = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]), v = (n) => (n > 0 ? String(n) : '');
  ouvrirMenu(champ, { nd: true, aGauche: true, classe: 'mliste--nombres mliste--groupes',
    groupes: [{ titre: 'Adultes', options, valeur: v(adultesDe(x)) }, { titre: 'Enfants', options, valeur: v(enfantsDe(x)) }],
    choisir: ([a, e]) => {
      const nb = { adultes: Number(a) || 0, enfants: Number(e) || 0 }; nb.pax = nb.adultes + nb.enfants;
      if (f) Object.assign(saisie(jour, f.dataset.rsAjout), nb);
      else { const r = toutes().find((y) => y.id === id); if (!r || !nb.pax) return; ecrire({ ...r, ...nb }); }   // jamais 0 personne sur une réservation
      // mise à jour sur place : la pastille reste l'ancre du menu ouvert
      champ.textContent = textePax(nb); champ.classList.toggle('is-rempli', !!nb.pax);
      if (f) { f.querySelector('.rs-valider').classList.toggle('is-pret', pret(saisie(jour, f.dataset.rsAjout))); return; }
      const col = champ.closest('.rs-col'); if (!col) return;
      const l = duService(jour, col.dataset.rsService);
      col.querySelector('.nd-col__nb').textContent = couverts(l); col.querySelector('.rs-total').textContent = texteTotal(l);
    },
    fini: () => { if (f) f.querySelector('.rs-valider')?.focus(); } });
}

/** Branche la saisie (une seule fois, sur <main>). */
export function bindRestoService(main) {
  main.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-rs-ajout]'); if (!f) return;
    e.preventDefault();
    const nom = f.nom.value.trim(), { pax: n, adultes, enfants } = saisie(f.closest('.rs-zone').dataset.rsJour, f.dataset.rsAjout);
    if (!nom) { f.nom.focus(); return; }
    if (!n) { choisirPax(main, f.querySelector('[data-rs-pax]')); return; }
    const jour = f.closest('.rs-zone').dataset.rsJour, s = f.dataset.rsAjout, { arrivee, depart } = saisie(jour, s);
    const date = depart ? premierSoir(arrivee, jour) : jour;
    if (depart && depart <= date) { toast('Ce séjour est déjà terminé : vérifie les dates'); return; }
    ecrire({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, service: s, nom, pax: n, adultes, enfants, ...(depart ? { arrivee, depart } : {}), cree: new Date().toISOString() });
    delete brouillon[s];
    redessiner(main, s);
    if (depart) toast(`${nom} : tous les soirs du séjour, à partir du ${court(date)}`);
  });
  main.addEventListener('input', (e) => {
    const f = e.target.closest('[data-rs-ajout]'); if (!f) return;
    const b = saisie(f.closest('.rs-zone').dataset.rsJour, f.dataset.rsAjout); b.nom = f.nom.value;
    f.querySelector('.rs-valider').classList.toggle('is-pret', pret(b));
  });
  // Modification d'une ligne : enregistrée en quittant le champ (ou Entrée)
  main.addEventListener('change', (e) => {
    const c = e.target.closest('[data-rs-champ]'); if (!c) return;
    const li = c.closest('[data-rs-id]'), r = toutes().find((x) => x.id === li.dataset.rsId); if (!r) return;
    const v = c.value.trim(); if (!v) { c.value = r.nom; return; } r.nom = v;
    ecrire(r);
    redessiner(main);
  });
  main.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('[data-rs-champ]')) { e.preventDefault(); e.target.blur(); } });
  main.addEventListener('click', (e) => {
    const zone = e.target.closest('.rs-zone'); if (!zone) return;
    const jour = zone.dataset.rsJour, id = e.target.closest('[data-rs-id]')?.dataset.rsId, r = id && toutes().find((x) => x.id === id);
    const px = e.target.closest('[data-rs-pax]'); if (px) { choisirPax(main, px); return; }
    const sj = e.target.closest('[data-rs-sejour]');
    if (sj) {   // un seul calendrier : clic sur l'arrivée, puis sur le départ
      const s = sj.closest('[data-rs-ajout]')?.dataset.rsAjout, x = s ? saisie(jour, s) : r; if (!x) return;
      ouvrirPlage(sj, { debut: x.arrivee || jour, fin: x.depart || '', choisir: (arrivee, depart) => {
        if (s) { Object.assign(saisie(jour, s), { arrivee, depart }); redessiner(main, s); return; }
        const act = toutes().find((y) => y.id === id); if (!act) return;
        const date = premierSoir(arrivee, act.date);
        if (depart <= date) { toast('Ce séjour est déjà terminé : vérifie les dates'); return; }
        const { stop, ...reste } = act;   // nouvelles dates : elles remplacent un arrêt anticipé
        ecrire({ ...reste, date, arrivee, depart }); redessiner(main); toast(`Séjour : ${court(arrivee)} – ${court(depart)}`);
      } });
      return;
    }
    if (!r) return;
    if (e.target.closest('[data-rs-suppr-soir]')) { aSupprimer = ''; ecrire({ ...r, sauf: [...(r.sauf || []), jour] }); redessiner(main); toast('Supprimé pour ce soir'); return; }
    if (e.target.closest('[data-rs-suppr-suite]')) {   // les soirs déjà passés restent
      aSupprimer = ''; if (jour <= r.date) effacer(id); else ecrire({ ...r, stop: jour });
      redessiner(main); toast('Supprimé pour ce soir et les suivants'); return;
    }
    if (!e.target.closest('[data-rs-suppr]')) return;
    if (r.depart) { aSupprimer = aSupprimer === id ? '' : id; redessiner(main); return; }
    effacer(id); redessiner(main); toast('Réservation supprimée');
  });
}
