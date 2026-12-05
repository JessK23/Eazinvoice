import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root=new URL("../../",import.meta.url);
const tokens=JSON.parse(readFileSync(new URL("design-tokens.json",import.meta.url),"utf8"));
const keys=["nav","primary","accent","soft","workspace"];
if(tokens.themes.length!==6||new Set(tokens.themes.map(t=>t.id)).size!==6||tokens.defaultTheme!=="classic")throw Error("Invalid theme catalogue");
for(const t of tokens.themes)if(!/^[a-z]+$/.test(t.id)||typeof t.label!=="string"||keys.some(k=>!/^#[0-9A-F]{6}$/.test(t[k])))throw Error("Invalid palette");
const ts="// Generated from design-tokens.json. Do not edit.\nexport const themes = "+JSON.stringify(Object.fromEntries(tokens.themes.map(({id,...t})=>[id,t])),null,2)+" as const;\nexport type Theme=keyof typeof themes;\nexport function resolveTheme(value:unknown):Theme{return typeof value===\"string\"&&Object.hasOwn(themes,value)?value as Theme:\"classic\";}\n";
const kt="package com.eazinvoice.foundation\n// Generated from design-tokens.json. Do not edit.\nimport androidx.compose.ui.graphics.Color\ninternal data class FixtureTheme(val id:String,val label:String,val nav:Color,val primary:Color,val accent:Color,val soft:Color,val workspace:Color)\ninternal val fixtureThemes = listOf(\n"+tokens.themes.map(t=>"    FixtureTheme("+[JSON.stringify(t.id),JSON.stringify(t.label),...keys.map(k=>"Color(0xFF"+t[k].slice(1)+")")].join(",")+")").join(",\n")+"\n)\n";
for(const [path,content] of [["apps/frontend-next/src/themes.ts",ts],["apps/android-next/app/src/main/java/com/eazinvoice/foundation/FixtureThemes.kt",kt]]){
 const file=fileURLToPath(new URL(path,root));
 if(process.argv.includes("--check")){if(readFileSync(file,"utf8").replace(/\r\n/g,"\n")!==content)throw Error("Theme drift: "+path);}
 else writeFileSync(file,content);
}
