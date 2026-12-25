const HUB_API_URL="https://br-wild-sun-bmuy3nn2-hubapi.compute.c-18.us-east-1.aws.neon.tech";
const HUB_SESSION_KEY="southstar_hub_session";
let checkRunning=false;
let accessLocked=false;

const styles=`
.hub-membership-gate{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:auto;padding:25px 18px;background:radial-gradient(ellipse at 78% 15%,rgba(160,176,184,.12),transparent 36%),#080808;color:#f0f1ef;font-family:Manrope,system-ui,sans-serif}
.hub-membership-card{width:min(100%,560px);padding:clamp(24px,5vw,44px);border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.035);box-shadow:0 30px 100px rgba(0,0,0,.45)}
.hub-membership-eyebrow{color:#8e9aa1;font:8px "DM Mono",monospace;letter-spacing:.16em}
.hub-membership-card h1{margin:24px 0 13px;font-size:clamp(32px,5vw,50px);font-weight:600;letter-spacing:-.07em;line-height:1.05}
.hub-membership-card p{max-width:430px;color:#aab3b7;font-size:11px;line-height:1.9}
.hub-membership-status{display:flex;align-items:center;gap:10px;margin:22px 0;padding-top:16px;border-top:1px solid rgba(255,255,255,.09);color:#9aa5ab;font:8px "DM Mono",monospace;letter-spacing:.08em}
.hub-membership-status:before{width:6px;height:6px;border-radius:50%;background:#d0ad7e;content:""}
.hub-membership-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:25px}
.hub-membership-actions a,.hub-membership-actions button{display:inline-flex;min-height:42px;align-items:center;justify-content:center;padding:0 15px;border:1px solid #e1e5e4;background:#e9ecea;color:#101417;font:700 9px Manrope,system-ui;cursor:pointer;text-decoration:none}
.hub-membership-actions .secondary{border-color:rgba(255,255,255,.23);background:transparent;color:#e0e5e6}
`;
function showGate(title,description,status,showRenew=true){
 if(accessLocked)return;
 accessLocked=true;
 if(!document.getElementById("hub-membership-gate-style")){
  const style=document.createElement("style");style.id="hub-membership-gate-style";style.textContent=styles;document.head.append(style);
 }
 const shell=document.querySelector(".app-shell");
 if(shell)shell.inert=true;
 const gate=document.createElement("main");gate.className="hub-membership-gate";
 const card=document.createElement("section");card.className="hub-membership-card";
 const eyebrow=document.createElement("span");eyebrow.className="hub-membership-eyebrow";eyebrow.textContent="SOUTHSTAR HUB / MEMBERSHIP CONTROL";
 const heading=document.createElement("h1");heading.textContent=title;
 const copy=document.createElement("p");copy.textContent=description;
 const state=document.createElement("div");state.className="hub-membership-status";state.textContent=status;
 const actions=document.createElement("div");actions.className="hub-membership-actions";
 if(showRenew){const renew=document.createElement("a");renew.href="/renewal/";renew.textContent="Renew membership →";actions.append(renew);}
 const retry=document.createElement("button");retry.type="button";retry.className="secondary";retry.textContent="Check access again";retry.addEventListener("click",()=>window.location.reload());actions.append(retry);
 const signin=document.createElement("a");signin.href="/account/";signin.className="secondary";signin.textContent="Sign in to another account";actions.append(signin);
 card.append(eyebrow,heading,copy,state,actions);gate.append(card);document.body.append(gate);
}
async function getProfile(token){
 const response=await fetch(HUB_API_URL+"/auth/me",{headers:{Authorization:"Bearer "+token},mode:"cors",cache:"no-store",credentials:"omit"});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok){const error=new Error(data.message||"Membership verification failed.");error.status=response.status;throw error;}
 return data;
}
async function verify(token){
 const profile=await getProfile(token);
 const allowed=profile.access?.status==="active"&&Array.isArray(profile.systems)&&profile.systems.some(item=>item.code==="MONETA");
 if(!allowed){
  showGate("Your MONETA workspace is paused.","Your SOUTHSTAR monthly membership has ended or is awaiting payment. Renew your membership to unlock MONETA and DICTIONARY again.","MONTHLY MEMBERSHIP REQUIRED");
  return false;
 }
 return true;
}
export async function requireHubMembership(){
 // Local development and Playwright are deliberately exempt; public hosting always verifies access.
 if(location.hostname==="localhost"||location.hostname==="127.0.0.1")return;
 const token=sessionStorage.getItem(HUB_SESSION_KEY);
 if(!token){
  window.location.replace("/account/");
  await new Promise(()=>{});
 }
 try{
  const allowed=await verify(token);
  if(!allowed)await new Promise(()=>{});
 }catch(error){
  if(error.status===401){sessionStorage.removeItem(HUB_SESSION_KEY);window.location.replace("/account/");}
  else showGate("We could not verify your membership.","The HUB could not confirm that your membership is active. MONETA remains locked until the account service can verify access.","ACCESS CHECK UNAVAILABLE",false);
  await new Promise(()=>{});
 }
 const recheck=async()=>{
  if(checkRunning||accessLocked||document.visibilityState==="hidden")return;
  checkRunning=true;
  try{await verify(token,false);}
  catch(error){
   if(error.status===401){sessionStorage.removeItem(HUB_SESSION_KEY);window.location.replace("/account/");}
   else showGate("Membership verification is unavailable.","The HUB could not confirm your active membership. MONETA has been locked until access can be checked again.","ACCESS CHECK UNAVAILABLE",false);
  }finally{checkRunning=false;}
 };
 window.setInterval(recheck,60000);
 window.addEventListener("focus",recheck);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")recheck();});
}
