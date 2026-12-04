import { THEMES, DEFAULT_THEME, resolveTheme, applyTheme } from "./theme-registry.js";
export function mountApplicationAppearance(user) {
  // Only called after existing requireSession succeeds. Never use workspace IDs.
  if (!user || user.id == null || String(user.id).trim() === "") return false;
  const root = document.documentElement;
  const nav = document.querySelector(".topnav");
  if (!nav || document.getElementById("eazAppearanceButton")) return false;
  const key = "eazinvoice.appearance.v1.user." + encodeURIComponent(String(user.id));
  let selected = DEFAULT_THEME;
  try { selected = resolveTheme(localStorage.getItem(key)).id; } catch {}
  root.setAttribute("data-eaz-theme-scope", "application");
  const button = document.createElement("button");
  button.id = "eazAppearanceButton"; button.type = "button"; button.className = "ghost";
  button.textContent = "Appearance";
  const dialog = document.createElement("dialog");
  dialog.id = "eazAppearanceDialog"; dialog.setAttribute("aria-labelledby", "eazAppearanceTitle");
  const title = document.createElement("h2"); title.id = "eazAppearanceTitle"; title.textContent = "Appearance & personalisation";
  const note = document.createElement("p"); note.textContent = "Your personal theme is saved in this browser for this account. Public pages and company documents are unaffected.";
  const grid = document.createElement("div"); grid.className = "appearance-grid";
  const reset = document.createElement("button"); reset.type = "button"; reset.textContent = "Reset to Classic";
  const close = document.createElement("button"); close.type = "button"; close.textContent = "Done";
  function choose(id) {
    selected = resolveTheme(id).id;
    applyTheme(root, selected);
    for (const item of grid.children) item.setAttribute("aria-pressed", String(item.dataset.theme === selected));
    try { localStorage.setItem(key, selected); } catch {}
  }
  for (const theme of Object.values(THEMES)) {
    const item = document.createElement("button"); item.type = "button"; item.className = "appearance-choice"; item.dataset.theme = theme.id;
    const swatches = document.createElement("span"); swatches.className = "appearance-swatches"; swatches.setAttribute("aria-hidden", "true");
    for (const color of [theme.nav, theme.primary, theme.accent, theme.workspace]) { const swatch = document.createElement("span"); swatch.style.background = color; swatches.append(swatch); }
    item.append(swatches, document.createTextNode(theme.label)); item.addEventListener("click", () => choose(theme.id)); grid.append(item);
  }
  dialog.append(title, note, grid, reset, close); document.body.append(dialog); nav.append(button);
  button.addEventListener("click", () => dialog.showModal());
  close.addEventListener("click", () => dialog.close());
  reset.addEventListener("click", () => choose(DEFAULT_THEME));
  choose(selected);
  return true;
}
