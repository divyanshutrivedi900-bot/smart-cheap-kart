(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const safe = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const categories = [
    ["📱","Mobiles","Electronics"],["👗","Fashion","Fashion"],["💄","Beauty","Beauty"],
    ["💻","Electronics","Electronics"],["🏠","Home","Home & Kitchen"],["🧸","Toys","Sports"],
    ["🛒","Grocery","Grocery"],["🎁","More","All"]
  ];
  function addDeliveryStrip() {
    if ($("sckDeliveryStrip")) return;
    const head = document.querySelector(".head");
    if (!head) return;
    const strip = document.createElement("div");
    strip.id = "sckDeliveryStrip";
    strip.innerHTML = '<button type="button" id="sckDeliveryButton"><span>⌂</span><span><small>DELIVER TO</small><b id="sckDeliveryText">Choose your location</b></span><i>›</i></button><span class="sck-reward-pill">✦ <b>0</b></span>';
    head.insertAdjacentElement("afterend", strip);
    let place = "";
    try { place = localStorage.getItem("sck_delivery_location") || ""; } catch (_) {}
    if (place) $("sckDeliveryText").textContent = place;
    $("sckDeliveryButton").addEventListener("click", () => {
      const value = prompt("Delivery location / PIN code:", place || "");
      if (value === null) return;
      place = value.trim();
      $("sckDeliveryText").textContent = place || "Choose your location";
      try { localStorage.setItem("sck_delivery_location", place); } catch (_) {}
    });
  }
  function addCategoryRail() {
    if ($("sckCategoryRail")) return;
    const hero = document.querySelector(".hero");
    if (!hero) return;
    hero.id = "home";
    const rail = document.createElement("section");
    rail.id = "sckCategoryRail";
    rail.setAttribute("aria-label", "Quick shopping categories");
    rail.innerHTML = categories.map(([emoji,label,cat]) =>
      '<button type="button" data-category="'+safe(cat)+'"><span>'+emoji+'</span><b>'+safe(label)+'</b></button>'
    ).join("");
    hero.insertAdjacentElement("afterend", rail);
    rail.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-category]");
      if (!button) return;
      if (typeof window.setCat === "function") window.setCat(button.dataset.category);
      $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
      setActive("categories");
    });
  }
  function replaceBottomNav() {
    const old = $("sckBottomBar");
    if (old) old.remove();
    if ($("sckMarketBottomBar")) return;
    const nav = document.createElement("nav");
    nav.id = "sckMarketBottomBar";
    nav.setAttribute("aria-label","Main navigation");
    nav.innerHTML = [
      ["home","⌂","Home"],["categories","▦","Categories"],["offers","％","Offers"],
      ["account","♙","Account"],["cart","🛒","Cart"]
    ].map(([id,icon,label]) => '<button type="button" data-tab="'+id+'"><span class="sck-market-icon">'+icon+(id==="cart"?'<i id="sckMarketCartCount">0</i>':"")+'</span><small>'+label+'</small></button>').join("");
    document.body.appendChild(nav);
    nav.addEventListener("click", event => {
      const button = event.target.closest("button[data-tab]");
      if (!button) return;
      const tab = button.dataset.tab;
      setActive(tab);
      if (tab==="home") window.scrollTo({top:0,behavior:"smooth"});
      if (tab==="categories") $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
      if (tab==="offers") {
        $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
        const search = $("search");
        if (search) { search.value=""; window.renderProducts?.(); }
      }
      if (tab==="account") window.toggleAccount?.();
      if (tab==="cart") window.toggleCart?.();
    });
    const cart = $("cartCount");
    if (cart && typeof MutationObserver!=="undefined") new MutationObserver(updateCart).observe(cart,{childList:true,subtree:true,characterData:true});
    updateCart();
    setActive("home");
  }
  function setActive(tab) {
    document.querySelectorAll("#sckMarketBottomBar button").forEach(button => {
      const active=button.dataset.tab===tab;
      button.classList.toggle("is-active",active);
      if(active) button.setAttribute("aria-current","page"); else button.removeAttribute("aria-current");
    });
  }
  function updateCart() {
    const count = Number($("cartCount")?.textContent || 0);
    const badge = $("sckMarketCartCount");
    if (badge) { badge.textContent=count>99?"99+":String(count); badge.style.display=count?"grid":"none"; }
  }
  function polishSearch() {
    const input = $("search");
    if (input) {
      input.placeholder = "प्रोडक्ट ढूँढें — मोबाइल, फैशन, इलेक्ट्रॉनिक्स...";
      input.setAttribute("aria-label","Search products");
    }
    const title = document.querySelector(".hero h1");
    if (title) title.innerHTML = 'Har kharidaari,<br><span style="color:#ffca69">sabse kifayati!</span>';
  }
  function installStyles() {
    if ($("sckMarketplaceStyle")) return;
    const style=document.createElement("style");
    style.id="sckMarketplaceStyle";
    style.textContent=`
      #sckDeliveryStrip{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px max(15px,calc((100vw - 1180px)/2));background:linear-gradient(105deg,#fff1dc,#ffe8f2 58%,#f4eaff);border-bottom:1px solid #f2dce9}
      #sckDeliveryButton{display:flex;align-items:center;gap:9px;min-width:0;border:0;background:transparent;color:#28243a;text-align:left;padding:2px 0}
      #sckDeliveryButton>span:first-child{font-size:19px}
      #sckDeliveryButton>span:nth-child(2){display:grid;min-width:0}
      #sckDeliveryButton small{font-size:9px;letter-spacing:.7px;color:#777}
      #sckDeliveryButton b{font-size:12px;max-width:68vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #sckDeliveryButton i{font-style:normal;font-size:21px}
      .sck-reward-pill{background:#fff;border:1px solid #eee0d5;border-radius:20px;padding:7px 11px;font-size:12px;color:#5948d8}
      #sckCategoryRail{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;margin:20px 0 8px}
      #sckCategoryRail button{display:grid;justify-items:center;gap:6px;min-width:0;border:0;background:transparent;color:#303348;padding:7px 3px}
      #sckCategoryRail button span{display:grid;place-items:center;width:49px;height:49px;border-radius:16px;background:linear-gradient(145deg,#fff,#f0edff);box-shadow:0 4px 12px #26224a10;font-size:25px}
      #sckCategoryRail button b{font-size:11px;font-weight:700;text-align:center}
      #sckMarketBottomBar{display:none}
      @media(max-width:700px){
        body{padding-bottom:calc(78px + env(safe-area-inset-bottom))!important}
        #sckDeliveryStrip{padding:8px 15px}
        #sckCategoryRail{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:15px 0 4px}
        #sckCategoryRail button span{width:47px;height:47px}
        #sckCategoryRail button b{font-size:10px}
        #sckMarketBottomBar{position:fixed;z-index:120;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom));height:65px;display:grid;grid-template-columns:repeat(5,1fr);padding:5px 4px;background:#fff;border:1px solid #e3e5ed;border-radius:35px;box-shadow:0 5px 25px #151a3520}
        #sckMarketBottomBar button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;border:0;border-radius:25px;background:transparent;color:#53596b;font:inherit}
        #sckMarketBottomBar button.is-active{background:#edf0ff;color:#2458c8}
        #sckMarketBottomBar small{font-size:10px;font-weight:650}
        .sck-market-icon{position:relative;display:grid;place-items:center;height:27px;font-size:23px;line-height:1}
        .sck-market-icon i{position:absolute;right:-12px;top:-5px;display:none;min-width:17px;height:17px;place-items:center;padding:0 3px;border-radius:20px;background:#e54852;color:#fff;font-size:9px;font-style:normal}
        #catalog{scroll-margin-top:145px}
        #accountPanel,#cartPanel,#adminPanel{scroll-margin-top:130px;scroll-margin-bottom:90px}
      }
      @media(max-width:380px){#sckCategoryRail button span{width:42px;height:42px;font-size:22px}#sckCategoryRail button b{font-size:9px}}
    `;
    document.head.appendChild(style);
  }
  function init() {
    installStyles();
    addDeliveryStrip();
    addCategoryRail();
    replaceBottomNav();
    polishSearch();
    window.addEventListener("scroll",()=>{
      if (window.scrollY<150) setActive("home");
    },{passive:true});
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",init);
  else init();
})();
