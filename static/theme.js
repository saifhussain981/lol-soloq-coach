const themes = ['forest', 'light', 'studio'];
const buttons = document.querySelectorAll('[data-theme-choice]');

function applyTheme(theme) {
  if (!themes.includes(theme)) return;
  document.documentElement.dataset.theme = theme;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme)));
  try { localStorage.setItem('rift-review-theme', theme); } catch {}
}

buttons.forEach(button => button.addEventListener('click', () => applyTheme(button.dataset.themeChoice)));
try { applyTheme(localStorage.getItem('rift-review-theme') || 'forest'); } catch { applyTheme('forest'); }
