(function(){
"use strict";
const BASE="https://lxuvisuylgtxnhplwjgc.supabase.co";
const KEY="sb_publishable_vpwfZ5c1-yXoQ0jMZVvxcA_2dbZjF0m";
const $=id=>document.getElementById(id);
const session=()=>{try{return JSON.parse(localStorage.getItem("sck_auth_session")||"null")}catch{return null}};
async function api(path,opts={}){
 const s=session();
 if(!s?.access_token)throw Error("Admin/staff login session expire ho gaya. Dobara login karein.");
 if(typeof window.authRequest!=="function")throw Error("Secure session service abhi load nahi hui. Page refresh karein.");
 let body=opts.body??null;
 if(typeof body==="string"&&body){try{body=JSON.parse(body)}catch{throw Error("Secure request body valid JSON nahi hai.")}}
 const method=String(opts.method||"GET").toUpperCase();
 const customHeaders=opts.headers&&Object.keys(opts.headers).length>0;
 if(!customHeaders)return window.authRequest("/rest/v1/"+path,body,method,s.access_token);
 const send=token=>fetch(BASE+"/rest/v1/"+path,{
  method,
  headers:{apikey:KEY,Authorization:"Bearer "+token,"Content-Type":"application/json",...(window.sckAdminDeviceHeaders?window.sckAdminDeviceHeaders(token):{}),...opts.headers},
  ...(body===null?{}:{body:JSON.stringify(body)})
 });
 let response=await send(s.access_token);
 if(response.status===401&&window.sckSupabase?.auth?.refreshSession){
  const refreshed=await window.sckSupabase.auth.refreshSession();
  if(refreshed.error||!refreshed.data?.session?.access_token)throw new Error("Session refresh failed. "+(refreshed.error?.message||"Please login again."));
  response=await send(refreshed.data.session.access_token);
 }
 const raw=await response.text();let data;
 try{data=raw?JSON.parse(raw):null}catch{data=raw}
 if(!response.ok)throw Error(data?.message||data?.hint||data?.details||"Request failed "+response.status);
 return data;
}
async function publicApi(path){
 const response=await fetch(BASE+"/rest/v1/"+path,{method:"GET",headers:{apikey:KEY,Accept:"application/json"}});
 const raw=await response.text();let data;
 try{data=raw?JSON.parse(raw):null}catch{data=raw}
 if(!response.ok)throw Error(data?.message||data?.hint||data?.details||"Public request failed "+response.status);
 return data;
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function styles(){if($("sckOpsStyles"))return;const s=document.createElement("style");s.id="sckOpsStyles";s.textContent=`
#sckOpsPanel{margin:18px 0;padding:16px;border:1px solid #e2e5f0;border-radius:18px;background:#fff;color:#20243a}
#sckOpsPanel h2{margin:0 0 8px;font-size:21px}#sckOpsPanel .ops-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#sckOpsPanel input,#sckOpsPanel select,#sckOpsPanel textarea{box-sizing:border-box;width:100%;padding:11px;border:1px solid #dce0ec;border-radius:10px;background:#fff;color:#20243a;font:inherit}
#sckOpsPanel button{border:0;border-radius:10px;padding:11px 14px;background:#24294f;color:#fff;font-weight:800}
#sckOpsPanel .ops-card{margin:10px 0;padding:12px;border:1px solid #e8eaf1;border-radius:12px}
#sckOpsPanel .muted{color:#737b8d;font-size:12px}#sckOpsPanel .ops-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#sckOpsPanel .ops-order-actions{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}
#sckOpsPanel .ops-order-actions button{padding:9px 12px;font-size:11px}
#sckOpsPanel .ops-order-actions button[data-order-decision="cancelled"]{background:#fff0f0;color:#a52b38;border:1px solid #f0c9ce}
#sckOpsPanel .ops-pending-note{color:#79591e;background:#fff8e8;border:1px solid #f0dfb7;padding:8px 10px;border-radius:9px;font-size:11px}
#sckOpsPanel .ops-accordion{margin:14px 0;border:1px solid #e7e9f1;border-radius:14px;background:#fbfbfe;overflow:hidden}
#sckOpsPanel .ops-accordion>summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px;cursor:pointer;list-style:none;font-weight:850}
#sckOpsPanel .ops-accordion>summary::-webkit-details-marker{display:none}
#sckOpsPanel .ops-accordion>summary:after{content:"＋";color:#5b4ac4;font-size:18px}
#sckOpsPanel .ops-accordion[open]>summary:after{content:"−"}
#sckOpsPanel .ops-accordion>summary small{display:block;color:#737b8d;font-size:11px;font-weight:500}
#sckOpsPanel .ops-accordion-body{padding:0 14px 14px}
#sckOpsPanel .ops-field{display:grid;gap:5px;color:#687184;font-size:11px;font-weight:750}
#sckOpsPanel .ops-accordion-body textarea{box-sizing:border-box;width:100%;padding:11px;border:1px solid #dce0ec;border-radius:10px;font:inherit}
#sckCampaignBanner{display:none;margin:12px 0;padding:18px;border-radius:16px;background:linear-gradient(120deg,#171c3c,#5945c5);color:#fff}
#sckCampaignBanner h2{margin:5px 0;font-size:25px}#sckCampaignBanner p{margin:5px 0;color:#eee}
@media(max-width:480px){#sckOpsPanel .ops-grid{grid-template-columns:1fr}}
`;document.head.appendChild(s)}
async function isAdmin(){const s=session();if(!s?.access_token)return false;const rows=await api("admin_users?select=user_id&user_id=eq."+encodeURIComponent(s.user.id));return Array.isArray(rows)&&rows.length>0}
function addPanel(){const target=$("adminPanel")||document.querySelector("main.wrap")||document.body;if($("sckOpsPanel"))return;const panel=document.createElement("section");panel.id="sckOpsPanel";panel.innerHTML=`
<h2>Operations & Campaign Centre</h2><p class="muted">Orders, warehouse dispatch, delivery assignments and scheduled sales.</p>
<div class="ops-row"><button id="sckOpsRefresh">Refresh operations</button><span id="sckOpsMessage" class="muted"></span></div>
<div id="sckOpsOrders"></div><details class="ops-accordion" id="sckCampaignAccordion"><summary><span>Campaign manager<small>Schedule sale events and homepage branding</small></span></summary><div class="ops-accordion-body"><div class="ops-grid">
<label class="ops-field">Campaign name<input id="sckCampName" maxlength="100" placeholder="e.g. Smart Savings Week"></label>
<label class="ops-field">Headline<input id="sckCampHeadline" maxlength="160" placeholder="Sale headline"></label>
<label class="ops-field">Start date and time<input id="sckCampStart" type="datetime-local" aria-label="Campaign start date and time"></label>
<label class="ops-field">End date and time<input id="sckCampEnd" type="datetime-local" aria-label="Campaign end date and time"></label>
<label class="ops-field">Logo image URL (optional)<input id="sckCampLogo" placeholder="https://..."></label>
<label class="ops-field">Banner image URL (optional)<input id="sckCampBanner" placeholder="https://..."></label>
</div><p><textarea id="sckCampDesc" rows="3" maxlength="1000" placeholder="Campaign description"></textarea></p>
<button id="sckCampCreate">Save scheduled campaign</button><div id="sckCampList"></div></div></details>
`;target.appendChild(panel);
const staffBox=document.createElement("div");staffBox.id="sckStaffManager";staffBox.innerHTML='<details class="ops-accordion"><summary><span>Staff directory<small>Add and manage warehouse, dispatch and delivery staff</small></span></summary><div class="ops-accordion-body"><div class="ops-grid"><label class="ops-field">Staff Supabase user UUID<input id="sckStaffUid" placeholder="User UUID from Auth"></label><label class="ops-field">Staff display name<input id="sckStaffName" maxlength="80" placeholder="Staff name"></label><label class="ops-field">Staff role<select id="sckStaffRole"><option value="warehouse">Warehouse</option><option value="dispatch">Dispatch</option><option value="delivery">Delivery</option><option value="operations">Operations</option><option value="support">Support</option><option value="marketing">Marketing</option></select></label></div><p><button id="sckStaffAdd">Add / update staff</button></p><div id="sckStaffList"></div></div></details>';panel.appendChild(staffBox);$("sckStaffAdd").onclick=saveStaff;loadStaff();
$("sckOpsRefresh").onclick=loadOrders;$("sckCampCreate").onclick=createCampaign;loadOrders();loadCampaigns()}
async function loadOrders(){
 const msg=$("sckOpsMessage");
 try{
  const result=await Promise.all([
   api("orders?select=id,customer_name,phone,total_amount,status,shipping_address,created_at,items&order=created_at.desc&limit=40"),
   api("staff_members?select=user_id,display_name,role&is_active=eq.true&order=display_name.asc")
  ]);
  const rows=result[0],staff=result[1];
  // Fetch all shipment rows for the visible order queue in one request (avoid N+1 queries).
  const orderIds=rows.map(o=>String(o.id||"")).filter(id=>/^[0-9a-f-]{36}$/i.test(id));
  const shipmentRows=orderIds.length
    ? await api("shipments?select=id,order_id,shipment_status,carrier,tracking_number,tracking_url,estimated_delivery_at,assigned_staff_id&order_id=in.("+orderIds.join(",")+")")
    : [];
  const shipmentsByOrder=new Map();
  for(const shipment of shipmentRows){
   const key=String(shipment.order_id);
   if(!shipmentsByOrder.has(key))shipmentsByOrder.set(key,[]);
   shipmentsByOrder.get(key).push(shipment);
  }
  $("sckOpsOrders").innerHTML="<h3>Order & shipment queue</h3>"+rows.map(o=>{
   const st=String(o.status||"pending").toLowerCase();
   const action=st==="confirmed"
    ? '<button type="button" data-create="'+esc(o.id)+'">Create shipment</button>'
    : st==="pending"
      ? '<div class="ops-pending-note">Customer order received · Awaiting store decision</div><div class="ops-order-actions"><button type="button" data-order-decision="confirmed" data-order-id="'+esc(o.id)+'">Confirm order</button><button type="button" data-order-decision="cancelled" data-order-id="'+esc(o.id)+'">Cancel order</button></div>'
      : st==="cancelled"?'Order cancelled':'Shipment workflow controls status';
   return '<article class="ops-card"><b>'+esc(o.customer_name||"Customer")+' · ₹'+Number(o.total_amount||0).toFixed(0)+'</b><p class="muted">'+esc(o.phone)+' · '+esc(o.shipping_address)+'<br>Order: '+esc(o.id)+' · '+esc(o.status)+'</p><div class="ops-row">'+action+'<span class="muted" data-shipment-for="'+esc(o.id)+'">Loading shipment…</span></div><div data-shipment-editor="'+esc(o.id)+'"></div></article>';
  }).join("")||"No orders yet.";
  document.querySelectorAll("[data-create]").forEach(b=>b.onclick=()=>createShipment(b.dataset.create,b));
  document.querySelectorAll("[data-order-decision]").forEach(b=>b.onclick=()=>setOrderDecision(b.dataset.orderId,b.dataset.orderDecision,b));
  for(const o of rows){
   const sh=shipmentsByOrder.get(String(o.id))||[];
   const node=document.querySelector('[data-shipment-for="'+o.id+'"]');
   const createButton=document.querySelector('[data-create="'+o.id+'"]');
   if(node)node.textContent=sh.length?sh.map(x=>x.shipment_status+" · "+(x.carrier||"Carrier pending")+" · "+(x.tracking_number||"AWB pending")).join(" | "):"No shipment created";
   if(createButton&&sh.length){createButton.disabled=true;createButton.textContent="Shipment created";}
   const editor=document.querySelector('[data-shipment-editor="'+o.id+'"]');
   if(editor&&sh.length){
    const x=sh[0];
    const roleByStage={processing:"warehouse",packed:"dispatch",manifested:"dispatch",picked_up:"delivery",in_transit:"delivery",at_destination:"delivery",out_for_delivery:"delivery",delivery_failed:"delivery",exception:"delivery",rto_initiated:"delivery",rto_in_transit:"delivery"};const requiredRole=roleByStage[x.shipment_status];
    const options='<option value="">Unassigned</option>'+staff.filter(m=>m.role===requiredRole).map(m=>'<option value="'+esc(m.user_id)+'" '+(m.user_id===x.assigned_staff_id?'selected':'')+'>'+esc(m.display_name)+' · '+esc(m.role)+'</option>').join("");
    editor.innerHTML='<div class="ops-card" data-shipment-card="'+esc(x.id)+'"><div class="ops-grid"><input data-carrier placeholder="Courier company" value="'+esc(x.carrier||"")+'"><input data-awb placeholder="AWB / tracking number" value="'+esc(x.tracking_number||"")+'"><input data-trackurl placeholder="Courier tracking URL (https://)" value="'+esc(x.tracking_url||"")+'"><input data-eta type="datetime-local" value="'+(x.estimated_delivery_at?new Date(x.estimated_delivery_at).toISOString().slice(0,16):"")+'"><select data-assigned>'+options+'</select></div><p><button data-save-shipment="'+esc(x.id)+'">Save courier / dispatch details</button></p></div>';
    editor.querySelector("[data-save-shipment]").onclick=e=>saveShipment(x.id,e.currentTarget);
   }
  }
  if(msg)msg.textContent="Queue refreshed";
 }catch(e){if(msg)msg.textContent="Access/error: "+e.message}
}
async function setOrderDecision(id,status,button){
 const target=String(status||"").toLowerCase();
 if(!/^[0-9a-f-]{36}$/i.test(String(id||"")))return;
 if(!["confirmed","cancelled"].includes(target))return;
 const message=target==="confirmed"
  ?"Confirm this order? The warehouse/shipment workflow will become available after confirmation."
  :"Cancel this customer order? This cannot be undone from this screen.";
 if(!window.confirm(message))return;
 const oldText=button?.textContent||"";
 try{
  if(button){button.disabled=true;button.textContent=target==="confirmed"?"Confirming…":"Cancelling…";}
  await api("rpc/admin_set_order_pre_shipment_status",{
   method:"POST",
   body:JSON.stringify({p_order_id:id,p_new_status:target})
  });
  if($("sckOpsMessage"))$("sckOpsMessage").textContent=target==="confirmed"?"Order confirmed. Shipment creation is now available.":"Order cancelled.";
  await loadOrders();
 }catch(error){
  if($("sckOpsMessage"))$("sckOpsMessage").textContent="Order update failed: "+(error.message||"Please retry.");
 }finally{
  if(button?.isConnected){button.disabled=false;button.textContent=oldText;}
 }
}
async function createShipment(id,button){try{button.disabled=true;await api("rpc/admin_create_shipment",{method:"POST",body:JSON.stringify({p_order_id:id})});await loadOrders()}catch(e){alert("Shipment not created: "+e.message)}finally{button.disabled=false}}
async function saveShipment(id,button){try{button.disabled=true;const root=button.closest("[data-shipment-card]");const carrier=root.querySelector("[data-carrier]").value.trim();const tracking_number=root.querySelector("[data-awb]").value.trim();const tracking_url=root.querySelector("[data-trackurl]").value.trim();const eta=root.querySelector("[data-eta]").value;const assigned=root.querySelector("[data-assigned]").value.trim();if(tracking_url&&!/^https:\/\//i.test(tracking_url))throw Error("Courier tracking URL must start with https://");if(eta&&!Number.isFinite(Date.parse(eta)))throw Error("Invalid estimated delivery date");await api("rpc/admin_update_shipment_details",{method:"POST",body:JSON.stringify({p_shipment_id:id,p_carrier:carrier||null,p_tracking_number:tracking_number||null,p_tracking_url:tracking_url||null,p_estimated_delivery_at:eta?new Date(eta).toISOString():null,p_assigned_staff_id:assigned||null})});alert("Courier, assignment and audit timeline saved.");await loadOrders()}catch(e){alert("Could not save shipment details: "+e.message)}finally{button.disabled=false}}
async function createCampaign(){try{const s=session(),name=$("sckCampName").value.trim(),start=new Date($("sckCampStart").value),end=new Date($("sckCampEnd").value);if(!name||name.length>100||!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw Error("Enter a campaign name (max 100 chars) and valid start/end times.");const safeUrl=v=>{if(!v)return null;let u;try{u=new URL(v)}catch{throw Error("Campaign image links must be valid HTTPS URLs.")}if(u.protocol!=="https:")throw Error("Campaign image links must use HTTPS.");return u.href};const logo=safeUrl($("sckCampLogo").value.trim()),banner=safeUrl($("sckCampBanner").value.trim());if($("sckCampHeadline").value.length>160||$("sckCampDesc").value.length>1000)throw Error("Headline or description is too long.");await api("campaigns",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({name,headline:$("sckCampHeadline").value,description:$("sckCampDesc").value,logo_url:logo,banner_url:banner,starts_at:start.toISOString(),ends_at:end.toISOString(),is_enabled:true,created_by:s.user.id})});alert("Campaign saved. It activates automatically only within its scheduled time window.");await loadCampaigns()}catch(e){alert("Campaign save failed: "+e.message)}}
async function loadCampaigns(){try{const rows=await api("campaigns?select=id,name,starts_at,ends_at,is_enabled&order=starts_at.desc&limit=20");$("sckCampList").innerHTML=rows.map(c=>'<div class="ops-card"><b>'+esc(c.name)+'</b><p class="muted">'+new Date(c.starts_at).toLocaleString()+' → '+new Date(c.ends_at).toLocaleString()+' · '+(c.is_enabled?"Enabled":"Disabled")+'</p></div>').join("")||'<p class="muted">No campaigns yet.</p>'}catch(e){$("sckCampList").textContent=e.message}}
async function showCampaign(){try{const now=new Date().toISOString(),rows=await publicApi("campaigns?select=name,headline,description,logo_url,banner_url,theme&is_enabled=eq.true&starts_at=lte."+encodeURIComponent(now)+"&ends_at=gt."+encodeURIComponent(now)+"&order=starts_at.desc&limit=1");let el=$("sckCampaignBanner");const logoEl=document.querySelector(".logo");if(!rows.length){if(el)el.style.display="none";if(logoEl&&logoEl.dataset.originalMarkup){logoEl.innerHTML=logoEl.dataset.originalMarkup;delete logoEl.dataset.originalMarkup}document.body.removeAttribute("data-sck-campaign");return}if(!el){el=document.createElement("section");el.id="sckCampaignBanner";const anchor=document.querySelector("#catalog")||document.querySelector("main")||document.body;anchor.prepend(el)}const x=rows[0],logo=safeCampaignUrl(x.logo_url),banner=safeCampaignUrl(x.banner_url);el.style.display="block";el.style.backgroundImage=banner?"linear-gradient(90deg,#171c3ce8,#5945c5aa),url('"+banner.replace(/'/g,"%27")+"')":"linear-gradient(120deg,#171c3c,#5945c5)";el.innerHTML="<h2>"+esc(x.headline||x.name)+"</h2><p>"+esc(x.description||"Explore the campaign")+"</p>";if(logoEl&&logo){if(!logoEl.dataset.originalMarkup)logoEl.dataset.originalMarkup=logoEl.innerHTML;logoEl.innerHTML='<img alt="Smart Cheap Kart campaign" src="'+esc(logo)+'" style="max-height:44px;max-width:190px;object-fit:contain">';}document.body.setAttribute("data-sck-campaign","active")}catch(e){console.warn("Campaign unavailable",e.message)}}
function safeCampaignUrl(value){try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}}
async function saveStaff(){try{const uid=$("sckStaffUid").value.trim(),name=$("sckStaffName").value.trim(),role=$("sckStaffRole").value;if(!/^[0-9a-f-]{36}$/i.test(uid)||!name)throw Error("Valid Supabase user UUID and staff name required.");await api("staff_members?on_conflict=user_id",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:uid,display_name:name,role,is_active:true,updated_at:new Date().toISOString()})});$("sckStaffUid").value="";$("sckStaffName").value="";await loadStaff();alert("Staff record saved. The person must sign in using their own account.")}catch(e){alert("Staff save failed: "+e.message)}}
async function loadStaff(){try{const rows=await api("staff_members?select=user_id,display_name,role,is_active&order=created_at.desc&limit=100");$("sckStaffList").innerHTML=rows.map(x=>'<div class="ops-card"><b>'+esc(x.display_name)+'</b><p class="muted">'+esc(x.role)+' · '+(x.is_active?"Active":"Inactive")+' · '+esc(x.user_id)+'</p></div>').join("")||'<p class="muted">No staff members added.</p>'}catch(e){$("sckStaffList").textContent=e.message}}
async function marketingPortal(staff){
 const host=document.createElement("section");
 host.id="sckStaffPortal";
 host.style.cssText="margin:18px 0;padding:16px;border:1px solid #e2e5f0;border-radius:18px;background:#fff;color:#20243a";
 host.innerHTML='<h2>Marketing Campaign Desk</h2><p>Create and schedule sale events. You can manage only campaigns created by your staff account.</p><div class="ops-card"><h3>Create campaign</h3><div class="ops-grid"><input id="sckMarkName" maxlength="100" placeholder="Campaign name"><input id="sckMarkHeadline" maxlength="160" placeholder="Campaign headline"><input id="sckMarkStart" type="datetime-local" aria-label="Campaign start time"><input id="sckMarkEnd" type="datetime-local" aria-label="Campaign end time"><input id="sckMarkLogo" placeholder="Logo image URL (HTTPS)"><input id="sckMarkBanner" placeholder="Banner image URL (HTTPS)"></div><textarea id="sckMarkDesc" rows="2" maxlength="1000" placeholder="Campaign description"></textarea><p><button id="sckMarkSave">Save scheduled campaign</button></p><small class="muted">The campaign automatically appears only inside the selected date/time window.</small></div><h3>Your campaigns</h3><div id="sckMarketingCampaigns">Loading campaigns…</div>';
 (document.querySelector("#sckViewAccount")||document.querySelector("main.wrap")||document.body).appendChild(host);
 $("sckMarkSave").onclick=()=>saveMarketingCampaign(staff);
 await loadMarketingCampaigns(staff);
}
function validCampaignUrl(value){
 if(!value)return null;
 try{const u=new URL(value);if(u.protocol!=="https:")throw Error("Campaign image links must use HTTPS.");return u.href}
 catch(e){throw Error(e.message||"Enter a valid HTTPS image URL.")}
}
async function saveMarketingCampaign(staff){
 const button=$("sckMarkSave");
 try{
  const name=$("sckMarkName").value.trim(),headline=$("sckMarkHeadline").value.trim(),description=$("sckMarkDesc").value.trim();
  const start=new Date($("sckMarkStart").value),end=new Date($("sckMarkEnd").value);
  if(!name||name.length>100)throw Error("Campaign name is required (maximum 100 characters).");
  if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw Error("Choose valid start and end times.");
  const logo=validCampaignUrl($("sckMarkLogo").value.trim()),banner=validCampaignUrl($("sckMarkBanner").value.trim());
  button.disabled=true;button.textContent="Saving…";
  await api("campaigns",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({name,headline,description,logo_url:logo,banner_url:banner,starts_at:start.toISOString(),ends_at:end.toISOString(),is_enabled:true,created_by:staff.user_id})});
  alert("Campaign saved. It will activate automatically during its scheduled window.");
  $("sckMarkName").value="";$("sckMarkHeadline").value="";$("sckMarkDesc").value="";$("sckMarkLogo").value="";$("sckMarkBanner").value="";
  await loadMarketingCampaigns(staff);
 }catch(e){alert("Campaign save failed: "+e.message)}
 finally{button.disabled=false;button.textContent="Save scheduled campaign"}
}
async function loadMarketingCampaigns(staff){
 const list=$("sckMarketingCampaigns");
 try{
  const rows=await api("campaigns?select=id,name,headline,starts_at,ends_at,is_enabled&created_by=eq."+encodeURIComponent(staff.user_id)+"&order=starts_at.desc&limit=30");
  list.innerHTML=rows.map(x=>'<article class="ops-card" data-campaign="'+esc(x.id)+'"><b>'+esc(x.name)+'</b><p>'+esc(x.headline||"")+'</p><small>'+new Date(x.starts_at).toLocaleString()+' → '+new Date(x.ends_at).toLocaleString()+' · '+(x.is_enabled?"Enabled":"Paused")+'</small><p><button type="button" data-campaign-toggle="'+esc(x.id)+'" data-enabled="'+(!x.is_enabled)+'">'+(x.is_enabled?"Pause campaign":"Enable campaign")+'</button></p></article>').join("")||"No campaigns created yet.";
  list.querySelectorAll("[data-campaign-toggle]").forEach(b=>b.onclick=async()=>{
   b.disabled=true;
   try{await api("campaigns?id=eq."+encodeURIComponent(b.dataset.campaign),{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({is_enabled:b.dataset.enabled==="true",updated_at:new Date().toISOString()})});await loadMarketingCampaigns(staff)}
   catch(e){alert("Campaign update failed: "+e.message);b.disabled=false}
  });
 }catch(e){list.textContent="Campaign access error: "+e.message}
}
async function staffPortal(staff){
 const host=document.createElement("section");
 host.id="sckStaffPortal";
 host.style.cssText="margin:18px 0;padding:16px;border:1px solid #e2e5f0;border-radius:18px;background:#fff;color:#20243a";
 host.innerHTML="<h2>My assigned shipments</h2><div id='sckMyShipments'>Loading…</div>";
 (document.querySelector("#sckViewAccount")||document.querySelector("main.wrap")||document.body).appendChild(host);
 try{
  const rows=await api("rpc/get_assigned_shipments",{method:"POST",body:"{}"});
  const root=$("sckMyShipments");
  const next={
   warehouse:{processing:["packed"]},
   dispatch:{packed:["manifested"],manifested:["picked_up"]},
   delivery:{
    picked_up:["in_transit"],
    in_transit:["at_destination","exception","rto_initiated"],
    at_destination:["out_for_delivery","exception"],
    out_for_delivery:["delivered","delivery_failed","exception"],
    delivery_failed:["out_for_delivery","rto_initiated"],
    exception:["in_transit","at_destination","rto_initiated"],
    rto_initiated:["rto_in_transit"],
    rto_in_transit:["returned"]
   }
  };
  root.innerHTML=(rows||[]).map(x=>{
   const options=(next[staff.role]||{})[x.shipment_status]||[];
   return '<article class="ops-card"><b>'+esc(x.customer_name)+' · '+esc(x.shipment_status)+'</b><p>'+esc(x.shipping_address)+'<br><small>'+esc(x.phone)+' · '+esc(x.tracking_number||"AWB pending")+'</small></p><select data-status="'+esc(x.id)+'"><option value="">Update status…</option>'+options.map(v=>'<option value="'+v+'">'+v.replaceAll("_"," ")+'</option>').join("")+'</select><input data-location="'+esc(x.id)+'" placeholder="Current location"><input data-title="'+esc(x.id)+'" placeholder="Tracking update message"><button data-progress="'+esc(x.id)+'">Confirm update</button></article>';
  }).join("")||"No shipments assigned to you.";
  root.querySelectorAll("[data-progress]").forEach(b=>b.onclick=async()=>{
   const id=b.dataset.progress,status=root.querySelector('[data-status="'+id+'"]').value,title=root.querySelector('[data-title="'+id+'"]').value.trim(),location=root.querySelector('[data-location="'+id+'"]').value.trim();
   try{
    if(!status||!title)throw Error("Select a status and enter a tracking message.");
    b.disabled=true;
    await api("rpc/staff_update_shipment_progress",{method:"POST",body:JSON.stringify({p_shipment_id:id,p_new_status:status,p_title:title,p_location:location||null,p_description:null})});
    alert("Shipment timeline updated.");
    await staffPortalRefresh(staff);
   }catch(e){alert("Update rejected: "+e.message);b.disabled=false}
  });
 }catch(e){$("sckMyShipments").textContent="Staff portal error: "+e.message}
}
async function staffPortalRefresh(staff){const old=$("sckStaffPortal");if(old)old.remove();await staffPortal(staff)}
async function init(){styles();showCampaign();try{if(await isAdmin()){addPanel();return}const s=session();if(s?.user?.id){const rows=await api("staff_members?select=user_id,display_name,role,is_active&user_id=eq."+encodeURIComponent(s.user.id)+"&is_active=eq.true");if(rows[0]){if(rows[0].role==="marketing")await marketingPortal(rows[0]);else await staffPortal(rows[0])}}}catch(e){console.warn("Operations access check failed",e.message)}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(init,1100));else setTimeout(init,1100);
window.sckRefreshOperations=loadOrders;setInterval(showCampaign,60000);
})();