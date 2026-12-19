// Page « Fiche accueil chambre » (2026-12-17) : réponse aux deux infos d'Anaïs D. dans les Shifts (15/12)
//  - « Fiche accueil chambre » : les infos importantes de l'hôtel (wifi, horaires restaurant, bar, réception, petit-déjeuner…)
//  - « QR code chambre » : un QR code qui ouvre une conversation WhatsApp avec le portable de la réception
// Une fiche A5 par chambre (le numéro de chambre est écrit sur la fiche et pré-rempli dans le message WhatsApp),
// imprimée deux par deux sur une feuille A4 paysage, à couper au milieu.
// Données : data/accueil.json (wifi, numéro WhatsApp, horaires réception) + horaires vérifiés de content.json → infos.
// Plus de champs à remplir sur la page (2026-12-17) : tout vient de data/accueil.json. La page sert à choisir les chambres et imprimer.
import { esc } from './util.js?v=20261219125555';

let base = null;            // data/accueil.json
let horaires = [];          // content.json → infos.horaires
let etages = [];            // [{ nom, chambres: [numéros] }] (data/hotel.json)
let chambres = [];          // tous les numéros, dans l'ordre
let selection = null;       // Set des chambres à imprimer (toutes au départ)
let version = 1;            // 1 = « Tableau filé » (V1), 2 = « Lettre d'accueil » (V2, 2026-12-18)

// Textes de la fiche : recto en français, verso en anglais (2026-12-17).
// Lignes des horaires : libellé, précision en gris (même style), clé de l'heure dans content.json → infos.horaires (null = réception)
const TEXTES = {
  fr: {
    titre: 'Bienvenue', chambre: 'Chambre', wifi: 'Wifi', reseau: 'Réseau', mdp: 'Mot de passe', horaires: 'Horaires',
    lignes: [['Petit-déjeuner', '', 'Petit-déjeuner'], ['Dîner au restaurant', '', 'Restaurant'], ['Bar', '', 'Bar'],
      ['Spa', 'sur réservation', 'Spa'], ['Réception', '', null], ['Départ', '', 'Check-out']],
    question: 'La réception dans votre poche', contact: 'Plus besoin de vous déplacer : scannez le code et écrivez-nous sur WhatsApp sans quitter votre chambre.', reception: 'Réception', tel: (t) => t, wa: (ch) => `Room ${ch} : `,
  },
  en: {
    titre: 'Welcome', chambre: 'Room', wifi: 'Wi-Fi', reseau: 'Network', mdp: 'Password', horaires: 'Opening hours',
    lignes: [['Breakfast', '', 'Petit-déjeuner'], ['Dinner at the restaurant', '', 'Restaurant'], ['Bar', '', 'Bar'],
      ['Spa', 'booking only', 'Spa'], ['Front desk', '', null], ['Check-out', '', 'Check-out']],
    question: 'Front desk in your pocket', contact: 'No need to come down: scan the code and message us on WhatsApp without leaving your room.', reception: 'Front desk', tel: (t) => '+33 ' + t.replace(/^0/, ''), wa: (ch) => `Room ${ch} : `,
  },
};
// Heures françaises → anglaises : 7h → 7 am, 17h30 → 5:30 pm, minuit → midnight, 24h/24 → 24/7
const heureEN = (t) => t.replace(/24\s*h?\s*\/\s*24/gi, '24/7').replace(/minuit/gi, 'midnight')
  .replace(/(\d{1,2})h(\d{2})?/g, (_, h, m) => { h = +h % 24; const s = h < 12 ? 'am' : 'pm', h12 = h % 12 || 12; return `${h12}${m ? ':' + m : ''} ${s}`; });
const val = (k) => (base?.[k] ?? '').trim();
localStorage.removeItem('reception-plus.accueil');   // anciens champs saisis sur le poste (avant le 2026-12-17)

// Numéro français → format international pour wa.me (06 12 34 56 78 → 33612345678)
function numeroWa(n) {
  let d = n.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '33' + d.slice(1);
  return d.length >= 10 ? d : '';
}
const lienWa = (ch, l) => {
  const n = numeroWa(val('whatsapp'));
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(TEXTES[l].wa(ch))}` : '';
};

// Pictogramme WhatsApp (Simple Icons, CC0), posé au centre du QR code sur un rond blanc
const PICTO_WA = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.050 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

// QR code en SVG (librairie vendor/qrcode, MIT), un seul tracé, net à toutes les tailles.
// Correction d'erreur H (30 %) : le pictogramme WhatsApp du centre (≈ 6 % de la surface) ne gêne pas la lecture
export function qrSVG(texte) {
  if (!texte || !window.qrcode) return '';
  const q = window.qrcode(0, 'H'); q.addData(texte); q.make();
  const n = q.getModuleCount(), r = n * 0.14, c = n / 2, k = (r * 1.5) / 24; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x) && Math.hypot(x + .5 - c, y + .5 - c) > r + .6) d += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"><path d="${d}" fill="#1E1E1C" shape-rendering="crispEdges"/>`
    + `<circle cx="${c}" cy="${c}" r="${r}" fill="#fff"/><path d="${PICTO_WA}" fill="#1E1E1C" transform="translate(${c - 12 * k} ${c - 12 * k}) scale(${k})"/></svg>`;
}

const trou = (fr) => `<span class="fa-trou">${esc(fr)}</span>`;   // champ pas encore donné : jaune à l'écran, souligné à l'impression

// Une ligne : libellé (+ précision en gris, même style) à gauche, valeur à droite — même forme pour le wifi et les horaires
const ligne = (lib, prec, valeur) =>
  `<div class="fa-ligne"><span>${esc(lib)}${prec ? ` · <strong>${esc(prec)}</strong>` : ''}</span><span>${valeur}</span></div>`;
const bloc = (titre, lignes) => `<section class="fa-section"><h2 class="fa-label">${esc(titre)}</h2><div class="fa-lignes">${lignes}</div></section>`;

// Fiche minimaliste, variante 3 « Tableau filé » retenue le 2026-12-17 (propositions-fiche-accueil.html) : 3 styles de texte seulement (titre Gilda Display, texte et étiquette Nunito Sans),
// espacements tous multiples de 4 mm (variable --fa-u). l = 'fr' (recto) ou 'en' (verso)
function ficheV1(ch, l) {
  const T = TEXTES[l], heure = (t) => esc(l === 'en' ? heureEN(t) : t);
  const h = (cle) => heure(horaires.find((x) => x.label === cle)?.prix || '');
  const v = (k, conv) => (val(k) ? (conv ? heure(val(k)) : esc(val(k))) : trou('à compléter'));
  const wa = lienWa(ch, l);
  return `
  <article class="fa-fiche" lang="${l}">
    <header class="fa-tete">
      <div class="fa-tete__g"><img class="fa-logo" src="img/logo-turan.png" alt="Hôtel Turan"><p class="fa-titre">${T.titre}</p></div>
      <div class="fa-tete__d"><p class="fa-label">${T.chambre}</p><p class="fa-titre">${esc(ch)}</p></div>
    </header>
    ${bloc(T.wifi, ligne(T.reseau, '', v('wifi_reseau')) + ligne(T.mdp, '', v('wifi_mot_de_passe')))}
    ${bloc(T.horaires, T.lignes.map(([lib, prec, cle]) => ligne(lib, prec, cle ? h(cle) : v('reception', true))).join(''))}
    <footer class="fa-contact">
      <div class="fa-contact__txt"><p class="fa-label">${T.question}</p><p class="fa-texte">${T.contact}</p></div>
      <div class="fa-qr">${wa ? qrSVG(wa) : trou('QR : numéro à compléter')}</div>
    </footer>
  </article>`;
}

// V2 « Lettre d'accueil » (2026-12-18), validée sur propositions-fiche-accueil.html : lettre en prose, signature,
// QR WhatsApp puis ligne Wi-Fi sous deux filets. Heures et Wi-Fi tirés des mêmes données que la V1.
const LETTRE = {
  fr: {
    chambre: 'Chambre', titre: 'Bienvenue', signe: 'L’équipe du Turan',
    plage: (a, b) => `de&nbsp;${a}&nbsp;à&nbsp;${b}`, avant: (h) => `avant&nbsp;${h}`,
    corps: (p, avant) => [
      'Nous sommes heureux de vous accueillir.',
      `Votre journée commence par le <b>petit-déjeuner</b>, servi ${p('Petit-déjeuner')}.`,
      `De retour des pistes, rejoignez-nous au <b>bar</b> pour prendre un verre, ${p('Bar')}, ou réservez une séance au <b>spa</b> pour vous détendre, ${p('Spa')}.`,
      `Le soir, <b>la Table du Turan</b> vous attend pour dîner, ${p('Restaurant')}.`,
      'Au besoin, notre équipe reste à votre disposition jour et nuit, à la <b>réception</b> comme sur WhatsApp.',
      `Le matin de votre <b>départ</b>, nous vous remercions de libérer votre chambre ${avant}.`,
      'Nous vous souhaitons un excellent séjour parmi nous.',
    ],
    qrTitre: 'La réception dans votre poche', qrTexte: 'Scannez le QR code&nbsp;: où que vous soyez, nous restons joignables à tout moment.',
    wifi: 'Wi-Fi', reseau: 'Réseau', mdp: 'Mot de passe',
  },
  en: {
    chambre: 'Room', titre: 'Welcome', signe: 'The Turan team',
    plage: (a, b) => `from&nbsp;${a}&nbsp;to&nbsp;${b}`, avant: (h) => `by&nbsp;${h}`,
    corps: (p, avant) => [
      'We are delighted to welcome you.',
      `Your day begins with <b>breakfast</b>, served ${p('Petit-déjeuner')}.`,
      `Back from the slopes, join us at the <b>bar</b> for a drink, ${p('Bar')}, or book a <b>spa</b> session to unwind, ${p('Spa')}.`,
      `In the evening, <b>la Table du Turan</b> awaits you for dinner, ${p('Restaurant')}.`,
      'Should you need anything, our team is at your service day and night, at the <b>front desk</b> or on WhatsApp.',
      `On the morning of your <b>departure</b>, we kindly ask you to vacate your room ${avant}.`,
      'We wish you a wonderful stay with us.',
    ],
    qrTitre: 'Front desk in your pocket', qrTexte: 'Scan the QR code: wherever you are, we are always within reach.',
    wifi: 'Wi-Fi', reseau: 'Network', mdp: 'Password',
  },
};
function lettre(ch, l) {
  const T = LETTRE[l], nb = (t) => esc(l === 'en' ? heureEN(t) : t).replace(/ /g, '&nbsp;');
  const brut = (cle) => horaires.find((x) => x.label === cle)?.prix || '';
  // Horaires en gras (2026-12-19, demandé) : petit-déjeuner, bar, spa, dîner et heure de départ
  const p = (cle) => { const [a, b] = brut(cle).split(/\s*[–-]\s*/); return `<b>${b ? T.plage(nb(a), nb(b)) : nb(brut(cle))}</b>`; };
  const v = (k) => (val(k) ? esc(val(k)) : trou('à compléter'));
  const wa = lienWa(ch, l);
  return `
  <article class="fa-fiche fa2" lang="${l}">
    <header class="fa2-tete"><img class="fa2-logo" src="img/logo-turan.png" alt="Hôtel Turan"><p class="fa2-ch"><span class="fa2-petit">${T.chambre}</span><strong>${esc(ch)}</strong></p></header>
    <p class="fa2-titre">${T.titre}</p>
    <div class="fa2-lettre">${T.corps(p, `<b>${T.avant(nb(brut('Check-out')))}</b>`).map((t) => `<p>${t}</p>`).join('')}</div>
    <p class="fa2-signe">${T.signe}</p>
    <div class="fa2-bas">
      <div class="fa2-qrbloc"><div class="fa2-qr">${wa ? qrSVG(wa) : trou('QR : numéro à compléter')}</div><div><p class="fa2-qrtitre">${T.qrTitre}</p><p class="fa2-qrtexte">${T.qrTexte}</p></div></div>
      <p class="fa2-wifi"><span class="fa2-petit">${T.wifi}</span>${T.reseau} <i>${v('wifi_reseau')}</i><span class="fa2-pt">·</span>${T.mdp} <i class="fa2-mdp">${v('wifi_mot_de_passe')}</i></p>
    </div>
  </article>`;
}

// Planches A4 paysage, deux fiches par feuille, en recto verso : feuille 1 = rectos français (chambres A | B),
// feuille 2 = versos anglais dans le même ordre (A | B), chaque fiche tournée de 180° (tête-bêche) : réglé par essais sur l'imprimante
// de la réception le 2026-12-17 (B | A tombait croisé, A | B à l'endroit tombait tête en bas)
const vide = '<article class="fa-fiche fa-fiche--vide"></article>';
const planche = (fiches, legende, verso) => `<div class="fa-planche${verso ? ' fa-planche--verso' : ''}" data-legende="${legende}">${fiches.join('')}<i class="fa-coupe fa-coupe--h"></i><i class="fa-coupe fa-coupe--b"></i></div>`;
function planches() {
  const liste = chambres.filter((c) => selection.has(c));
  const fiche = version === 2 ? lettre : ficheV1;
  let html = '';
  for (let i = 0; i < liste.length; i += 2) {
    const [a, b] = liste.slice(i, i + 2), noms = b ? `chambres ${a} et ${b}` : `chambre ${a}`;
    html += planche([fiche(a, 'fr'), b ? fiche(b, 'fr') : vide], `Recto (français) · ${noms}`);
    html += planche([fiche(a, 'en'), b ? fiche(b, 'en') : vide], `Verso (anglais, tête en bas exprès) · ${noms}`, true);
  }
  return html || '<p class="fa-aide">Aucune chambre sélectionnée.</p>';
}

// Choix des chambres : une pastille par chambre, rangées par étage, plus « Toutes » et « Aucune »
function choixHTML() {
  const n = selection.size;
  return `
    <section class="fa-choix">
      <div class="fa-choix__haut">
        <p class="fa-choix__compte">${n ? `${n} chambre${n > 1 ? 's' : ''} · ${Math.ceil(n / 2)} feuille${n > 2 ? 's' : ''} A4 recto verso` : 'Aucune chambre'}</p>
        <button type="button" class="sh-chip ${n === chambres.length ? 'is-on' : ''}" data-fa-toutes>Toutes</button>
        <button type="button" class="sh-chip" data-fa-aucune>Aucune</button>
        <button type="button" class="fa-imprimer" data-fa-imprimer ${n ? '' : 'disabled'}>Imprimer</button>
      </div>
      ${etages.map((e) => `<div class="fa-choix__etage"><span class="fa-choix__nom">${esc(e.nom)}</span>${e.chambres.map((c) =>
        `<button type="button" class="sh-chip ${selection.has(c) ? 'is-on' : ''}" data-fa-ch="${esc(c)}" aria-pressed="${selection.has(c)}">${esc(c)}</button>`).join('')}</div>`).join('')}
      <p class="fa-aide">Impression : taille réelle · recto verso.</p>
    </section>`;
}

export function renderAccueilPage(v = 1) {
  version = v;
  return `
  <div class="view accueil">
    <header class="pagehead pagehead--tight"><h1>Fiche accueil chambre (V${v})</h1></header>
    <div data-fa-choix></div>
    <div class="fa-apercu" data-fa-apercu><p class="fa-aide">Chargement…</p></div>
  </div>`;
}

function dessiner(main) {
  main.querySelector('[data-fa-choix]').innerHTML = choixHTML();
  main.querySelector('[data-fa-apercu]').innerHTML = planches();
}

// Polices des cartes Turan (Gilda Display, Nunito Sans) et librairie QR : chargées une fois, à l'ouverture de la page
function ressources() {
  if (!document.getElementById('fa-polices')) document.head.insertAdjacentHTML('beforeend',
    '<link id="fa-polices" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gilda+Display&family=Nunito+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap">');
  if (window.qrcode) return Promise.resolve();
  return new Promise((ok) => { const s = document.createElement('script'); s.src = 'vendor/qrcode/qrcode.js'; s.onload = ok; s.onerror = ok; document.head.append(s); });
}

/** Après l'affichage de la page : charge les données puis dessine les fiches. */
export async function apresAccueil(main, state) {
  horaires = state.content?.infos?.horaires || [];
  etages = (state.hotel?.niveaux || []).map((n) => ({ nom: n.nom, chambres: (n.chambres || []).map((c) => c.n).sort() }))
    .filter((e) => e.chambres.length).sort((a, b) => a.chambres[0].localeCompare(b.chambres[0]));
  chambres = etages.flatMap((e) => e.chambres);
  if (!selection) selection = new Set(chambres);
  const [b] = await Promise.all([
    base ? base : fetch('data/accueil.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({})),
    ressources(),
  ]);
  base = b;
  if (main.querySelector('.accueil')) dessiner(main);
}

/** Choix des chambres et impression (une seule fois, sur <main>). */
export function bindAccueil(main) {
  main.addEventListener('click', (e) => {
    if (!main.querySelector('.accueil')) return;
    const ch = e.target.closest('[data-fa-ch]');
    if (ch) { const c = ch.dataset.faCh; selection.has(c) ? selection.delete(c) : selection.add(c); }
    else if (e.target.closest('[data-fa-toutes]')) selection = new Set(chambres);
    else if (e.target.closest('[data-fa-aucune]')) selection = new Set();
    else if (e.target.closest('[data-fa-imprimer]')) { document.fonts.ready.then(() => window.print()); return; }
    else return;
    dessiner(main);
  });
}
