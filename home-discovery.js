(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN");
  const categoryIcons = {
    "Electronics":"📱","Fashion":"👕","Beauty":"✨","Home & Kitchen":"🏠",
    "Grocery":"🛍️","Sports":"⚽","Accessories":"🎒","Books":"📚"
  };
  const validProducts = () => {
    try {
      if (!Array.isArray(products)) return [];
      return products.filter((p) => {
        const name = String(p?.name || "").trim();
        return name && !/^test product$/i.test(name) && !/demo product/i.test(name);
      });
    } catch (_) { return []; }
  };

  function enhanceSearch() {
    const wrap = document.querySelector(".search");
    const input = $("search");
    if (!wrap || !input) return;
    input.placeholder = "प्रोडक्ट, ब्रांड या कैटेगरी खोजें...";
    input.setAttribute("aria-label", "प्रोडक्ट, ब्रांड या कैटेगरी खोजें");
    if ($("sckSearchSubmit")) return;
    const button = document.createElement("button");
    button.id = "sckSearchSubmit";
    button.type = "button";
    button.textContent = "खोजें";
    button.setAttribute("aria-label", "खोजे गए प्रोडक्ट दिखाएँ");
    button.addEventListener("click", () => {
      window.renderProducts?.();
      $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        button.click();
      }
    });
    wrap.appendChild(button);
  }

  function refreshCategoryRail(items) {
    const rail = $("sckCategoryRail");
    if (!rail) return;
    const definitions = [
      {label:"Electronics",category:"Electronics",icon:"📱"},
      {label:"Fashion",category:"Fashion",icon:"👕"},
      {label:"Beauty",category:"Beauty",icon:"✨"},
      {label:"Home & Kitchen",category:"Home & Kitchen",icon:"🏠"},
      {label:"Grocery",category:"Grocery",icon:"🛒"},
      {label:"Sports",category:"Sports",icon:"⚽"},
      {label:"Accessories",category:"Accessories",icon:"🎒"}
    ];
    const tiles = [
      {label:"सभी प्रोडक्ट",category:"All",icon:"✦",count:items.length,active:true},
      ...definitions.map((entry) => ({
        ...entry,
        count:items.filter((p) => String(p.cat || p.category || "") === entry.category).length
      }))
    ];
    rail.innerHTML = tiles.map((entry) => {
      const disabled = !entry.active && entry.count === 0;
      return '<button type="button" data-category="' + esc(entry.category) + '"' +
        (disabled ? ' disabled aria-disabled="true" class="is-coming-soon"' : '') +
        '><span>' + entry.icon + '</span><b>' + esc(entry.label) + '</b><small>' +
        (disabled ? 'जल्द आ रहा है' : (entry.count + ' प्रोडक्ट')) +
        '</small></button>';
    }).join("");
    rail.setAttribute("aria-label", "उपलब्ध और आने वाली प्रोडक्ट कैटेगरी");
    const coming = $("sckHomeComing");
    if (coming) coming.innerHTML =
      '<span aria-hidden="true">＋</span><span><strong>नई कैटेगरी पर काम जारी है</strong>' +
      'अभी Electronics में वास्तविक products उपलब्ध हैं। बाकी categories inventory आने पर खुलेंगी।</span>';
    try {
      const availableCategories = [...new Set(items.map((p) =>
        String(p.cat || p.category || "").trim()).filter(Boolean))];
      if (Array.isArray(cats)) cats.splice(0, cats.length, "All", ...availableCategories);
      if (typeof window.renderCats === "function") window.renderCats();
    } catch (_) {}
  }
  function productMarkup(p) {
    const id = esc(p.id);
    const image = String(p.image_url || "").trim();
    const name = String(p.name || "");
    const fallbackIcon = /earbud|headphone|headset|audio/i.test(name) ? "🎧"
      : /mobile|phone|smartphone/i.test(name) ? "📱"
      : /shoe|sandal|footwear/i.test(name) ? "👟"
      : /watch/i.test(name) ? "⌚"
      : /book/i.test(name) ? "📚"
      : (p.emoji && !/🛍|🛒/.test(p.emoji) ? p.emoji : (categoryIcons[p.cat || p.category] || "📦"));
    const media = image.startsWith("https://")
      ? '<img data-product-image="true" src="' + esc(image) + '" alt="' + esc(p.name) + '" width="360" height="360" loading="lazy" decoding="async">'
      : '<div class="sck-home-product-placeholder" role="img" aria-label="' + esc(p.name) + ' photo not uploaded"><span aria-hidden="true">' + fallbackIcon + '</span><small>फोटो जल्द जोड़ी जाएगी</small></div>';
    const price = Number(p.price || 0);
    const old = Number(p.old ?? p.old_price ?? 0);
    const discount = old > price && old > 0 ? Math.round((old - price) * 100 / old) : 0;
    const stock = Number(p.stock);
    const stockLabel = Number.isFinite(stock) ? (stock > 0 ? "स्टॉक उपलब्ध" : "अभी उपलब्ध नहीं") : "ऑर्डर से पहले पुष्टि";
    return '<article class="sck-home-product" data-id="' + id + '">' +
      '<div class="sck-home-product-media">' + media +
      '<span class="sck-home-stock" style="' + (Number.isFinite(stock) && stock <= 0 ? 'background:#fff0f0;color:#b42318' : '') + '">' + stockLabel + '</span></div>' +
      '<div class="sck-home-product-body"><b>' + esc(p.name) + '</b>' +
      '<div class="sck-home-product-price">' + money(price) + (old > price ? '<del>' + money(old) + '</del>' : '') + '</div>' +
      (discount ? '<span class="sck-home-product-discount">' + discount + '% बचत</span>' : '') +
      '<div class="sck-home-product-actions"><button type="button" class="sck-home-add" data-action="add" ' +
      (Number.isFinite(stock) && stock <= 0 ? 'disabled' : '') + '>कार्ट में डालें</button>' +
      '<button type="button" class="sck-home-view" data-action="view">देखें</button></div></div></article>';
  }

  function mount() {
    const home = $("sckViewHome") || document.querySelector("main.wrap");
    const hero = document.querySelector(".hero");
    if (!home || !hero) return;
    let root = $("sckHomeDiscovery");
    if (!root) {
      root = document.createElement("section");
      root.id = "sckHomeDiscovery";
      root.setAttribute("aria-label", "प्रोडक्ट सुझाव और ऑफर");
      root.innerHTML =
        '<section class="sck-home-shelf" id="sckHomePicks">' +
          '<div class="sck-home-heading"><div><span class="sck-home-eyebrow">LIVE STORE CATALOGUE</span>' +
          '<h2>अभी उपलब्ध प्रोडक्ट</h2><p>स्टोर में मौजूद प्रोडक्ट देखें और सीधे कार्ट में जोड़ें।</p></div>' +
          '<button type="button" class="sck-home-see-all" data-home-catalog>सभी देखें →</button></div>' +
          '<div class="sck-home-product-rail" id="sckHomeProductRail" aria-live="polite"></div>' +
        '</section>' +
        '<section class="sck-home-shelf" id="sckHomeDeals" hidden>' +
          '<div class="sck-home-heading"><div><span class="sck-home-eyebrow">REAL OFFERS</span>' +
          '<h2>आज के ऑफर</h2><p>केवल उन्हीं प्रोडक्ट पर छूट जो कैटलॉग में दर्ज है।</p></div></div>' +
          '<div class="sck-home-product-rail" id="sckHomeDealsRail"></div>' +
        '</section>' +
        '<section class="sck-home-service-strip" id="sckHomeServiceStrip" aria-label="Shopping information">' +
          '<article><span>💵</span><div><b>Cash on Delivery</b><small>डिलीवरी पर भुगतान करें</small></div></article>' +
          '<article><span>🔒</span><div><b>Secure checkout</b><small>अपने अकाउंट से सुरक्षित ऑर्डर</small></div></article>' +
          '<article><span>📦</span><div><b>Order tracking</b><small>Account में ऑर्डर की स्थिति देखें</small></div></article>' +
        '</section>' +
        '<div class="sck-home-coming" id="sckHomeComing"><span>＋</span><span>' +
          '<strong>और कैटेगरी जल्द आ रही हैं</strong>नई कैटेगरी तभी खुलेंगी जब उनके वास्तविक प्रोडक्ट जोड़े जाएँगे।</span></div>';
      const support = $("sckHomeSupportLink");
      const trust = document.querySelector(".trustbar");
      const rail = $("sckCategoryRail");
      const anchor = rail || hero;
      anchor.insertAdjacentElement("afterend", root);
    }

    const items = validProducts();
    refreshCategoryRail(items);
    const available = items.filter((p) => !Number.isFinite(Number(p.stock)) || Number(p.stock) > 0);
    const picksSection = $("sckHomePicks");
    const picks = $("sckHomeProductRail");
    // Show the real catalogue even while the shop is still small.
    const showSmartPicks = available.length >= 1;
    if (picksSection) picksSection.hidden = !showSmartPicks;
    if (picks) {
      picks.innerHTML = showSmartPicks
        ? available.slice(0, Math.min(6, available.length)).map(productMarkup).join("")
        : '<div class="sck-home-empty">अभी खरीदने योग्य प्रोडक्ट उपलब्ध नहीं हैं। कृपया बाद में देखें।</div>';
    }
    const deals = items.filter((p) => {
      const old = Number(p.old ?? p.old_price ?? 0);
      return old > Number(p.price || 0) && old > 0;
    });
    const dealsSection = $("sckHomeDeals");
    if (dealsSection) {
      dealsSection.hidden = deals.length === 0;
      const dealRail = $("sckHomeDealsRail");
      if (dealRail) dealRail.innerHTML = deals.slice(0, 8).map(productMarkup).join("");
    }
  }

  function bindActions() {
    const root = $("sckHomeDiscovery");
    if (!root || root.dataset.bound === "1") return;
    root.dataset.bound = "1";
    root.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      if (button) {
        const card = button.closest("[data-id]");
        const id = card?.dataset.id;
        const item = validProducts().find((p) => String(p.id) === String(id));
        if (!item) return;
        if (button.dataset.action === "add") {
          window.addCart?.(id);
          button.textContent = "जोड़ दिया";
          button.disabled = true;
        } else if (typeof window.openDetails === "function") {
          window.openDetails(id);
        } else {
          $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
        }
      }
      if (event.target.closest("[data-home-catalog]")) {
        $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"});
      }
    });
  }

  function bindImageFallbacks() {
    if (document.documentElement.dataset.sckImageFallbacks === "1") return;
    document.documentElement.dataset.sckImageFallbacks = "1";
    document.addEventListener("error", (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      const media = image.closest(".sck-home-product-media, .photo, .sck-offer-photo");
      if (!media) return;
      const card = image.closest("[data-id]");
      const name = image.alt || card?.querySelector("h3, b")?.textContent || "";
      const product = validProducts().find((p) =>
        (card?.dataset.id && String(p.id) === String(card.dataset.id)) ||
        (name && String(p.name || "").trim() === String(name).trim())
      );
      const icon = product?.emoji || categoryIcons[product?.cat || product?.category] || "🛍️";
      if (media.classList.contains("sck-home-product-media")) {
        const fallback = document.createElement("span");
        fallback.className = "sck-home-product-placeholder";
        fallback.setAttribute("aria-hidden", "true");
        fallback.textContent = icon;
        image.replaceWith(fallback);
      } else if (media.classList.contains("sck-offer-photo")) {
        const fallback = document.createElement("span");
        fallback.className = "sck-offer-product-placeholder";
        fallback.setAttribute("aria-hidden", "true");
        fallback.textContent = icon;
        image.replaceWith(fallback);
      } else {
        const fallback = document.createElement("div");
        fallback.className = "photo-placeholder";
        const mark = document.createElement("span");
        mark.textContent = icon;
        const brand = document.createElement("small");
        brand.textContent = "SMART CHEAP KART";
        fallback.append(mark, brand);
        image.replaceWith(fallback);
      }
    }, true);
  }

  window.sckGoShopNow = function() {
    const picks = $("sckHomePicks");
    const target = picks && !picks.hidden ? picks : $("catalog");
    target?.scrollIntoView({behavior:"smooth",block:"start"});
  };

  function init() {
    bindImageFallbacks();
    enhanceSearch();
    mount();
    bindActions();
    // Apply the visitor's saved language after Home components have mounted.
    window.sckApplyPreferences?.();
    const currentRender = window.renderProducts;
    if (typeof currentRender === "function" && !currentRender.__sckDiscoveryWrapped) {
      const wrapped = function(...args) {
        const result = currentRender.apply(this, args);
        window.requestAnimationFrame(() => { mount(); bindActions(); window.sckApplyPreferences?.(); });
        return result;
      };
      wrapped.__sckDiscoveryWrapped = true;
      window.renderProducts = wrapped;
    }
    const productList = $("products");
    if (productList && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => { mount(); bindActions(); });
      observer.observe(productList, {childList:true,subtree:true});
    }
    window.addEventListener("sck:page-changed", (event) => {
      if (event.detail?.page === "home") { mount(); bindActions(); window.sckApplyPreferences?.(); }
    });
    window.addEventListener("focus", () => { mount(); bindActions(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();