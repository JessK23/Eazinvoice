import {describe,it,expect} from "vitest";
import {modules,findModules,fixtureScope,fixtureCompanies} from "./foundation";
import {themes,resolveTheme} from "./themes";
describe("isolated foundation",()=>{
 it("has fifteen unique modules",()=>{expect(modules).toHaveLength(15);expect(new Set(modules.map(m=>m.id)).size).toBe(15)});
 it("searches case insensitively",()=>{expect(findModules(" INVENTORY ").map(m=>m.id)).toEqual(["inventory"]);expect(findModules("not-a-module")).toEqual([])});
 it("separates synthetic company keys",()=>{expect(fixtureScope(fixtureCompanies[0].id,"dashboard")).not.toEqual(fixtureScope(fixtureCompanies[1].id,"dashboard"))});
 it("has six themes and safe fallback",()=>{expect(Object.keys(themes)).toHaveLength(6);for(const value of ["__proto__","constructor",null,"unknown"])expect(resolveTheme(value)).toBe("classic")});
});
