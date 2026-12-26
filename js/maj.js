// Mise à jour automatique des postes : à chaque publication (scripts/publier.sh), le site en ligne reçoit un numéro de
// version (balise <meta name="reception-version"> dans index.html + fichier version.json). Toutes les 5 minutes et quand on
// revient sur l'onglet, la page compare son numéro à celui du site en ligne :
//  - onglet en arrière-plan et rien en cours → la page se recharge toute seule ;
//  - sinon → un bandeau « Nouvelle version disponible » avec un bouton « Mettre à jour ».
// En local (python3 scripts/serve.py), pas de numéro : rien ne se passe.
const INTERVALLE = 5 * 60 * 1000;

const versionPage = () => document.querySelector('meta[name="reception-version"]')?.content || '';

// travail en cours qu'un rechargement ferait perdre
function travailEnCours() {
  if (document.querySelector('dialog[open]')) return true;   // fiche d'une info des Shifts ouverte
  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
  if (document.querySelector('#fm-result:not([hidden])')) return true;   // fiche ménage générée (et peut-être modifiée)
  return false;
}

function bandeau() {
  if (document.querySelector('.maj-bandeau')) return;
  const b = document.createElement('div');
  b.className = 'maj-bandeau';
  b.setAttribute('role', 'status');
  b.innerHTML = '<span>Une nouvelle version de Réception+ est disponible.</span><button type="button">Mettre à jour</button>';
  b.querySelector('button').addEventListener('click', () => location.reload());
  document.body.append(b);
}

async function verifier() {
  const actuelle = versionPage();
  if (!actuelle) return;
  let enLigne;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    enLigne = (await r.json()).v;
  } catch { return; }   // hors ligne : on réessaiera
  if (!enLigne || enLigne === actuelle) return;
  if (document.hidden && !travailEnCours()) location.reload();
  else bandeau();
}

export function surveillerMisesAJour() {
  if (!versionPage()) return;
  setInterval(verifier, INTERVALLE);
  document.addEventListener('visibilitychange', verifier);
  addEventListener('focus', verifier);
  verifier();
}
