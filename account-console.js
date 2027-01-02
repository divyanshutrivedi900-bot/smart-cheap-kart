(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN");
  const getSession = () => {
    try {
      const s = JSON.parse(localStorage.getItem("sck_auth_session") || "null");
      return s && s.access_token && s.user && s.user.id ? s : null;
    } catch (_) { return null; }
  };
  let profileExists = false;
  let profileLoading = false;
  let accountRenderSequence = 0;
  let roleCheckSequence = 0;
  let isAdmin = false;

  function maskAccountIdentity(value) {
    const raw = String(value || "");
    if (raw.includes("@")) {
      const parts = raw.split("@");
      const local = parts.shift() || "";
      return (local.slice(0, 1) || "•") + "•••@" + parts.join("@");
    }
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 7) return "••••••" + digits.slice(-4);
    return raw || "Customer";
  }

  function mountAccount() {
    const panel = $("accountPanel");
    if (!panel || panel.dataset.sckAccountConsole === "1") return;
    panel.dataset.sckAccountConsole = "1";
    panel.innerHTML = `
      <div class="sck-ac-head">
        <div><small>SMART CHEAP KART</small><h2>My Account</h2><p id="sckAcSubtitle">Manage your profile, orders and preferences.</p></div>
        <button type="button" class="sck-ac-close" id="sckAcClose" aria-label="Close account">✕</button>
      </div>

      <section class="sck-ac-welcome" id="sckAcWelcome">
        <div class="sck-ac-avatar">👤</div>
        <div class="sck-ac-welcome-copy"><small id="sckAcGreeting">Welcome</small><b id="sckAcEmail">Login to your account</b><span id="sckAcRole">Customer account</span></div>
        <span class="sck-ac-verified" id="sckAcVerified">✓</span>
      </section>

      <section class="sck-ac-auth" id="sckAcAuth">
        <h3>Login or create an account</h3>
        <p>Choose a secure sign-in method. Your orders stay protected by your account.</p>
        <button type="button" class="sck-ac-google" id="sckAcGoogleLogin"><span class="sck-ac-google-mark">G</span>Continue with Google</button>
        <div class="sck-ac-auth-divider"><span>OR CONTINUE WITH MOBILE</span></div>
        <label class="sck-ac-field">Mobile number<input id="sckAcPhoneNumber" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="+91 98765 43210"></label>
        <button type="button" class="sck-ac-primary sck-ac-full" id="sckAcSendPhoneOtp">Send OTP</button>
        <div id="sckAcPhoneOtpPanel" class="sck-ac-phone-verify" hidden>
          <label class="sck-ac-field">6-digit OTP<input id="sckAcPhoneOtp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="Enter OTP"></label>
          <div class="sck-ac-auth-actions">
            <button type="button" class="sck-ac-primary" id="sckAcVerifyPhoneOtp">Verify & Login</button>
            <button type="button" class="sck-ac-secondary" id="sckAcResendPhoneOtp">Resend OTP</button>
          </div>
        </div>
        <div class="sck-ac-auth-divider"><span>OR USE EMAIL</span></div>
        <label class="sck-ac-field">Email address<input id="authEmail" type="email" autocomplete="username" placeholder="you@example.com"></label>
        <label class="sck-ac-field">Password<div class="sck-ac-password"><input id="authPassword" type="password" autocomplete="current-password" minlength="8" placeholder="At least 8 characters"><button type="button" id="sckAcShowPassword">Show</button></div></label>
        <div class="sck-ac-auth-actions">
          <button type="button" class="sck-ac-primary" id="sckAcLogin">Login</button>
          <button type="button" class="sck-ac-secondary" id="sckAcSignup">Create account</button>
        </div>
        <button type="button" class="sck-ac-link" id="sckAcForgot">Forgot password?</button>
        <p class="sck-ac-auth-note">Email and mobile sign-ins are separate identities unless a phone number is securely linked to an existing account. Do not create a second account to recover old orders.</p>
        <div id="authStatus" class="sck-ac-status" role="status" aria-live="polite"></div><span id="authUserLabel" hidden></span>
      </section>

      <section class="sck-ac-member" id="sckAcMember" hidden>
        <div class="sck-ac-shortcuts">
          <button type="button" id="sckAcOrdersShortcut"><span>▣</span><b>My Orders</b><small>Track your purchases</small></button>
          <button type="button" id="sckAcWishlistShortcut"><span>♡</span><b>Wishlist</b><small id="sckAcWishlistCount">0 saved items</small></button>
        </div>

        <section class="sck-ac-section">
          <div class="sck-ac-section-head"><div><h3>Profile details</h3><p>Your saved customer information</p></div><span class="sck-ac-icon">♙</span></div>
          <label class="sck-ac-field">Full name<input id="sckProfileFullName" type="text" autocomplete="name" maxlength="100" placeholder="Enter your full name"></label>
          <label class="sck-ac-field">Phone number<input id="sckProfilePhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="18" placeholder="10-digit mobile number"></label>
          <label class="sck-ac-field">Delivery address<textarea id="sckProfileAddress" rows="3" maxlength="500" autocomplete="street-address" placeholder="House no., area, city, state and PIN code"></textarea></label>
          <div class="sck-ac-profile-actions"><button type="button" class="sck-ac-primary" id="sckSaveProfile">Save profile</button><span id="sckProfileStatus" role="status"></span></div>
        </section>

        <section class="sck-ac-section" id="sckAcIdentityLinks">
          <div class="sck-ac-section-head"><div><h3>Login methods</h3><p>Connect Google and a verified mobile number to this same account.</p></div><span class="sck-ac-icon">🔗</span></div>
          <button type="button" class="sck-ac-google" id="sckAcLinkGoogle"><span class="sck-ac-google-mark">G</span>Link Google to this account</button>
          <div id="sckAcLinkedMethods" class="sck-ac-muted" role="status" aria-live="polite">Loading linked sign-in methods…</div>
          <div class="sck-ac-auth-divider"><span>LINK VERIFIED MOBILE</span></div>
          <label class="sck-ac-field">Mobile number<input id="sckAcLinkPhoneNumber" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="+91 98765 43210"></label>
          <button type="button" class="sck-ac-primary sck-ac-full" id="sckAcLinkPhoneSend">Send verification OTP</button>
          <div id="sckAcLinkPhoneOtpPanel" class="sck-ac-phone-verify" hidden>
            <label class="sck-ac-field">6-digit verification OTP<input id="sckAcLinkPhoneOtp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="Enter OTP"></label>
            <button type="button" class="sck-ac-primary sck-ac-full" id="sckAcLinkPhoneVerify">Verify & link mobile</button>
          </div>
          <p class="sck-ac-auth-note">Link while signed in to your existing account. This keeps the same customer ID, order history and admin permissions. Google linking requires Manual Linking in Supabase Auth; mobile linking requires SMS and phone confirmations. Do not use Create account to add another login method.</p>
          <div id="sckAcLinkStatus" class="sck-ac-muted" role="status" aria-live="polite"></div>
        </section>

        <section class="sck-ac-section">
          <div class="sck-ac-section-head"><div><h3>Recent orders</h3><p>Latest orders placed using this account</p></div><span class="sck-ac-icon">📦</span></div>
          <div id="sckAcOrderList" class="sck-ac-order-list"><p class="sck-ac-muted">Orders load when you open Account.</p></div>
          <button type="button" class="sck-ac-secondary sck-ac-full" id="sckAcRefreshOrders">Refresh orders</button>
        </section>

        <section class="sck-ac-section">
          <div class="sck-ac-section-head"><div><h3>Saved items</h3><p>Products you have added to your wishlist</p></div><span class="sck-ac-icon">♡</span></div>
          <div id="sckAcWishlistList" class="sck-ac-muted">Your saved products will appear here.</div>
        </section>

        <section class="sck-ac-section sck-ac-admin" id="sckAcAdmin" hidden>
          <div class="sck-ac-admin-icon">🛡️</div>
          <div class="sck-ac-admin-copy"><b>Admin Center</b><span>Products, inventory and customer orders</span></div>
          <button type="button" id="sckAcOpenAdmin">Open Admin Dashboard</button>
        </section>

        <section class="sck-ac-section sck-ac-privacy">
          <div class="sck-ac-section-head"><div><h3>Account & security</h3><p>Your account access is protected by Supabase login.</p></div><span class="sck-ac-icon">🔒</span></div>
          <div class="sck-ac-security-row"><span>Signed in as</span><b id="sckAcSignedInEmail"></b></div>
          <button type="button" class="sck-ac-logout" id="logoutButton">Log out</button>
        </section>

        <section class="sck-ac-section" id="sckAcDataControls">
          <div class="sck-ac-section-head">
            <div><h3 id="sckAcDeletionHeading">Privacy & data controls</h3><p id="sckAcDeletionCopy">Request deletion of your account and associated personal data.</p></div>
            <span class="sck-ac-icon" aria-hidden="true">🗑️</span>
          </div>
          <a id="sckAcDeleteAccountLink" class="sck-ac-secondary sck-ac-full" href="./account-deletion.html" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Request account deletion</a>\n          <a class="sck-ac-secondary sck-ac-full" href="./privacy-policy.html" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-top:8px">Privacy Policy</a>
          <p id="sckAcDeletionSafety" class="sck-ac-muted">Never share your password, OTP or payment PIN with support.</p>
        </section>
      </section>
    `;

    $("sckAcClose").addEventListener("click", () => {
      if (typeof window.toggleAccount === "function") window.toggleAccount();
      else panel.style.display = "none";
    });
    $("sckAcShowPassword").addEventListener("click", () => {
      const input = $("authPassword");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      $("sckAcShowPassword").textContent = show ? "Hide" : "Show";
    });
    $("sckAcLogin").addEventListener("click", () => window.signIn?.());
    $("sckAcSignup").addEventListener("click", () => window.signUp?.());
    $("sckAcForgot").addEventListener("click", () => window.resetPassword?.());
    $("sckAcGoogleLogin").addEventListener("click", () => window.sckSignInWithGoogle?.());
    $("sckAcSendPhoneOtp").addEventListener("click", () => window.sckSendPhoneOtp?.());
    $("sckAcVerifyPhoneOtp").addEventListener("click", () => window.sckVerifyPhoneOtp?.());
    $("sckAcResendPhoneOtp").addEventListener("click", () => window.sckSendPhoneOtp?.());
    $("sckAcLinkGoogle").addEventListener("click", () => window.sckLinkGoogleIdentity?.());
    $("sckAcLinkPhoneSend").addEventListener("click", () => window.sckSendLinkPhoneOtp?.());
    $("sckAcLinkPhoneVerify").addEventListener("click", () => window.sckVerifyLinkPhoneOtp?.());
    $("logoutButton").addEventListener("click", () => window.signOut?.());
    $("sckSaveProfile").addEventListener("click", saveProfile);
    $("sckAcOrdersShortcut").addEventListener("click", () => {
      window.sckNavigate?.("orders");
      loadOrders();
    });
    $("sckAcWishlistShortcut").addEventListener("click", () => {
      window.sckNavigate?.("wishlist");
      renderWishlist();
    });
    $("sckAcRefreshOrders").addEventListener("click", loadOrders);
    $("sckAcOpenAdmin").addEventListener("click", () => {
      if (!window.SCK_ADMIN_SECURE) {
        alert("Admin dashboard ke liye MFA aur registered browser verification zaroori hai.");
        return;
      }
      window.toggleAdmin?.();
    });
  }

  function installStyles() {
    if ($("sckAccountConsoleStyles")) return;
    const style = document.createElement("style");
    style.id = "sckAccountConsoleStyles";
    style.textContent = `
      #accountPanel{padding:0!important;overflow:hidden;border-radius:18px}
      .sck-ac-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:20px 18px 15px;background:linear-gradient(110deg,#f1f4ff,#fff6ea);border-bottom:1px solid #eceef4}
      .sck-ac-head>div{min-width:0}.sck-ac-head small{font-size:9px;letter-spacing:1.2px;font-weight:900;color:#6f7790}
      .sck-ac-head h2{margin:5px 0;font-size:25px;line-height:1.2;color:#20243a}.sck-ac-head p{margin:0;color:#747b8d;font-size:12px;line-height:1.4}
      .sck-ac-close{width:37px;height:37px;flex:0 0 37px;border:1px solid #e2e5ee;border-radius:50%;background:#fff;color:#313750;font-size:17px}
      .sck-ac-welcome{display:flex;align-items:center;gap:12px;margin:14px 16px;padding:13px;border:1px solid #e7eaf2;border-radius:14px;background:#fff}
      .sck-ac-avatar{width:47px;height:47px;flex:0 0 47px;display:grid;place-items:center;border-radius:50%;background:#edf1ff;font-size:24px}
      .sck-ac-welcome-copy{display:grid;gap:3px;min-width:0;flex:1}
      .sck-ac-welcome-copy small{font-size:12px;color:#72798b;font-weight:650}
      .sck-ac-welcome-copy b{font-size:14px;color:#22263a;overflow-wrap:anywhere;line-height:1.3}
      .sck-ac-welcome-copy span{font-size:10px;color:#087b43}
      .sck-ac-verified{display:none;width:23px;height:23px;place-items:center;border-radius:50%;background:#e7f7ee;color:#087b43;font-weight:900}
      .sck-ac-auth{padding:8px 17px 18px}
      .sck-ac-google{width:100%;min-height:45px;display:flex;align-items:center;justify-content:center;gap:10px;border:1px solid #dfe3ed;border-radius:10px;background:#fff;color:#30364a;font-size:13px;font-weight:800}
      .sck-ac-google-mark{width:23px;height:23px;display:grid;place-items:center;border:1px solid #e7e9ef;border-radius:50%;color:#4285f4;font-size:15px;font-weight:900}
      .sck-ac-auth-divider{display:flex;align-items:center;gap:10px;margin:15px 0;color:#8b91a0;font-size:9px;font-weight:850;letter-spacing:.7px}
      .sck-ac-auth-divider:before,.sck-ac-auth-divider:after{content:"";height:1px;flex:1;background:#eceef3}
      .sck-ac-phone-verify{margin-top:10px;padding:11px;border:1px solid #e4e7f0;border-radius:11px;background:#f8f9fd}
      .sck-ac-auth-note{margin:12px 0 0;color:#7b8290;font-size:10px;line-height:1.5}
      #sckAcLinkStatus{margin-top:9px;line-height:1.5;overflow-wrap:anywhere}
      .sck-ac-auth h3,.sck-ac-section h3{margin:0;color:#22263a;font-size:16px}
      .sck-ac-auth>p,.sck-ac-section-head p{margin:4px 0 12px;color:#7a8191;font-size:11px;line-height:1.4}
      .sck-ac-field{display:grid;gap:6px;margin:11px 0;color:#4d5568;font-size:12px;font-weight:700}
      .sck-ac-field input,.sck-ac-field textarea{width:100%;min-width:0;border:1px solid #dfe3ed;border-radius:10px;padding:12px;background:#fff;color:#23283c;font:inherit;font-size:13px;font-weight:450;outline:none}
      .sck-ac-field input:focus,.sck-ac-field textarea:focus{border-color:#6256d8;box-shadow:0 0 0 3px #6256d81a}
      .sck-ac-field textarea{resize:vertical;line-height:1.45}
      .sck-ac-password{display:flex;align-items:center;gap:7px}.sck-ac-password input{flex:1;min-width:0}
      .sck-ac-password button,.sck-ac-link{border:0;background:transparent;color:#5445c7;font-size:11px;font-weight:800;padding:6px}
      .sck-ac-auth-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:13px}
      .sck-ac-primary,.sck-ac-secondary{min-height:42px;border:0;border-radius:10px;padding:10px 12px;font-size:12px;font-weight:800}
      .sck-ac-primary{background:linear-gradient(100deg,#24264d,#5948d8);color:white}
      .sck-ac-secondary{background:#f0efff;color:#5144bd;border:1px solid #e5e2ff}
      .sck-ac-link{margin-top:7px;padding-left:1px}
      .sck-ac-status{display:none;margin-top:10px;padding:10px;border-radius:9px;background:#fff6e8;color:#815b19;font-size:11px;line-height:1.45;overflow-wrap:anywhere}
      .sck-ac-member{padding:0 16px 18px}.sck-ac-member[hidden],.sck-ac-admin[hidden],.sck-ac-auth[hidden]{display:none!important}
      .sck-ac-shortcuts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}
      .sck-ac-shortcuts button{display:grid;grid-template-columns:35px 1fr;grid-template-rows:auto auto;align-items:center;column-gap:8px;text-align:left;padding:12px 10px;border:1px solid #e5e8ef;border-radius:12px;background:#fff;color:#30364a}
      .sck-ac-shortcuts button>span{grid-row:1/3;display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#edf2ff;color:#2661bb;font-size:21px}
      .sck-ac-shortcuts button b{font-size:12px}.sck-ac-shortcuts button small{font-size:10px;color:#858b99;margin-top:2px}
      .sck-ac-section{margin:12px 0;padding:14px;border:1px solid #e8eaf1;border-radius:14px;background:#fff}
      .sck-ac-section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .sck-ac-section-head>div{min-width:0}.sck-ac-section-head p{margin-bottom:0}
      .sck-ac-icon{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;border-radius:10px;background:#eff3ff;color:#315fbb;font-size:18px}
      .sck-ac-profile-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:12px}
      .sck-ac-profile-actions button{min-width:125px}.sck-ac-profile-actions span{font-size:11px;color:#6b7485;line-height:1.4}
      .sck-ac-order-list{display:grid;gap:8px}
      .sck-ac-order{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;border:1px solid #eef0f5;border-radius:10px}
      .sck-ac-order>div:first-child{display:grid;gap:3px;min-width:0}.sck-ac-order b{font-size:11px;overflow-wrap:anywhere}.sck-ac-order small{font-size:10px;color:#818897}
      .sck-ac-order>div:last-child{text-align:right;flex:0 0 auto}.sck-ac-order strong{font-size:12px}.sck-ac-order em{display:block;color:#087b43;font-size:10px;font-style:normal;font-weight:800}
      .sck-ac-muted{font-size:11px;color:#7d8492;line-height:1.5;overflow-wrap:anywhere}
      .sck-ac-full{width:100%;margin-top:10px}
      .sck-ac-admin{display:flex;align-items:center;gap:10px;border-color:#ddd8ff;background:linear-gradient(100deg,#f5f3ff,#fff)}
      .sck-ac-admin-icon{width:39px;height:39px;flex:0 0 39px;display:grid;place-items:center;border-radius:12px;background:#eae6ff;font-size:21px}
      .sck-ac-admin-copy{display:grid;gap:3px;min-width:0;flex:1}.sck-ac-admin-copy b{font-size:13px;color:#342b75}.sck-ac-admin-copy span{font-size:10px;color:#7b7896}
      .sck-ac-admin button{border:0;border-radius:9px;background:#30295e;color:#fff;padding:10px;font-size:10px;font-weight:800;white-space:nowrap}
      .sck-ac-security-row{display:flex;justify-content:space-between;gap:8px;padding:9px 0;color:#7b8290;font-size:11px;border-bottom:1px solid #f0f1f5}
      .sck-ac-security-row b{color:#33394c;overflow-wrap:anywhere;text-align:right}
      .sck-ac-logout{width:100%;margin-top:12px;padding:11px;border:1px solid #f0c9cd;border-radius:10px;background:#fff7f7;color:#b42f3d;font-weight:850;font-size:12px}
      @media(max-width:430px){.sck-ac-head{padding:17px 14px 13px}.sck-ac-head h2{font-size:22px}.sck-ac-member{padding:0 12px 15px}.sck-ac-welcome{margin:12px}.sck-ac-admin{flex-wrap:wrap}.sck-ac-admin button{margin-left:49px}}
    `;
    document.head.appendChild(style);
    if (!$("sckAccountPagesStyles")) {
      const extra = document.createElement("style");
      extra.id = "sckAccountPagesStyles";
      extra.textContent = `
        .sck-wishlist-empty{display:grid;justify-items:center;gap:7px;padding:24px 10px;text-align:center;color:#6f7788}
        .sck-wishlist-empty>span{font-size:33px;color:#5b4ed0}.sck-wishlist-empty b{font-size:14px;color:#30364a}
        .sck-wishlist-empty small{font-size:11px}
        .sck-wishlist-item{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid #eef0f5}
        .sck-wishlist-photo{width:82px;height:82px;flex:0 0 82px;display:grid;place-items:center;overflow:hidden;border-radius:11px;background:#f0efff}
        .sck-wishlist-photo img{width:100%;height:100%;object-fit:contain}.sck-wishlist-photo span{font-size:37px}
        .sck-wishlist-info{min-width:0;flex:1;display:grid;gap:5px}
        .sck-wishlist-info>b{font-size:12px;color:#30364a;line-height:1.35}
        .sck-wishlist-info>strong{font-size:15px;color:#22263a}.sck-wishlist-info>small{font-size:10px;color:#7e8594}
        .sck-wishlist-info>div{display:flex;gap:7px;flex-wrap:wrap}
        .sck-wishlist-info button{border:1px solid #e3e4ef;border-radius:8px;background:#f4f2ff;color:#5144bd;padding:7px 9px;font-size:10px;font-weight:800}
        .sck-wishlist-info button[data-action="remove"]{background:#fff;color:#9b3b4a}
        @media(max-width:380px){.sck-wishlist-photo{width:70px;height:70px;flex-basis:70px}}
      `;
      document.head.appendChild(extra);
    }
  }

  async function verifyAdmin(session) {
    if(window.SCK_CUSTOMER_MODE)return false;
    const checkId=++roleCheckSequence;
    const userId = String(session?.user?.id || "");
    isAdmin = false;
    window.__SCK_IS_ADMIN = false;
    if ($("sckAcAdmin")) $("sckAcAdmin").hidden = true;
    if ($("sckAcRole")) $("sckAcRole").textContent = "Customer account";
    if (!userId || typeof window.authRequest !== "function") return false;

    try {
      const rows = await window.authRequest(
        "/rest/v1/admin_users?user_id=eq." + encodeURIComponent(userId) + "&select=user_id",
        null, "GET", session.access_token
      );
      const activeSession = getSession();
      if (checkId !== roleCheckSequence || !activeSession ||
          String(activeSession.user.id) !== userId) return false;
      isAdmin = Array.isArray(rows) && rows.some(row => String(row.user_id) === userId);
      window.SCK_ADMIN_MEMBERSHIP=isAdmin;
      window.SCK_ADMIN_USER_ID=isAdmin?userId:"";
      if(isAdmin){try{localStorage.setItem("sck_admin_uid",userId)}catch(_){}}
      if(isAdmin){try{const gate=await window.authRequest("/rest/v1/rpc/admin_verify_access",{},"POST",session.access_token);window.SCK_ADMIN_SECURE=gate===true||gate?.admin_verify_access===true;}catch(_){window.SCK_ADMIN_SECURE=false;}}
      else window.SCK_ADMIN_SECURE=false;
    } catch (_) {
      isAdmin = false;
      window.SCK_ADMIN_MEMBERSHIP=false;
      window.SCK_ADMIN_SECURE=false;
    }

    const latestSession = getSession();
    if (checkId !== roleCheckSequence || !latestSession ||
        String(latestSession.user.id) !== userId) {
      isAdmin = false;
      return false;
    }
    window.__SCK_IS_ADMIN = Boolean(isAdmin&&window.SCK_ADMIN_SECURE);
    $("sckAcAdmin").hidden = !isAdmin;
    $("sckAcRole").textContent = isAdmin
      ? (window.SCK_ADMIN_SECURE?"Customer account · Administrator":"Administrator · security setup required")
      : "Customer account";
    const openAdmin=$("sckAcOpenAdmin");if(openAdmin){openAdmin.disabled=!window.SCK_ADMIN_SECURE;openAdmin.textContent=window.SCK_ADMIN_SECURE?"Open Admin Dashboard":"Complete Admin Security Setup";}
    return isAdmin;
  }

  async function loadProfile() {
    const session = getSession();
    if (!session || profileLoading) return;
    profileLoading = true;
    const status = $("sckProfileStatus");
    if (status) status.textContent = "Loading saved profile…";
    try {
      const rows = await window.authRequest(
        "/rest/v1/customer_profiles?id=eq." + encodeURIComponent(session.user.id) + "&select=id,full_name,phone,address,created_at&limit=1",
        null, "GET", session.access_token
      );
      const row = Array.isArray(rows) ? rows[0] : null;
      profileExists = Boolean(row);
      let displayRow = row;
      let loadedFromOrder = false;
      if (!displayRow) {
        // Reuse this customer's own latest order as a prefill; do not create a profile until Save is pressed.
        const previousOrders = await window.authRequest(
          "/rest/v1/orders?select=customer_name,phone,shipping_address&order=created_at.desc&limit=1",
          null, "GET", session.access_token
        );
        const latest = Array.isArray(previousOrders) ? previousOrders[0] : null;
        if (latest) {
          displayRow = {
            full_name: latest.customer_name || "",
            phone: latest.phone || "",
            address: latest.shipping_address || ""
          };
          loadedFromOrder = true;
        }
      }
      $("sckProfileFullName").value = displayRow?.full_name || "";
      $("sckProfilePhone").value = displayRow?.phone || session.user.phone || "";
      $("sckProfileAddress").value = displayRow?.address || "";
      if (status) status.textContent = row
        ? "Profile loaded from your account."
        : loadedFromOrder
          ? "Details were prefilled from your latest order. Save profile to keep them here."
          : "Profile not saved yet. Add your details and save.";
    } catch (error) {
      if (status) status.textContent = "Profile load failed: " + (error.message || "Please retry.");
    } finally {
      profileLoading = false;
    }
  }

  async function saveProfile() {
    const session = getSession();
    if (!session) return;
    const fullName = $("sckProfileFullName").value.trim();
    const phone = $("sckProfilePhone").value.trim();
    const address = $("sckProfileAddress").value.trim();
    const digits = phone.replace(/\D/g, "");
    const status = $("sckProfileStatus");
    const button = $("sckSaveProfile");
    if (fullName.length < 2) { status.textContent = "Please enter your full name."; return; }
    if (phone && (digits.length < 10 || digits.length > 13)) { status.textContent = "Enter a valid phone number with 10–13 digits."; return; }
    if (address.length > 500) { status.textContent = "Address is too long."; return; }
    button.disabled = true;
    button.textContent = "Saving…";
    status.textContent = "Saving your profile securely…";
    try {
      const data = { id: session.user.id, full_name: fullName, phone: phone || null, address: address || null };
      if (profileExists) {
        await window.authRequest(
          "/rest/v1/customer_profiles?id=eq." + encodeURIComponent(session.user.id),
          data, "PATCH", session.access_token
        );
      } else {
        await window.authRequest("/rest/v1/customer_profiles", data, "POST", session.access_token);
        profileExists = true;
      }
      status.textContent = "Profile saved successfully.";
      $("sckAcGreeting").textContent = "Hey, " + fullName.split(/\s+/)[0];
    } catch (error) {
      status.textContent = "Profile save failed: " + (error.message || "Please try again.");
    } finally {
      button.disabled = false;
      button.textContent = "Save profile";
    }
  }

  async function loadOrders() {
    const session = getSession();
    const target = $("sckAcOrderList");
    if (!session || !target) return;
    target.innerHTML = '<p class="sck-ac-muted">Loading your orders…</p>';
    try {
      const rows = await window.authRequest(
        "/rest/v1/orders?select=id,created_at,total_amount,status,items&order=created_at.desc&limit=50",
        null, "GET", session.access_token
      );
      if (!Array.isArray(rows) || rows.length === 0) {
        target.innerHTML = '<p class="sck-ac-muted">No orders found for this account yet.</p>';
        return;
      }
      target.innerHTML = rows.map(order => {
        const date = order.created_at ? new Date(order.created_at).toLocaleDateString("en-IN") : "Date unavailable";
        const items = Array.isArray(order.items) ? order.items.length : 0;
        return '<article class="sck-ac-order"><div><b>Order #' + esc(String(order.id).slice(0, 8).toUpperCase()) + '</b><small>' + esc(date) + (items ? ' · ' + items + ' item(s)' : '') + '</small></div><div><strong>' + money(order.total_amount) + '</strong><em>' + esc(order.status || "Pending") + '</em></div></article>';
      }).join("");
    } catch (error) {
      target.innerHTML = '<p class="sck-ac-muted">Orders could not load: ' + esc(error.message || "Please retry.") + '</p>';
    }
  }

  function renderWishlist() {
    let ids = [];
    try { ids = JSON.parse(localStorage.getItem("sck_wishlist") || "[]"); } catch (_) {}
    if (!Array.isArray(ids)) ids = [];
    const count = $("sckAcWishlistCount");
    if (count) count.textContent = ids.length + " saved items";
    const list = $("sckAcWishlistList");
    if (!list) return;
    const allProducts = typeof products !== "undefined" ? products : [];
    const saved = ids.map(id => allProducts.find(p => String(p.id) === String(id))).filter(Boolean);
    if (!ids.length) {
      list.innerHTML = '<div class="sck-wishlist-empty"><span>♡</span><b>Your wishlist is empty</b><small>Save products from Home to see them here.</small></div>';
    } else {
      list.innerHTML = saved.map(p => {
        const photo = String(p.image_url || "");
        const validPhoto = photo.startsWith("https://") || photo.startsWith("http://");
        const media = validPhoto
          ? '<img src="' + esc(photo) + '" alt="' + esc(p.name) + '" loading="lazy">'
          : '<span>' + esc(p.emoji || "🛍️") + '</span>';
        return '<article class="sck-wishlist-item" data-id="' + esc(p.id) + '"><div class="sck-wishlist-photo">' + media + '</div><div class="sck-wishlist-info"><b>' + esc(p.name) + '</b><strong>' + money(p.price) + '</strong><small>' + esc(p.cat || "Shopping") + '</small><div><button type="button" data-action="cart">Add to cart</button><button type="button" data-action="remove">Remove</button></div></div></article>';
      }).join("") || '<p class="sck-ac-muted">Saved products are not loaded yet. Refresh the page and open Wishlist again.</p>';
    }
    if (!list.dataset.sckWishlistBound) {
      list.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const card = button.closest("[data-id]");
        const id = card?.dataset.id;
        if (!id) return;
        if (button.dataset.action === "cart") {
          window.addCart?.(id);
          button.textContent = "Added";
          button.disabled = true;
        } else {
          let current = [];
          try { current = JSON.parse(localStorage.getItem("sck_wishlist") || "[]"); } catch (_) {}
          current = Array.isArray(current) ? current.filter(x => String(x) !== String(id)) : [];
          localStorage.setItem("sck_wishlist", JSON.stringify(current));
          renderWishlist();
        }
      });
      list.dataset.sckWishlistBound = "1";
    }
  }

  async function renderAccount() {
    if(window.SCK_CUSTOMER_MODE){try{await window.sckCustomerSessionReady}catch(_){}}
    const renderId=++accountRenderSequence;
    const session=getSession();
    const loggedIn = Boolean(session);
    $("sckAcAuth").hidden = loggedIn;
    $("sckAcMember").hidden = !loggedIn;
    $("sckAcWelcome").hidden = !loggedIn;

    if (!loggedIn) {
      ++roleCheckSequence;
      isAdmin = false;
      window.__SCK_IS_ADMIN = false;
      window.SCK_ADMIN_MEMBERSHIP = false;
      window.SCK_ADMIN_SECURE = false;
      $("sckAcGreeting").textContent = "Welcome";
      $("sckAcEmail").textContent = "Login to your account";
      $("sckAcSignedInEmail").textContent = "";
      $("sckAcRole").textContent = "Customer account";
      $("sckAcVerified").style.display = "none";
      $("sckAcAdmin").hidden = true;
      const status = $("authStatus");
      if (status && status.textContent) status.style.display = "block";
      document.dispatchEvent(new CustomEvent("sck:account-rendered"));
      return;
    }

    const identity = session.user.email || session.user.phone || "Customer";
    const maskedIdentity = maskAccountIdentity(identity);
    $("sckAcEmail").textContent = maskedIdentity;
    $("sckAcSignedInEmail").textContent = maskedIdentity;
    $("sckAcRole").textContent = "Customer account";
    $("sckAcAdmin").hidden = true;
    $("sckAcGreeting").textContent = "Welcome back";
    $("sckAcVerified").style.display = "grid";
    $("sckAcVerified").textContent = "✓";
    $("authUserLabel").textContent = maskedIdentity;
    $("logoutButton").style.display = "block";
    renderWishlist();

    const admin = await verifyAdmin(session);
    const latest = getSession();
    if (renderId !== accountRenderSequence || !latest ||
        String(latest.user.id) !== String(session.user.id)) return;

    if (admin) {
      $("sckAcRole").textContent = window.SCK_ADMIN_SECURE ? "Customer account · Administrator" : "Administrator · security setup required";
      $("sckAcAdmin").hidden = false;
    } else {
      $("sckAcRole").textContent = "Customer account";
      $("sckAcAdmin").hidden = true;
    }
    window.sckRefreshLinkedIdentityStatus?.();
    await loadProfile();
    if (renderId !== accountRenderSequence) return;
    document.dispatchEvent(new CustomEvent("sck:account-rendered"));
  }

  function bindAuthRefresh() {
    for (const name of ["signIn","signUp","signOut"]) {
      const original = window[name];
      if (typeof original !== "function" || original.__sckConsoleWrapped) continue;
      const wrapped = async function(...args) {
        const result = await original.apply(this,args);
        await renderAccount();
        return result;
      };
      wrapped.__sckConsoleWrapped = true;
      window[name] = wrapped;
    }
    const originalToggle = window.toggleAccount;
    if (typeof originalToggle === "function" && !originalToggle.__sckConsoleToggle) {
      const wrappedToggle = function(...args) {
        const result = originalToggle.apply(this,args);
        renderAccount();
        return result;
      };
      wrappedToggle.__sckConsoleToggle = true;
      window.toggleAccount = wrappedToggle;
    }
    document.addEventListener("sck:role-updated", () => {
      // Re-check the role against the currently signed-in user; never trust a cached global flag.
      renderAccount();
    });
    document.addEventListener("sck:session-cleared", renderAccount);
  }

  window.sckRefreshAccount = renderAccount;
  window.sckRefreshOrders = loadOrders;
  window.sckRefreshWishlist = renderWishlist;

  function init() {
    installStyles();
    mountAccount();
    bindAuthRefresh();
    renderAccount();
    // Admin access is checked by the app shell after login; this also covers a tab restored from cache.
    window.addEventListener("focus", renderAccount);
    window.addEventListener("storage", (event) => {
      if (event.key === "sck_auth_session") renderAccount();
      if (event.key === "sck_wishlist") renderWishlist();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();