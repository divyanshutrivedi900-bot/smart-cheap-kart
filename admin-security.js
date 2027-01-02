(function(){
"use strict";
const $=id=>document.getElementById(id);
const KEY="sck_admin_device_token_v1";
const UID="sck_admin_uid";
let factorId="",enrollment=null,busy=false;
function session(){try{return JSON.parse(localStorage.getItem("sck_auth_session")||"null")}catch(_){return null}}
function token(){let value="";try{value=localStorage.getItem(KEY)||""}catch(_){}if(!/^[a-f0-9]{64}$/.test(value)){const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);value=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");try{localStorage.setItem(KEY,value)}catch(_){}}return value}
function adminUid(){return String(window.SCK_ADMIN_USER_ID||localStorage.getItem(UID)||"")}
window.sckAdminDeviceHeaders=function(accessToken){
 try{const s=session();if(!s?.user?.id||String(s.user.id)!==adminUid()||!window.SCK_ADMIN_MEMBERSHIP)return{};return{"x-client-info":"supabase-js/2.121.0 sck-device="+token()}}catch(_){return{}}
};
function status(message,error=false){const el=$("sckAdminSecurityStatus");if(el){el.textContent=message;el.style.color=error?"#b42332":"#596174"}}
function mount(){
 const host=$("sckAcAdmin");if(!host||$("sckAdminSecurity"))return;
 const box=document.createElement("div");box.id="sckAdminSecurity";box.style.cssText="margin:12px 0;padding:14px;border:1px solid #e0e4ef;border-radius:14px;background:#f8f9ff;color:#252a42";
 box.innerHTML='<h3 style="margin:0 0 6px;font-size:16px">🛡️ Admin security verification</h3><p id="sckAdminSecurityStatus" style="font-size:12px;line-height:1.5;margin:6px 0 10px">Checking administrator security…</p><div id="sckAdminEnrollArea" hidden><p style="font-size:12px">Authenticator app (Google Authenticator, Microsoft Authenticator or similar) se QR scan karein.</p><img id="sckAdminQr" alt="Authenticator setup QR code" style="display:block;width:190px;max-width:100%;background:white;padding:8px;border-radius:10px"><p id="sckAdminSecret" style="font-size:11px;overflow-wrap:anywhere"></p></div><label style="display:block;font-size:12px;font-weight:700;margin:8px 0">6-digit authenticator code<input id="sckAdminTotpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" style="display:block;box-sizing:border-box;width:100%;padding:12px;margin-top:5px;border:1px solid #ccd2e2;border-radius:9px;font-size:18px;letter-spacing:5px"></label><label style="display:block;font-size:12px;font-weight:700;margin:8px 0">This browser label<input id="sckAdminDeviceLabel" maxlength="80" value="My Android browser" style="display:block;box-sizing:border-box;width:100%;padding:10px;margin-top:5px;border:1px solid #ccd2e2;border-radius:9px"></label><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="sckAdminStartMfa" style="border:0;border-radius:9px;padding:10px 12px;background:#24294f;color:white;font-weight:800">Set up authenticator</button><button type="button" id="sckAdminVerifyMfa" style="border:0;border-radius:9px;padding:10px 12px;background:#5946c7;color:white;font-weight:800">Verify & secure browser</button></div><p style="font-size:10px;color:#777f91;line-height:1.45;margin:9px 0 0">Device registration is an additional browser check, not a hardware identity guarantee. Keep your authenticator backup safe. A lost browser requires owner-assisted device recovery.</p>';
 const open=$("sckAcOpenAdmin");if(open)host.insertBefore(box,open);else host.appendChild(box);
 $("sckAdminStartMfa").addEventListener("click",startEnrollment);
 $("sckAdminVerifyMfa").addEventListener("click",verifyAndRegister);
}
async function assurance(){const r=await window.sckSupabase.auth.mfa.getAuthenticatorAssuranceLevel();if(r.error)throw r.error;return r.data}
async function listTotp(){const r=await window.sckSupabase.auth.mfa.listFactors();if(r.error)throw r.error;return r.data?.totp||[]}
async function refreshGate(){
 if(!window.SCK_ADMIN_MEMBERSHIP)return;
 mount();
 try{
  const aal=await assurance(),factors=await listTotp(),verified=factors.find(f=>f.status==="verified");
  if(aal.currentLevel==="aal2"){
   const result=await window.authRequest("/rest/v1/rpc/admin_verify_access",{},"POST",session()?.access_token);
   window.SCK_ADMIN_SECURE=result===true||result?.admin_verify_access===true;
   window.__SCK_IS_ADMIN=window.SCK_ADMIN_SECURE;
   if(window.SCK_ADMIN_SECURE){status("Verified: authenticator MFA and this registered browser are active.");const b=$("sckAdminVerifyMfa");if(b)b.disabled=true;}
   else status("Authenticator MFA is active. Verify/register this browser to enable Admin Dashboard.");
  }else if(verified){factorId=verified.id;status("Authenticator is enrolled. Enter its current 6-digit code, then verify this browser.");}
  else status("Admin membership verified. Set up an authenticator before any Admin data can be accessed.");
  const start=$("sckAdminStartMfa");if(start)start.hidden=Boolean(verified);
  const verify=$("sckAdminVerifyMfa");if(verify)verify.textContent=verified?"Verify & secure browser":"Verify & secure browser";
  const open=$("sckAcOpenAdmin");if(open){open.disabled=!window.SCK_ADMIN_SECURE;open.textContent=window.SCK_ADMIN_SECURE?"Open Admin Dashboard":"Complete Admin Security Setup";}
 }catch(e){status("Security check failed: "+(e.message||e),true)}
}
async function startEnrollment(){
 if(busy)return;busy=true;status("Creating authenticator setup…");
 try{
  if(!window.SCK_ADMIN_MEMBERSHIP)throw Error("Only the registered Admin account can enroll MFA.");
  const r=await window.sckSupabase.auth.mfa.enroll({factorType:"totp",friendlyName:"Smart Cheap Kart Admin"});
  if(r.error)throw r.error;
  enrollment=r.data;factorId=r.data.id;
  const area=$("sckAdminEnrollArea");area.hidden=false;
  $("sckAdminQr").src=r.data.totp.qr_code;
  $("sckAdminSecret").textContent="Manual setup key: "+r.data.totp.secret;
  $("sckAdminStartMfa").hidden=true;
  status("Scan the QR code with your authenticator app, then enter the generated 6-digit code.");
 }catch(e){status("MFA setup failed: "+(e.message||e),true)}
 finally{busy=false}
}
async function verifyAndRegister(){
 if(busy)return;busy=true;
 const button=$("sckAdminVerifyMfa");if(button)button.disabled=true;
 try{
  if(!window.SCK_ADMIN_MEMBERSHIP)throw Error("Admin membership is required.");
  const code=String($("sckAdminTotpCode")?.value||"").replace(/\D/g,"");
  if(!/^\d{6}$/.test(code))throw Error("Enter the 6-digit authenticator code.");
  if(!factorId){const factors=await listTotp();const f=factors.find(x=>x.status==="verified");if(f)factorId=f.id;}
  if(!factorId)throw Error("First click Set up authenticator and scan the QR code.");
  const challenge=await window.sckSupabase.auth.mfa.challenge({factorId});if(challenge.error)throw challenge.error;
  const verified=await window.sckSupabase.auth.mfa.verify({factorId,challengeId:challenge.data.id,code});if(verified.error)throw verified.error;
  const refreshed=await window.sckSupabase.auth.refreshSession();if(refreshed.error)throw refreshed.error;
  const s=refreshed.data.session;if(!s?.access_token)throw Error("MFA verified but session refresh failed. Please sign in again.");
  window.SCK_ADMIN_USER_ID=String(s.user.id);localStorage.setItem(UID,String(s.user.id));localStorage.setItem(KEY,token());
  const label=$("sckAdminDeviceLabel")?.value||"Trusted browser";
  await window.authRequest("/rest/v1/rpc/admin_register_device",{p_device_label:label},"POST",s.access_token);
  const gate=await window.authRequest("/rest/v1/rpc/admin_verify_access",{},"POST",s.access_token);
  window.SCK_ADMIN_SECURE=gate===true||gate?.admin_verify_access===true;
  window.__SCK_IS_ADMIN=window.SCK_ADMIN_SECURE;
  if(!window.SCK_ADMIN_SECURE)throw Error("Device registration returned but the security check did not pass.");
  status("Success! This browser is registered and Admin MFA is verified.");
  document.dispatchEvent(new CustomEvent("sck:role-updated",{detail:{isAdmin:true,isAdminMembership:true}}));
  await window.sckRefreshAccount?.();
 }catch(e){status("Verification failed: "+(e.message||e),true)}
 finally{busy=false;if(button)button.disabled=false;}
}
document.addEventListener("sck:account-rendered",()=>{if(window.SCK_ADMIN_MEMBERSHIP){mount();refreshGate()}});
document.addEventListener("sck:role-updated",e=>{if(e.detail?.isAdminMembership||window.SCK_ADMIN_MEMBERSHIP){mount();refreshGate()}});
window.addEventListener("focus",()=>{if(window.SCK_ADMIN_MEMBERSHIP)refreshGate()});
document.addEventListener("DOMContentLoaded",()=>{if(window.SCK_ADMIN_MEMBERSHIP){mount();refreshGate()}});
window.sckRefreshAdminSecurity=refreshGate;
})();