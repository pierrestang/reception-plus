// Petit calendrier aux couleurs de Réception+ (remplace le sélecteur de date du système, impossible à styliser).
// ouvrirCalendrier(ancre, { valeur: 'AAAA-MM-JJ', min: 'AAAA-MM-JJ', choisir: (iso) => … })
// S'ouvre sous l'élément ancre ; se ferme au choix d'un jour, à Échap ou au clic à côté.

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let ouvert = null;   // { el, fermer }

export function fermerCalendrier() { ouvert?.fermer(); }

export function ouvrirCalendrier(ancre, { valeur = '', min = '', choisir }) {
  fermerCalendrier();
  const auj = iso(new Date());
  const depart = new Date((valeur || auj) + 'T12:00:00');
  let annee = depart.getFullYear();
  let mois = depart.getMonth();

  const el = document.createElement('div');
  el.className = 'cal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Choisir une date');

  function dessiner() {
    const premier = new Date(annee, mois, 1);
    const decalage = (premier.getDay() + 6) % 7;          // lundi en premier
    const nb = new Date(annee, mois + 1, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span></span>');
    for (let j = 1; j <= nb; j++) {
      const d = iso(new Date(annee, mois, j));
      const cls = [d === valeur && 'is-on', d === auj && 'is-auj'].filter(Boolean).join(' ');
      cases.push(`<button type="button" class="cal__jour ${cls}" data-cal-jour="${d}" ${min && d < min ? 'disabled' : ''}>${j}</button>`);
    }
    const avantMin = min && iso(new Date(annee, mois, 0)) < min;   // le mois précédent est entièrement avant le minimum
    el.innerHTML = `
      <div class="cal__tete">
        <button type="button" class="cal__nav" data-cal-mois="-1" aria-label="Mois précédent" ${avantMin ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <span class="cal__titre">${MOIS[mois]} ${annee}</span>
        <button type="button" class="cal__nav" data-cal-mois="1" aria-label="Mois suivant"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <div class="cal__grille">${JOURS.map((j) => `<span class="cal__js">${j}</span>`).join('')}${cases.join('')}</div>
      <div class="cal__pied"><button type="button" class="cal__lien" data-cal-jour="${auj}" ${min && auj < min ? 'disabled' : ''}>Aujourd'hui</button></div>`;
  }
  dessiner();

  // Posé dans la fenêtre ouverte s'il y en a une (sinon il passerait dessous), sous l'ancre
  const hote = ancre.closest('dialog') || document.body;
  hote.appendChild(el);
  const r = ancre.getBoundingClientRect();
  const h = hote.getBoundingClientRect ? (hote === document.body ? { left: 0, top: 0 } : hote.getBoundingClientRect()) : { left: 0, top: 0 };
  const fixe = hote === document.body;
  el.style.position = fixe ? 'fixed' : 'absolute';
  const w = el.offsetWidth;
  const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
  const enDessous = r.bottom + 6 + el.offsetHeight < innerHeight;
  const top = enDessous ? r.bottom + 6 : r.top - 6 - el.offsetHeight;
  el.style.left = `${fixe ? left : left - h.left + hote.scrollLeft}px`;
  el.style.top = `${fixe ? top : top - h.top + hote.scrollTop}px`;

  const clic = (e) => {
    const b = e.target.closest('button');
    if (b && el.contains(b)) {
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.calMois) { mois += Number(b.dataset.calMois); if (mois < 0) { mois = 11; annee--; } if (mois > 11) { mois = 0; annee++; } dessiner(); }
      else if (b.dataset.calJour) { fermer(); choisir(b.dataset.calJour); }
      return;
    }
    if (!el.contains(e.target) && !ancre.contains(e.target)) fermer();
  };
  const touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } };
  function fermer() {
    el.remove();
    document.removeEventListener('click', clic, true);
    document.removeEventListener('keydown', touche, true);
    if (ouvert?.el === el) ouvert = null;
  }
  setTimeout(() => { document.addEventListener('click', clic, true); document.addEventListener('keydown', touche, true); });
  ouvert = { el, fermer };
}

// Même petit widget, pour l'heure seule (Spa) : les heures en grille, puis les minutes.
// ouvrirHoraire(ancre, { valeur: '14:30', debut: 7, fin: 22, choisir: (hhmm) => … })
// Un clic sur une heure la choisit (minutes à 00) sans fermer ; un clic sur des minutes valide et ferme.
export function ouvrirHoraire(ancre, { valeur = '', debut = 7, fin = 22, choisir }) {
  fermerCalendrier();
  let [h, m] = valeur ? valeur.split(':').map(Number) : [null, 0];
  const el = document.createElement('div');
  el.className = 'cal cal--heure';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Choisir un horaire');
  const deux = (n) => String(n).padStart(2, '0');
  function dessiner() {
    const heures = []; for (let i = debut; i <= fin; i++) heures.push(i);
    el.innerHTML = `
      <div class="cal__tete"><span class="cal__titre">${h === null ? 'Horaire' : `${h}h${deux(m)}`}</span></div>
      <div class="cal__heures">${heures.map((i) => `<button type="button" class="cal__jour ${i === h ? 'is-on' : ''}" data-cal-h="${i}">${i}h</button>`).join('')}</div>
      <div class="cal__minutes">${[0, 15, 30, 45].map((k) => `<button type="button" class="cal__min ${h !== null && k === m ? 'is-on' : ''}" data-cal-m="${k}" ${h === null ? 'disabled' : ''}>h${deux(k)}</button>`).join('')}</div>`;
  }
  dessiner();
  const hote = ancre.closest('dialog') || document.body;
  hote.appendChild(el);
  const r = ancre.getBoundingClientRect();
  const fixe = hote === document.body;
  const hr = fixe ? { left: 0, top: 0 } : hote.getBoundingClientRect();
  el.style.position = fixe ? 'fixed' : 'absolute';
  const left = Math.max(8, Math.min(r.right - el.offsetWidth, innerWidth - el.offsetWidth - 8));   // calé sur le bord droit du champ
  const top = r.bottom + 6 + el.offsetHeight < innerHeight ? r.bottom + 6 : r.top - 6 - el.offsetHeight;
  el.style.left = `${fixe ? left : left - hr.left + hote.scrollLeft}px`;
  el.style.top = `${fixe ? top : top - hr.top + hote.scrollTop}px`;
  const clic = (e) => {
    const b = e.target.closest('button');
    if (b && el.contains(b)) {
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.calH) { h = Number(b.dataset.calH); m = 0; choisir(`${deux(h)}:00`); dessiner(); }
      else if (b.dataset.calM && h !== null) { m = Number(b.dataset.calM); fermer(); choisir(`${deux(h)}:${deux(m)}`); }
      return;
    }
    if (!el.contains(e.target) && !ancre.contains(e.target)) fermer();
  };
  const touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } };
  function fermer() {
    el.remove();
    document.removeEventListener('click', clic, true);
    document.removeEventListener('keydown', touche, true);
    if (ouvert?.el === el) ouvert = null;
  }
  setTimeout(() => { document.addEventListener('click', clic, true); document.addEventListener('keydown', touche, true); });
  ouvert = { el, fermer };
}

// Même calendrier pour une période (Lits bébé, 2026-12-19) : un clic sur le jour d'arrivée, puis un clic sur le jour de départ.
// ouvrirPlage(ancre, { debut: 'AAAA-MM-JJ', fin: 'AAAA-MM-JJ', choisir: (debut, fin) => … })
// Le survol montre la période ; un 2e clic avant (ou sur) l'arrivée recommence avec ce jour comme arrivée.
export function ouvrirPlage(ancre, { debut = '', fin = '', choisir }) {
  fermerCalendrier();
  const auj = iso(new Date());
  const d0 = new Date((debut || auj) + 'T12:00:00');
  let annee = d0.getFullYear(), mois = d0.getMonth();
  let a = debut, b = fin, attente = false, survol = '';   // attente : arrivée choisie, départ à choisir
  const el = document.createElement('div');
  el.className = 'cal cal--plage';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Choisir les dates du séjour');
  const court = (j) => { const x = new Date(j + 'T12:00:00'); return `${x.getDate()} ${MOIS[x.getMonth()].slice(0, 4).replace(/\.?$/, '')}${MOIS[x.getMonth()].length > 4 ? '.' : ''}`; };
  function dessiner() {
    const fin2 = attente ? (survol > a ? survol : '') : b;
    const premier = new Date(annee, mois, 1);
    const decalage = (premier.getDay() + 6) % 7;
    const nb = new Date(annee, mois + 1, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span></span>');
    for (let j = 1; j <= nb; j++) {
      const d = iso(new Date(annee, mois, j));
      const dans = fin2 && d > a && d < fin2;
      const cls = [d === a && 'is-on is-debut', d === fin2 && 'is-on is-fin', dans && 'is-dans', fin2 && d === a && 'a-suite', d === auj && 'is-auj'].filter(Boolean).join(' ');
      cases.push(`<button type="button" class="cal__jour ${cls}" data-cal-jour="${d}">${j}</button>`);
    }
    el.innerHTML = `
      <div class="cal__tete">
        <button type="button" class="cal__nav" data-cal-mois="-1" aria-label="Mois précédent"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <span class="cal__titre">${MOIS[mois]} ${annee}</span>
        <button type="button" class="cal__nav" data-cal-mois="1" aria-label="Mois suivant"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <div class="cal__grille">${JOURS.map((j) => `<span class="cal__js">${j}</span>`).join('')}${cases.join('')}</div>
      <div class="cal__pied cal__pied--plage"><span class="cal__etape">${attente ? 'Choisir le départ' : a && b ? `${court(a)} – ${court(b)}` : "Choisir l'arrivée"}</span></div>`;
  }
  dessiner();
  const hote = ancre.closest('dialog') || document.body;
  hote.appendChild(el);
  const fixe = hote === document.body;
  // Hors fenêtre (Restaurant) : positions ramenées à l'échelle de la page, affichée à 85 % (comme js/menuliste.js, 2026-12-26)
  const z = fixe ? el.currentCSSZoom ?? 1 : 1, b0 = ancre.getBoundingClientRect();
  const r = { left: b0.left / z, top: b0.top / z, bottom: b0.bottom / z };
  const h = fixe ? { left: 0, top: 0 } : hote.getBoundingClientRect();
  el.style.position = fixe ? 'fixed' : 'absolute';
  const left = Math.max(8, Math.min(r.left, innerWidth / z - el.offsetWidth - 8));
  const top = r.bottom + 6 + el.offsetHeight < innerHeight / z ? r.bottom + 6 : r.top - 6 - el.offsetHeight;
  el.style.left = `${fixe ? left : left - h.left + hote.scrollLeft}px`;
  el.style.top = `${fixe ? top : top - h.top + hote.scrollTop}px`;
  el.addEventListener('mouseover', (e) => { const j = e.target.closest('[data-cal-jour]'); if (attente && j && j.dataset.calJour !== survol) { survol = j.dataset.calJour; dessiner(); } });
  const clic = (e) => {
    const bt = e.target.closest('button');
    if (bt && el.contains(bt)) {
      e.preventDefault(); e.stopPropagation();
      if (bt.dataset.calMois) { mois += Number(bt.dataset.calMois); if (mois < 0) { mois = 11; annee--; } if (mois > 11) { mois = 0; annee++; } dessiner(); }
      else if (bt.dataset.calJour) {
        const d = bt.dataset.calJour;
        if (!attente || d <= a) { a = d; b = ''; attente = true; survol = ''; dessiner(); }
        else { b = d; attente = false; dessiner(); fermer(); choisir(a, b); }
      }
      return;
    }
    if (!el.contains(e.target) && !ancre.contains(e.target)) fermer();
  };
  const touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } };
  function fermer() {
    el.remove();
    document.removeEventListener('click', clic, true);
    document.removeEventListener('keydown', touche, true);
    if (ouvert?.el === el) ouvert = null;
  }
  setTimeout(() => { document.addEventListener('click', clic, true); document.addEventListener('keydown', touche, true); });
  ouvert = { el, fermer };
}
