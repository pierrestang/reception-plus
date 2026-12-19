// Page introuvable (adresse qui ne correspond à aucune page)
export function renderPlaceholder() {
  return `
  <div class="view">
    <header class="pagehead">
      <h1>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page. <a class="phone" href="#/shifts">Retour aux Shifts</a></p>
    </header>
  </div>`;
}
