(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const PHONE_OTP_CONFIGURED = false;
  window.SCK_PHONE_OTP_AVAILABLE = PHONE_OTP_CONFIGURED;
  const STORAGE_KEY = "sck_preferences_v1";
  const defaults = {language:"hi", theme:"system", textSize:"normal"};

  function readPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        language: saved.language === "en" ? "en" : "hi",
        theme: ["light","dark","system"].includes(saved.theme) ? saved.theme : "system",
        textSize: saved.textSize === "large" ? "large" : "normal"
      };
    } catch (_) { return {...defaults}; }
  }
  let preferences = readPreferences();
  function savePreferences() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch (_) {}
  }
  function setLabel(inputId, value) {
    const label = $(inputId)?.closest("label");
    if (!label) return;
    const node = [...label.childNodes].find(item => item.nodeType === Node.TEXT_NODE && item.textContent.trim());
    if (node) node.textContent = value + " ";
  }
  function setButtonText(id, value) {
    const button = $(id);
    if (!button) return;
    const textNode = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    if (textNode) textNode.textContent = value;
    else button.textContent = value;
  }
  function applyTheme() {
    const dark = preferences.theme === "dark" ||
      (preferences.theme === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    document.body.classList.toggle("sck-dark-mode", Boolean(dark));
    document.body.classList.toggle("sck-large-text", preferences.textSize === "large");
    document.documentElement.dataset.sckTheme = dark ? "dark" : "light";
    if ($("sckPrefTheme")) $("sckPrefTheme").value = preferences.theme;
    if ($("sckPrefTextSize")) $("sckPrefTextSize").value = preferences.textSize;
  }
  function translateAccount() {
    const hi = preferences.language === "hi";
    document.documentElement.lang = hi ? "hi" : "en";
    const t = (english, hindi) => hi ? hindi : english;
    const text = (id, english, hindi) => { if ($(id)) $(id).textContent = t(english,hindi); };
    const htmlText = (selector, english, hindi) => {
      const node = document.querySelector(selector);
      if (node) node.textContent = t(english,hindi);
    };
    text("sckAcSubtitle","Manage your profile, orders and preferences.","अपनी प्रोफ़ाइल, ऑर्डर और पसंद प्रबंधित करें।");
    text("sckAcGreeting","Welcome back","फिर से स्वागत है");
    if ($("sckAcRole")) $("sckAcRole").textContent = window.__SCK_IS_ADMIN === true
      ? t("Customer account · Administrator","ग्राहक खाता · एडमिन")
      : t("Customer account","ग्राहक खाता");
    const shortcutOrders = $("#sckAcOrdersShortcut");
    if (shortcutOrders?.querySelector("b")) shortcutOrders.querySelector("b").textContent = t("My Orders","मेरे ऑर्डर");
    const shortcutWishlist = $("#sckAcWishlistShortcut");
    if (shortcutWishlist?.querySelector("b")) shortcutWishlist.querySelector("b").textContent = t("Wishlist","पसंदीदा");
    htmlText("#sckAcOrdersShortcut small","Track your purchases","अपने ऑर्डर की स्थिति देखें");
    htmlText("#sckAcWishlistShortcut small","Saved items","सेव किए गए प्रोडक्ट");
    setButtonText("sckAcGoogleLogin",t("Continue with Google","Google से जारी रखें"));
    setButtonText("sckAcLogin",t("Login","लॉगिन"));
    setButtonText("sckAcSignup",t("Create account","अकाउंट बनाएँ"));
    setButtonText("sckAcForgot",t("Forgot password?","पासवर्ड भूल गए?"));
    setButtonText("sckAcShowPassword",t("Show","दिखाएँ"));
    setLabel("authEmail",t("Email address","ईमेल पता"));
    setLabel("authPassword",t("Password","पासवर्ड"));
    setLabel("sckAcPhoneNumber",t("Mobile number","मोबाइल नंबर"));
    setLabel("sckProfileFullName",t("Full name","पूरा नाम"));
    setLabel("sckProfilePhone",t("Phone number","फोन नंबर"));
    setLabel("sckProfileAddress",t("Delivery address","डिलीवरी का पता"));
    if ($("sckProfileFullName")) $("sckProfileFullName").placeholder = t("Enter your full name","अपना पूरा नाम लिखें");
    if ($("sckProfilePhone")) $("sckProfilePhone").placeholder = t("10-digit mobile number","10 अंकों का मोबाइल नंबर");
    if ($("sckProfileAddress")) $("sckProfileAddress").placeholder = t("House no., area, city, state and PIN code","मकान नंबर, क्षेत्र, शहर, राज्य और पिन कोड");
    const profileSection = $("sckProfileFullName")?.closest(".sck-ac-section");
    if (profileSection) {
      const heading = profileSection.querySelector("h3");
      const desc = profileSection.querySelector(".sck-ac-section-head p");
      if (heading) heading.textContent = t("Profile details","प्रोफ़ाइल विवरण");
      if (desc) desc.textContent = t("Your saved customer information","आपकी सेव की गई ग्राहक जानकारी");
    }
    const identity = $("sckAcIdentityLinks");
    if (identity) {
      const heading = identity.querySelector("h3");
      const desc = identity.querySelector(".sck-ac-section-head p");
      if (heading) heading.textContent = t("Login methods","लॉगिन के तरीके");
      if (desc) desc.textContent = t("Connect Google and a verified mobile number to this same account.","Google और सत्यापित मोबाइल नंबर को इसी अकाउंट से जोड़ें।");
    }
    setButtonText("sckAcLinkGoogle",t("Link Google to this account","इस अकाउंट से Google जोड़ें"));
    const orderSection = $("sckAcOrderList")?.closest(".sck-ac-section");
    if (orderSection) {
      const heading = orderSection.querySelector("h3");
      const desc = orderSection.querySelector(".sck-ac-section-head p");
      if (heading) heading.textContent = t("Recent orders","हाल के ऑर्डर");
      if (desc) desc.textContent = t("Latest orders placed using this account","इस अकाउंट से किए गए हाल के ऑर्डर");
    }
    setButtonText("sckAcRefreshOrders",t("Refresh orders","ऑर्डर रीफ्रेश करें"));
    const wishlistSection = $("sckAcWishlistList")?.closest(".sck-ac-section");
    if (wishlistSection) {
      const heading = wishlistSection.querySelector("h3");
      const desc = wishlistSection.querySelector(".sck-ac-section-head p");
      if (heading) heading.textContent = t("Saved items","पसंदीदा प्रोडक्ट");
      if (desc) desc.textContent = t("Products you have added to your wishlist","आपकी पसंदीदा सूची में जोड़े गए प्रोडक्ट");
    }
    const admin = $("sckAcAdmin");
    if (admin) {
      const title = admin.querySelector(".sck-ac-admin-copy b");
      const desc = admin.querySelector(".sck-ac-admin-copy span");
      if (title) title.textContent = t("Admin Center","एडमिन सेंटर");
      if (desc) desc.textContent = t("Products, inventory and customer orders","प्रोडक्ट, स्टॉक और ग्राहक ऑर्डर");
      setButtonText("sckAcOpenAdmin",t("Open Admin Dashboard","एडमिन डैशबोर्ड खोलें"));
    }
    const security = $("sckAcSignedInEmail")?.closest(".sck-ac-section");
    if (security) {
      const heading = security.querySelector("h3");
      const desc = security.querySelector(".sck-ac-section-head p");
      const signed = security.querySelector(".sck-ac-security-row span");
      if (heading) heading.textContent = t("Account & security","अकाउंट और सुरक्षा");
      if (desc) desc.textContent = t("Your account access is protected by Supabase login.","आपका अकाउंट सुरक्षित लॉगिन से सुरक्षित है।");
      if (signed) signed.textContent = t("Signed in as","लॉगिन किया गया अकाउंट");
    }
    setButtonText("logoutButton",t("Log out","लॉगआउट"));
    if ($("search")) $("search").placeholder = t("Search products, brands or categories…","प्रोडक्ट, ब्रांड या कैटेगरी खोजें…");
    const heroTitle = document.querySelector(".hero h1");
    const heroCopy = document.querySelector(".hero p");
    if (heroTitle) heroTitle.innerHTML = hi
      ? 'हर खरीदारी,<br><span style="color:#ffca69">बेहतर बचत!</span>'
      : 'Shop smart.<br><span style="color:#ffca69">Save more.</span>';
    if (heroCopy) heroCopy.textContent = hi
      ? "Electronics और रोज़मर्रा की ज़रूरतें — Smart Cheap Kart पर।"
      : "Electronics and everyday essentials, all in one place.";
    const heroButton = document.querySelector(".hero .btn.gold");
    if (heroButton) heroButton.textContent = t("Explore products","प्रोडक्ट देखें");
    const navLabels = {home:t("Home","होम"),categories:t("Categories","कैटेगरी"),offers:t("Offers","ऑफर"),account:t("Account","अकाउंट"),cart:t("Cart","कार्ट")};
    document.querySelectorAll("#sckMainBottomBar button[data-tab]").forEach(button => {
      const label = button.querySelector("small");
      if (label && navLabels[button.dataset.tab]) label.textContent = navLabels[button.dataset.tab];
    });
    if ($("sckPrefLanguage")) $("sckPrefLanguage").value = preferences.language;
    const status = $("sckPrefStatus");
    if (status && !status.dataset.userMessage) status.textContent = t("Preferences are saved on this device.","पसंद इस डिवाइस पर सेव होती हैं।");
    if ($("sckAcPhoneUnavailableNote")) $("sckAcPhoneUnavailableNote").textContent =
      t("Mobile OTP is temporarily unavailable. Use Google or email to sign in.","मोबाइल OTP फिलहाल उपलब्ध नहीं है। Google या ईमेल से लॉगिन करें।");
    if ($("sckAcLinkPhoneUnavailableNote")) $("sckAcLinkPhoneUnavailableNote").textContent =
      t("Phone login linking is unavailable until an SMS provider is configured. You can still save a contact number in Profile details.","SMS सेवा सेट होने तक फोन को लॉगिन तरीके के रूप में लिंक नहीं किया जा सकता। फोन नंबर आप Profile details में सेव कर सकते हैं।");
  }
  function disableUnavailablePhoneAuth() {
    if (PHONE_OTP_CONFIGURED) return;
    const auth = $("sckAcAuth");
    if (auth && !$("sckAcPhoneUnavailableNote")) {
      const divider = [...auth.querySelectorAll(".sck-ac-auth-divider")].find(node => /CONTINUE WITH MOBILE/i.test(node.textContent));
      const field = $("sckAcPhoneNumber")?.closest("label");
      const send = $("sckAcSendPhoneOtp");
      const panel = $("sckAcPhoneOtpPanel");
      [divider,field,send,panel].forEach(node => { if (node) node.hidden = true; });
      const note = document.createElement("p");
      note.id = "sckAcPhoneUnavailableNote";
      note.className = "sck-ac-auth-note sck-phone-unavailable";
      note.textContent = preferences.language === "hi"
        ? "मोबाइल OTP फिलहाल उपलब्ध नहीं है। Google या ईमेल से लॉगिन करें।"
        : "Mobile OTP is temporarily unavailable. Use Google or email to sign in.";
      $("sckAcGoogleLogin")?.insertAdjacentElement("afterend",note);
    }
    const identity = $("sckAcIdentityLinks");
    if (identity && !$("sckAcLinkPhoneUnavailableNote")) {
      const divider = [...identity.querySelectorAll(".sck-ac-auth-divider")].find(node => /LINK VERIFIED MOBILE/i.test(node.textContent));
      const field = $("sckAcLinkPhoneNumber")?.closest("label");
      const send = $("sckAcLinkPhoneSend");
      const panel = $("sckAcLinkPhoneOtpPanel");
      [divider,field,send,panel].forEach(node => { if (node) node.hidden = true; });
      const note = document.createElement("p");
      note.id = "sckAcLinkPhoneUnavailableNote";
      note.className = "sck-ac-auth-note sck-phone-unavailable";
      note.textContent = preferences.language === "hi"
        ? "SMS सेवा सेट होने तक फोन को लॉगिन तरीके के रूप में लिंक नहीं किया जा सकता। फोन नंबर आप Profile details में सेव कर सकते हैं।"
        : "Phone login linking is unavailable until an SMS provider is configured. You can still save a contact number in Profile details.";
      $("sckAcLinkedMethods")?.insertAdjacentElement("afterend",note);
      if ($("sckAcLinkStatus")) $("sckAcLinkStatus").textContent = "";
    }
  }
  function speakAccount() {
    const status = $("sckPrefStatus");
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      if (status) { status.textContent = preferences.language === "hi"
        ? "इस ब्राउज़र में आवाज़ पढ़ने की सुविधा उपलब्ध नहीं है।"
        : "Read-aloud is not supported by this browser."; status.dataset.userMessage = "1"; }
      return;
    }
    window.speechSynthesis.cancel();
    const panel = $("accountPanel");
    const visibleText = [...panel.querySelectorAll("h2,h3,p,label,button")]
      .filter(node => !node.closest("[hidden]") && node.getClientRects().length)
      .map(node => node.textContent.trim()).filter(Boolean);
    const utterance = new window.SpeechSynthesisUtterance(visibleText.join(". "));
    utterance.lang = preferences.language === "hi" ? "hi-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(item => item.lang.toLowerCase().startsWith(preferences.language === "hi" ? "hi" : "en"));
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (status) { status.textContent = preferences.language === "hi" ? "पढ़कर सुनाना पूरा हुआ।" : "Read-aloud finished."; status.dataset.userMessage = "1"; }
    };
    utterance.onerror = () => {
      if (status) { status.textContent = preferences.language === "hi" ? "आवाज़ चल नहीं पाई।" : "Voice playback could not start."; status.dataset.userMessage = "1"; }
    };
    window.speechSynthesis.speak(utterance);
    if (status) { status.textContent = preferences.language === "hi" ? "अकाउंट की जानकारी पढ़ी जा रही है…" : "Reading account information…"; status.dataset.userMessage = "1"; }
  }
  function mount() {
    const panel = $("accountPanel"), member = $("sckAcMember");
    if (!panel || !member || $("sckAccountPreferences")) return false;
    const section = document.createElement("section");
    section.id = "sckAccountPreferences";
    section.className = "sck-ac-section sck-ac-preferences";
    section.setAttribute("aria-label","Account preferences and accessibility");
    section.innerHTML = \
      '<div class="sck-ac-section-head"><div><h3 id="sckPrefHeading">Preferences & accessibility</h3><p id="sckPrefDescription">Choose your language, appearance, text size and voice.</p></div><span class="sck-ac-icon" aria-hidden="true">⚙️</span></div>' +
      '<div class="sck-pref-grid">' +
      '<label class="sck-ac-field" for="sckPrefLanguage"><span id="sckPrefLanguageLabel">Account language</span><select id="sckPrefLanguage"><option value="hi">हिन्दी</option><option value="en">English</option></select></label>' +
      '<label class="sck-ac-field" for="sckPrefTheme"><span id="sckPrefThemeLabel">Appearance</span><select id="sckPrefTheme"><option value="system">Device setting</option><option value="light">Light</option><option value="dark">Dark</option></select></label>' +
      '<label class="sck-ac-field" for="sckPrefTextSize"><span id="sckPrefTextLabel">Text size</span><select id="sckPrefTextSize"><option value="normal">Normal</option><option value="large">Large</option></select></label>' +
      '</div><div class="sck-pref-voice"><button type="button" class="sck-ac-primary" id="sckPrefReadAloud">🔊 Read account aloud</button><button type="button" class="sck-ac-secondary" id="sckPrefStopVoice">Stop voice</button></div>' +
      '<p id="sckPrefStatus" class="sck-ac-muted" role="status" aria-live="polite">Preferences are saved on this device.</p>';
    member.insertAdjacentElement("beforebegin",section);
    $("sckPrefLanguage").addEventListener("change",() => {
      preferences.language = $("sckPrefLanguage").value === "en" ? "en" : "hi";
      savePreferences(); translateAccount(); disableUnavailablePhoneAuth();
    });
    $("sckPrefTheme").addEventListener("change",() => {
      preferences.theme = $("sckPrefTheme").value; savePreferences(); applyTheme();
    });
    $("sckPrefTextSize").addEventListener("change",() => {
      preferences.textSize = $("sckPrefTextSize").value === "large" ? "large" : "normal";
      savePreferences(); applyTheme();
    });
    $("sckPrefReadAloud").addEventListener("click",speakAccount);
    $("sckPrefStopVoice").addEventListener("click",() => {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      const status = $("sckPrefStatus");
      if (status) { status.textContent = preferences.language === "hi" ? "आवाज़ रोक दी गई।" : "Voice stopped."; status.dataset.userMessage = "1"; }
    });
    window.addEventListener("beforeunload",() => window.speechSynthesis?.cancel());
    window.addEventListener("storage",event => {
      if (event.key === STORAGE_KEY) { preferences = readPreferences(); applyTheme(); translateAccount(); }
    });
    applyTheme(); translateAccount(); disableUnavailablePhoneAuth();
    return true;
  }
  function init() {
    let attempts = 0;
    const tryMount = () => {
      attempts += 1;
      if (mount() || attempts >= 12) return;
      window.setTimeout(tryMount,250);
    };
    tryMount();
  }
  window.sckApplyPreferences = () => { applyTheme(); translateAccount(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
