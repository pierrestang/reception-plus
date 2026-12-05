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
