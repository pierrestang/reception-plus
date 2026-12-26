// Code à 4 chiffres demandé à chaque connexion (2026-12-25), le même pour toute l'équipe.
// Simple façade voulue par Pierre : le code est lisible dans le site, il ne protège pas les données.
// Rien n'est gardé : on le redemande chaque fois que quelqu'un choisit son prénom. Se déconnecter n'en demande pas.
import { esc } from './util.js?v=20261226142846';

const CODE = '0770';

/** Ouvre la fenêtre du code pour cette personne ; répond true si le code est bon, false si on ferme. */
export function demanderCode(personne) {
  return new Promise((repondre) => {
    document.getElementById('code-acces')?.close();
    const d = document.createElement('dialog');
    d.id = 'code-acces'; d.className = 'ca-fenetre'; d.setAttribute('aria-labelledby', 'ca-titre');
    d.innerHTML = `
      <form class="ca-form" novalidate autocomplete="off">
        <h2 id="ca-titre">Bonjour ${esc(personne.replace(/\.$/, ''))}</h2>
        <label for="ca-code">Saisis le code à 4 chiffres</label>
        <input id="ca-code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-describedby="ca-erreur">
        <p id="ca-erreur" class="ca-erreur" role="alert"></p>
        <button type="button" class="nd-btn nd-btn--second" data-ca-annuler>Annuler</button>
      </form>`;
    document.body.append(d);
    const champ = d.querySelector('#ca-code'), erreur = d.querySelector('#ca-erreur');
    let ok = false;
    function verifier() {
      if (champ.value === CODE) { ok = true; d.close(); return; }
      champ.value = ''; champ.setAttribute('aria-invalid', 'true'); erreur.textContent = 'Code incorrect, réessaie.'; champ.focus();
    }
    champ.addEventListener('input', () => {
      champ.value = champ.value.replace(/\D/g, '');
      if (champ.value) { erreur.textContent = ''; champ.removeAttribute('aria-invalid'); }
      if (champ.value.length === 4) verifier();   // pas de bouton à toucher : validé au 4e chiffre
    });
    d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); verifier(); });
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-ca-annuler]')) d.close(); });
    d.addEventListener('close', () => { d.remove(); repondre(ok); });
    d.showModal(); champ.focus();
  });
}
