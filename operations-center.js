(function(){
"use strict";
const BASE="https://lxuvisuylgtxnhplwjgc.supabase.co";
const KEY="sb_publishable_vpwfZ5c1-yXoQ0jMZVvxcA_2dbZjF0m";
const $=id=>document.getElementById(id);
const session=()=>{try{return JSON.parse(localStorage.getItem("sck_auth_session")||"null")}catch{return null}};
const headers=()=>({apikey:KEY,Authorization:"Bearer "+(session()?.access_token||KEY),"Content-Type":"application/json"});
async function api(path,opts={}){const r=await fetch(BASE+"/rest/v1/"+path,{...opts,headers:{...headers(),...(opts.headers||{})}});const t=await r.text();let d;try{d=t?JSON.parse(t):null}catch{d=t}if(!r.ok)throw Error(d?.message||d?.hint||d?.details||"Request failed "+r.status);return d}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function styles(){if($("sckOpsStyles"))return;const s=document.createElement("style");s.id="sckOpsStyles";s.textContent=`
#sckOpsPanel{margin:18px 0;padding:16px;border:1px solid #e2e5f0;border-radius:18px;background:#fff;color:#20243a}
#sckOpsPanel h2{margin:0 0 8px;font-size:21px}#sckOpsPanel .ops-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#sckOpsPanel input,#sckOpsPanel select,#sckOpsPanel textarea{box-sizing:border-box;width:100%;padding:11px;border:1px solid #dce0ec;border-radius:10px;background:#fff;color:#20243a;font:inherit}
#sckOpsPanel button{border:0;border-radius:10px;padding:11px 14px;background:#24294f;color:#fff;font-weight:800}
#sckOpsPanel .ops-card{margin:10px 0;padding:12px;border:1px solid #e8eaf1;border-radius:12px}
#sckOpsPanel .muted{color:#737b8d;font-size:12px}#sckOpsPanel .ops-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#sckCampaignBanner{display:none;margin:12px 0;padding:18px;border-radius:16px;background:linear-gradient(120deg,#171c3c,#5945c5);color:#fff}
#sckCampaignBanner h2{margin:5px 0;font-size:25px}#sckCampaignBanner p{margin:5px 0;color:#eee}
@media(max-width:480px){#sckOpsPanel .ops-grid{grid-template-columns:1fr}}
`;document.head.appendChild(s)}
async function isAdmin(){const s=session();if(!s?.access_token)return false;const rows=await api("admin_users?select=user_id&user_id=eq."+encodeURIComponent(s.user.id));return Array.isArray(rows)&&rows.length>0}
function addPanel(){const target=$("adminPanel")||$("sckViewAccount")||document.querySelector("main")||document.body;if($("sckOpsPanel"))return;const panel=document.createElement("section");panel.id="sckOpsPanel";panel.innerHTML=`
<h2>Operations & Campaign Centre</h2><p class="muted">Orders, warehouse dispatch, delivery assignments and scheduled sales.</p>
<div class="ops-row"><button id="sckOpsRefresh">Refresh operations</button><span id="sckOpsMessage" class="muted"></span></div>
<div id="sckOpsOrders"></div><hr>
<h3>Campaign manager</h3><div class="ops-grid">
<input id="sckCampName" placeholder="Campaign name"><input id="sckCampHeadline" placeholder="Headline">
<input id="sckCampStart" type="datetime-local"><input id="sckCampEnd" type="datetime-local">
<input id="sckCampLogo" placeholder="Logo image URL (optional)"><input id="sckCampBanner" placeholder="Banner image URL (optional)">
</div><p><textarea id="sckCampDesc" rows="2" placeholder="Campaign description"></textarea></p>
<button id="sckCampCreate">Save scheduled campaign</button><div id="sckCampList"></div>
`;target.appendChild(panel);
$("sckOpsRefresh").onclick=loadOrders;$("sckCampCreate").onclick=createCampaign;loadOrders();loadCampaigns()}
async function loadOrders(){const msg=$("sckOpsMessage");try{const rows=await api("orders?select=id,customer_name,phone,total_amount,status,shipping_address,created_at,items&order=created_at.desc&limit=40");$("sckOpsOrders").innerHTML="<h3>Order & shipment queue</h3>"+rows.map(o=>`<article class="ops-card"><b>${esc(o.customer_name||"Customer")} · ₹${Number(o.total_amount||0).toFixed(0)}</b><p class="muted">${esc(o.phone)} · ${esc(o.shipping_address)}<br>Order: ${esc(o.id)}</p><div class="ops-row"><button data-create="${esc(o.id)}">Create shipment</button><span class="muted" data-shipment-for="${esc(o.id)}">Loading shipment…</span></div></article>`).join("")||"No orders yet.";
document.querySelectorAll("[data-create]").forEach(b=>b.onclick=()=>createShipment(b.dataset.create,b));
for(const o of rows){const sh=await api("shipments?select=id,shipment_status,carrier,tracking_number&order_id=eq."+encodeURIComponent(o.id));const node=document.querySelector('[data-shipment-for="'+o.id+'"]');if(node)node.textContent=sh.length?sh.map(x=>x.shipment_status+" · "+(x.carrier||"Carrier pending")+" · "+(x.tracking_number||"AWB pending")).join(" | "):"No shipment created"}
if(msg)msg.textContent="Queue refreshed"}catch(e){if(msg)msg.textContent="Access/error: "+e.message}}
async function createShipment(id,button){try{const existing=await api("shipments?select=id&order_id=eq."+encodeURIComponent(id));if(existing.length){alert("Shipment already exists for this order.");return}const s=session();await api("shipments",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({order_id:id,created_by:s.user.id})});await api("shipment_events",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({shipment_id:(await api("shipments?select=id&order_id=eq."+encodeURIComponent(id)))[0].id,status:"processing",title:"Order prepared for fulfilment",description:"Shipment record created by operations.",source:"staff",created_by:s.user.id})});await loadOrders()}catch(e){alert("Shipment not created: "+e.message)}}
async function createCampaign(){try{const s=session(),name=$("sckCampName").value.trim(),start=new Date($("sckCampStart").value),end=new Date($("sckCampEnd").value);if(!name||!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw Error("Name and valid start/end times are required.");await api("campaigns",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({name,headline:$("sckCampHeadline").value,description:$("sckCampDesc").value,logo_url:$("sckCampLogo").value||null,banner_url:$("sckCampBanner").value||null,starts_at:start.toISOString(),ends_at:end.toISOString(),is_enabled:true,created_by:s.user.id})});alert("Campaign saved. It activates automatically only within its scheduled time window.");await loadCampaigns()}catch(e){alert("Campaign save failed: "+e.message)}}
async function loadCampaigns(){try{const rows=await api("campaigns?select=id,name,starts_at,ends_at,is_enabled&order=starts_at.desc&limit=20");$("sckCampList").innerHTML=rows.map(c=>'<div class="ops-card"><b>'+esc(c.name)+'</b><p class="muted">'+new Date(c.starts_at).toLocaleString()+' → '+new Date(c.ends_at).toLocaleString()+' · '+(c.is_enabled?"Enabled":"Disabled")+'</p></div>').join("")||'<p class="muted">No campaigns yet.</p>'}catch(e){$("sckCampList").textContent=e.message}}
async function showCampaign(){try{const rows=await api("campaigns?select=name,headline,description,logo_url,banner_url,theme&is_enabled=eq.true&starts_at=lte."+encodeURIComponent(new Date().toISOString())+"&ends_at=gt."+encodeURIComponent(new Date().toISOString())+"&order=starts_at.desc&limit=1");if(!rows.length)return;let el=$("sckCampaignBanner");if(!el){el=document.createElement("section");el.id="sckCampaignBanner";const anchor=document.querySelector("#catalog")||document.querySelector("main")||document.body;anchor.prepend(el)}const c=rows[0];el.style.display="block";if(c.banner_url)el.style.backgroundImage="linear-gradient(90deg,#171c3ce8,#5945c5aa),url('"+String(c.banner_url).replace(/['"]/g,"")+"')";el.innerHTML=(c.logo_url?'<img alt="" src="'+esc(c.logo_url)+'" style="max-height:38px;max-width:120px;object-fit:contain">':"")+ '<h2>'+esc(c.headline||c.name)+'</h2><p>'+esc(c.description||"Explore the campaign")+'</p>'}catch(e){console.warn("Campaign unavailable",e.message)}}
async function init(){styles();showCampaign();if(await isAdmin())addPanel()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(init,1100));else setTimeout(init,1100);
window.sckRefreshOperations=loadOrders;
})();