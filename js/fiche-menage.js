// Page Fiche ménage (#/fiche-menage, rubrique Ménage) : on dépose les exports Thaïs Menage_AAAA-MM-JJ.csv
// de J+1 à J+3 (la fiche se prépare la veille : c'est celle du lendemain, J+1, + les 2 jours suivants), on voit la fiche colorée et on l'imprime (plus de fichier Excel depuis
// le 3 déc. 2026 : la feuille de style d'impression ne garde que la date, le tableau, les parties communes et la légende).
// Tout se passe dans le navigateur : les fichiers (avec les noms des clients) ne partent nulle part.
// La conversion vient de js/fiche-menage-logic.js (sa partie Excel, buildXlsx, n'est plus utilisée) ; ici, l'interface,
// reprise de fiche-menage-reference.html et mise au style du site.
import { esc, today } from './util.js?v=20261226142846';
import { sauver as sauverCloud, fichesLocales } from './cloud.js?v=20261226142846';
import { decodeBytes, parseCSV, buildFiche, roomKey, fmtArrivee, LEGENDE, COMMUNS } from './fiche-menage-logic.js?v=20261226142846';

const state = { files: [], edits: {}, editsJour: '', valide: false, vue: null };
// valide : la fiche en cours a été validée (coche verte) → l'impression est possible ; toute modification la dévalide.
// Une fiche validée part dans la base partagée (cloud.js, ligne « fm:<AAAA-MM-JJ> ») : sur tous les postes (PC de la réception…),
// elle apparaît sous la zone de dépôt, « Fiche du 8 décembre 2026 · Prête », avec un bouton pour l'imprimer.
// vue : jour (AAAA-MM-JJ) d'une fiche prête affichée à la place de la fiche en cours (lecture seule, imprimable), sinon null.
const cleJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateDeCle = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };   // files : { name, date, rows, genere } — gardé tant que l'onglet est ouvert
// Modifications à la main dans le tableau (clic sur une case) : edits[« chambre|colonne »] = texte, pour la fiche du jour editsJour.
// Elles sont réappliquées si la fiche est redessinée (fichier ajouté ou retiré) et oubliées si la date de la fiche change.
const COLONNES = ['level', 'room', 'code', 'arrivee', 'pax', 'bed', 'etat', 'notes'];
// Sauvegarde sur ce poste (localStorage, jamais envoyée ailleurs) : les fichiers déposés et les corrections restent si l'onglet
// se ferme ou se recharge, jusqu'au jour de la fiche inclus : préparée la veille au soir, elle s'ouvre encore le matin même
// (pour l'imprimer si on a oublié) ; effacée le lendemain du jour de la fiche.
const CLE = 'reception-plus.fiche-menage';
const aujourdhui = () => new Date().toDateString();
function sauver() {
  try {
    if (!state.files.length) { localStorage.removeItem(CLE); return; }
    localStorage.setItem(CLE, JSON.stringify({ jour: aujourdhui(), edits: state.edits, editsJour: state.editsJour, valide: state.valide,
      files: state.files.map((f) => ({ name: f.name, date: f.date.toISOString(), genere: f.genere ? f.genere.toISOString() : null, rows: f.rows })) }));
  } catch { /* stockage plein ou indisponible : la fiche reste à l'écran */ }
}
(function restaurer() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!v) return;
    const jourFiche = v.files?.[0] ? new Date(v.files[0].date) : null;
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    if (!jourFiche || jourFiche < auj) { localStorage.removeItem(CLE); return; }
    state.files = v.files.map((f) => ({ name: f.name, date: new Date(f.date), genere: f.genere ? new Date(f.genere) : null, rows: f.rows }));
    state.edits = v.edits || {}; state.editsJour = v.editsJour || ''; state.valide = !!v.valide;
  } catch { /* rien à reprendre */ }
})();

// l'historique des fiches validées a été retiré (2026-12-08) : on efface ce qui avait été enregistré sur ce poste
try { localStorage.removeItem('reception-plus.fiche-menage.historique'); } catch { /* rien */ }

const dateFromName = (n) => { const m = n.match(/(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const fmtDay = (d) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const memeJour = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const heureDe = (d) => `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
// « 7h42 » si c'est aujourd'hui, sinon « mer. 2 déc. 18h12 »
const quand = (d) => (memeJour(d, new Date()) ? heureDe(d) : `${fmtDay(d)} ${heureDe(d)}`);
// Contrôles de date : fiche pour un autre jour que demain (J+1), export de J+1 fait avant la veille (données périmées)
function alertes() {
  const l = [], j = state.files[0], auj = new Date();
  const demain = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() + 1);
  // chaque alerte : le constat en gras, puis quoi faire (HTML, valeurs échappées)
  if (!memeJour(j.date, demain) && !memeJour(j.date, auj)) l.push(`<b>Fiche du ${esc(fmtDay(j.date))}, pas de demain (${esc(fmtDay(demain))}).</b> Dépose les exports de J+1 à J+3.`);
  if (j.genere && j.genere < new Date(j.date.getFullYear(), j.date.getMonth(), j.date.getDate() - 1)) l.push(`<b>Export du ${esc(fmtDay(j.date))} ancien</b> (${esc(fmtDay(j.genere))} à ${esc(heureDe(j.genere))}). Refais-le dans Thaïs.`);
  const ref = j.genere || auj;   // exports des jours suivants faits bien avant celui du jour (plus de 24 h)
  for (const f of state.files.slice(1)) if (f.genere && ref - f.genere > 24 * 3600e3) l.push(`<b>Export du ${esc(fmtDay(f.date))} ancien</b> (${esc(fmtDay(f.genere))} à ${esc(heureDe(f.genere))}). Les arrivées ont pu changer.`);
  return l;
}

// Légende : codes couleur (A, R, D/A, D, L Libre, F Fermée — « L » seulement ici, la colonne A/R/D reste vide pour une
// chambre libre) et codes lit, chaque ligne à la hauteur d'une ligne du tableau
// Couleurs adoucies pour l'écran et l'impression (mêmes teintes que la fiche d'origine, en pastel, pour ne pas fatiguer les yeux)
// Parties communes, dans la légende, au-dessus des deux tableaux : niveau dans une petite case à gauche, puis le nom ;
// dans une colonne à gauche des légendes, niveau 0 (Ski room, Ascenseur) puis niveau -1 (Spa, Toilette, Salle de conférence)
const ETAGE_COMMUNS = { 'Ski room': 0, 'Spa': -1, 'Toilette': -1, 'Salle de conférence': -1, 'Ascenseur': 0 };
// codes lit connus (légende) : un autre code est signalé « à vérifier »
const CODES_LIT = ['D', 'XX', 'DC', 'XXC'];
const DOUX = { 'A': 'DCEFC8', 'R': 'EBD5EB', 'D/A': 'FFE37A', 'D': 'D7E6F3', 'F': 'F3DDDC', '': 'FFFAEA' };
function legendeHTML(cnt = {}) {
  // la case du code prend la même couleur que son libellé ; codes lit et parties communes sur le fond « Libre »
  // codes TODAY : une 3e colonne à droite avec le nombre de chambres de ce code sur la fiche (arrivées, recouches, libres…)
  const ligne = (code, libelle, fond = DOUX[''], n) => `<tr style="background:#${fond}"><td>${esc(code)}</td><td>${esc(libelle)}</td>${n === undefined ? '' : `<td class="fm-nb">${n}</td>`}</tr>`;
  const couleurs = LEGENDE.slice(0, 4).map((l) => ligne(l[0], l[1].replace('Départ / arrivée', 'Départ / Arrivée'), DOUX[l[2]], cnt[l[2]] || 0)).join('')
    + ligne('L', 'Libre', DOUX[''], cnt[''] || 0) + LEGENDE.filter((l) => l[2] === 'F').map((l) => ligne(l[0], l[1], DOUX[l[2]], cnt[l[2]] || 0)).join('');
  const lits = LEGENDE.slice(5).map((l) => ligne(l[0], l[1])).join('');
  const commun = (t) => ligne(String(ETAGE_COMMUNS[t] ?? ''), t);
  const deNiveau = (n) => COMMUNS.filter((t) => ETAGE_COMMUNS[t] === n).map(commun).join('');
  // une seule colonne, au-dessus des codes couleur : niveau 0 puis niveau -1
  // à gauche : codes couleur (TODAY) puis, dessous, codes lit ; à droite : pièces additionnelles
  return `<div class="fm-legende__col"><table>${couleurs}</table><table>${lits}</table></div><table class="fm-communs">${deNiveau(0)}${deNiveau(-1)}</table>`;
}

// Sous le titre : les trois jours à exporter (J+1, J+2, J+3), calculés d'après la date du jour
// ex. « Importe les exports ménage de Thaïs du mardi 9, mercredi 10 et jeudi 11 décembre. »
function sousTitre() {
  const j = [1, 2, 3].map((n) => { const d = today(); d.setDate(d.getDate() + n); return d; });
  const jour = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long' }) + ' ' + (d.getDate() === 1 ? '1er' : d.getDate());
  const mois = (d) => d.toLocaleDateString('fr-FR', { month: 'long' });
  // le mois n'est écrit qu'une fois s'il est le même pour les trois jours, sinon après chaque jour qui change de mois
  const txt = j.map((d, i) => jour(d) + (i === 2 || mois(d) !== mois(j[i + 1]) ? ' ' + mois(d) : ''));
  return `Importe les exports ménage de Thaïs du ${txt[0]}, ${txt[1]} et ${txt[2]}.`;
}

export function renderFicheMenagePage() {
  return `
  <div class="view fiche-menage">
    <header class="pagehead pagehead--tight fm-tete"><div><h1 class="sr-only">Fiche ménage</h1>
      <p class="fm-sous-titre">${sousTitre()}</p></div>
      <!-- l'aide (« Comment ça marche ? », « Comment faire ? ») est dans une infobulle, ouverte par le bouton « ? » en haut à droite -->
      <button type="button" class="fm-info" popovertarget="fm-aide-pop" aria-label="Aide : comment ça marche, comment faire">Aide</button>
    </header>
    <div class="fm-aide-pop" id="fm-aide-pop" popover>
      <section class="fm-aide-pop__part"><h2>Comment ça marche ?</h2>
        <div class="fm-aide__corps">
          <ol class="fm-aide__etapes">
            <li><span class="fm-num fm-num--gris">1</span><span><b>On récupère les infos ménage de Thaïs</b>, de J+1 à J+3.</span></li>
            <li><span class="fm-num fm-num--gris">2</span><span><b>Réception+ en fait une fiche claire</b> pour l'équipe ménage.</span></li>
            <li><span class="fm-num fm-num--gris">3</span><span><b>On vérifie la fiche</b> : une erreur de saisie dans Thaïs peut s'y retrouver.</span></li>
            <li><span class="fm-num fm-num--gris">4</span><span><b>On corrige si besoin, puis on imprime.</b></span></li>
          </ol>
        </div>
      </section>
      <section class="fm-aide-pop__part"><h2>Comment faire ?</h2>
        <div class="fm-aide__corps">
          <ol class="fm-aide__etapes">
            <li><span class="fm-num">1</span><span><b>Dans Thaïs, clique sur la baguette magique.</b></span></li>
            <li><span class="fm-num">2</span><span><b>Choisis les dates de J+1 à J+3.</b></span></li>
            <li><span class="fm-num">3</span><span><b>Clique sur la première colonne.</b></span></li>
          </ol>
          <img src="img/aide-thais-plage-v2.jpg" alt="Thaïs : 1 la baguette magique, 2 les dates de J+1 à J+3, 3 la première colonne, encadrées" loading="lazy" width="1100" height="562">
          <ol class="fm-aide__etapes">
            <li><span class="fm-num">4</span><span><b>Clique sur « Exporter ».</b></span></li>
          </ol>
          <img src="img/aide-thais-export-v2.jpg" alt="Thaïs, fenêtre Ménage : 4 le bouton Exporter, encadré" loading="lazy" width="1100" height="415">
          <ol class="fm-aide__etapes">
            <li><span class="fm-num">5</span><span><b>Refais <span class="fm-num fm-num--petit">3</span> et <span class="fm-num fm-num--petit">4</span> sur les colonnes J+2 et J+3.</b></span></li>
            <li><span class="fm-num">6</span><span><b>Dépose les 3 fichiers ci-dessous.</b></span></li>
          </ol>
        </div>
      </section>
    </div>
    <section class="fm-bloc fm-bloc--import" aria-label="Exports Thaïs">
      <label class="fm-drop" id="fm-drop" tabindex="0" for="fm-file">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>
        <strong>Glisse les 3 fichiers ici</strong>
        <span>ou clique pour les importer</span>
      </label>
      <input type="file" id="fm-file" accept=".csv,text/csv" multiple hidden>
      <p class="fm-msg" id="fm-msg" hidden></p>
    </section>
    <!-- fiches validées (sur ce poste ou un autre), du jour ou à venir : un clic les affiche, l'imprimante les imprime -->
    <ul class="fm-pretes" id="fm-pretes" hidden></ul>
    <section class="fm-bloc" id="fm-result" hidden aria-label="Aperçu de la fiche">
      <!-- une seule ligne alignée sur la feuille : les exports déposés (une pastille par jour), « Remplacer », puis l'impression -->
      <div class="fm-barre">
        <div class="fm-deposes"><ul class="fm-files" id="fm-files"></ul><label class="fm-remplacer" for="fm-file">Remplacer</label></div>
        <p class="fm-retour" id="fm-retour" hidden><span id="fm-retour-txt"></span><button type="button" class="sh-lien" id="fm-retour-btn">Fermer</button></p>
        <button type="button" class="sh-lien fm-annuler" id="fm-annuler" hidden>Annuler mes modifications</button>
        <button class="fm-btn fm-btn--icone fm-valider" id="fm-valider" type="button" aria-label="Valider la fiche" title="Valider la fiche (après vérification)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
        <button class="fm-btn fm-btn--icone" id="fm-print" type="button" aria-label="Imprimer la fiche" title="Imprimer la fiche" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7z"/></svg></button>
      </div>
      <ul class="fm-alertes" id="fm-alertes"></ul>
      <div class="fm-feuille">
        <h2 class="fm-date" id="fm-date"></h2>
        <p class="fm-imprime" id="fm-imprime" aria-hidden="true"></p>
        <div class="fm-scroll"><table class="fm-sheet" id="fm-sheet"></table></div>
        <!-- légende sous le tableau, sur la feuille (écran et impression) ; à droite des codes TODAY, le nombre de chambres de chaque code -->
        <div class="fm-legende" id="fm-legende"></div>
      </div>
    </section>
  </div>`;
}

// Après affichage de la page : on remet les fichiers déjà déposés (si on revient sur la page)
export function apresFicheMenage(main) { if (main.querySelector('.fiche-menage')) render(main); }

async function addFiles(main, list) {
  const errs = [];
  for (const f of list) {
    if (!/\.csv$/i.test(f.name)) { errs.push(f.name + ' : ce n\'est pas un fichier CSV.'); continue; }
    const d = dateFromName(f.name);
    if (!d) { errs.push(f.name + ' : pas de date dans le nom (attendu Menage_AAAA-MM-JJ.csv).'); continue; }
    let rows;
    try { rows = parseCSV(decodeBytes(new Uint8Array(await f.arrayBuffer()))); } catch { rows = null; }
    if (!rows || !rows.length || !('Chambre' in rows[0]) || !('Statut' in rows[0])) { errs.push(f.name + ' : ce n\'est pas un export ménage Thaïs (colonnes Chambre / Statut introuvables).'); continue; }
    state.files = state.files.filter((x) => x.date.getTime() !== d.getTime());   // même date : remplace l'ancien
    // genere = date d'enregistrement du fichier sur l'ordinateur, c.-à-d. le moment où l'export a été fait dans Thaïs
    state.files.push({ name: f.name, date: d, rows, genere: f.lastModified ? new Date(f.lastModified) : null });
  }
  state.files.sort((a, b) => a.date - b.date);
  state.valide = false; state.vue = null;
  sauver();
  const m = main.querySelector('#fm-msg'); m.textContent = errs.join(' '); m.hidden = !errs.length;
  render(main);
}

function render(main) {
  const $ = (id) => main.querySelector('#' + id);
  if (!$('fm-files')) return;
  $('fm-files').innerHTML = state.files.map((f, i) => `
    <li class="${i === 0 ? 'is-jour' : ''}" title="${i === 0 ? 'Jour de la fiche' : 'Arrivées à venir'}${f.genere ? ` · export généré ${esc(quand(f.genere))}` : ''}"><b>${esc(fmtDay(f.date))}</b>
      <button type="button" data-fm-retirer="${i}" aria-label="Retirer ${esc(f.name)}" title="Retirer">×</button></li>`).join('');
  // l'aide est ouverte tant qu'aucun fichier n'est déposé, puis repliée (on peut la rouvrir)
  main.querySelector('.fm-bloc--import').classList.toggle('is-charge', state.files.length > 0);
  const pretes = fichesLocales();
  if (state.vue && !pretes[state.vue]) state.vue = null;
  renderPretes(main, pretes);
  const vue = state.vue ? pretes[state.vue] : null;
  if (!state.files.length && !vue) { $('fm-result').hidden = true; return; }
  $('fm-result').hidden = false;
  main.querySelector('.fm-deposes').hidden = !!vue;
  $('fm-retour').hidden = !vue;
  if (vue) $('fm-retour-txt').textContent = `Fiche du ${dateDeCle(state.vue).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  let date, lignes, editable;
  if (vue) {
    // fiche prête (validée) : telle qu'elle a été validée, en lecture seule, imprimable
    date = dateDeCle(state.vue); lignes = vue.lignes; editable = false;
    $('fm-alertes').innerHTML = ''; $('fm-annuler').hidden = true;
  } else {
    const fiche = buildFiche(state.files.map((f) => ({ date: f.date, rows: f.rows })));
    date = fiche.date; editable = true;
    $('fm-alertes').innerHTML = alertes().map((t) => `<li>${t}</li>`).join('');
    // modifications à la main : gardées pour la même date de fiche
    const jourFiche = fiche.date.toDateString();
    if (state.editsJour !== jourFiche) { state.edits = {}; state.editsJour = jourFiche; state.valide = false; }
    $('fm-annuler').hidden = !Object.keys(state.edits).length;
    // un petit espace entre les étages (LEVEL 1, LEVEL 2, LEVEL 3…), de la même taille que les autres espaces de la page
    let etage = null;
    lignes = fiche.rows.map((r) => {
      const debut = etage !== null && r.level !== etage; etage = r.level;
      const num = roomKey(r.room);
      const v = { level: r.level, room: num, code: r.code, arrivee: r.arriveeDate ? fmtArrivee(r.arriveeDate) : r.arrivee, pax: r.pax, bed: r.bed, etat: r.etat, notes: r.notes };
      for (const c of COLONNES) if (`${num}|${c}` in state.edits) v[c] = state.edits[`${num}|${c}`];
      return { v, debut, auj: !!(r.arriveeDate && memeJour(r.arriveeDate, fiche.date)), prolongation: !!r.prolongation };
    });
    state.lignes = lignes; state.date = date;   // pour la validation
  }
  // validation : la coche verte devient pleine une fois la fiche validée ; l'impression n'est possible qu'après
  $('fm-valider').hidden = !!vue;
  // fiche validée sur ce poste avant que les fiches partent dans la base : on l'envoie (une fois)
  if (!vue && state.valide && !pretes[cleJour(date)]) setTimeout(() => publier(), 0);
  $('fm-valider').classList.toggle('is-on', state.valide);
  $('fm-valider').title = state.valide ? 'Fiche validée' : 'Valider la fiche (après vérification)';
  $('fm-print').disabled = !(vue || state.valide);
  $('fm-print').title = vue || state.valide ? 'Imprimer la fiche' : 'Valide d\'abord la fiche (coche verte)';
  // compteurs (dans la légende, sous le tableau), d'après les codes TODAY affichés
  const cnt = { A: 0, 'D/A': 0, D: 0, R: 0, F: 0, '': 0 };
  lignes.forEach(({ v }) => { const k = String(v.code ?? '').toUpperCase(); cnt[k] = (cnt[k] || 0) + 1; });
  state.cnt = cnt;
  $('fm-legende').innerHTML = legendeHTML(cnt);
  // la date de la fiche est au-dessus du tableau, en toutes lettres
  $('fm-date').textContent = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  // STATUS (état de la chambre : PROPRE, EN VÉRIF, SALE) puis INFOS (notes) en dernier ; colonnes de même largeur sauf INFOS
  let h = '<thead><tr><th>LEVEL</th><th>ROOM</th><th>TODAY</th><th>ARRIVEE</th><th>PAX</th><th>BED</th><th>STATUS</th><th>INFOS</th></tr></thead><tbody>';
  for (const { v, debut, auj, prolongation } of lignes) {
    if (debut) h += '<tr class="fm-espace" aria-hidden="true"><td colspan="8"></td></tr>';
    const num = v.room;
    const classe = { room: 'room', arrivee: `arr${auj ? ' is-auj' : ''}`, etat: 'etat', notes: 'infos' };
    const modif = (c) => editable && `${num}|${c}` in state.edits;
    const cases = COLONNES.map((c) => `<td class="${classe[c] || ''}${modif(c) ? ' is-modif' : ''}"${editable ? ` contenteditable="true" spellcheck="false" data-ch="${esc(num)}" data-col="${c}"` : ''}>${esc(v[c] ?? '')}</td>`).join('');
    // à vérifier (écran seulement) : code lit inconnu, note dans INFOS, prolongation repérée automatiquement
    const raisons = [];
    if (editable) {
      if (v.bed && !CODES_LIT.includes(String(v.bed).toUpperCase())) raisons.push('code lit inconnu');
      if (v.notes) raisons.push('note');
      if (prolongation) raisons.push('prolongation');
    }
    h += `<tr id="fm-ch-${esc(num)}" class="${debut ? 'fm-debut' : ''}${raisons.length ? ' is-averifier' : ''}" style="background:#${DOUX[String(v.code).toUpperCase()] || DOUX['']}"${raisons.length ? ` title="À vérifier : ${esc(raisons.join(', '))}"` : ''}>${cases}</tr>`;
  }
  $('fm-sheet').innerHTML = h + '</tbody>';
}

// Fiches prêtes, sous la zone de dépôt : celles du jour et des jours suivants
function renderPretes(main, pretes) {
  const ul = main.querySelector('#fm-pretes'); if (!ul) return;
  const auj = cleJour(new Date());
  const cles = Object.keys(pretes).filter((k) => k >= auj).sort();
  ul.hidden = !cles.length;
  // DA Shifts (2026-12-18) : une pastille de colonne « Fiches prêtes » avec le nombre, puis une carte par fiche
  ul.innerHTML = `<li class="fm-col-tete"><span>Fiches prêtes</span><span class="fm-col-nb">${cles.length}</span></li>` + cles.map((k) => `
    <li class="fm-carte ${state.vue === k ? 'is-vue' : ''}">
      <div class="fm-carte__haut"><span class="fm-badge-ok">Prête</span></div>
      <button type="button" class="fm-prete" data-fm-fiche="${k}">Fiche ménage</button>
      <span class="fm-prete__date">${esc(dateDeCle(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <button type="button" class="fm-prete__print" data-fm-imprimer="${k}" title="Imprimer cette fiche">Imprimer</button>
    </li>`).join('');
}

// Envoie la fiche validée dans la base partagée (et retire les fiches des jours passés)
function publier() {
  if (!state.lignes || !state.date) return;
  const auj = cleJour(new Date());
  const toutes = fichesLocales();
  const nouv = {};
  for (const k of Object.keys(toutes)) nouv[k] = k < auj ? null : toutes[k];
  nouv[cleJour(state.date)] = { valideLe: new Date().toISOString(), cnt: state.cnt, lignes: state.lignes.map(({ v, debut, auj: a }) => ({ v, debut, auj: a })) };
  sauverCloud('fiches', nouv);
}

function valider(main) {
  render(main);   // reprend les dernières modifications faites à la main dans le tableau
  if (!state.lignes) return;
  publier();
  state.valide = true; sauver(); render(main);
}

/** Événements (une seule fois, sur <main>). */
export function bindFicheMenage(main) {
  main.addEventListener('change', (e) => {
    if (e.target.id !== 'fm-file') return;
    addFiles(main, [...e.target.files]); e.target.value = '';
  });
  main.addEventListener('keydown', (e) => {
    if (e.target.id === 'fm-drop' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); main.querySelector('#fm-file').click(); }
  });
  ['dragenter', 'dragover'].forEach((t) => main.addEventListener(t, (e) => {
    const z = e.target.closest?.('#fm-drop, .fm-barre'); if (!z) return; e.preventDefault(); z.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach((t) => main.addEventListener(t, (e) => {
    const z = e.target.closest?.('#fm-drop, .fm-barre'); if (!z) return; e.preventDefault(); z.classList.remove('is-over');
    if (t === 'drop') addFiles(main, [...e.dataTransfer.files]);
  }));
  // modification d'une case : enregistrée tout de suite ; TODAY modifié → couleur de la ligne mise à jour
  main.addEventListener('input', (e) => {
    const td = e.target.closest?.('.fm-sheet td[contenteditable]'); if (!td) return;
    state.edits[`${td.dataset.ch}|${td.dataset.col}`] = td.textContent.trim();
    if (state.valide) { state.valide = false; const b = main.querySelector('#fm-valider'); b.classList.remove('is-on'); const p = main.querySelector('#fm-print'); p.disabled = true; p.title = 'Valide d\'abord la fiche (coche verte)'; }
    sauver();
    td.classList.add('is-modif');
    if (td.dataset.col === 'code') td.parentElement.style.background = '#' + (DOUX[td.textContent.trim().toUpperCase()] || DOUX['']);
    const a = main.querySelector('#fm-annuler'); if (a) a.hidden = false;
  });
  main.addEventListener('keydown', (e) => {
    const td = e.target.closest?.('.fm-sheet td[contenteditable]');
    if (td && e.key === 'Enter') { e.preventDefault(); td.blur(); }
    if (td && e.key === 'Escape') td.blur();
  });
  main.addEventListener('paste', (e) => {
    const td = e.target.closest?.('.fm-sheet td[contenteditable]'); if (!td) return;
    e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' '));
  });
  main.addEventListener('click', (e) => {
    const voir = e.target.closest('[data-fm-voir]');
    if (voir) {
      const tr = main.querySelector(`#fm-ch-${CSS.escape(voir.dataset.fmVoir)}`);
      // la ligne reste encadrée tant qu'on ne clique pas ailleurs
      main.querySelectorAll('.fm-sheet tr.is-selection').forEach((x) => x.classList.remove('is-selection'));
      if (tr) { tr.classList.add('is-selection'); tr.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
    const sel = main.querySelector('.fm-sheet tr.is-selection');
    if (sel && !sel.contains(e.target)) sel.classList.remove('is-selection');
    if (e.target.closest('#fm-annuler')) { state.edits = {}; state.valide = false; sauver(); render(main); return; }
    const x = e.target.closest('[data-fm-retirer]');
    if (x) { state.files.splice(Number(x.dataset.fmRetirer), 1); state.valide = false; sauver(); render(main); return; }
    if (e.target.closest('#fm-valider')) { valider(main); return; }
    const imp = e.target.closest('[data-fm-imprimer]');
    if (imp) { state.vue = imp.dataset.fmImprimer; render(main); heureImpression(); window.print(); return; }
    const fi = e.target.closest('[data-fm-fiche]');
    if (fi) { state.vue = state.vue === fi.dataset.fmFiche ? null : fi.dataset.fmFiche; render(main); if (state.vue) main.querySelector('#fm-result').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (e.target.closest('#fm-retour-btn')) { state.vue = null; render(main); return; }
    const pr = e.target.closest('#fm-print');
    if (pr && !pr.disabled) { heureImpression(); window.print(); }
  });
}

// Impression (bouton ou Cmd+P) : l'heure de l'impression en haut à droite de la feuille
function heureImpression() {
  const el = document.getElementById('fm-imprime'); if (!el) return;
  const d = new Date();
  el.textContent = `Imprimée le ${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}
addEventListener('beforeprint', heureImpression);
