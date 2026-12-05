import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {existsSync} from "node:fs";
const root=fileURLToPath(new URL("../",import.meta.url));
function run(command,args,cwd=root){
 const r=spawnSync(command,args,{cwd,stdio:"inherit",shell:false});
 if(r.error||r.status!==0)throw Error("Verification failed: "+command+" "+args.join(" "));
}
run(process.execPath,["packages/foundation-contracts/generate-themes.mjs","--check"]);
const web=fileURLToPath(new URL("../apps/frontend-next/",import.meta.url));
const android=fileURLToPath(new URL("../apps/android-next/",import.meta.url));
if(!existsSync(new URL("../apps/frontend-next/package-lock.json",import.meta.url)))throw Error("Missing committed frontend dependency lock");
if(!existsSync(new URL("../apps/android-next/gradle/wrapper/gradle-wrapper.jar",import.meta.url)))throw Error("Missing Gradle wrapper JAR");
if(process.platform==="win32")throw Error("Use documented individual Windows commands; shell execution is disabled");
run("npm",["ci","--ignore-scripts"],web);
run("npm",["test"],web);
run("npm",["run","build"],web);
run("bash",["./gradlew","--no-daemon","testDebugUnitTest","assembleDebug"],android);
console.log("DEV-01 build and unit checks passed; visual and runtime acceptance separate");
