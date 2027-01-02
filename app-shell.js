(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const getSession = () => {
    try {
      const s = JSON.parse(localStorage.getItem("sck_auth_session") || "null");
      return s && s.access_token && s.user && s.user.id ? s : null;
    } catch (_) { return null; }
  };
  const saveSession = (s) => {
    localStorage.setItem("sck_auth_session", JSON.stringify(s));
    if (typeof window.refreshAuthUI === "function") window.refreshAuthUI();
  };

  // Use the Supabase Auth SDK as the single owner of refresh-token rotation.
  const rawAuthRequest = window.authRequest;
  if (typeof rawAuthRequest === "function") {
    let refreshPromise = null;
    window.authRequest = async function(path, body, method = "POST", token = null) {
      try {
        return await rawAuthRequest(path, body, method, token);
      } catch (error) {
        const message = String(error?.message || error);
        const isBadJwt = /bad_jwt|invalid jwt|jwt expired|expired jwt|invalid claim|token (?:is )?expired|access token expired/i.test(message);
        const authMutation = /^\/auth\/v1\/(?:token|signup|otp|verify|recover|logout)/i.test(String(path || ""));
        const current = getSession();
        if (!isBadJwt || authMutation || !current?.refresh_token || !window.sckSupabase?.auth) throw error;
        try {
          if (!refreshPromise) {
            refreshPromise = window.sckSupabase.auth.refreshSession()
              .then(({data, error: refreshError}) => {
                if (refreshError) throw refreshError;
                if (!data?.session?.access_token) throw new Error("Session refresh response invalid.");
                return data.session;
              })
              .finally(() => { refreshPromise = null; });
          }
          const updated = await refreshPromise;
          return await rawAuthRequest(path, body, method, updated.access_token);
        } catch (refreshError) {
          const detail = String(refreshError?.message || refreshError);
          if (/invalid refresh token|refresh token.*(?:expired|invalid|not found)/i.test(detail)) {
            await window.sckSupabase.auth.signOut({scope:"local"}).catch(() => {});
            document.dispatchEvent(new CustomEvent("sck:session-cleared",{detail:{message:"Login session expire ho gaya. Dobara login karein."}}));
          }
          throw new Error("Session refresh failed. " + detail);
        }
      }
    };
  }

  let isAdmin = false;
  window.__SCK_IS_ADMIN = false;
  let accountSyncRun = 0;
  let customerBootstrapSettled = false;
  async function syncAccountUI() {
    if(window.SCK_CUSTOMER_MODE&&!customerBootstrapSettled){try{await window.sckCustomerSessionReady}catch(_){}customerBootstrapSettled=true;}
    const run = ++accountSyncRun;
    const session = getSession();
    const adminButton = $("adminHeaderBtn");
    const accountButton = $("accountHeaderBtn");
    if (adminButton) { adminButton.style.display = "none"; adminButton.setAttribute("aria-hidden", "true"); }
    const adminPanel = $("adminPanel");
    if (adminPanel && !document.body.classList.contains("sck-route-admin")) adminPanel.style.display = "none";
    isAdmin = false;
    window.__SCK_IS_ADMIN = false;
    window.SCK_ADMIN_MEMBERSHIP = false;
    window.SCK_ADMIN_SECURE = false;

    if (!session) {
      if(window.SCK_CUSTOMER_MODE)document.documentElement.classList.remove("sck-customer-authenticated");
      if (accountButton) accountButton.textContent = "Login / Account";
      updateAccountSummary(null, false);
      updateBottomAccount(null);
      if (document.body.classList.contains("sck-route-admin")) {
        if (adminPanel) adminPanel.style.display = "none";
        window.sckNavigate?.("account");
      }
      document.dispatchEvent(new CustomEvent("sck:role-updated", {detail:{isAdmin:false}}));
      if(window.SCK_CUSTOMER_MODE){
        window.sckNavigate?.("account");
        if(window.SCK_CUSTOMER_ADMIN_BLOCKED)window.setTimeout(()=>window.authMessage?.("Admin account ko customer link par login nahi kar sakte. Store management ke liye apne private Admin link ka use karein."),0);
        else if(window.SCK_CUSTOMER_ROLE_CHECK_FAILED)window.setTimeout(()=>window.authMessage?.("Existing session verify nahi hua. Customer account se dobara login karein."),0);
      }
      return;
    }

    if (accountButton) accountButton.textContent = "My Account";
    let validUser = false;
    try {
      if (typeof window.authRequest === "function") {
        const user = await window.authRequest("/auth/v1/user", null, "GET", session.access_token);
        validUser = Boolean(user?.id && String(user.id) === String(session.user.id));
      }
    } catch (error) {
      if (/session expire|refresh/i.test(String(error?.message || error))) {
        updateAccountSummary(null, false, "Login session expire ho gaya. Dobara login karein.");
        if (accountButton) accountButton.textContent = "Login / Account";
        updateBottomAccount(null);
        return;
      }
      validUser = false;
    }
    if (run !== accountSyncRun) return;
    if (!validUser) {
      updateAccountSummary(null, false, "Login verify nahi ho paaya. Dobara login karein.");
      if (accountButton) accountButton.textContent = "Login / Account";
      updateBottomAccount(null);
      if (document.body.classList.contains("sck-route-admin")) {
        if (adminPanel) adminPanel.style.display = "none";
        window.sckNavigate?.("account");
      }
      return;
    }

    let adminMember=false;
    if(window.SCK_CUSTOMER_MODE&&window.SCK_CUSTOMER_STARTUP_USER_ID===String(session.user.id))adminMember=false;
    else{try{
      const rows=await window.authRequest("/rest/v1/admin_users?user_id=eq."+encodeURIComponent(session.user.id)+"&select=user_id",null,"GET",session.access_token);
      adminMember=Array.isArray(rows)&&rows.some(row=>String(row.user_id)===String(session.user.id));
    }catch(_){adminMember=false;}}
    window.SCK_ADMIN_MEMBERSHIP=adminMember;
    window.SCK_ADMIN_USER_ID=adminMember?String(session.user.id):"";
    if(adminMember){try{localStorage.setItem("sck_admin_uid",String(session.user.id))}catch(_){}}
    window.SCK_ADMIN_SECURE=false;
    isAdmin=false;
    if(adminMember&&!window.SCK_CUSTOMER_MODE){try{const gate=await window.authRequest("/rest/v1/rpc/admin_verify_access",{}, "POST",session.access_token);isAdmin=gate===true||gate?.admin_verify_access===true;window.SCK_ADMIN_SECURE=isAdmin;}catch(_){isAdmin=false;}}
    if(run!==accountSyncRun)return;
    if(window.SCK_CUSTOMER_MODE&&isAdmin){
      try{await window.sckSupabase?.auth?.signOut({scope:"local"})}catch(_){}
      try{localStorage.removeItem("sck_auth_session")}catch(_){}
      isAdmin=false;window.SCK_CUSTOMER_ADMIN_BLOCKED=true;document.documentElement.classList.remove("sck-customer-authenticated");
      updateAccountSummary(null,false);updateBottomAccount(null);
      if(adminButton){adminButton.style.display="none";adminButton.setAttribute("aria-hidden","true");}
      if(accountButton)accountButton.textContent="Login / Account";
      document.dispatchEvent(new CustomEvent("sck:session-cleared",{detail:{message:"Admin account is not available from the customer link."}}));
      window.sckNavigate?.("account");
      window.setTimeout(()=>window.authMessage?.("Admin account customer link par allowed nahi hai. Apne private Admin link ka use karein."),0);
      return;
    }
    if(window.SCK_CUSTOMER_MODE)document.documentElement.classList.add("sck-customer-authenticated");
    window.__SCK_IS_ADMIN = isAdmin;
    document.dispatchEvent(new CustomEvent("sck:role-updated", {detail:{isAdmin,isAdminMembership:adminMember}}));
    if(adminButton){const showAdmin=isAdmin&&!window.SCK_CUSTOMER_MODE;adminButton.style.display=showAdmin?"":"none";adminButton.setAttribute("aria-hidden",showAdmin?"false":"true");}
    updateAccountSummary(session,isAdmin&&!window.SCK_CUSTOMER_MODE);
    updateBottomAccount(session);
    if(window.SCK_CUSTOMER_MODE&&document.body.classList.contains("sck-route-account"))window.sckNavigate?.("home");
    if((!isAdmin||window.SCK_CUSTOMER_MODE)&&document.body.classList.contains("sck-route-admin")){
      if (adminPanel) adminPanel.style.display = "none";
      window.sckNavigate?.("account");
    }
  }

  function updateAccountSummary(session, admin, message) {
    const account = $("accountPanel");
    if (!account) return;
    // Account UI is rendered by account-console.js. Do not inject a second summary card here.
    const legacySummary = $("sckAccountSummary");
    if (legacySummary) legacySummary.remove();
    account.dataset.userSignedIn = session ? "true" : "false";
    window.__SCK_IS_ADMIN = Boolean(admin);
  }
  function updateBottomAccount(session) {
    const label = $("sckBottomAccountLabel");
    if (label) label.textContent = session ? "Account" : "Login";
  }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
  }

  function showSplash() {
    const splash = $("sckSplash");
    if (!splash || splash.dataset.sckStarted === "1") return;
    splash.dataset.sckStarted = "1";
    const dismiss = () => {
      splash.classList.add("sck-splash-hide");
      document.documentElement.classList.remove("sck-booting");
      window.setTimeout(() => splash.remove(), 380);
    };
    // Initial HTML splash is visible before the storefront; never inject a late overlay.
    window.setTimeout(dismiss, 1400);
  }

  function buildBottomBar() {
    if ($("sckBottomBar")) return;
    const bar = document.createElement("nav");
    bar.id = "sckBottomBar";
    bar.className = "sck-bottom-bar";
    bar.setAttribute("aria-label", "Main navigation");
    bar.innerHTML = `
      <button type="button" data-tab="home" aria-label="Home">
        <span class="sck-tab-icon">⌂</span><small>Home</small>
      </button>
      <button type="button" data-tab="categories" aria-label="Categories">
        <span class="sck-tab-icon">▦</span><small>Categories</small>
      </button>
      <button type="button" data-tab="cart" aria-label="Cart" class="sck-cart-tab">
        <span class="sck-tab-icon">🛒<i id="sckBottomCartCount">0</i></span><small>Cart</small>
      </button>
      <button type="button" data-tab="account" aria-label="Login and Account">
        <span class="sck-tab-icon">♙</span><small id="sckBottomAccountLabel">Login</small>
      </button>`;
    document.body.appendChild(bar);
    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-tab]");
      if (!button) return;
      const tab = button.dataset.tab;
      setActiveTab(tab);
      if (tab === "home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (tab === "categories") {
        $("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (tab === "cart") {
        if (typeof window.toggleCart === "function") window.toggleCart();
      } else if (tab === "account") {
        if (typeof window.toggleAccount === "function") window.toggleAccount();
        syncAccountUI();
      }
    });
    window.addEventListener("scroll", updateActiveFromScroll, { passive: true });
    updateCartBadge();
    updateBottomAccount(getSession());
  }
  function setActiveTab(tab) {
    document.querySelectorAll("#sckBottomBar button").forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
  }
  function updateActiveFromScroll() {
    const catalog = $("catalog");
    if (catalog && catalog.getBoundingClientRect().top < 170) setActiveTab("categories");
    else if (window.scrollY < 200) setActiveTab("home");
  }
  function updateCartBadge() {
    const count = Number($("cartCount")?.textContent || 0);
    const badge = $("sckBottomCartCount");
    if (badge) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.style.display = count ? "grid" : "none";
    }
  }

  function addAccountStatusAndLoginUX() {
    const account = $("accountPanel");
    if (!account || $("sckLoginHint")) return;
    const hint = document.createElement("p");
    hint.id = "sckLoginHint";
    hint.className = "sck-login-hint";
    hint.textContent = "Apne orders dekhne, delivery status check karne aur checkout karne ke liye login karein.";
    const firstRow = account.querySelector(".row");
    if (firstRow) firstRow.insertAdjacentElement("afterend", hint);
    account.querySelector("#authEmail")?.setAttribute("autocomplete", "username");
    account.querySelector("#authPassword")?.setAttribute("autocomplete", "current-password");
    const password = $("authPassword");
    if (password && !$("sckPasswordToggle")) {
      const toggle = document.createElement("button");
      toggle.id = "sckPasswordToggle";
      toggle.type = "button";
      toggle.className = "sck-password-toggle";
      toggle.textContent = "Show password";
      toggle.addEventListener("click", () => {
        const show = password.type === "password";
        password.type = show ? "text" : "password";
        toggle.textContent = show ? "Hide password" : "Show password";
      });
      password.insertAdjacentElement("afterend", toggle);
    }
  }

  function wrapAuthActions() {
    for (const method of ["signIn", "signUp", "signOut"]) {
      const original = window[method];
      if (typeof original !== "function" || original.__sckWrapped) continue;
      const wrapped = async function(...args) {
        const result = await original.apply(this, args);
        await syncAccountUI();
        return result;
      };
      wrapped.__sckWrapped = true;
      window[method] = wrapped;
    }
    const priorRefresh = window.refreshAuthUI;
    if (typeof priorRefresh === "function" && !priorRefresh.__sckWrapped) {
      const wrappedRefresh = function(...args) {
        const result = priorRefresh.apply(this, args);
        syncAccountUI();
        return result;
      };
      wrappedRefresh.__sckWrapped = true;
      window.refreshAuthUI = wrappedRefresh;
    }
  }

  function installStyles() {
    if ($("sckAppShellStyle")) return;
    const style = document.createElement("style");
    style.id = "sckAppShellStyle";
    style.textContent = `
      #sckSplash{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:linear-gradient(145deg,#171b35,#30286c 68%,#5444cf);color:#fff;opacity:1;transition:opacity .4s ease}
      #sckSplash.sck-splash-hide{opacity:0;pointer-events:none}
      .sck-splash-brand{display:grid;justify-items:center;gap:12px;animation:sckSplashRise .65s ease both}
      .sck-splash-mark{width:82px;height:82px;display:grid;place-items:center;border:2px solid #ffca69;border-radius:24px;background:#fff1;color:#ffca69;font-size:30px;font-weight:950;letter-spacing:-2px;box-shadow:0 16px 45px #090b2080}
      .sck-splash-brand>b{font-size:21px;letter-spacing:.6px}.sck-splash-brand>b span{color:#ffca69}
      .sck-splash-brand>small{color:#d9d8f1;font-size:12px;letter-spacing:1px}
      .sck-splash-brand>i{display:block;width:80px;height:3px;background:#ffffff30;border-radius:5px;overflow:hidden;position:relative}
      .sck-splash-brand>i:after{content:"";position:absolute;inset:0;background:#ffca69;transform-origin:left;animation:sckSplashLoad 1s ease both}
      @keyframes sckSplashRise{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
      @keyframes sckSplashLoad{from{transform:scaleX(0)}to{transform:scaleX(1)}}
      .sck-account-summary{display:flex;align-items:center;gap:10px;padding:13px;margin:12px 0;border:1px solid #e8eaf1;border-radius:14px;background:#f8f8fd;min-width:0}
      .sck-account-avatar{width:39px;height:39px;flex:0 0 39px;display:grid;place-items:center;background:#eeecff;border-radius:50%;font-size:20px}
      .sck-account-summary>div{min-width:0;flex:1}.sck-account-summary b{display:block;overflow-wrap:anywhere;font-size:13px}.sck-account-summary small{display:block;color:#788093;font-size:11px;margin-top:2px}
      .sck-account-pill{font-size:10px;font-weight:850;border-radius:18px;padding:5px 8px;background:#e9f8ef;color:#087b43}
      .sck-login-hint{font-size:12px;color:#737b8c;line-height:1.45;margin:8px 0 13px}
      .sck-password-toggle{border:0;background:transparent;color:#5345c5;font-size:11px;font-weight:750;padding:6px 2px;cursor:pointer}
      .sck-bottom-bar{display:none}
      body{padding-bottom:env(safe-area-inset-bottom)}
      @media(max-width:700px){
        body{padding-bottom:calc(70px + env(safe-area-inset-bottom))}
        .sck-bottom-bar{position:fixed;z-index:80;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);height:calc(64px + env(safe-area-inset-bottom));padding:5px 7px calc(5px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e7e9f0;box-shadow:0 -7px 22px #171b350d}
        .sck-bottom-bar button{border:0;background:transparent;color:#757d90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:inherit;min-width:0;cursor:pointer}
        .sck-bottom-bar button.is-active{color:#5446c9}
        .sck-tab-icon{height:25px;min-width:27px;position:relative;display:grid;place-items:center;font-size:22px;line-height:1;font-weight:800}
        .sck-bottom-bar small{font-size:10px;font-weight:700}
        .sck-bottom-bar button.is-active small{font-weight:900}
        .sck-tab-icon i{position:absolute;top:-5px;right:-11px;min-width:16px;height:16px;padding:0 3px;display:none;place-items:center;border-radius:12px;background:#ef9c25;color:#fff;font-size:9px;font-style:normal}
        .sck-float{bottom:calc(78px + env(safe-area-inset-bottom))!important}
        .sck-assist{bottom:calc(138px + env(safe-area-inset-bottom))!important;max-height:64vh}
        #accountPanel,#cartPanel,#adminPanel{scroll-margin-bottom:85px}
      }
    `;
    document.head.appendChild(style);
  }

  function init() {
    installStyles();
    showSplash();
    buildBottomBar();
    addAccountStatusAndLoginUX();
    wrapAuthActions();
    syncAccountUI();
    const cart = $("cartCount");
    if (cart && !cart.dataset.sckWatch) {
      new MutationObserver(updateCartBadge).observe(cart, { childList:true, characterData:true, subtree:true });
      cart.dataset.sckWatch = "1";
    }
    if (typeof window.refreshAuthUI === "function") {
      const email = $("authEmail");
      if (email) email.addEventListener("change", addAccountStatusAndLoginUX);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.addEventListener("storage", (event) => {
    if (event.key === "sck_auth_session") syncAccountUI();
  });
  window.addEventListener("focus", syncAccountUI);
})();