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
  function updateAccountCard() {
    const session = readSession();
    if ($("sckProfileGreeting")) {
      const email = session?.user?.email || "";
      const display = email ? (email.split("@")[0] || "Customer") : "Welcome";
      $("sckProfileGreeting").textContent = session ? "Hey, " + display : "Welcome to Smart Cheap Kart";
      $("sckProfileEmail").textContent = session ? email : "Login karein aur apna account manage karein.";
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
          const isSessionExpired = /login session expire ho gaya|session refresh response invalid|invalid refresh token|refresh token.*(expired|invalid|not found)/i.test(message);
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
