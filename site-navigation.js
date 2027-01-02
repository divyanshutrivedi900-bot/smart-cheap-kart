(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let currentPage = "home";
  let mounted = false;

  function makePage(id, title) {
    let page = $(id);
    if (!page) {
      page = document.createElement("section");
      page.id = id;
      page.className = "sck-page";
      page.setAttribute("aria-label", title);
      document.querySelector("main.wrap")?.appendChild(page);
    }
    return page;
  }

  function addPageIntro(page, id, title, subtitle, backTarget) {
    if (!page || $(id)) return;
    const head = document.createElement("div");
    head.id = id;
    head.className = "sck-page-heading";
    const back = document.createElement("button");
    back.type = "button";
    back.className = "sck-page-back";
    back.textContent = backTarget === "account" ? "← Back to Account" : "← Continue shopping";
    back.addEventListener("click", () => navigate(backTarget));
    const copy = document.createElement("div");
    copy.innerHTML = "<h2>" + title + "</h2><p>" + subtitle + "</p>";
    head.append(back, copy);
    page.prepend(head);
  }

  function moveSupportContent(page) {
    if (!page) return;
    const payment = $("paymentInfo");
    const help = $("sckHelp");
    if (payment && payment.parentElement !== page) page.appendChild(payment);
    if (help && help.parentElement !== page) page.appendChild(help);
    const oldNav = $("sckNav");
    if (oldNav) oldNav.style.display = "none";
    if (payment && help) addPageIntro(page, "sckSupportIntro", "Customer Support", "Help with orders, products and payment options.", "home");
  }

  function mountPages() {
    const wrap = document.querySelector("main.wrap");
    if (!wrap) return;
    const home = makePage("sckViewHome", "Home");
    const account = makePage("sckViewAccount", "Account");
    const cart = makePage("sckViewCart", "Cart");
    const admin = makePage("sckViewAdmin", "Admin dashboard");
    const support = makePage("sckViewSupport", "Customer support");
    const orders = makePage("sckViewOrders", "My orders");
    const wishlist = makePage("sckViewWishlist", "Wishlist");
    const offers = makePage("sckViewOffers", "Offers");

    const hero = document.querySelector(".hero");
    const rail = $("sckCategoryRail");
    const trust = document.querySelector(".trustbar");
    const catalog = $("catalog");
    const footer = document.querySelector("footer.foot");
    const accountPanel = $("accountPanel");
    const cartPanel = $("cartPanel");
    const adminPanel = $("adminPanel");

    if (hero && hero.parentElement !== home) home.appendChild(hero);
    if (rail && rail.parentElement !== home) {
      if (hero && hero.parentElement === home) hero.insertAdjacentElement("afterend", rail);
      else home.appendChild(rail);
    }
    if (trust && trust.parentElement !== home) home.appendChild(trust);
    if (catalog && catalog.parentElement !== home) home.appendChild(catalog);
    if (footer && footer.parentElement !== home) home.appendChild(footer);
    if (accountPanel && accountPanel.parentElement !== account) account.appendChild(accountPanel);
    if (cartPanel && cartPanel.parentElement !== cart) cart.appendChild(cartPanel);
    if (adminPanel && adminPanel.parentElement !== admin) admin.appendChild(adminPanel);

    const orderSection = $("sckAcOrderList")?.closest(".sck-ac-section");
    if (orderSection && orderSection.parentElement !== orders) orders.appendChild(orderSection);
    const wishlistSection = $("sckAcWishlistList")?.closest(".sck-ac-section");
    if (wishlistSection && wishlistSection.parentElement !== wishlist) wishlist.appendChild(wishlistSection);

    addPageIntro(orders, "sckOrdersIntro", "My Orders", "Track your recent purchases and order status.", "account");
    addPageIntro(wishlist, "sckWishlistIntro", "My Wishlist", "Products saved for later.", "account");

    if (!$("sckHomeSupportLink") && trust) {
      const link = document.createElement("button");
      link.id = "sckHomeSupportLink";
      link.type = "button";
      link.className = "sck-home-support";
      link.innerHTML = "<span>💬</span><span><b>Need help with an order?</b><small>Visit Customer Support</small></span><i>›</i>";
      link.addEventListener("click", () => navigate("support"));
      trust.insertAdjacentElement("afterend", link);
    }

    if (!offers.querySelector("#sckOffersGrid")) {
      const heading = document.createElement("div");
      heading.className = "sck-offers-heading";
      heading.innerHTML = "<small>SMART CHEAP KART · DEALS</small><h2>Offers worth checking</h2><p>Browse products with a listed discount. Prices are taken from the store catalogue.</p>";
      const grid = document.createElement("div");
      grid.id = "sckOffersGrid";
      grid.className = "sck-offers-grid";
      offers.append(heading, grid);
    }

    moveSupportContent(support);
    mounted = true;
  }

  function renderOffers() {
    const grid = $("sckOffersGrid");
    if (!grid) return;
    const all = typeof products !== "undefined" && Array.isArray(products) ? products : [];
    const deals = all.filter(p => Number(p.old) > Number(p.price) && Number(p.old) > 0);
    if (!deals.length) {
      grid.innerHTML = '<div class="sck-offers-empty"><span>％</span><b>Offers are being updated</b><small>Check the catalogue again soon. No product discount is currently listed.</small><button type="button" id="sckOfferBrowse">Browse all products</button></div>';
      $("sckOfferBrowse")?.addEventListener("click", () => navigate("categories"));
      return;
    }
    grid.innerHTML = deals.map(p => {
      const off = Math.round((Number(p.old) - Number(p.price)) * 100 / Number(p.old));
      const image = String(p.image_url || "");
      const media = image.startsWith("https://") || image.startsWith("http://")
        ? '<img src="' + escText(image) + '" alt="' + escText(p.name) + '" loading="lazy">'
        : '<span>' + escText(p.emoji || "🛍️") + '</span>';
      return '<article class="sck-offer-card" data-id="' + escText(p.id) + '"><div class="sck-offer-photo">' + media + '<i>' + off + '% OFF</i></div><div class="sck-offer-details"><b>' + escText(p.name) + '</b><strong>₹' + Number(p.price).toLocaleString("en-IN") + ' <del>₹' + Number(p.old).toLocaleString("en-IN") + '</del></strong><small>' + escText(p.cat || "Shopping") + '</small><button type="button" data-offer-add>Add to cart</button></div></article>';
    }).join("");
    grid.querySelectorAll("[data-offer-add]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.closest("[data-id]")?.dataset.id;
        if (id) window.addCart?.(id);
        button.textContent = "Added to cart";
        button.disabled = true;
      });
    });
  }

  function setBottomActive(tab) {
    document.querySelectorAll("#sckMainBottomBar button[data-tab]").forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function navigate(target) {
    if(window.SCK_CUSTOMER_MODE){
      const customerAuthenticated=document.documentElement.classList.contains("sck-customer-authenticated");
      if(target==="admin"||(!customerAuthenticated&&target!=="account"))target="account";
    }
    if(target==="admin"&&!window.SCK_ADMIN_SECURE)target="account";
    mountPages();
    const map = {
      home: "sckViewHome",
      categories: "sckViewHome",
      offers: "sckViewOffers",
      account: "sckViewAccount",
      cart: "sckViewCart",
      admin: "sckViewAdmin",
      support: "sckViewSupport",
      orders: "sckViewOrders",
      wishlist: "sckViewWishlist"
    };
    const id = map[target] || map.home;
    document.querySelectorAll(".sck-page").forEach(page => {
      const active = page.id === id;
      page.classList.toggle("is-active", active);
      page.setAttribute("aria-hidden", active ? "false" : "true");
    });
    currentPage=target;
    document.body.dataset.sckPage=target;
    document.body.classList.remove("sck-route-home","sck-route-account","sck-route-cart","sck-route-admin","sck-route-support","sck-route-orders","sck-route-wishlist","sck-route-offers");
    const routeClass = target === "categories" ? "home" : target;
    document.body.classList.add("sck-route-" + routeClass);

    const accountPanel = $("accountPanel");
    const cartPanel = $("cartPanel");
    const adminPanel = $("adminPanel");
    if (accountPanel) accountPanel.style.display = target === "account" ? "block" : "none";
    if (cartPanel) cartPanel.style.display = target === "cart" ? "block" : "none";
    if (adminPanel) adminPanel.style.display = target === "admin" ? "block" : "none";

    const activeTab = (target === "orders" || target === "wishlist" || target === "admin") ? "account" :
      (target === "support" ? "" : (target === "categories" ? "categories" : target));
    setBottomActive(activeTab);

    if (target === "cart") window.updateCart?.();
    if (target === "account") window.sckRefreshAccount?.();
    if (target === "orders") window.sckRefreshOrders?.();
    if (target === "wishlist") window.sckRefreshWishlist?.();
    if (target === "offers") renderOffers();

    if (target === "categories") {
      if (typeof window.setCat === "function") window.setCat("All");
      const search = $("search");
      if (search) { search.value = ""; window.renderProducts?.(); }
      window.setTimeout(() => $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"}), 50);
    }
    if (target === "home") {
      const heading = $("catalog")?.querySelectorAll(".section h2")?.[1];
      if (heading) heading.textContent = "Popular products";
      window.scrollTo({top:0,behavior:"instant"});
    } else if (target === "offers" || target === "account" || target === "cart" || target === "admin" || target === "support" || target === "orders" || target === "wishlist") {
      window.scrollTo({top:0,behavior:"instant"});
    }
    window.dispatchEvent(new CustomEvent("sck:page-changed", {detail:{page:target}}));
  }

  function buildBottomNavigation() {
    $("sckMarketBottomBar")?.remove();
    $("sckBottomBar")?.remove();
    let nav = $("sckMainBottomBar");
    if (!nav) {
      nav = document.createElement("nav");
      nav.id = "sckMainBottomBar";
      nav.setAttribute("aria-label", "Main navigation");
      nav.innerHTML = [
        ["home","⌂","Home"],["categories","▦","Categories"],["offers","％","Offers"],
        ["account","♙","Account"],["cart","🛒","Cart"]
      ].map(([id,icon,label]) =>
        '<button type="button" data-tab="' + id + '" aria-label="' + label + '">' +
        '<span class="sck-main-icon">' + icon +
        (id === "cart" ? '<i id="sckMainCartCount">0</i>' : "") +
        '</span><small>' + label + '</small></button>'
      ).join("");
      const main = document.querySelector("main.wrap");
      if (main) main.insertAdjacentElement("beforebegin",nav);
      else document.body.appendChild(nav);
    }
    if (!nav.dataset.sckBound) {
      nav.addEventListener("click", event => {
        const button = event.target.closest("button[data-tab]");
        if (button) navigate(button.dataset.tab);
      });
      nav.dataset.sckBound = "1";
    }
    const cartCount = $("cartCount");
    if (cartCount && !cartCount.dataset.sckPageObserver) {
      new MutationObserver(updateCartBadge).observe(cartCount, {childList:true,subtree:true,characterData:true});
      cartCount.dataset.sckPageObserver = "1";
    }
    updateCartBadge();
  }

  function updateCartBadge() {
    const count = Number($("cartCount")?.textContent || 0);
    const badge = $("sckMainCartCount");
    if (badge) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.style.display = count ? "grid" : "none";
    }
  }

  function escText(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  function installStyles() {
    if ($("sckPageNavigationStyles")) return;
    const style = document.createElement("style");
    style.id = "sckPageNavigationStyles";
    style.textContent = `
      .sck-page{display:none;min-height:45vh}
      .sck-page.is-active{display:block}
      #adminHeaderBtn{display:none!important}
      .sck-nav{display:none!important}
      body.sck-route-account .head .search,
      body.sck-route-cart .head .search,
      body.sck-route-admin .head .search,
      body.sck-route-support .head .search,
      body.sck-route-orders .head .search,
      body.sck-route-wishlist .head .search{display:none!important}
      body.sck-route-cart .head .bar>button.btn.dark{display:none!important}
      #sckViewAccount,#sckViewCart,#sckViewAdmin,#sckViewSupport,#sckViewOrders,#sckViewWishlist{padding-top:2px}
      #sckViewAccount #accountPanel,#sckViewCart #cartPanel,#sckViewAdmin #adminPanel{display:block;margin:0;padding:17px}
      .sck-page-heading{padding:14px 3px 7px}
      .sck-page-heading h2{margin:0 0 5px;font-size:24px;color:#20243a}
      .sck-page-heading p{margin:0;color:#747b8d;font-size:13px;line-height:1.5}
      .sck-page-back{margin:0 0 12px;border:1px solid #e2e5ed;border-radius:10px;background:#fff;color:#5144bd;padding:10px 14px;font-weight:800}
      .sck-offers-heading{padding:17px 2px 12px}
      .sck-offers-heading small{font-size:10px;color:#6759ca;font-weight:850;letter-spacing:1px}
      .sck-offers-heading h2{margin:5px 0;font-size:25px;color:#20243a}
      .sck-offers-heading p{margin:0;color:#747b8d;font-size:13px}
      .sck-offers-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0 30px}
      .sck-offer-card{overflow:hidden;border:1px solid #e8eaf1;border-radius:15px;background:#fff}
      .sck-offer-photo{height:155px;position:relative;display:grid;place-items:center;background:#f0efff}
      .sck-offer-photo img{width:100%;height:100%;object-fit:contain}
      .sck-offer-photo>span{font-size:62px}
      .sck-offer-photo i{position:absolute;left:8px;top:8px;border-radius:18px;background:#e8fff1;color:#087b43;padding:5px 8px;font-size:10px;font-style:normal;font-weight:850}
      .sck-offer-details{display:grid;gap:7px;padding:11px}
      .sck-offer-details>b{font-size:13px;line-height:1.3;min-height:34px}
      .sck-offer-details strong{font-size:17px}.sck-offer-details del{font-size:11px;color:#969aa8;margin-left:4px}
      .sck-offer-details small{font-size:11px;color:#7a8191}
      .sck-offer-details button,.sck-offers-empty button{border:0;border-radius:9px;background:#22264c;color:#fff;padding:10px;font-weight:800;font-size:12px}
      .sck-offers-empty{grid-column:1/-1;display:grid;justify-items:center;gap:9px;padding:35px 20px;border:1px dashed #d9dbea;border-radius:16px;background:#fff;text-align:center}
      .sck-offers-empty>span{font-size:35px;color:#5b4ed0}.sck-offers-empty small{color:#7a8191;line-height:1.45}
      .sck-home-support{width:100%;display:flex;align-items:center;gap:11px;margin:4px 0 22px;padding:13px 15px;border:1px solid #e6e8f0;border-radius:14px;background:#fff;text-align:left;color:#2e3448}
      .sck-home-support>span:first-child{width:38px;height:38px;display:grid;place-items:center;border-radius:11px;background:#f0efff;font-size:20px}
      .sck-home-support>span:nth-child(2){display:grid;gap:3px;flex:1}
      .sck-home-support b{font-size:13px}.sck-home-support small{font-size:11px;color:#778092}.sck-home-support i{font-size:22px;font-style:normal;color:#6a61cb}
      #sckViewSupport #paymentInfo,#sckViewSupport #sckHelp{display:block!important;margin:12px 0}
      #sckViewSupport #sckHelp .btn{display:inline-block}
      #sckMainBottomBar{display:none}
      @media(min-width:701px){
        #sckMainBottomBar{position:relative;z-index:9;display:flex;align-items:center;justify-content:center;gap:8px;width:min(calc(100% - 36px),1180px);height:54px;margin:12px auto 0;padding:5px;background:#fff;border:1px solid #e3e5ed;border-radius:14px;box-shadow:0 5px 18px #151a350a}
        #sckMainBottomBar button{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:7px;min-width:94px;padding:9px 15px;border:0;border-radius:10px;background:transparent;color:#53596b;font:inherit;cursor:pointer}
        #sckMainBottomBar button.is-active{background:#edf0ff;color:#2458c8}
        #sckMainBottomBar small{font-size:13px;font-weight:700}
        #sckMainBottomBar .sck-main-icon{position:relative;display:grid;place-items:center;height:25px;font-size:20px;line-height:1}
      }
      @media(max-width:700px){
        #accountHeaderBtn{display:none!important}
        body{padding-bottom:calc(var(--sck-bottom-content-space,190px) + env(safe-area-inset-bottom))!important;scroll-padding-bottom:calc(var(--sck-bottom-content-space,190px) + env(safe-area-inset-bottom))}
        .head .bar{grid-template-rows:auto auto!important}
        .head .bar .search{grid-column:1/-1!important;grid-row:2!important}
        #sckMainBottomBar{position:fixed;z-index:150;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom));height:70px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:5px 4px;background:#fff;border:1px solid #e3e5ed;border-radius:35px;box-shadow:0 5px 25px #151a3520}
        #sckMainBottomBar button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;border:0;border-radius:25px;background:transparent;color:#53596b;font:inherit}
        #sckMainBottomBar button.is-active{background:#edf0ff;color:#2458c8}
        #sckMainBottomBar small{font-size:10px;font-weight:700}
        .sck-main-icon{position:relative;display:grid;place-items:center;height:27px;font-size:23px;line-height:1}
        .sck-main-icon i{position:absolute;right:-12px;top:-5px;display:none;min-width:17px;height:17px;place-items:center;padding:0 3px;border-radius:20px;background:#e54852;color:#fff;font-size:9px;font-style:normal}
        #catalog,#sckHomePicks,#sckHomeDeals,#sckCatalogToolsV2{scroll-margin-top:var(--sck-sticky-header-offset,210px);scroll-margin-bottom:var(--sck-bottom-content-space,190px)}#accountPanel,#cartPanel,#adminPanel{scroll-margin-top:calc(var(--sck-sticky-header-offset,210px) + 8px);scroll-margin-bottom:var(--sck-bottom-content-space,190px)}.sck-page.is-active{padding-bottom:calc(var(--sck-bottom-content-space,190px) + env(safe-area-inset-bottom))}.sck-page.is-active footer.foot{margin-bottom:18px}
        #sckViewSupport,#sckViewOrders,#sckViewWishlist{padding-bottom:18px}
        .sck-offer-photo{height:140px}
      }
    `;
    document.head.appendChild(style);
  }

  function syncMobileLayoutMetrics() {
    const update = () => {
      const mobile = window.matchMedia("(max-width:700px)").matches;
      if (!mobile) {
        document.documentElement.style.removeProperty("--sck-sticky-header-offset");
        document.documentElement.style.removeProperty("--sck-bottom-content-space");
        return;
      }
      const header = $(".head");
      const nav = $("sckMainBottomBar");
      const headerHeight = Math.ceil(header?.getBoundingClientRect().height || 184);
      const navHeight = Math.ceil(nav?.getBoundingClientRect().height || 70);
      document.documentElement.style.setProperty("--sck-sticky-header-offset", (headerHeight + 16) + "px");
      document.documentElement.style.setProperty("--sck-bottom-content-space", Math.max(190, navHeight + 112) + "px");
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      const header = $(".head"), nav = $("sckMainBottomBar");
      if (header) observer.observe(header);
      if (nav) observer.observe(nav);
    }
    window.addEventListener("resize", update, {passive:true});
    window.setTimeout(update, 500);
    window.setTimeout(update, 1500);
  }

  function wireLegacyControls() {
    window.toggleAccount = function() {
      navigate(currentPage === "account" ? "home" : "account");
    };
    window.toggleCart = function() {
      navigate(currentPage === "cart" ? "home" : "cart");
      if (currentPage === "cart") window.updateCart?.();
    };
    const oldAdmin = window.toggleAdmin;
    if (typeof oldAdmin === "function" && !oldAdmin.__sckRouteWrapped) {
      const wrapped = async function(...args) {
        const result = await oldAdmin.apply(this,args);
        if ($("adminPanel")?.style.display === "block") navigate("admin");
        else navigate("account");
        return result;
      };
      wrapped.__sckRouteWrapped = true;
      window.toggleAdmin = wrapped;
    }
    document.addEventListener("click", event => {
      const link = event.target.closest('a[href="#sckHelp"],a[href="#paymentInfo"]');
      if (link) {
        event.preventDefault();
        navigate("support");
      }
    });
  }

  async function init() {
    if(window.SCK_CUSTOMER_MODE){try{await window.sckCustomerSessionReady}catch(_){}}
    installStyles();
    mountPages();
    buildBottomNavigation();
    wireLegacyControls();
    navigate(window.SCK_CUSTOMER_MODE&&!document.documentElement.classList.contains("sck-customer-authenticated")?"account":"home");
    syncMobileLayoutMetrics();

    const catalog = $("catalog");
    if (catalog && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => moveSupportContent($("sckViewSupport")));
      observer.observe(catalog, {childList:true,subtree:true});
    }
    const render = window.renderProducts;
    if (typeof render === "function" && !render.__sckOfferWrapped) {
      const wrapped = function(...args) {
        const result = render.apply(this,args);
        renderOffers();
        return result;
      };
      wrapped.__sckOfferWrapped = true;
      window.renderProducts = wrapped;
    }
    window.setTimeout(() => {
      mountPages();
      moveSupportContent($("sckViewSupport"));
      renderOffers();
      syncMobileLayoutMetrics();
    }, 900);
  }

  window.sckNavigate = navigate;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();