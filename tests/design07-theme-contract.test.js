import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THEMES, DEFAULT_THEME, resolveTheme, applyTheme } from "../apps/web/theme-registry.js";
function root(scope) {
  const attributes = new Map([["data-eaz-theme-scope", scope]]);
  const properties = new Map();
  return { attributes, properties, getAttribute: k => attributes.get(k), setAttribute: (k,v) => attributes.set(k,v), style: {setProperty: (k,v) => properties.set(k,v)} };
}
test("six approved palettes and safe default", () => {
  assert.deepEqual(Object.keys(THEMES), ["classic","emerald","midnight","teal","purple","graphite"]);
  assert.equal(DEFAULT_THEME,"classic");
  for (const value of [null, undefined, "", "__proto__", "constructor", "royal-blue"]) assert.equal(resolveTheme(value).id,"classic");
  assert.equal(THEMES.classic.nav,"#061A3A");
  assert.equal(THEMES.classic.accent,"#D39B16");
});
test("public or unscoped roots are never changed", () => {
  for (const scope of [undefined,"public","document"]) {
    const node = root(scope);
    assert.equal(applyTheme(node,"purple"),false);
    assert.equal(node.properties.size,0);
    assert.equal(node.attributes.has("data-eaz-theme"),false);
  }
});
test("each application palette replaces all five theme properties", () => {
  const node = root("application");
  for (const theme of Object.values(THEMES)) {
    assert.equal(applyTheme(node,theme.id),true);
    assert.equal(node.attributes.get("data-eaz-theme"),theme.id);
    for (const key of ["nav","primary","accent","workspace","soft"]) assert.equal(node.properties.get("--eaz-app-"+key),theme[key]);
  }
});
test("public homepage does not opt into authenticated appearance", () => {
  const html = readFileSync(new URL("../apps/web/index.html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/application-appearance\.js|application-theme\.css|data-eaz-theme-scope/);
});
