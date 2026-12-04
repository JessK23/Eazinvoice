import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../",import.meta.url));
if (path.basename(path.resolve(root)) !== "eazinvoice-ui-preview") throw new Error("Separate preview worktree required");
if (fs.existsSync(path.join(root,".env"))) throw new Error("Local .env forbidden");
if (process.env.NODE_OPTIONS) throw new Error("NODE_OPTIONS forbidden");
if (!process.argv.includes("--synthetic-read-only")) throw new Error("Explicit --synthetic-read-only required");
// Remove inherited application/provider configuration before dynamic imports.
for (const key of Object.keys(process.env)) {
  if (!/^(SystemRoot|WINDIR|PATH|TEMP|TMP|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|COMSPEC|PATHEXT)$/i.test(key)) delete process.env[key];
}
const scratch = fs.mkdtempSync(path.join(os.tmpdir(),"eazinvoice-design07-"));
Object.assign(process.env,{NODE_ENV:"test",EMAIL_OTP_EXPIRES_SECONDS:"180",EAZINVOICE_STORAGE:"json",EAZINVOICE_DATA_DIR:scratch,EAZINVOICE_UPLOADS_DIR:path.join(scratch,"uploads"),PUBLIC_APP_URL:"http://127.0.0.1:3003",PUBLIC_BASE_URL:"http://127.0.0.1:3003",RECURRING_SCHEDULER_ENABLED:"false",BUSINESS_NOTIFICATION_SCHEDULER_ENABLED:"false",PROVIDER_RECOVERY_SCHEDULER_ENABLED:"false",ADMIN_ACCESS_KEY:crypto.randomBytes(32).toString("hex")});
process.chdir(root);
// No environment classification: existing loader will not load .env.example.
globalThis.fetch = async () => { throw new Error("Outbound fetch disabled in synthetic preview"); };
const {createServer} = await import("../apps/api/src/server.js");
const deny = async () => { throw new Error("External delivery disabled in synthetic preview"); };
const server = createServer({persist:false,useSupabaseEmailOtp:false,exposeDevelopmentOtp:true,authEmailOtpSender:async()=>({ok:true}),businessSmtpSender:deny,corsAllowedOrigins:["http://127.0.0.1:3003"]});
const api = server.eazinvoiceApi;
const password = crypto.randomBytes(12).toString("hex");
const salt = crypto.randomBytes(16).toString("hex");
const passwordHash = salt+":"+crypto.pbkdf2Sync(password,salt,100000,32,"sha256").toString("hex");
const email = "design07@example.invalid";
await api.createUser({name:"Design Preview",email,passwordHash,subscriberType:"individual",emailVerified:true,mobileVerified:true,role:"user",phone:"+919999999991"});
// Narrow request boundary: no transaction writes, provider operations, uploads or E2E bootstrap.
const handler = server.listeners("request")[0];
server.removeAllListeners("request");
server.on("request",(req,res)=>{
 const url = new URL(req.url,"http://127.0.0.1:3003");
 const read = ["GET","HEAD"].includes(req.method);
 const staticFile = /^\/apps\/(web|api\/src)\/[a-zA-Z0-9_./-]+\.(html|css|js|png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname) && !url.pathname.includes("..");
 const readApi = /^\/(me|plans|plan\/free|companies|customers|vendors|invoices|purchase-orders|expenses|vendor-bills|profile\/requirements|health)$/.test(url.pathname);
 const auth = req.method==="POST" && ["/auth/login","/auth/email-otp/request"].includes(url.pathname);
 if(req.headers.host!=="127.0.0.1:3003" || (req.headers.origin && req.headers.origin!=="http://127.0.0.1:3003") || !(auth || (read && (staticFile || readApi || url.pathname==="/")))){
   res.writeHead(403,{"Content-Type":"application/json"});res.end(JSON.stringify({error:"Unavailable in restricted synthetic preview"}));return;
 }
 res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; frame-src 'none'; object-src 'none'; form-action 'self'; base-uri 'self'");
 if(url.pathname==="/auth/email-otp/request" && req.method==="POST"){
   const end=res.end;
   res.end=function(chunk,...args){
     try {
       const payload=JSON.parse(Buffer.isBuffer(chunk)?chunk.toString("utf8"):String(chunk));
       if(payload.email===email && /^\d{6}$/.test(String(payload.devOtp||""))) console.log("Synthetic login OTP:",payload.devOtp);
       if(Object.hasOwn(payload,"devOtp")){
         delete payload.devOtp;
         const body=JSON.stringify(payload);
         if(!res.headersSent) res.removeHeader("Content-Length");
         // Existing handler may already have written Content-Length; preserve byte length with JSON whitespace.
         const original=Buffer.byteLength(chunk);
         const padded=body+" ".repeat(Math.max(0,original-Buffer.byteLength(body)));
         return end.call(this,padded,...args);
       }
     } catch {}
     return end.call(this,chunk,...args);
   };
 }
 handler(req,res);
});
server.once("error",()=>{console.error("Preview startup failed");process.exitCode=1;});
server.listen(3003,"127.0.0.1",()=>{console.log("Restricted synthetic preview: http://127.0.0.1:3003");console.log("Synthetic login:",email);console.log("Temporary password:",password);console.log("Read-only workflow preview; no PostgreSQL acceptance.");});
