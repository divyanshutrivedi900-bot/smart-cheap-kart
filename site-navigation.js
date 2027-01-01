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
      const wrap = document.querySelector("main.wrap");
      wrap.appendChild(page);
    }
    return page;
  }

  function moveSupportContent() {
    const support = $("sckViewSupport");
    if (!support) return;
    const payment = $("paymentInfo");
    const help = $("sckHelp");
    if (payment && payment.parentElement !== support) support.appendChild(payment);
    if (help && help.parentElement !== support) support.appendChild(help);
    const oldNav = $("sckNav");
    if (oldNav) oldNav.style.display = "none";
    if (payment && help && !$("sckSupportIntro")) {
      const intro = document.createElement("div");
      intro.id = "sckSupportIntro";
      intro.className = "sck-page-intro";
      intro.innerHTML = "<h2>Customer Support</h2><p>Order help, product questions and payment information in one place.</p>";
      support.prepend(intro);
    }
    if (payment && help && !$("sckSupportBack")) {
      const back = document.createElement("button");
      back.id = "sckSupportBack";
      back.type = "button";
      back.className = "sck-page-back";
      back.textContent = "← Back to shopping";
      back.addEventListener("click", () => navigate("home"));
      support.appendChild(back);
    }
  }

  function mountPages() {
    const wrap = document.querySelector("main.wrap");
    if (!wrap) return;
    const home = makePage("sckViewHome", "Home");
    const account = makePage("sckViewAccount", "Account");
    const cart = makePage("sckViewCart", "Cart");
    const admin = makePage("sckViewAdmin", "Admin dashboard");
    const support = makePage("sckViewSupport", "Customer support");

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

    if (!$("sckHomeSupportLink") && trust) {
      const link = document.createElement("button");
      link.id = "sckHomeSupportLink";
      link.type = "button";
      link.className = "sck-home-support";
      link.innerHTML = "<span>💬</span><span><b>Need help with an order?</b><small>Visit Customer Support</small></span><i>›</i>";
      link.addEventListener("click", () => navigate("support"));
      trust.insertAdjacentElement("afterend", link);
    }
    moveSupportContent();
    mounted = true;
  }

  function setBottomActive(tab) {
    document.querySelectorAll("#sckMainBottomBar button[data-tab]").forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function navigate(target) {
    mountPages();
    const map = {
      home: "sckViewHome",
      categories: "sckViewHome",
      offers: "sckViewHome",
      account: "sckViewAccount",
      cart: "sckViewCart",
      admin: "sckViewAdmin",
      support: "sckViewSupport"
    };
    const id = map[target] || map.home;
    document.querySelectorAll(".sck-page").forEach((page) => {
      page.classList.toggle("is-active", page.id === id);
      page.setAttribute("aria-hidden", page.id === id ? "false" : "true");
    });
    currentPage = target;
    document.body.classList.remove("sck-route-home","sck-route-account","sck-route-cart","sck-route-admin","sck-route-support");
    const routeClass = target === "categories" || target === "offers" ? "home" : target;
    document.body.classList.add("sck-route-" + routeClass);

    const accountPanel = $("accountPanel");
    const cartPanel = $("cartPanel");
    const adminPanel = $("adminPanel");
    if (accountPanel) accountPanel.style.display = target === "account" ? "block" : "none";
    if (cartPanel) cartPanel.style.display = target === "cart" ? "block" : "none";
    if (adminPanel) adminPanel.style.display = target === "admin" ? "block" : "none";

    if (target === "admin") setBottomActive("account");
    else if (target === "support") setBottomActive("");
    else setBottomActive(target === "categories" || target === "offers" ? target : target);

    if (target === "cart") window.updateCart?.();
    if (target === "account") window.sckRefreshAccount?.();

    if (target === "categories" || target === "offers") {
      if (typeof window.setCat === "function") window.setCat("All");
      const search = $("search");
      if (search) { search.value = ""; window.renderProducts?.(); }
      const heading = $("catalog")?.querySelectorAll(".section h2")?.[1];
      if (heading) heading.textContent = target === "offers" ? "Special offers" : "All products";
    }
    if (target === "home") {
      const heading = $("catalog")?.querySelectorAll(".section h2")?.[1];
      if (heading) heading.textContent = "Popular products";
    }

    if (target === "categories" || target === "offers") {
      window.setTimeout(() => $("catalog")?.scrollIntoView({behavior:"smooth",block:"start"}), 30);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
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
      document.body.appendChild(nav);
    }
    nav.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-tab]");
      if (button) navigate(button.dataset.tab);
    });
    const cartCount = $("cartCount");
    if (cartCount && !cartCount.dataset.sckPageObserver) {
      new MutationObserver(() => updateCartBadge()).observe(cartCount, {childList:true,subtree:true,characterData:true});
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

  function installStyles() {
    if ($("sckPageNavigationStyles")) return;
    const style = document.createElement("style");
    style.id = "sckPageNavigationStyles";
    style.textContent = `
      .sck-page{display:none;min-height:45vh}
      .sck-page.is-active{display:block}
      #accountHeaderBtn,#adminHeaderBtn{display:none!important}
      .sck-nav{display:none!important}
      body.sck-route-account .head .search,
      body.sck-route-cart .head .search,
      body.sck-route-admin .head .search,
      body.sck-route-support .head .search{display:none!important}
      #sckViewAccount,#sckViewCart,#sckViewAdmin,#sckViewSupport{padding-top:2px}
      #sckViewAccount #accountPanel,#sckViewCart #cartPanel,#sckViewAdmin #adminPanel{display:block;margin:0;padding:17px}
      .sck-page-intro{padding:18px 4px 8px}
      .sck-page-intro h2{margin:0 0 6px;font-size:25px;color:#20243a}
      .sck-page-intro p{margin:0;color:#747b8d;font-size:13px;line-height:1.5}
      .sck-page-back{margin:14px 0 25px;border:1px solid #e2e5ed;border-radius:10px;background:#fff;color:#5144bd;padding:11px 15px;font-weight:800}
      .sck-home-support{width:100%;display:flex;align-items:center;gap:11px;margin:4px 0 22px;padding:13px 15px;border:1px solid #e6e8f0;border-radius:14px;background:#fff;text-align:left;color:#2e3448}
      .sck-home-support>span:first-child{width:38px;height:38px;display:grid;place-items:center;border-radius:11px;background:#f0efff;font-size:20px}
      .sck-home-support>span:nth-child(2){display:grid;gap:3px;flex:1}
      .sck-home-support b{font-size:13px}.sck-home-support small{font-size:11px;color:#778092}.sck-home-support i{font-size:22px;font-style:normal;color:#6a61cb}
      #sckViewSupport #paymentInfo,#sckViewSupport #sckHelp{display:block!important;margin:12px 0}
      #sckViewSupport #sckHelp .btn{display:inline-block}
      #sckMainBottomBar{display:none}
      @media(max-width:700px){
        body{padding-bottom:calc(100px + env(safe-area-inset-bottom))!important}
        .head .bar{grid-template-rows:auto auto!important}
        .head .bar .search{grid-column:1/-1!important;grid-row:2!important}
        #sckMainBottomBar{position:fixed;z-index:150;left:10px;right:10px;bottom:calc(8px + env(safe-area-inset-bottom));height:66px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:5px 4px;background:#fff;border:1px solid #e3e5ed;border-radius:35px;box-shadow:0 5px 25px #151a3520}
        #sckMainBottomBar button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;border:0;border-radius:25px;background:transparent;color:#53596b;font:inherit}
        #sckMainBottomBar button.is-active{background:#edf0ff;color:#2458c8}
        #sckMainBottomBar small{font-size:10px;font-weight:700}
        .sck-main-icon{position:relative;display:grid;place-items:center;height:27px;font-size:23px;line-height:1}
        .sck-main-icon i{position:absolute;right:-12px;top:-5px;display:none;min-width:17px;height:17px;place-items:center;padding:0 3px;border-radius:20px;background:#e54852;color:#fff;font-size:9px;font-style:normal}
        #accountPanel,#cartPanel,#adminPanel{scroll-margin-top:10px;scroll-margin-bottom:110px}
        #sckViewSupport{padding-bottom:15px}
        .sck-page-intro h2{font-size:23px}
      }
    `;
    document.head.appendChild(style);
  }

  function wireLegacyControls() {
    const oldAccount = window.toggleAccount;
    window.toggleAccount = function() {
      navigate(currentPage === "account" ? "home" : "account");
    };
    const oldCart = window.toggleCart;
    window.toggleCart = function() {
      navigate(currentPage === "cart" ? "home" : "cart");
      if (typeof oldCart === "function" && currentPage === "cart") window.updateCart?.();
    };
    const oldAdmin = window.toggleAdmin;
    if (typeof oldAdmin === "function") {
      window.toggleAdmin = async function(...args) {
        await oldAdmin.apply(this,args);
        if ($("adminPanel")?.style.display === "block") navigate("admin");
        else navigate("account");
      };
    }
    document.addEventListener("click", (event) => {
      const link = event.target.closest('a[href="#sckHelp"],a[href="#paymentInfo"]');
      if (link) {
        event.preventDefault();
        navigate("support");
      }
    });
  }

  function init() {
    installStyles();
    mountPages();
    buildBottomNavigation();
    wireLegacyControls();
    navigate("home");
    const catalog = $("catalog");
    if (catalog && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => moveSupportContent());
      observer.observe(catalog, {childList:true,subtree:true});
    }
    window.addEventListener("storage", (event) => {
      if (event.key === "sck_auth_session") updateCartBadge();
    });
    // The support blocks are injected by the storefront enhancement shortly after startup.
    window.setTimeout(() => { mountPages(); moveSupportContent(); }, 1500);
  }

  window.sckNavigate = navigate;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();