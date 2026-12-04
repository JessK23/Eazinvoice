// Approved application palettes. Public pages must not opt into this registry.
export const DEFAULT_THEME = "classic";
export const THEMES = Object.freeze(Object.fromEntries([
["classic","EazInvoice Classic — Navy & Gold","#061A3A","#0B2B64","#D39B16","#F6F8FC","#F7EBCB"],
["emerald","Emerald Executive","#0C2035","#00875A","#DDF3E9","#F4F7F6","#DDF3E9"],
["midnight","Midnight Gold","#202124","#A37A29","#F2E7CB","#F8F6F0","#F2E7CB"],
["teal","Slate & Teal","#293C49","#0D9488","#CCFBF1","#F2F7F7","#CCFBF1"],
["purple","Royal Purple","#261C40","#7C3AED","#EDE9FE","#F7F4FC","#EDE9FE"],
["graphite","Graphite","#25282D","#526071","#E2E8F0","#F5F6F8","#E2E8F0"]
].map(([id,label,nav,primary,accent,workspace,soft])=>[id,Object.freeze({id,label,nav,primary,accent,workspace,soft})])));
export function resolveTheme(id) {
 return typeof id === "string" && Object.hasOwn(THEMES,id) ? THEMES[id] : THEMES[DEFAULT_THEME];
}
// Explicit opt-in; no storage, authentication or business-state side effects.
export function applyTheme(root,id) {
 if (!root || root.getAttribute("data-eaz-theme-scope") !== "application") return false;
 const theme=resolveTheme(id);
 for (const key of ["nav","primary","accent","workspace","soft"]) root.style.setProperty("--eaz-app-"+key,theme[key]);
 root.setAttribute("data-eaz-theme",theme.id);
 return true;
}
