// Page Remboursement (#/remboursement, 2026-12-27) : menu Catégories, groupe Chambres ; aperçu en lecture seule de la feuille
// Google des remboursements, au style du site, et un bouton pour l'ouvrir et la modifier dans Google Sheets.
// L'aperçu est demandé à Google à chaque ouverture, puis toutes les 60 s : rien n'est écrit dans le site (public), la base ou le navigateur.
// Colonnes demandées : toutes sauf IBAN, BIC et Banque (G, H, I), qui ne doivent pas s'afficher ici.
// Appel par balise <script> (format Google Visualization) : Google utilise le compte connecté dans le navigateur et ses droits.
import { esc } from './util.js?v=20270102185308';

const FEUILLE = 'https://docs.google.com/spreadsheets/d/1zHEBaNiNueSXerWzfY7A-ojIaQwZ69BLJPl56L4Via4';
const COLONNES = 'select A,B,C,D,E,F,J,K';

export function renderRemboursementPage() {
  return `
  <div class="view shifts remboursement">
    <header class="rb-tete"><h1>Remboursement</h1>
      <a class="nd-btn nd-btn--noir" href="${FEUILLE}/edit?gid=0#gid=0" target="_blank" rel="noopener">Ouvrir le tableau pour le modifier</a></header>
    <div data-rb-apercu aria-live="polite"><p class="nd-col__vide">Chargement du tableau…</p></div>
  </div>`;
}

function tableHTML(t) {
  const texte = (c) => String(c?.f ?? c?.v ?? '').trim();
  const lignes = t.rows.map((r) => t.cols.map((_, i) => texte(r.c[i]))).filter((l) => l.some(Boolean));
  if (!lignes.length) return '<p class="nd-col__vide">Aucun remboursement dans le tableau</p>';
  const titres = t.cols.map((c) => c.label.trim());
  const cellule = (v, i) => `<td${titres[i] === 'Montant' ? ' class="rb-montant"' : ''}>${titres[i] === 'Statut' && v ? `<span class="ckn-pille">${esc(v)}</span>` : esc(v)}</td>`;
  return `<div class="rb-carte"><table class="rb-table"><thead><tr>${titres.map((x) => `<th scope="col"${x === 'Montant' ? ' class="rb-montant"' : ''}>${esc(x)}</th>`).join('')}</tr></thead>
    <tbody>${lignes.map((l) => `<tr>${l.map(cellule).join('')}</tr>`).join('')}</tbody></table></div>`;
}

let n = 0;
function demander() {
  return new Promise((ok, ko) => {
    const nom = `rbRecu${++n}`, s = document.createElement('script');
    const fin = (f, v) => { clearTimeout(delai); s.remove(); window[nom] = () => {}; f(v); };
    const delai = setTimeout(() => fin(ko), 12000);
    window[nom] = (r) => (r?.table ? fin(ok, r.table) : fin(ko));
    s.onerror = () => fin(ko);
    s.onload = () => setTimeout(() => fin(ko), 0);   // page de connexion au lieu des données : la fonction n'a pas été appelée
    s.src = `${FEUILLE}/gviz/tq?gid=0&headers=1&tqx=responseHandler:${nom}&tq=${encodeURIComponent(COLONNES)}`;
    document.head.append(s);
  });
}

let minuteur = null;
export async function apresRemboursement(main) {
  clearTimeout(minuteur);
  const z = main.querySelector('[data-rb-apercu]'); if (!z) return;
  try {
    const t = await demander();
    if (z.isConnected) z.innerHTML = tableHTML(t);
  } catch {
    if (z.isConnected && !z.querySelector('table')) z.innerHTML = '<p class="nd-col__vide">Aperçu indisponible : ce navigateur doit être connecté à un compte Google qui a accès au tableau.</p>';
  }
  if (z.isConnected) minuteur = setTimeout(() => apresRemboursement(main), 60000);
}
