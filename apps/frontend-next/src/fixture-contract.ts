import {modules,fixtureCompanies,type CompanyId,type ModuleId,type ViewState} from "./foundation";
export type FixtureResponse={version:1;companyId:CompanyId;moduleId:ModuleId;state:ViewState;message?:string};
const states=["loading","empty","denied","offline","error","ready"];
export function validateFixtureResponse(input:unknown,company:CompanyId,module:ModuleId):FixtureResponse {
 if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Invalid fixture response");
 const v=input as Record<string,unknown>;
 if(Object.keys(v).some(k=>!["version","companyId","moduleId","state","message"].includes(k))||v.version!==1||v.companyId!==company||v.moduleId!==module||!fixtureCompanies.some(c=>c.id===company)||!modules.some(m=>m.id===module)||typeof v.state!=="string"||!states.includes(v.state)||("message" in v&&(typeof v.message!=="string"||Array.from(v.message).length>300)))throw new Error("Invalid or mismatched fixture response");
 return {version:1,companyId:company,moduleId:module,state:v.state as ViewState,...(typeof v.message==="string"?{message:v.message}:{})};
}
