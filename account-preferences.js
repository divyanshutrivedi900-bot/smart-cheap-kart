(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const PHONE_OTP_CONFIGURED = false;
  window.SCK_PHONE_OTP_AVAILABLE = PHONE_OTP_CONFIGURED;
  const STORAGE_KEY = "sck_preferences_v1";
  const defaults = {language:"hi", theme:"system", textSize:"normal"};
  const supportedLanguages = ["hi","en","bn","te","mr","ta","ur","gu","kn","ml","or","pa"];
  const speechLocales = {hi:"hi-IN",en:"en-IN",bn:"bn-IN",te:"te-IN",mr:"mr-IN",ta:"ta-IN",ur:"ur-IN",gu:"gu-IN",kn:"kn-IN",ml:"ml-IN",or:"or-IN",pa:"pa-IN"};

  function readPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        language: supportedLanguages.includes(saved.language) ? saved.language : "hi",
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
    const english = preferences.language === "en";
    document.documentElement.lang = ({hi:"hi",en:"en",bn:"bn",te:"te",mr:"mr",ta:"ta",ur:"ur",gu:"gu",kn:"kn",ml:"ml",or:"or",pa:"pa"})[preferences.language] || "hi";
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
    const homeHeading = document.querySelector("#sckHomePicks .sck-home-heading h2");
    const homeDescription = document.querySelector("#sckHomePicks .sck-home-heading p");
    const homeEyebrow = document.querySelector("#sckHomePicks .sck-home-eyebrow");
    const homeAll = document.querySelector("#sckHomePicks [data-home-catalog]");
    if (homeHeading) homeHeading.textContent = t("Available products","अभी उपलब्ध प्रोडक्ट");
    if (homeDescription) homeDescription.textContent = t("Browse products currently listed in the store.","स्टोर में मौजूद प्रोडक्ट देखें और कार्ट में जोड़ें।");
    if (homeEyebrow) homeEyebrow.textContent = t("LIVE STORE CATALOGUE","स्टोर कैटलॉग");
    if (homeAll) homeAll.textContent = t("View all →","सभी देखें →");
    const coming = document.querySelector("#sckHomeComing");
    if (coming) {
      const title = coming.querySelector("strong");
      if (title) title.textContent = t("More categories coming soon","और कैटेगरी जल्द आ रही हैं");
      const copy = coming.querySelector("span:last-child");
      if (copy && copy.childNodes.length > 1) copy.childNodes[1].textContent =
        t("New categories will open when real products are added.","नई कैटेगरी वास्तविक प्रोडक्ट जुड़ने पर खुलेंगी।");
    }
    const service = document.querySelector("#sckHomeServiceStrip");
    if (service) {
      const cards = service.querySelectorAll("article");
      const labels = hi ? [
        ["कैश ऑन डिलीवरी","डिलीवरी पर भुगतान करें"],
        ["सुरक्षित चेकआउट","अपने अकाउंट से ऑर्डर करें"],
        ["ऑर्डर ट्रैकिंग","अकाउंट में स्थिति देखें"]
      ] : [
        ["Cash on Delivery","Pay when delivered"],
        ["Secure checkout","Order with your account"],
        ["Order tracking","Check status in Account"]
      ];
      cards.forEach((card,index) => {
        if (!labels[index]) return;
        const title = card.querySelector("b"), detail = card.querySelector("small");
        if (title) title.textContent = labels[index][0];
        if (detail) detail.textContent = labels[index][1];
      });
    }
    const categoryNames = hi ? {
      "All":"सभी प्रोडक्ट","Electronics":"इलेक्ट्रॉनिक्स","Fashion":"फैशन",
      "Beauty":"ब्यूटी","Home & Kitchen":"होम","Grocery":"किराना",
      "Sports":"खेल","Accessories":"एक्सेसरीज़"
    } : {
      "All":"All products","Electronics":"Electronics","Fashion":"Fashion",
      "Beauty":"Beauty","Home & Kitchen":"Home","Grocery":"Grocery",
      "Sports":"Sports","Accessories":"Accessories"
    };
    document.querySelectorAll("#sckCategoryRail button[data-category]").forEach(button => {
      const label = button.querySelector("b");
      if (label && categoryNames[button.dataset.category]) label.textContent = categoryNames[button.dataset.category];
      const small = button.querySelector("small");
      if (small && /जल्द आ रहा है|coming soon/i.test(small.textContent)) small.textContent = t("Coming soon","जल्द आ रहा है");
      else if (small && /^\d+ प्रोडक्ट$/.test(small.textContent)) small.textContent = small.textContent.replace(" प्रोडक्ट", hi ? " प्रोडक्ट" : " products");
    });
    const navLabels = {home:t("Home","होम"),categories:t("Categories","कैटेगरी"),offers:t("Offers","ऑफर"),account:t("Account","अकाउंट"),cart:t("Cart","कार्ट")};
    document.querySelectorAll("#sckMainBottomBar button[data-tab]").forEach(button => {
      const label = button.querySelector("small");
      if (label && navLabels[button.dataset.tab]) label.textContent = navLabels[button.dataset.tab];
    });
    if ($("sckPrefLanguage")) $("sckPrefLanguage").value = preferences.language;
    const heading = $("sckPrefHeading");
    const description = $("sckPrefDescription");
    if (heading) heading.textContent = hi ? "पसंद और आसान उपयोग" : "Preferences & accessibility";
    if (description) description.textContent = hi ? "भाषा, स्क्रीन, अक्षर और आवाज़ चुनें।" : "Choose your language, appearance, text size and voice.";
    const languageLabel = $("sckPrefLanguageLabel");
    const themeLabel = $("sckPrefThemeLabel");
    const sizeLabel = $("sckPrefTextLabel");
    if (languageLabel) languageLabel.textContent = t("Account language","अकाउंट की भाषा");
    if (themeLabel) themeLabel.textContent = t("Appearance","दिखावट");
    if (sizeLabel) sizeLabel.textContent = t("Text size","अक्षरों का आकार");
    const themeOptions = $("sckPrefTheme")?.options;
    if (themeOptions?.length === 3) {
      themeOptions[0].textContent = t("Device setting","डिवाइस सेटिंग");
      themeOptions[1].textContent = t("Light","लाइट");
      themeOptions[2].textContent = t("Dark","डार्क");
    }
    const sizeOptions = $("sckPrefTextSize")?.options;
    if (sizeOptions?.length === 2) {
      sizeOptions[0].textContent = t("Normal","सामान्य");
      sizeOptions[1].textContent = t("Large","बड़ा");
    }
    setButtonText("sckPrefReadAloud",t("🔊 Read account aloud","🔊 अकाउंट पढ़कर सुनाएँ"));
    setButtonText("sckPrefStopVoice",t("Stop voice","आवाज़ रोकें"));
    const scopeNote = $("sckPrefScopeNote");
    const voiceNote = $("sckPrefVoiceNote");
    if (scopeNote) scopeNote.textContent = t("Language currently applies to Account and key Home labels; other pages are still being translated.","भाषा अभी Account और Home के मुख्य labels पर लागू है; बाकी pages का अनुवाद जारी है।");
    if (voiceNote) voiceNote.textContent = t("Read-aloud uses a voice available in your browser or on this device.","पढ़कर सुनाने के लिए आपके ब्राउज़र या डिवाइस में उपलब्ध आवाज़ इस्तेमाल होगी।");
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
    utterance.lang = speechLocales[preferences.language] || "hi-IN";
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(item => item.lang.toLowerCase().startsWith(preferences.language));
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
  function installStyles() {
    if ($("sckAccountPreferencesStyles")) return;
    const style = document.createElement("style");
    style.id = "sckAccountPreferencesStyles";
    style.textContent = `
      #sckAccountPreferences .sck-pref-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}
      #sckAccountPreferences .sck-ac-field{min-width:0}
      #sckAccountPreferences select{width:100%;min-width:0;min-height:43px;border:1px solid #e1e5ef;border-radius:10px;padding:9px 10px;background:#fff;color:#30364a;font:inherit;font-size:12px}
      #sckAccountPreferences .sck-pref-voice{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:8px}
      #sckAccountPreferences .sck-pref-voice button{min-width:0;min-height:43px;padding:9px 10px;font-size:11px}
      #sckPrefStatus{margin:10px 0 0;line-height:1.5}
      .sck-phone-unavailable{margin:9px 0;padding:10px 11px;border:1px solid #e5e7ef;border-radius:10px;background:#f8f9fc;line-height:1.5}
      body.sck-large-text #accountPanel{font-size:1.12rem}
      body.sck-large-text #accountPanel p,body.sck-large-text #accountPanel label,body.sck-large-text #accountPanel button,body.sck-large-text #accountPanel input,body.sck-large-text #accountPanel textarea,body.sck-large-text #accountPanel select{font-size:1.08em}
      body.sck-dark-mode{background:#101522!important;color:#e8ebf4!important}
      body.sck-dark-mode .head,body.sck-dark-mode .panel,body.sck-dark-mode #accountPanel,body.sck-dark-mode #cartPanel,body.sck-dark-mode .sck-page,body.sck-dark-mode .sck-ac-section,body.sck-dark-mode .sck-ac-welcome{background:#182235!important;color:#e8ebf4!important;border-color:#354158!important}
      body.sck-dark-mode .sck-ac-head{background:linear-gradient(115deg,#1c2942,#29263c)!important}
      body.sck-dark-mode #accountPanel h2,body.sck-dark-mode #accountPanel h3,body.sck-dark-mode #accountPanel b,body.sck-dark-mode #accountPanel label,body.sck-dark-mode #accountPanel p{color:#e8ebf4}
      body.sck-dark-mode #accountPanel .sck-ac-muted,body.sck-dark-mode #accountPanel .sck-ac-section-head p{color:#b4bdd0!important}
      body.sck-dark-mode #accountPanel input,body.sck-dark-mode #accountPanel textarea,body.sck-dark-mode #accountPanel select{background:#111a2a!important;color:#f3f5fb!important;border-color:#43506b!important}
      body.sck-dark-mode #sckAccountPreferences select{background:#111a2a;color:#f3f5fb;border-color:#43506b}
      body.sck-dark-mode .sck-phone-unavailable{background:#202b3f;border-color:#46516a}
      body.sck-dark-mode .card,body.sck-dark-mode .sck-home-product,body.sck-dark-mode .trustitem,body.sck-dark-mode #sckCategoryRail,body.sck-dark-mode .sck-home-coming{background:#182235!important;border-color:#354158!important;color:#e8ebf4!important}
      body.sck-dark-mode .details h3,body.sck-dark-mode .sck-home-product-body b,body.sck-dark-mode .sck-home-heading h2,body.sck-dark-mode .sck-home-coming strong{color:#e8ebf4!important}
      body.sck-dark-mode .details,body.sck-dark-mode .sck-home-product-body{color:#e8ebf4}
      body.sck-dark-mode .chip:not(.active){background:#1a2538;border-color:#3a465f;color:#e7ebf5}
      body.sck-dark-mode #sckCategoryRail button{color:#e7ebf5}
      body.sck-large-text .details h3,body.sck-large-text .sck-home-product-body b,body.sck-large-text .section h2,body.sck-large-text .sck-home-heading h2{font-size:1.12em}
      @media(max-width:560px){#sckAccountPreferences .sck-pref-grid{grid-template-columns:1fr 1fr}#sckAccountPreferences .sck-pref-grid label:first-child{grid-column:1/-1}}
      @media(max-width:370px){#sckAccountPreferences .sck-pref-grid{grid-template-columns:1fr}#sckAccountPreferences .sck-pref-grid label:first-child{grid-column:auto}#sckAccountPreferences .sck-pref-voice{grid-template-columns:1fr}}
      @media(prefers-reduced-motion:reduce){#sckAccountPreferences *{scroll-behavior:auto!important}}
    `;
    document.head.appendChild(style);
  }

  function mount() {
    const panel = $("accountPanel"), member = $("sckAcMember");
    if ($("sckAccountPreferences")) return true;
    if (!panel || !member) return false;
    const section = document.createElement("section");
    section.id = "sckAccountPreferences";
    section.className = "sck-ac-section sck-ac-preferences";
    section.setAttribute("aria-label","Account preferences and accessibility");
    section.innerHTML =
      '<div class="sck-ac-section-head"><div><h3 id="sckPrefHeading">Preferences & accessibility</h3><p id="sckPrefDescription">Choose your language, appearance, text size and voice.</p></div><span class="sck-ac-icon" aria-hidden="true">⚙️</span></div>' +
      '<div class="sck-pref-grid">' +
      '<label class="sck-ac-field" for="sckPrefLanguage"><span id="sckPrefLanguageLabel">Store language</span><select id="sckPrefLanguage">' +
        '<option value="hi">हिन्दी</option><option value="en">English</option><option value="bn">বাংলা</option><option value="te">తెలుగు</option><option value="mr">मराठी</option><option value="ta">தமிழ்</option><option value="ur">اردو</option><option value="gu">ગુજરાતી</option><option value="kn">ಕನ್ನಡ</option><option value="ml">മലയാളം</option><option value="or">ଓଡ଼ିଆ</option><option value="pa">ਪੰਜਾਬੀ</option>' +
      '</select></label>' +
      '<label class="sck-ac-field" for="sckPrefTheme"><span id="sckPrefThemeLabel">Appearance</span><select id="sckPrefTheme"><option value="system">Device setting</option><option value="light">Light</option><option value="dark">Dark</option></select></label>' +
      '<label class="sck-ac-field" for="sckPrefTextSize"><span id="sckPrefTextLabel">Text size</span><select id="sckPrefTextSize"><option value="normal">Normal</option><option value="large">Large</option></select></label>' +
      '</div><div class="sck-pref-voice"><button type="button" class="sck-ac-primary" id="sckPrefReadAloud">🔊 Read account aloud</button><button type="button" class="sck-ac-secondary" id="sckPrefStopVoice">Stop voice</button></div>' +
      '<p id="sckPrefScopeNote" class="sck-ac-muted sck-pref-footnote">Language currently applies to Account and key Home labels; other pages are still being translated.</p>' +
      '<p id="sckPrefVoiceNote" class="sck-ac-muted sck-pref-footnote">Read-aloud uses a voice available in your browser or on this device.</p>' +
      '<p id="sckPrefStatus" class="sck-ac-muted" role="status" aria-live="polite">Preferences are saved on this device.</p>';
    member.insertAdjacentElement("beforebegin",section);
    $("sckPrefLanguage").addEventListener("change",() => {
      preferences.language = supportedLanguages.includes($("sckPrefLanguage").value) ? $("sckPrefLanguage").value : "hi";
      savePreferences(); translateAccount(); disableUnavailablePhoneAuth();
      document.dispatchEvent(new CustomEvent("sck:language-changed",{detail:{language:preferences.language}}));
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
    document.addEventListener("sck:account-rendered",translateAccount);
    const systemTheme = window.matchMedia?.("(prefers-color-scheme: dark)");
    systemTheme?.addEventListener?.("change",() => { if(preferences.theme==="system")applyTheme(); });
    applyTheme(); translateAccount(); disableUnavailablePhoneAuth();
    return true;
  }
  function init() {
    installStyles();
    let attempts = 0;
    const tryMount = () => {
      attempts += 1;
      if (mount() || attempts >= 12) return;
      window.setTimeout(tryMount,250);
    };
    tryMount();
  }
  window.sckApplyPreferences = () => {
    applyTheme(); translateAccount();
    document.dispatchEvent(new CustomEvent("sck:language-changed",{detail:{language:preferences.language}}));
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
