(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const state = { min:"", max:"", categories:[], stock:false, sale:false, sort:"recommended", open:false };
  const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getProducts = () => (typeof products !== "undefined" ? products : []).filter((p) => !/^test product$/i.test(String(p.name||"").trim()) && !/demo product/i.test(String(p.name||"")));
  const productById = (id) => getProducts().find((p) => String(p.id) === String(id));
  const imageUrls = (p) => {
    const values = [p.image_url, ...(Array.isArray(p.gallery_images) ? p.gallery_images : [])];
    return [...new Set(values.map((v) => String(v || "").trim()).filter((v) => /^https:\/\//i.test(v)))];
  };
  const iconFor = (p) => {
    const name = String(p?.name || "").toLowerCase();
    const cat = String(p?.cat || p?.category || "").trim();
    if (/earbud|headphone|headset/.test(name)) return "🎧";
    if (/watch/.test(name)) return "⌚";
    if (/speaker/.test(name)) return "🔊";
    return ({"Electronics":"📱","Fashion":"👕","Home & Kitchen":"🏠","Beauty":"✨","Grocery":"🛒","Sports":"⚽","Accessories":"🎒"}[cat] || "🛍️");
  };
  const discount = (p) => {
    const old = Number(p?.old || p?.old_price || 0), price = Number(p?.price || 0);
    return old > price && old > 0 ? Math.round((old-price)*100/old) : 0;
  };
  const categoryList = () => {
    const all = getProducts().map((p) => String(p.cat || p.category || "").trim()).filter(Boolean);
    return [...new Set(all)].sort((a,b)=>a.localeCompare(b));
  };
  function readUrlState() {
    const params = new URLSearchParams(location.search);
    const savedQuery=params.get("sck_q");if(savedQuery!==null&&$("search"))$("search").value=savedQuery;
    state.min = params.get("sck_min") || "";
    state.max = params.get("sck_max") || "";
    state.stock = params.get("sck_stock") === "1";
    state.sale = params.get("sck_sale") === "1";
    state.sort = ["recommended","price-low","price-high","newest"].includes(params.get("sck_sort")) ? params.get("sck_sort") : "recommended";
    state.categories = (params.get("sck_categories") || "").split(",").map((v)=>v.trim()).filter(Boolean);
    if (!state.categories.length && params.get("sck_cat")) state.categories = [params.get("sck_cat")];
  }
  function writeUrlState() {
    const url = new URL(location.href);
    const set = (key,value) => value ? url.searchParams.set(key,value) : url.searchParams.delete(key);
    set("sck_min",state.min); set("sck_max",state.max);
    set("sck_stock",state.stock?"1":""); set("sck_sale",state.sale?"1":"");
    set("sck_sort",state.sort==="recommended"?"":state.sort);
    set("sck_categories",state.categories.join(","));
    set("sck_q",String($("search")?.value||"").trim());
    history.replaceState(history.state,"",url.pathname+url.search+url.hash);
  }
  function mountToolbar() {
    const sections = document.querySelectorAll("#catalog .section");
    const heading = sections[1];
    if (!heading) return;
    $("sckCatalogToolsV2")?.remove();
    $("sckCatalogPanelV2")?.remove();
    $("sckActiveFiltersV2")?.remove();
    const tools = document.createElement("div");
    tools.id = "sckCatalogToolsV2";
    tools.className = "sck-catalog-tools-v2";
    tools.innerHTML =
      '<button type="button" id="sckFilterOpenV2" aria-expanded="false" aria-controls="sckCatalogPanelV2">⚙ Filters <span id="sckFilterCountV2" hidden>0</span></button>' +
      '<span id="sckCatalogSummaryV2" aria-live="polite"></span>' +
      '<label class="sck-sort-v2">Sort <select id="sckSortSelectV2" aria-label="Sort products"><option value="recommended">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="newest">Newest first</option></select></label>';
    heading.insertAdjacentElement("afterend",tools);
    const panel = document.createElement("section");
    panel.id = "sckCatalogPanelV2";
    panel.className = "sck-catalog-panel-v2";
    panel.setAttribute("aria-label","Product filters");
    panel.hidden = true;
    panel.innerHTML =
      '<div class="sck-filter-v2-head"><div><b>Find the right product</b><small>Combine filters to narrow your results.</small></div><button type="button" id="sckFilterCloseV2" aria-label="Close filters">✕</button></div>' +
      '<div class="sck-filter-v2-grid"><label>Minimum price (₹)<input id="sckMinV2" type="number" min="0" inputmode="numeric" placeholder="0"></label><label>Maximum price (₹)<input id="sckMaxV2" type="number" min="0" inputmode="numeric" placeholder="No limit"></label></div>' +
      '<div class="sck-filter-v2-categories"><b>Categories</b><div id="sckCategoryChecksV2"></div></div>' +
      '<div class="sck-filter-v2-toggles"><label><input id="sckStockV2" type="checkbox"> In stock only</label><label><input id="sckSaleV2" type="checkbox"> On sale only</label></div>' +
      '<div class="sck-filter-v2-actions"><button type="button" id="sckFilterClearV2">Clear all</button><button type="button" id="sckFilterApplyV2">Show products</button></div>';
    tools.insertAdjacentElement("afterend",panel);
    const chips=document.createElement("div");chips.id="sckActiveFiltersV2";chips.className="sck-active-filters-v2";panel.insertAdjacentElement("afterend",chips);
    $("sckFilterOpenV2").onclick=()=>togglePanel();
    $("sckFilterCloseV2").onclick=()=>togglePanel(false);
    $("sckFilterApplyV2").onclick=applyFilters;
    $("sckFilterClearV2").onclick=clearFilters;
    $("sckSortSelectV2").onchange=(e)=>{state.sort=e.target.value;renderCatalog();};
    $("sckMinV2").value=state.min; $("sckMaxV2").value=state.max;
    $("sckStockV2").checked=state.stock; $("sckSaleV2").checked=state.sale;
    buildCategoryChecks();
    $("sckSortSelectV2").value=state.sort;
    updateFilterUi();
  }
  function buildCategoryChecks() {
    const root=$("sckCategoryChecksV2"); if(!root)return;
    const cats=categoryList();
    root.innerHTML=cats.length?cats.map((c)=>'<label><input type="checkbox" value="'+esc(c)+'" '+(state.categories.includes(c)?"checked":"")+'><span>'+esc(c)+'</span></label>').join(""):'<small>Categories will appear when products are added.</small>';
  }
  function togglePanel(force) {
    const panel=$("sckCatalogPanelV2"); if(!panel)return;
    state.open=typeof force==="boolean"?force:!state.open;
    panel.hidden=!state.open;
    $("sckFilterOpenV2").setAttribute("aria-expanded",String(state.open));
  }
  function readFilterInputs() {
    state.min=$("sckMinV2").value.trim();
    state.max=$("sckMaxV2").value.trim();
    state.stock=$("sckStockV2").checked;
    state.sale=$("sckSaleV2").checked;
    state.categories=[...document.querySelectorAll("#sckCategoryChecksV2 input:checked")].map(x=>x.value);
  }
  function applyFilters() {
    readFilterInputs();
    const min=state.min===""?null:Number(state.min),max=state.max===""?null:Number(state.max);
    if((min!==null&&(!Number.isFinite(min)||min<0))||(max!==null&&(!Number.isFinite(max)||max<0))){alert("Enter a valid non-negative price.");return;}
    if(min!==null&&max!==null&&min>max){alert("Minimum price maximum price se zyada nahi ho sakti.");return;}
    if(typeof category!=="undefined")category="All";
    window.renderCats?.();
    togglePanel(false);
    renderCatalog();
  }
  function clearFilters() {
    state.min="";state.max="";state.stock=false;state.sale=false;state.categories=[];state.sort="recommended";
    $("sckMinV2").value="";$("sckMaxV2").value="";$("sckStockV2").checked=false;$("sckSaleV2").checked=false;$("sckSortSelectV2").value="recommended";
    window.setCat?.("All");
    buildCategoryChecks();togglePanel(false);renderCatalog();
  }
  function updateFilterUi(count,total) {
    const n=(state.min!==""?1:0)+(state.max!==""?1:0)+(state.stock?1:0)+(state.sale?1:0)+(state.categories.length?1:0);
    const badge=$("sckFilterCountV2");if(badge){badge.textContent=String(n);badge.hidden=n===0;}
    const summary=$("sckCatalogSummaryV2");if(summary&&Number.isFinite(count))summary.textContent=count+" of "+total+" products";
    const chips=$("sckActiveFiltersV2");
    if(chips){
      const values=[];
      if(state.min!=="")values.push({key:"min",label:"Min ₹"+state.min});
      if(state.max!=="")values.push({key:"max",label:"Max ₹"+state.max});
      if(state.stock)values.push({key:"stock",label:"In stock"});
      if(state.sale)values.push({key:"sale",label:"On sale"});
      state.categories.forEach(c=>values.push({key:"category",value:c,label:c}));
      chips.innerHTML=values.map(v=>'<button type="button" data-remove-filter="'+esc(v.key)+'" '+(v.value?'data-filter-value="'+esc(v.value)+'"':'')+'>'+esc(v.label)+' ×</button>').join("");
      chips.hidden=!values.length;
      chips.onclick=(e)=>{
        const b=e.target.closest("[data-remove-filter]");if(!b)return;
        const k=b.dataset.removeFilter;
        if(k==="min"){state.min="";$("sckMinV2").value="";}
        if(k==="max"){state.max="";$("sckMaxV2").value="";}
        if(k==="stock"){state.stock=false;$("sckStockV2").checked=false;}
        if(k==="sale"){state.sale=false;$("sckSaleV2").checked=false;}
        if(k==="category"){state.categories=state.categories.filter(x=>x!==b.dataset.filterValue);buildCategoryChecks();}
        renderCatalog();
      };
    }
  }
  function renderCatalog() {
    const root=$("products"); if(!root)return;
    const all=getProducts();
    const loadState=window.sckProductsLoadState||"loading";
    if(!all.length&&loadState==="loading"){
      root.innerHTML='<div class="sck-catalog-status" role="status"><span class="sck-catalog-spinner" aria-hidden="true"></span><b>स्टोर के products लोड हो रहे हैं…</b><small>Live catalogue se products aa rahe hain.</small></div>';
      const countEl=$("resultCount");if(countEl)countEl.textContent="Loading…";
      updateFilterUi(0,0);return;
    }
    if(!all.length&&loadState==="error"){
      root.innerHTML='<div class="sck-catalog-status is-error" role="alert"><span aria-hidden="true">⚠️</span><b>Products abhi load nahi ho paaye</b><small>Internet connection check karke dobara try karein.</small><button type="button" id="sckRetryProducts">Retry products</button></div>';
      const countEl=$("resultCount");if(countEl)countEl.textContent="Unavailable";
      updateFilterUi(0,0);return;
    }
    const query=String($("search")?.value||"").trim().toLowerCase();
    const min=state.min===""?null:Number(state.min),max=state.max===""?null:Number(state.max);
    let rows=all.filter((p)=>{
      const name=String(p.name||"").toLowerCase();
      const cat=String(p.cat||p.category||"").toLowerCase();
      const desc=String(p.desc||p.description||"").toLowerCase();
      const searchable=[name,cat,desc].join(" ");
      if(query&&!searchable.includes(query))return false;
      if(state.categories.length&&!state.categories.includes(p.cat||p.category))return false;
      if(!state.categories.length&&typeof category!=="undefined"&&category!=="All"&&(p.cat||p.category)!==category)return false;
      if(min!==null&&Number(p.price)<min)return false;
      if(max!==null&&Number(p.price)>max)return false;
      if(state.stock&&Number(p.stock??0)<=0)return false;
      if(state.sale&&discount(p)<=0)return false;
      return true;
    });
    if(state.sort==="price-low")rows.sort((a,b)=>Number(a.price)-Number(b.price));
    else if(state.sort==="price-high")rows.sort((a,b)=>Number(b.price)-Number(a.price));
    else if(state.sort==="newest")rows.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
    const countEl=$("resultCount");if(countEl)countEl.textContent=rows.length+" products";
    updateFilterUi(rows.length,all.length);writeUrlState();
    root.innerHTML=rows.length?rows.map(productCard).join(""):'<div class="sck-catalog-empty"><span>🔎</span><b>No matching products</b><p>Try changing your search or clearing one of the filters.</p><button type="button" id="sckNoResultsClear">Clear filters</button></div>';
  }
  function productCard(p) {
    const imgs=imageUrls(p),src=imgs[0],id=esc(p.id),name=esc(p.name||"Product");
    const stock=Number(p.stock??0),inCart=Number((typeof cart!=="undefined"?cart:{})[p.id]||0),remaining=Math.max(0,stock-inCart);
    const stockText=stock<=0?"Out of stock":remaining<=0?"Available units in cart":remaining<=5?"Only "+remaining+" left":"In stock";
    const sale=discount(p),saved=isSaved(p.id);
    const image=src?'<img class="sck-catalog-image" src="'+esc(src)+'" alt="'+name+'" loading="lazy" decoding="async" width="640" height="640">':'<span class="sck-product-placeholder" aria-label="Product photo coming soon"><b>'+iconFor(p)+'</b><small>Photo coming soon</small></span>';
    return '<article class="card sck-product-card" data-sck-decorated="1" data-product-id="'+id+'"><div class="photo sck-catalog-media"><button type="button" class="sck-product-image-button" data-view-product="'+id+'" aria-label="View '+name+'">'+image+'</button>'+(sale?'<span class="sck-discount-tag">'+sale+'% OFF</span>':"")+'<span class="sck-stock-tag '+(stock<=0?"is-out":remaining<=0?"is-low":stock<=5?"is-low":"")+'">'+stockText+'</span></div><div class="details sck-product-details"><div class="sck-product-category">'+esc(p.cat||p.category||"Shopping")+'</div><h3>'+name+'</h3><p class="sck-product-description">'+esc(p.desc||p.description||"")+'</p><div class="sck-price-row"><strong>'+money(p.price)+'</strong>'+(Number(p.old||p.old_price)>Number(p.price)?'<del>'+money(p.old||p.old_price)+'</del>':"")+'</div><div class="sck-product-actions"><button type="button" class="btn add" data-add-product="'+id+'" '+(remaining<=0?"disabled":"")+'>Add to cart</button><button type="button" class="sck-view-btn" data-view-product="'+id+'">View details</button><button type="button" class="sck-save-btn '+(saved?"is-saved":"")+'" data-save-product="'+id+'" aria-label="'+(saved?"Remove from wishlist":"Save to wishlist")+'">'+(saved?"♥ Saved":"♡ Save")+'</button></div></div></article>';
  }
  function isSaved(id) {
    try { const v=JSON.parse(localStorage.getItem("sck_wishlist")||"[]");return Array.isArray(v)&&v.map(String).includes(String(id)); } catch(_){return false;}
  }
  function toggleSaved(id) {
    let list=[];try{list=JSON.parse(localStorage.getItem("sck_wishlist")||"[]");if(!Array.isArray(list))list=[];}catch(_){}
    const key=String(id),index=list.map(String).indexOf(key),wasSaved=index>=0;
    if(wasSaved)list.splice(index,1);else list.push(key);
    localStorage.setItem("sck_wishlist",JSON.stringify(list));
    return !wasSaved;
  }
  function fallbackHtml(p) {
    return '<div class="sck-product-placeholder sck-product-placeholder-large"><span>'+iconFor(p)+'</span><small>Photo coming soon</small></div>';
  }
  function ensureModal() {
    let overlay=$("sckProductDetailV2");if(overlay)return overlay;
    overlay=document.createElement("div");overlay.id="sckProductDetailV2";overlay.className="sck-product-detail-backdrop";
    overlay.innerHTML='<section class="sck-product-detail" role="dialog" aria-modal="true" aria-labelledby="sckProductTitleV2" tabindex="-1"><header class="sck-product-detail-head"><div><small>SMART CHEAP KART · PRODUCT</small><b>Product details</b></div><button type="button" id="sckProductCloseV2" aria-label="Close product details">✕</button></header><div id="sckProductDetailBodyV2"></div></section>';
    document.body.appendChild(overlay);
    overlay.addEventListener("click",(e)=>{if(e.target===overlay)closeProduct();});
    $("sckProductCloseV2").onclick=closeProduct;
    return overlay;
  }
  let previousFocus=null,activeProduct=null,activeGallery=[];
  function openProduct(id) {
    const p=productById(id);if(!p)return;
    activeProduct=p;activeGallery=imageUrls(p);previousFocus=document.activeElement;
    const overlay=ensureModal(),body=$("sckProductDetailBodyV2"),stock=Number(p.stock??0);
    const inCart=Number((typeof cart!=="undefined"?cart:{})[p.id]||0),remaining=Math.max(0,stock-inCart),sale=discount(p);
    const gallery=activeGallery.length?'<div class="sck-product-gallery-main" id="sckGalleryMainV2"><img src="'+esc(activeGallery[0])+'" alt="'+esc(p.name)+'"></div>':('<div class="sck-product-gallery-main is-placeholder">'+fallbackHtml(p)+'</div>');
    const thumbs=activeGallery.length>1?'<div class="sck-product-gallery-thumbs">'+activeGallery.map((u,i)=>'<button type="button" data-gallery-image="'+i+'" class="'+(i===0?"is-active":"")+'" aria-label="View image '+(i+1)+'"><img src="'+esc(u)+'" alt=""></button>').join("")+'</div>':"";
    const stockLabel=stock<=0?"Currently unavailable":remaining<=0?"All available units are already in your cart":stock<=5?"Only "+stock+" in stock":"In stock";
    body.innerHTML='<div class="sck-product-detail-grid"><div class="sck-product-gallery">'+gallery+thumbs+'</div><div class="sck-product-information"><div class="sck-product-category">'+esc(p.cat||p.category||"Shopping")+'</div><h2 id="sckProductTitleV2">'+esc(p.name)+'</h2><p class="sck-product-description">'+esc(p.desc||p.description||"Product details will be updated by the store.")+'</p><div class="sck-product-price-large">'+money(p.price)+' '+(Number(p.old||p.old_price)>Number(p.price)?'<del>'+money(p.old||p.old_price)+'</del>':"")+(sale?'<span>'+sale+'% OFF</span>':"")+'</div><div class="sck-product-stock-line '+(stock<=0?"is-out":stock<=5?"is-low":"")+'"><i></i><b>'+stockLabel+'</b></div><div class="sck-product-facts"><div><small>Payment</small><b>Cash on Delivery</b></div><div><small>Ordering</small><b>Secure account checkout</b></div></div><div class="sck-product-quantity"><span>Quantity · '+remaining+' available to add</span><div><button type="button" id="sckQtyMinusV2" aria-label="Decrease quantity" '+(remaining<=0?"disabled":"")+' >−</button><output id="sckQtyV2">'+(remaining>0?1:0)+'</output><button type="button" id="sckQtyPlusV2" aria-label="Increase quantity" '+(remaining<=0?"disabled":"")+' >+</button></div></div><div class="sck-product-detail-actions"><button type="button" id="sckAddV2" '+(remaining<=0?"disabled":"")+' >Add to cart</button><button type="button" id="sckBuyV2" '+(remaining<=0?"disabled":"")+' >Buy now</button><button type="button" id="sckShareV2">Share</button></div><div class="sck-product-trust-note">Price and stock are read from the current store catalogue. Final delivery and availability details are confirmed before dispatch.</div></div></div><section class="sck-product-reviews-v2" id="sckProductReviews" aria-label="Product reviews"></section>';
    let qty=remaining>0?1:0;
    const out=$("sckQtyV2");
    $("sckQtyMinusV2").onclick=()=>{qty=Math.max(remaining>0?1:0,qty-1);out.textContent=String(qty);};
    $("sckQtyPlusV2").onclick=()=>{qty=Math.min(remaining,qty+1);out.textContent=String(qty);};
    const add=()=>{if(qty<1)return;for(let i=0;i<qty;i++)window.addCart?.(p.id);};
    $("sckAddV2").onclick=()=>{add();closeProduct();};
    $("sckBuyV2").onclick=()=>{add();closeProduct();window.sckNavigate?.("cart");};
    $("sckShareV2").onclick=shareProduct;
    body.querySelectorAll("[data-gallery-image]").forEach((b)=>b.onclick=()=>setGalleryImage(Number(b.dataset.galleryImage)));
    overlay.style.display="grid";document.body.classList.add("sck-product-modal-open");
    overlay.querySelector(".sck-product-detail").focus();
    window.sckLoadProductReviews?.(p.id);
    const url=new URL(location.href);url.searchParams.set("product",String(p.id));history.replaceState(history.state,"",url.pathname+url.search+url.hash);
  }
  function setGalleryImage(index) {
    if(!activeGallery[index]||!activeProduct)return;
    const main=$("sckGalleryMainV2");if(!main)return;
    main.innerHTML='<img src="'+esc(activeGallery[index])+'" alt="'+esc(activeProduct.name)+'">';
    document.querySelectorAll("[data-gallery-image]").forEach((b)=>b.classList.toggle("is-active",Number(b.dataset.galleryImage)===index));
  }
  function shareProduct() {
    if(!activeProduct)return;
    const url=new URL(location.href);url.searchParams.set("product",String(activeProduct.id));
    const data={title:activeProduct.name,text:"Smart Cheap Kart · "+activeProduct.name,url:url.toString()};
    if(navigator.share){navigator.share(data).catch(()=>{});}
    else if(navigator.clipboard?.writeText){navigator.clipboard.writeText(url.toString()).then(()=>alert("Product link copied."),()=>alert(url.toString()));}
    else alert(url.toString());
  }
  function closeProduct() {
    const overlay=$("sckProductDetailV2");if(!overlay)return;
    overlay.style.display="none";document.body.classList.remove("sck-product-modal-open");
    const url=new URL(location.href);url.searchParams.delete("product");history.replaceState(history.state,"",url.pathname+url.search+url.hash);
    previousFocus?.focus?.();activeProduct=null;activeGallery=[];
  }
  function bindEvents() {
    const root=$("products");if(root&&!root.dataset.sckCatalogBound){
      root.dataset.sckCatalogBound="1";
      root.addEventListener("click",(event)=>{
        if(event.target.closest("#sckRetryProducts")){window.loadSupabaseProducts?.();return;}
        const view=event.target.closest("[data-view-product]");if(view){openProduct(view.dataset.viewProduct);return;}
        const add=event.target.closest("[data-add-product]");if(add&&!add.disabled){const p=productById(add.dataset.addProduct);if(p){window.addCart?.(p.id);add.textContent="Added";setTimeout(()=>{if(add.isConnected)add.textContent="Add to cart";},1100);}return;}
        const save=event.target.closest("[data-save-product]");if(save){const isNowSaved=toggleSaved(save.dataset.saveProduct);save.textContent=isNowSaved?"♥ Saved":"♡ Save";save.classList.toggle("is-saved",isNowSaved);save.setAttribute("aria-label",isNowSaved?"Remove from wishlist":"Save to wishlist");}
        if(event.target.closest("#sckNoResultsClear"))clearFilters();
      });
      root.addEventListener("error",(event)=>{
        const img=event.target;if(!(img instanceof HTMLImageElement)||!img.classList.contains("sck-catalog-image"))return;
        const card=img.closest("[data-product-id]"),p=card?productById(card.dataset.productId):null;
        const span=document.createElement("span");span.className="sck-product-placeholder";span.textContent=iconFor(p||{});
        img.replaceWith(span);
      },true);
    }
    document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&$("sckProductDetailV2")?.style.display==="grid")closeProduct();});
  }
  function restoreFromUrl() {
    const id=new URLSearchParams(location.search).get("product");
    if(id){const p=productById(id);if(p)openProduct(id);}
  }
  function enforceSupportedSearchPrompt() {
    const input=$("search");
    if(!input)return;
    const prompt="प्रोडक्ट या कैटेगरी खोजें...";
    input.placeholder=prompt;
    input.setAttribute("aria-label",prompt);
    if(!document.documentElement.dataset.sckSearchPromptGuard){
      document.documentElement.dataset.sckSearchPromptGuard="1";
      const observer=new MutationObserver(()=>{
        if(input.placeholder!==prompt)input.placeholder=prompt;
        if(input.getAttribute("aria-label")!==prompt)input.setAttribute("aria-label",prompt);
      });
      observer.observe(input,{attributes:true,attributeFilter:["placeholder","aria-label"]});
    }
  }

  function init() {
    enforceSupportedSearchPrompt();
    readUrlState();
    if(typeof category!=="undefined")category=state.categories.length===1?state.categories[0]:"All";
    mountToolbar();
    bindEvents();
    window.setCat=function(value){
      if(typeof category!=="undefined")category=value;
      state.categories=value==="All"?[]:[value];
      window.renderCats?.();
      buildCategoryChecks();
      renderCatalog();
    };
    renderCatalog.__sckCatalogFilters=true;
    window.renderProducts=renderCatalog;
    window.sckOpenProduct=openProduct;
    window.openDetails=openProduct;
    $("search")?.addEventListener("input",renderCatalog);

    window.addEventListener("popstate",()=>{
      readUrlState();
      if(typeof category!=="undefined")category=state.categories.length===1?state.categories[0]:"All";
      if($("sckMinV2")){
        $("sckMinV2").value=state.min;
        $("sckMaxV2").value=state.max;
        $("sckStockV2").checked=state.stock;
        $("sckSaleV2").checked=state.sale;
        $("sckSortSelectV2").value=state.sort;
        buildCategoryChecks();
        window.renderCats?.();
      }
      renderCatalog();
      const id=new URLSearchParams(location.search).get("product");
      if(id)restoreFromUrl();
      else if($("sckProductDetailV2")?.style.display==="grid")closeProduct();
    });

    document.addEventListener("error",(event)=>{
      const img=event.target;
      if(!(img instanceof HTMLImageElement)||!img.closest("#sckProductDetailV2"))return;
      const wrap=img.closest(".sck-product-gallery-main");
      if(!wrap)return;
      const fallback=document.createElement("div");
      fallback.className="sck-product-placeholder sck-product-placeholder-large";
      fallback.textContent=iconFor(activeProduct||{});
      img.replaceWith(fallback);
    },true);

    const priorAdd=window.addCart;
    if(typeof priorAdd==="function"&&!priorAdd.__sckStockGuard){
      const guardedAdd=function(id){
        const p=productById(id);
        const inCart=Number((typeof cart!=="undefined"?cart:{})[id]||0);
        const stock=Number(p?.stock??0);
        if(!p||inCart>=stock){alert("Is product ka available stock cart mein pehle se add hai.");return;}
        return priorAdd.call(this,id);
      };
      guardedAdd.__sckStockGuard=true;
      window.addCart=guardedAdd;
    }
    const priorQty=window.changeQty;
    if(typeof priorQty==="function"&&!priorQty.__sckStockGuard){
      const guardedQty=function(id,amount){
        const p=productById(id);
        const stock=Number(p?.stock??0);
        const current=Number((typeof cart!=="undefined"?cart:{})[id]||0);
        if(Number(amount)>0&&current+Number(amount)>stock){
          alert("Available stock se zyada quantity nahi add kar sakte.");
          return;
        }
        return priorQty.call(this,id,amount);
      };
      guardedQty.__sckStockGuard=true;
      window.changeQty=guardedQty;
    }

    const priorLoad=window.loadSupabaseProducts;
    if(typeof priorLoad==="function"&&!priorLoad.__sckCatalogV2){
      const wrapped=async function(...args){
        const result=await priorLoad.apply(this,args);
        buildCategoryChecks();
        renderCatalog();
        restoreFromUrl();
        return result;
      };
      wrapped.__sckCatalogV2=true;
      window.loadSupabaseProducts=wrapped;
    }
    window.addEventListener("sck:page-changed",(event)=>{
      enforceSupportedSearchPrompt();
      if(event.detail?.page==="home"){
        mountToolbar();
        window.renderProducts=renderCatalog;
        renderCatalog();
      }
    });
    setTimeout(()=>{mountToolbar();buildCategoryChecks();renderCatalog();restoreFromUrl();},900);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();