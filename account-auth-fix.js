(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const readSession = () => {
    try {
      const value = localStorage.getItem("sck_auth_session");
      if (!value) return null;
      const session = JSON.parse(value);
      if (!session || typeof session.access_token !== "string" || !session.access_token ||
          !session.user || typeof session.user.id !== "string" || !session.user.id) return null;
      return session;
    } catch (_) { return null; }
  };
  function clearBrokenSession(message) {
    try { window.sckSupabase?.auth?.signOut({scope:"local"}).catch(() => {}); } catch (_) {}
    try { localStorage.removeItem("sck_auth_session"); } catch (_) {}
    try { window.refreshAuthUI?.(); } catch (_) {}
    document.dispatchEvent(new CustomEvent("sck:session-cleared", {detail:{message:message || "Login session expire ho gaya. Dobara login karein."}}));
  }
  function translateAuthError(message) {
    const raw = String(message || "");
    if (/invalid login credentials/i.test(raw)) return "Email ya password galat hai. Dono dobara check karein.";
    if (/email not confirmed/i.test(raw)) return "Email verification pending hai. Inbox mein Supabase verification link kholkar phir login karein.";
    if (/user already registered/i.test(raw)) return "Is email se account pehle se bana hai. Create account ke bajay Login karein.";
    if (/password should be at least|weak password/i.test(raw)) return "Password aur strong rakhein (kam se kam 8 characters).";
    if (/rate limit|too many requests/i.test(raw)) return "Bahut baar try hua hai. Kuch der baad dobara login karein.";
    if (/failed to fetch|networkerror|load failed/i.test(raw)) return "Internet connection check karein; login server tak pahunch nahi pa raha.";
    return raw;
  }
  function ensureAccountDetailsUI() {
    const panel = $("accountPanel");
    if (!panel || $("sckAccountDetails")) return;
    const section = document.createElement("section");
    section.id = "sckAccountDetails";
    section.className = "sck-profile-card";
    section.innerHTML = `
      <div class="sck-profile-head">
        <div><small>SMART CHEAP KART ACCOUNT</small><b id="sckProfileGreeting">Welcome</b><span id="sckProfileEmail">Login karke apni details dekhein.</span></div>
        <span class="sck-profile-avatar">👤</span>
      </div>
      <div class="sck-profile-actions">
        <button type="button" id="sckProfileOrders">▣ My Orders</button>
        <button type="button" id="sckProfileWishlist">♡ Wishlist <i id="sckWishlistCount">0</i></button>
      </div>
      <div class="sck-saved-details">
        <div class="sck-saved-title"><b>Last used delivery details</b><button type="button" id="sckLoadDetails">View details</button></div>
        <div id="sckDeliveryDetailsText" class="sck-saved-message">Login karein aur apne latest order ki delivery details yahan dekhein.</div>
      </div>
    `;
    const orders = $("sckCustomerOrders");
    if (orders) orders.insertAdjacentElement("beforebegin", section);
    else panel.appendChild(section);
    $("sckProfileOrders").addEventListener("click", () => {
      const button = $("sckLoadOrders");
      if (button) button.click();
      else $("sckCustomerOrders")?.scrollIntoView({behavior:"smooth"});
    });
    $("sckProfileWishlist").addEventListener("click", () => {
      const ids = (() => { try { return JSON.parse(localStorage.getItem("sck_wishlist") || "[]"); } catch (_) { return []; }})();
      const names = ids.map(id => (typeof products !== "undefined" ? products : []).find(p => String(p.id) === String(id))?.name).filter(Boolean);
      $("sckDeliveryDetailsText").textContent = names.length ? "Saved products: " + names.join(", ") : "Aapki wishlist abhi khaali hai. Product par ♡ Save dabayein.";
      $("sckDeliveryDetailsText").scrollIntoView({behavior:"smooth",block:"nearest"});
    });
    $("sckLoadDetails").addEventListener("click", loadLastDeliveryDetails);
  }

  function installProfileStyles() {
    if ($("sckProfileStyles")) return;
    const style = document.createElement("style");
    style.id = "sckProfileStyles";
    style.textContent = `
      .sck-profile-card{margin:14px 0;padding:14px;background:#fff;border:1px solid #e7e9f0;border-radius:16px;box-shadow:0 5px 18px #151a3508}
      .sck-profile-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px;border-radius:13px;background:linear-gradient(110deg,#f1f4ff,#fff3e4)}
      .sck-profile-head>div{display:grid;gap:4px;min-width:0}
      .sck-profile-head small{font-size:9px;font-weight:850;letter-spacing:1px;color:#72798b}
      .sck-profile-head b{font-size:20px;color:#20243a;overflow-wrap:anywhere}
      .sck-profile-head span:not(.sck-profile-avatar){font-size:12px;color:#666e80;overflow-wrap:anywhere}
      .sck-profile-avatar{width:47px;height:47px;flex:0 0 47px;display:grid;place-items:center;border-radius:50%;background:#fff;font-size:24px}
      .sck-profile-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:12px 0}
      .sck-profile-actions button{padding:13px 8px;border:1px solid #e2e5ed;border-radius:12px;background:#fff;color:#30364a;font-weight:750;font-size:13px}
      .sck-profile-actions i{display:inline-grid;place-items:center;min-width:19px;height:19px;padding:0 4px;margin-left:5px;border-radius:20px;background:#fff0d7;color:#805612;font-size:10px;font-style:normal}
      .sck-saved-details{padding:12px;border:1px solid #e9eaf0;border-radius:12px;background:#fafbff}
      .sck-saved-title{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .sck-saved-title b{font-size:13px}
      .sck-saved-title button{border:0;background:#eeeaff;color:#5143c2;padding:7px 10px;border-radius:8px;font-size:11px;font-weight:750}
      .sck-saved-message{font-size:12px;line-height:1.6;color:#646c7e;margin-top:9px;overflow-wrap:anywhere}
      .sck-saved-message small{display:block;margin-top:5px;color:#8a91a0}
      #accountPanel #authStatus{line-height:1.5;overflow-wrap:anywhere}
      @media(max-width:430px){.sck-profile-card{padding:10px}.sck-profile-head b{font-size:18px}.sck-profile-actions button{font-size:12px;padding:11px 5px}.sck-saved-title b{font-size:12px}}
    `;
    document.head.appendChild(style);
  }

  function maskAccountIdentity(value) {
    const raw = String(value || "");
    if (raw.includes("@")) {
      const parts = raw.split("@");
      const local = parts.shift() || "";
      return (local.slice(0,1) || "•") + "•••@" + parts.join("@");
    }
    const digits = raw.replace(/\D/g,"");
    return digits.length >= 7 ? "••••••" + digits.slice(-4) : (raw || "Customer");
  }
  function updateAccountCard() {
    const session = readSession();
    if ($("sckProfileGreeting")) {
      const email = session?.user?.email || session?.user?.phone || "";
      const display = email ? (email.split("@")[0] || "Customer") : "Welcome";
      $("sckProfileGreeting").textContent = session ? "Hey, " + display : "Welcome to Smart Cheap Kart";
      $("sckProfileEmail").textContent = session ? maskAccountIdentity(email) : "Login karein aur apna account manage karein.";
      $("sckProfileWishlistCount")?.remove();
      const count = (() => { try { return JSON.parse(localStorage.getItem("sck_wishlist") || "[]").length; } catch (_) { return 0; }})();
      if ($("sckWishlistCount")) $("sckWishlistCount").textContent = String(count);
      if ($("sckLoadDetails")) $("sckLoadDetails").disabled = !session;
      if (!session && $("sckDeliveryDetailsText")) $("sckDeliveryDetailsText").textContent = "Login ke baad aapke latest order ki delivery details yahan dikhenge.";
    }
    // Keep the form available for guest users, and remove redundant login fields for signed-in customers.
    const signedIn = Boolean(session);
    const formNodes = ["authEmail","authPassword"];
    formNodes.forEach(id => {
      const input = $(id);
      const field = input?.closest(".field");
      if (field) field.style.display = signedIn ? "none" : "";
    });
    panelButtonVisibility(signedIn);
  }
  function panelButtonVisibility(signedIn) {
    const panel = $("accountPanel");
    if (!panel) return;
    panel.querySelectorAll("button[onclick='signUp()'],button[onclick='signIn()'],button[onclick='resetPassword()']").forEach(b => b.style.display = signedIn ? "none" : "");
    if ($("logoutButton")) $("logoutButton").style.display = signedIn ? "inline-block" : "none";
  }
  async function loadLastDeliveryDetails() {
    const target = $("sckDeliveryDetailsText");
    const session = readSession();
    if (!session) { target.textContent = "Session expire hai. Dobara login karein."; return; }
    const button = $("sckLoadDetails");
    button.disabled = true;
    button.textContent = "Loading…";
    target.textContent = "Aapki latest delivery details load ho rahi hain…";
    try {
      if (typeof window.authRequest !== "function") throw new Error("Account service abhi ready nahi hai. Page refresh karein.");
      const rows = await window.authRequest(
        "/rest/v1/orders?select=customer_name,phone,shipping_address,created_at&order=created_at.desc&limit=1",
        null, "GET", session.access_token
      );
      if (!Array.isArray(rows)) throw new Error("Server response samajh nahi aaya.");
      if (!rows.length) {
        target.textContent = "Abhi koi order nahi mila. Pehla order place hone ke baad saved delivery details yahan dikhenge.";
      } else {
        const order = rows[0];
        target.innerHTML = "<b>" + escapeHTML(order.customer_name || "Name not saved") + "</b><br>" +
          escapeHTML(order.phone || "Phone not saved") + "<br>" +
          escapeHTML(order.shipping_address || "Address not saved") +
          (order.created_at ? "<small>Last order: " + escapeHTML(new Date(order.created_at).toLocaleDateString("en-IN")) + "</small>" : "");
      }
    } catch (error) {
      target.textContent = translateAuthError(error?.message || "Details load nahi ho paaye.");
    } finally {
      button.disabled = false;
      button.textContent = "Refresh details";
    }
  }
  function watchWishlist() {
    const original = window.localStorage.setItem.bind(window.localStorage);
    // No storage override: account details are refreshed whenever the Account tab opens or auth changes.
  }
  function patchAuth() {
    if (typeof window.authRequest === "function" && !window.authRequest.__sckSessionGuard) {
      const prior = window.authRequest;
      const guarded = async function(path, body, method, token) {
        try { return await prior(path, body, method, token); }
        catch (error) {
          const message = String(error?.message || error);
          const isSessionExpired = /login session expire ho gaya|session refresh response invalid|invalid refresh token|refresh token.*(expired|invalid|not found)|\b401\b|unauthorized|bad_jwt|invalid jwt|jwt expired|invalid claim/i.test(message);
          const authPasswordAttempt = String(path || "").includes("/auth/v1/token?grant_type=password");
          if (isSessionExpired && !authPasswordAttempt) clearBrokenSession(message);
          throw error;
        }
      };
      guarded.__sckSessionGuard = true;
      window.authRequest = guarded;
    }
    for (const method of ["signIn","signUp","signOut"]) {
      const prior = window[method];
      if (typeof prior !== "function" || prior.__sckAccountRefresh) continue;
      const wrapped = async function(...args) {
        try {
          const result = await prior.apply(this,args);
          updateAccountCard();
          return result;
        } catch (error) {
          const node = $("authStatus");
          if (node) { node.textContent = translateAuthError(error?.message || error); node.style.display = "block"; }
          throw error;
        }
      };
      wrapped.__sckAccountRefresh = true;
      window[method] = wrapped;
    }
    const status = window.authMessage;
    if (typeof status === "function" && !status.__sckTranslated) {
      const wrapped = message => status(translateAuthError(message));
      wrapped.__sckTranslated = true;
      window.authMessage = wrapped;
    }
  }
  function init() {
    // Remove malformed or incomplete data left by interrupted login attempts.
    const raw = (() => { try { return localStorage.getItem("sck_auth_session"); } catch (_) { return null; }})();
    if (raw) {
      const parsed = readSession();
      if (!parsed) clearBrokenSession("Purana login data invalid tha. Dobara login karein.");
    }
    patchAuth();
    ensureAccountDetailsUI();
    updateAccountCard();
    document.addEventListener("sck:session-cleared", () => {
      updateAccountCard();
      const status = $("authStatus");
      if (status) { status.textContent = "Aapka login session expire ho gaya. Dobara Login karein."; status.style.display = "block"; }
    });
    const originalToggle = window.toggleAccount;
    if (typeof originalToggle === "function" && !originalToggle.__sckAccountWrapped) {
      const wrapped = function(...args) {
        const result = originalToggle.apply(this,args);
        updateAccountCard();
        return result;
      };
      wrapped.__sckAccountWrapped = true;
      window.toggleAccount = wrapped;
    }
    // Retry once if a previous malformed session stopped the original inline script during startup.
    if (raw && !readSession() && typeof window.loadSupabaseProducts === "function") {
      window.loadSupabaseProducts().catch(() => {});
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init);
  else init();
})();
