// Page Fiche ménage (#/fiche-menage, rubrique Ménage) : on dépose les exports Thaïs Menage_AAAA-MM-JJ.csv
// de J+1 à J+3 (la fiche se prépare la veille : c'est celle du lendemain, J+1, + les 2 jours suivants), on voit la fiche colorée et on l'imprime (plus de fichier Excel depuis
// le 3 déc. 2026 : la feuille de style d'impression ne garde que la date, le tableau, les parties communes et la légende).
// Tout se passe dans le navigateur : les fichiers (avec les noms des clients) ne partent nulle part.
// La conversion vient de js/fiche-menage-logic.js (sa partie Excel, buildXlsx, n'est plus utilisée) ; ici, l'interface,
// reprise de fiche-menage-reference.html et mise au style du site.
import { esc } from './util.js?v=20261205123035';
import { decodeBytes, parseCSV, buildFiche, roomKey, fmtArrivee, LEGENDE, COMMUNS } from './fiche-menage-logic.js?v=20261205123035';

const state = { files: [], edits: {}, editsJour: '' };   // files : { name, date, rows, genere } — gardé tant que l'onglet est ouvert
// Modifications à la main dans le tableau (clic sur une case) : edits[« chambre|colonne »] = texte, pour la fiche du jour editsJour.
// Elles sont réappliquées si la fiche est redessinée (fichier ajouté ou retiré) et oubliées si la date de la fiche change.
const COLONNES = ['level', 'room', 'code', 'arrivee', 'pax', 'bed', 'etat', 'notes'];
// Sauvegarde sur ce poste (localStorage, jamais envoyée ailleurs) : les fichiers déposés et les corrections restent si l'onglet
// se ferme ou se recharge ; effacée le lendemain.
const CLE = 'reception-plus.fiche-menage';
const aujourdhui = () => new Date().toDateString();
function sauver() {
  try {
    if (!state.files.length) { localStorage.removeItem(CLE); return; }
    localStorage.setItem(CLE, JSON.stringify({ jour: aujourdhui(), edits: state.edits, editsJour: state.editsJour,
      files: state.files.map((f) => ({ name: f.name, date: f.date.toISOString(), genere: f.genere ? f.genere.toISOString() : null, rows: f.rows })) }));
  } catch { /* stockage plein ou indisponible : la fiche reste à l'écran */ }
}
(function restaurer() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!v) return;
    if (v.jour !== aujourdhui()) { localStorage.removeItem(CLE); return; }
    state.files = v.files.map((f) => ({ name: f.name, date: new Date(f.date), genere: f.genere ? new Date(f.genere) : null, rows: f.rows }));
    state.edits = v.edits || {}; state.editsJour = v.editsJour || '';
  } catch { /* rien à reprendre */ }
})();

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
  if (!memeJour(j.date, demain)) l.push(`La fiche est pour le ${fmtDay(j.date)}, pas pour demain (${fmtDay(demain)}). Vérifie que tu as déposé les exports de J+1 à J+3.`);
  if (j.genere && j.genere < new Date(j.date.getFullYear(), j.date.getMonth(), j.date.getDate() - 1)) l.push(`L'export du ${fmtDay(j.date)} a été généré le ${fmtDay(j.genere)} à ${heureDe(j.genere)} : des réservations ont pu changer depuis. Refais l'export dans Thaïs.`);
  const ref = j.genere || auj;   // exports des jours suivants faits bien avant celui du jour (plus de 24 h)
  for (const f of state.files.slice(1)) if (f.genere && ref - f.genere > 24 * 3600e3) l.push(`L'export du ${fmtDay(f.date)} date du ${fmtDay(f.genere)} à ${heureDe(f.genere)} : les arrivées ont pu changer depuis.`);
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
function legendeHTML() {
  // la case du code prend la même couleur que son libellé ; codes lit et parties communes sur le fond « Libre »
  const ligne = (code, libelle, fond = DOUX['']) => `<tr style="background:#${fond}"><td>${esc(code)}</td><td>${esc(libelle)}</td></tr>`;
  const couleurs = LEGENDE.slice(0, 4).map((l) => ligne(l[0], l[1].replace('Départ / arrivée', 'Départ / Arrivée'), DOUX[l[2]])).join('')
    + ligne('L', 'Libre', DOUX['']) + LEGENDE.filter((l) => l[2] === 'F').map((l) => ligne(l[0], l[1], DOUX[l[2]])).join('');
  const lits = LEGENDE.slice(5).map((l) => ligne(l[0], l[1])).join('');
  const commun = (t) => ligne(String(ETAGE_COMMUNS[t] ?? ''), t);
  const deNiveau = (n) => COMMUNS.filter((t) => ETAGE_COMMUNS[t] === n).map(commun).join('');
  // une seule colonne, au-dessus des codes couleur : niveau 0 puis niveau -1
  // à gauche : codes couleur (TODAY) puis, dessous, codes lit ; à droite : pièces additionnelles
  return `<div class="fm-legende__col"><table>${couleurs}</table><table>${lits}</table></div><table class="fm-communs">${deNiveau(0)}${deNiveau(-1)}</table>`;
}

export function renderFicheMenagePage() {
  return `
  <div class="view fiche-menage">
    <header class="pagehead pagehead--tight"><h1>Fiche ménage</h1>
      <p>Dépose les exports Thaïs.</p></header>
    <section class="fm-bloc fm-bloc--import" aria-label="Exports Thaïs">
      <details class="fm-aide">
        <summary>Comment ça marche ?</summary>
        <div class="fm-aide__corps">
          <ol class="fm-aide__etapes">
            <li><span class="fm-num fm-num--gris">1</span><span><b>On récupère les infos ménage de Thaïs</b>, de J+1 à J+3.</span></li>
            <li><span class="fm-num fm-num--gris">2</span><span><b>Réception+ en fait une fiche claire</b> pour l'équipe ménage.</span></li>
            <li><span class="fm-num fm-num--gris">3</span><span><b>On vérifie la fiche</b> : une erreur de saisie dans Thaïs s'y retrouve.</span></li>
            <li><span class="fm-num fm-num--gris">4</span><span><b>On corrige si besoin, puis on imprime.</b></span></li>
          </ol>
        </div>
      </details>
      <details class="fm-aide" id="fm-aide" open>
        <summary>Comment faire ?</summary>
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
      </details>
      <label class="fm-drop" id="fm-drop" tabindex="0" for="fm-file">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>
        <strong>Glisse les 3 fichiers ici</strong>
        <span>ou clique pour les importer</span>
      </label>
      <input type="file" id="fm-file" accept=".csv,text/csv" multiple hidden>
      <ul class="fm-files" id="fm-files"></ul>
      <p class="fm-msg" id="fm-msg" hidden></p>
    </section>
    <section class="fm-bloc" id="fm-result" hidden aria-label="Aperçu de la fiche">
      <div class="fm-barre">
        <button class="fm-btn fm-btn--icone" id="fm-print" type="button" aria-label="Imprimer la fiche" title="Imprimer la fiche"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7z"/></svg></button>
      </div>
      <div class="fm-pills" id="fm-pills"></div>
      <p class="fm-edition">Clique sur une case pour la modifier avant d'imprimer.<button type="button" class="sh-lien fm-annuler" id="fm-annuler" hidden>Annuler mes modifications</button></p>
      <ul class="fm-alertes" id="fm-alertes"></ul>
      <ul class="fm-averifier" id="fm-averifier" aria-label="À vérifier"></ul>
      <div class="fm-feuille">
        <h2 class="fm-date" id="fm-date"></h2>
        <p class="fm-imprime" id="fm-imprime" aria-hidden="true"></p>
        <div class="fm-scroll"><table class="fm-sheet" id="fm-sheet"></table></div>
      </div>
    </section>
    <section class="fm-bloc fm-bloc--legende" aria-labelledby="fm-t-leg">
      <h2 class="fm-titre" id="fm-t-leg">Légende de la fiche</h2>
      <div class="fm-legende">${legendeHTML()}</div>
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
  sauver();
  const m = main.querySelector('#fm-msg'); m.textContent = errs.join(' '); m.hidden = !errs.length;
  render(main);
}

function render(main) {
  const $ = (id) => main.querySelector('#' + id);
  if (!$('fm-files')) return;
  $('fm-files').innerHTML = state.files.map((f, i) => `
    <li class="${i === 0 ? 'is-jour' : ''}"><b>${esc(fmtDay(f.date))}</b><em>${i === 0 ? 'jour de la fiche' : 'arrivées à venir'}${f.genere ? ` · généré ${esc(quand(f.genere))}` : ''}</em>
      <button type="button" data-fm-retirer="${i}" aria-label="Retirer ${esc(f.name)}" title="Retirer">×</button></li>`).join('');
  // l'aide est ouverte tant qu'aucun fichier n'est déposé, puis repliée (on peut la rouvrir)
  if ($('fm-aide').dataset.nb !== String(state.files.length)) { $('fm-aide').open = !state.files.length; $('fm-aide').dataset.nb = state.files.length; }
  if (!state.files.length) { $('fm-result').hidden = true; return; }
  const fiche = buildFiche(state.files.map((f) => ({ date: f.date, rows: f.rows })));
  $('fm-result').hidden = false;
  $('fm-alertes').innerHTML = alertes().map((t) => `<li>${esc(t)}</li>`).join('');
  // compteurs
  const cnt = { A: 0, 'D/A': 0, D: 0, R: 0, F: 0, '': 0 }; fiche.rows.forEach((r) => { cnt[r.code] = (cnt[r.code] || 0) + 1; });
  const lab = [['A', 'Arrivées'], ['D/A', 'Départ + Arrivée'], ['D', 'Départs'], ['R', 'Recouches'], ['F', 'Fermées'], ['', 'Libres']];
  $('fm-pills').innerHTML = lab.filter((l) => cnt[l[0]]).map((l) => `<span class="fm-pill" style="--c:#${DOUX[l[0]]}"><b>${cnt[l[0]]}</b>${l[1]}</span>`).join('');
  // tableau
  // la date de la fiche est au-dessus du tableau, en toutes lettres
  $('fm-date').textContent = fiche.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  // STATUS (état de la chambre : PROPRE, EN VÉRIF, SALE) puis INFOS (notes) en dernier ; colonnes de même largeur sauf INFOS
  let h = '<thead><tr><th>LEVEL</th><th>ROOM</th><th>TODAY</th><th>ARRIVEE</th><th>PAX</th><th>BED</th><th>STATUS</th><th>INFOS</th></tr></thead><tbody>';
  // modifications à la main : gardées pour la même date de fiche
  const jourFiche = fiche.date.toDateString();
  if (state.editsJour !== jourFiche) { state.edits = {}; state.editsJour = jourFiche; }
  $('fm-annuler').hidden = !Object.keys(state.edits).length;
  // un petit espace entre les étages (LEVEL 1, LEVEL 2, LEVEL 3…), de la même taille que les autres espaces de la page
  let etage = null;
  const aVerifier = [];
  for (const r of fiche.rows) {
    const debut = etage !== null && r.level !== etage;
    if (debut) h += '<tr class="fm-espace" aria-hidden="true"><td colspan="8"></td></tr>';
    etage = r.level;
    const num = roomKey(r.room);
    const v = { level: r.level, room: num, code: r.code, arrivee: r.arriveeDate ? fmtArrivee(r.arriveeDate) : r.arrivee, pax: r.pax, bed: r.bed, etat: r.etat, notes: r.notes };
    for (const c of COLONNES) if (`${num}|${c}` in state.edits) v[c] = state.edits[`${num}|${c}`];
    const classe = { room: 'room', arrivee: `arr${r.arriveeDate && memeJour(r.arriveeDate, fiche.date) ? ' is-auj' : ''}`, etat: 'etat', notes: 'infos' };
    const cases = COLONNES.map((c) => `<td class="${classe[c] || ''}${`${num}|${c}` in state.edits ? ' is-modif' : ''}" contenteditable="true" spellcheck="false" data-ch="${esc(num)}" data-col="${c}">${esc(v[c] ?? '')}</td>`).join('');
    // à vérifier (écran seulement) : code lit inconnu, note dans INFOS, prolongation repérée automatiquement
    const raisons = [];
    if (v.bed && !CODES_LIT.includes(String(v.bed).toUpperCase())) raisons.push('code lit inconnu');
    if (v.notes) raisons.push('note');
    if (r.prolongation) raisons.push('prolongation');
    if (raisons.length) aVerifier.push({ num, raisons });
    h += `<tr id="fm-ch-${esc(num)}" class="${debut ? 'fm-debut' : ''}${raisons.length ? ' is-averifier' : ''}" style="background:#${DOUX[String(v.code).toUpperCase()] || DOUX['']}"${raisons.length ? ` title="À vérifier : ${esc(raisons.join(', '))}"` : ''}>${cases}</tr>`;
  }
  $('fm-averifier').innerHTML = aVerifier.length
    ? `<li class="fm-averifier__titre">À vérifier</li>` + aVerifier.map((a) => `<li><button type="button" data-fm-voir="${esc(a.num)}"><b>${esc(a.num)}</b>${esc(a.raisons.join(', '))}</button></li>`).join('')
    : '';
  $('fm-sheet').innerHTML = h + '</tbody>';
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
    const z = e.target.closest?.('#fm-drop'); if (!z) return; e.preventDefault(); z.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach((t) => main.addEventListener(t, (e) => {
    const z = e.target.closest?.('#fm-drop'); if (!z) return; e.preventDefault(); z.classList.remove('is-over');
    if (t === 'drop') addFiles(main, [...e.dataTransfer.files]);
  }));
  // modification d'une case : enregistrée tout de suite ; TODAY modifié → couleur de la ligne mise à jour
  main.addEventListener('input', (e) => {
    const td = e.target.closest?.('.fm-sheet td[contenteditable]'); if (!td) return;
    state.edits[`${td.dataset.ch}|${td.dataset.col}`] = td.textContent.trim();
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
    if (e.target.closest('#fm-annuler')) { state.edits = {}; sauver(); render(main); return; }
    const x = e.target.closest('[data-fm-retirer]');
    if (x) { state.files.splice(Number(x.dataset.fmRetirer), 1); sauver(); render(main); return; }
    if (e.target.closest('#fm-print')) { heureImpression(); window.print(); }
  });
}

// Impression (bouton ou Cmd+P) : l'heure de l'impression en haut à droite de la feuille
function heureImpression() {
  const el = document.getElementById('fm-imprime'); if (!el) return;
  const d = new Date();
  el.textContent = `Imprimée le ${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}
addEventListener('beforeprint', heureImpression);
