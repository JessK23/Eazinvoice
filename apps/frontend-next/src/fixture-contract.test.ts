import {describe,it,expect} from "vitest";
import {validateFixtureResponse} from "./fixture-contract";
const valid={version:1,companyId:"fixture-a",moduleId:"dashboard",state:"ready"};
describe("fixture response boundary",()=>{
 it("accepts matching context",()=>expect(validateFixtureResponse(valid,"fixture-a","dashboard")).toEqual(valid));
 it("rejects stale company or module",()=>{expect(()=>validateFixtureResponse(valid,"fixture-b","dashboard")).toThrow();expect(()=>validateFixtureResponse(valid,"fixture-a","sales")).toThrow()});
 it("enforces Unicode code point length",()=>{expect(validateFixtureResponse({...valid,message:"😀".repeat(300)},"fixture-a","dashboard").message).toBe("😀".repeat(300));expect(()=>validateFixtureResponse({...valid,message:"😀".repeat(301)},"fixture-a","dashboard")).toThrow()});
 it("rejects malformed and extra fields",()=>{for(const value of [null,[],{...valid,state:"posted"},{...valid,token:"x"},{...valid,message:42},{...valid,version:2}])expect(()=>validateFixtureResponse(value,"fixture-a","dashboard")).toThrow()});
});
