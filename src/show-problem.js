// Run a component's set-up. If its settings can't work, say why on the page instead of leaving it blank.
export function startOrExplain(start) {
  try { return start(); } catch (error) {
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = error.message;
    document.querySelector('main').replaceChildren(message);
    return null;
  }
}
