(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN");
  const statusInfo = (raw) => {
    const key = String(raw || "pending").toLowerCase();
    const labels = {
      pending: ["Pending", 1], confirmed: ["Confirmed", 2],
      processing: ["Processing", 2], packed: ["Packed", 2], manifested: ["Ready for pickup", 2],
      picked_up: ["Picked up", 3], shipped: ["Shipped", 3], in_transit: ["In transit", 3],
      at_destination: ["At destination", 3], out_for_delivery: ["Out for delivery", 3],
      delivered: ["Delivered", 4], delivery_failed: ["Delivery attempt failed", 3], exception: ["Delivery exception", 3],
      rto_initiated: ["Return initiated", 0], rto_in_transit: ["Returning", 0],
      cancelled: ["Cancelled", 0], returned: ["Returned", 0]
    };
    return labels[key] || [String(raw || "Pending"), 1];
  };
  function session() {
    try {
      const s = JSON.parse(localStorage.getItem("sck_auth_session") || "null");
      return s && s.access_token && s.user && s.user.id ? s : null;
    } catch (_) { return null; }
  }
  function addUI() {
    const account = $("accountPanel");
    if (!account || account.dataset.sckAccountConsole === "1" || $("sckCustomerOrders")) return;
    const section = document.createElement("section");
    section.id = "sckCustomerOrders";
    section.className = "sck-customer-orders";
    section.innerHTML = `
      <div class="sck-orders-head">
        <div><strong>My Orders</strong><small>Apne orders aur delivery status yahan dekhein.</small></div>
        <button type="button" id="sckLoadOrders" class="btn dark">View orders</button>
      </div>
      <div id="sckOrdersResult" class="sck-orders-result" aria-live="polite"></div>
    `;
    account.appendChild(section);
    $("sckLoadOrders").addEventListener("click", loadOrders);
  }
  async function loadOrders() {
    const result = $("sckOrdersResult");
    const s = session();
    if (!s) {
      result.innerHTML = '<p class="sck-order-note">Orders dekhne ke liye pehle Account mein login karein.</p>';
      return;
    }
    const button = $("sckLoadOrders");
    button.disabled = true;
    button.textContent = "Loading…";
    result.innerHTML = '<p class="sck-order-note">Aapke orders load ho rahe hain…</p>';
    try {
      if (typeof window.authRequest !== "function") throw new Error("Account service abhi ready nahi hai. Page refresh karke dobara try karein.");
      const rows = await window.authRequest(
        "/rest/v1/orders?select=id,created_at,total_amount,status,items,shipments(id,carrier,tracking_number,tracking_url,shipment_status,estimated_delivery_at,shipment_events(status,title,description,location,occurred_at))&order=created_at.desc&limit=25",
        null, "GET", s.access_token
      );
      if (!Array.isArray(rows)) throw new Error("Orders ka response samajh nahi aaya.");
      result.dataset.loaded = "1";
      if (!rows.length) {
        result.innerHTML = '<div class="sck-orders-empty"><span>📦</span><b>Abhi koi order nahi hai</b><small>Jab aap order place karenge, uska status yahan dikhega.</small></div>';
        return;
      }
      result.innerHTML = rows.map((order) => {
        const shipmentStatus = Array.isArray(order.shipments) && order.shipments[0] ? order.shipments[0].shipment_status : null;
        const effectiveStatus = String(shipmentStatus || order.status || "pending").toLowerCase();
        const [label, step] = statusInfo(effectiveStatus);
        const orderStatus = String(order.status || "pending").toLowerCase();
        const awaitingStore = orderStatus === "pending";
        const cancelled = ["cancelled","returned"].includes(orderStatus);
        let accountLanguage = "hi";
        try { accountLanguage = JSON.parse(localStorage.getItem("sck_preferences_v1") || "{}").language === "en" ? "en" : "hi"; } catch (_) {}
        const isRto = ["rto_initiated","rto_in_transit"].includes(effectiveStatus);
        const trackingSteps = isRto
          ? [{name:"Return started",done:true},{name:"Returning",done:effectiveStatus==="rto_in_transit"},{name:"Returned",done:false}]
          : ["Placed","Confirmed","Shipped","Delivered"].map((name,i)=>({name,done:!cancelled && step>=i+1}));
        const date = order.created_at ? new Date(order.created_at).toLocaleString("en-IN", { dateStyle:"medium", timeStyle:"short" }) : "Date unavailable";
        let items = [];
        try { items = Array.isArray(order.items) ? order.items : []; } catch (_) {}
        const itemText = items.slice(0, 5).map((item) => {
          const name = item.name || item.product_name || "Product";
          const quantity = Number(item.quantity || 1);
          return '<li><span>' + esc(name) + '</span><b>× ' + quantity + '</b></li>';
        }).join("");
        const steps = ["Placed","Confirmed","Shipped","Delivered"].map((name, i) =>
          '<div class="sck-track-step ' + (!cancelled && step >= i + 1 ? "is-done" : "") + '"><i></i><span>' + name + '</span></div>'
        ).join("");
        return `
          <article class="sck-order-card">
            <div class="sck-order-top">
              <div><small>ORDER ID</small><b>${esc(order.id)}</b><span>${esc(date)}</span></div>
              <strong>${money(order.total_amount)}</strong>
            </div>
            <div class="sck-order-status ${cancelled ? "is-cancelled" : ""}">${esc(label)}</div>
            ${awaitingStore ? '<p class="sck-order-awaiting-store">' + (accountLanguage === "hi" ? 'आपका ऑर्डर मिल गया है। स्टोर डिस्पैच से पहले इसे कन्फर्म करेगा। आपको दोबारा कन्फर्म करने की जरूरत नहीं है।' : 'Your order has been received. The store will confirm it before dispatch. You do not need to confirm again.') + '</p>' : ''}
            ${cancelled ? "" : '<div class="sck-order-track ' + (isRto ? 'is-return' : '') + '">' + trackingSteps.map(item => '<div class="sck-track-step ' + (item.done ? 'is-done' : '') + '"><i></i><span>' + item.name + '</span></div>').join('') + '</div>'}
            ${itemText ? '<ul class="sck-order-items">' + itemText + '</ul>' : '<p class="sck-order-note">Item details unavailable for this order.</p>'}
            ${Array.isArray(order.shipments) && order.shipments.length ? '<section class="sck-shipment-box"><b>Delivery tracking</b>' + order.shipments.map(sh => '<div class="sck-shipment-meta">' + esc(sh.carrier || "Courier pending") + ' · ' + esc(sh.tracking_number || "Tracking ID pending") + (sh.estimated_delivery_at ? ' · Expected ' + esc(new Date(sh.estimated_delivery_at).toLocaleDateString("en-IN")) : '') + (String(sh.tracking_url||"").startsWith("https://") ? ' · <a href="' + esc(sh.tracking_url) + '" target="_blank" rel="noopener noreferrer">Track courier</a>' : '') + '</div>' + '<ol class="sck-shipment-events">' + (Array.isArray(sh.shipment_events) ? sh.shipment_events.slice().sort((a,b)=>new Date(b.occurred_at)-new Date(a.occurred_at)).map(ev=>'<li><b>'+esc(ev.title||ev.status)+'</b><small>'+esc(ev.location||"")+' · '+esc(ev.occurred_at?new Date(ev.occurred_at).toLocaleString("en-IN"):"")+'</small><span>'+esc(ev.description||"")+'</span></li>').join("") : "") + '</ol>').join("") + '</section>' : '<p class="sck-order-note">Courier tracking will appear after the shipment is created.</p>'}
          </article>
        `;
      }).join("");
    } catch (error) {
      result.innerHTML = '<div class="sck-order-error"><b>Orders load nahi ho paaye.</b><p>' + esc(error.message || "Unknown error") + '</p><button class="btn light" type="button" id="sckRetryOrders">Try again</button></div>';
      $("sckRetryOrders")?.addEventListener("click", loadOrders);
    } finally {
      button.disabled = false;
      button.textContent = "Refresh orders";
    }
  }
  const style = document.createElement("style");
  style.textContent = `
    .sck-shipment-box{margin-top:12px;padding:10px;border-radius:12px;background:#f6f7fc;border:1px solid #e5e8f2}
    .sck-shipment-meta{font-size:11px;color:#596176;margin:7px 0}.sck-shipment-meta a{color:#2855bd;font-weight:700}
    .sck-shipment-events{list-style:none;margin:8px 0 0;padding:0 0 0 13px;border-left:2px solid #d9def0;display:grid;gap:9px}
    .sck-shipment-events li{display:grid;gap:3px;position:relative;font-size:11px;color:#50596d}
    .sck-shipment-events li:before{content:"";position:absolute;left:-19px;top:3px;width:9px;height:9px;border-radius:50%;background:#3155bd}
    .sck-shipment-events small{font-size:10px;color:#7a8292}.sck-shipment-events span{overflow-wrap:anywhere}
    .sck-customer-orders{margin-top:16px;padding-top:15px;border-top:1px solid #e8eaf1}
    .sck-orders-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .sck-orders-head strong{display:block;font-size:17px}
    .sck-orders-head small{display:block;color:#70788b;font-size:12px;margin-top:3px}
    .sck-orders-head button{font-size:12px;padding:9px 13px}
    .sck-orders-result{display:grid;gap:10px;margin-top:12px}
    .sck-order-card{background:#fff;border:1px solid #e7e9f0;border-radius:14px;padding:13px;min-width:0}
    .sck-order-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
    .sck-order-top div{display:grid;gap:3px;min-width:0}
    .sck-order-top small{color:#83899a;font-size:9px;letter-spacing:.7px;font-weight:800}
    .sck-order-top div b{font-size:11px;overflow-wrap:anywhere}
    .sck-order-top div span{font-size:11px;color:#777f90}
    .sck-order-top>strong{white-space:nowrap;font-size:17px;color:#20243a}
    .sck-order-status{display:inline-block;margin-top:10px;padding:5px 10px;border-radius:20px;background:#eaf8ef;color:#087b43;font-size:11px;font-weight:800}
    .sck-order-status.is-cancelled{background:#fff0f0;color:#b52f3a}
    .sck-order-awaiting-store{margin:9px 0 3px;padding:9px 10px;border:1px solid #f0dfb7;border-radius:10px;background:#fff9eb;color:#79591e;font-size:11px;line-height:1.5}
    body.sck-dark-mode .sck-order-awaiting-store{background:#382f1d;border-color:#6a5530;color:#f0d9a5}
    .sck-order-track{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;margin:14px 0 10px}
    .sck-order-track.is-return{grid-template-columns:repeat(3,minmax(0,1fr))}
    .sck-order-track.is-return .sck-track-step.is-done{color:#a34a16}
    .sck-order-track.is-return .sck-track-step.is-done i{background:#e58a35;box-shadow:0 0 0 1px #e58a35}
    .sck-order-track.is-return .sck-track-step.is-done:before{background:#e58a35}
    .sck-track-step{position:relative;display:grid;justify-items:center;gap:5px;color:#a0a5b2;font-size:9px;text-align:center}
    .sck-track-step:before{content:"";position:absolute;height:2px;background:#e4e6ed;left:-50%;right:50%;top:5px}
    .sck-track-step:first-child:before{display:none}
    .sck-track-step i{width:11px;height:11px;border-radius:50%;background:#dfe2eb;border:2px solid #fff;box-shadow:0 0 0 1px #dfe2eb;z-index:1}
    .sck-track-step.is-done{color:#087b43;font-weight:750}
    .sck-track-step.is-done i{background:#14a05a;box-shadow:0 0 0 1px #14a05a}
    .sck-track-step.is-done:before{background:#14a05a}
    .sck-order-items{list-style:none;margin:10px 0 0;padding:9px 0 0;border-top:1px solid #eff0f4;display:grid;gap:5px}
    .sck-order-items li{display:flex;justify-content:space-between;gap:10px;font-size:11px;color:#535b6d}
    .sck-order-items li span{overflow-wrap:anywhere}
    .sck-order-note{font-size:12px;color:#737b8c;margin:8px 0}
    .sck-orders-empty{display:grid;justify-items:center;text-align:center;gap:5px;padding:20px 10px;color:#424a5b}
    .sck-orders-empty span{font-size:30px}.sck-orders-empty small{font-size:12px;color:#7a8191}
    .sck-order-error{padding:12px;border:1px solid #f3d4d4;background:#fff7f7;border-radius:12px;font-size:12px;color:#9c3030}
    .sck-order-error p{overflow-wrap:anywhere}
    @media(max-width:430px){.sck-order-card{padding:11px}.sck-order-top>strong{font-size:15px}.sck-track-step{font-size:8px}}
  `;
  document.head.appendChild(style);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addUI);
  else addUI();
  setTimeout(addUI, 900);
  setInterval(() => {
    if (document.visibilityState === "visible" && session() && $("sckOrdersResult")?.dataset.loaded === "1") loadOrders();
  }, 60000);
})();