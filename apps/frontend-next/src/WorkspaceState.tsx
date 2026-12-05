import type {ViewState} from "./foundation";
const labels:Record<ViewState,string>={loading:"Loading workspace",empty:"No records available",denied:"Access not permitted",offline:"Connection unavailable",error:"Unable to load workspace",ready:"Workspace ready"};
export function WorkspaceState({state,message,onRetry}:{state:ViewState;message?:string;onRetry?:()=>void}){
 return <article role={state==="error"||state==="denied"?"alert":"status"} aria-busy={state==="loading"}><h2>{labels[state]}</h2>{message&&<p>{message}</p>}{onRetry&&(state==="error"||state==="offline")&&<button onClick={onRetry}>Retry loading</button>}</article>;
}
