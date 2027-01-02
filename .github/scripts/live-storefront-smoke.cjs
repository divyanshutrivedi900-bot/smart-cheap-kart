const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const base = process.env.SCK_BASE_URL || "https://divyanshutrivedi900-bot.github.io/smart-cheap-kart/";
const runId = process.env.QA_RUN_ID || String(Date.now());
const artifactDir = path.join(process.cwd(), "artifacts");
fs.mkdirSync(artifactDir, { recursive: true });

let assertionFailures = [];
function assert(condition, message) {
  if (!condition) assertionFailures.push(message);
}

async function inspectPage(page, name) {
  assertionFailures = [];
  const pageErrors = [];
  const consoleErrors = [];
  const assetFailures = [];
  const httpFailures = [];
  const requestFailures = [];
  const navigationTrace = [];
  page.on("request", request => {
    const url = request.url();
    if (url.includes("github.io") || url.includes("jsdelivr.net") || url.includes("supabase.co")) {
      navigationTrace.push({event:"request",url,resourceType:request.resourceType()});
    }
  });
  page.on("requestfailed", request => {
    const failure = {url:request.url(),resourceType:request.resourceType(),error:request.failure()?.errorText || "request failed"};
    requestFailures.push(failure);
    navigationTrace.push({event:"requestfailed",...failure});
  });
  page.on("requestfinished", request => {
    if (request.url().includes("jsdelivr.net") || request.url().includes("github.io")) {
      navigationTrace.push({event:"requestfinished",url:request.url(),resourceType:request.resourceType()});
    }
  });
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", response => {
    const url = response.url();
    if (response.status() >= 400) {
      const failure = { status: response.status(), url, resourceType: response.request().resourceType() };
      httpFailures.push(failure);
      if (url.includes("github.io/smart-cheap-kart/") || /\.(js|css)(\?|$)/i.test(url)) {
        assetFailures.push(failure);
      }
    }
  });

  let response = null;
  let navigationError = null;
  try {
    const adminTestUrl=new URL(base);adminTestUrl.searchParams.set("mode","admin");adminTestUrl.searchParams.set("live_qa",runId);
    response=await page.goto(adminTestUrl.toString(),{waitUntil:"commit",timeout:45000});
  } catch (error) {
    navigationError = error.message;
  }
  if (!response) {
    const output = {
      name, url:base, navigationError, navigationTrace, requestFailures,
      pageErrors, consoleErrors, httpFailures, assertionFailures:[name + ": public Pages navigation did not receive a document response"]
    };
    fs.writeFileSync(path.join(artifactDir,name+"-navigation-report.json"),JSON.stringify(output,null,2));
    console.log(JSON.stringify(output,null,2));
    throw new Error(name + ": public Pages navigation failed before document commit: " + navigationError);
  }
  assert(response.ok(), name + ": public Pages returned HTTP " + response.status());
  let domContentLoaded = true;
  let domContentLoadedError = null;
  try {
    await page.waitForLoadState("domcontentloaded",{timeout:30000});
  } catch (error) {
    domContentLoaded = false;
    domContentLoadedError = error.message;
  }
  if (!domContentLoaded) {
    const documentState = await page.evaluate(() => ({
      readyState:document.readyState,
      title:document.title,
      bodyText:(document.body?.innerText || "").slice(0,900),
      scripts:[...document.scripts].filter(item=>item.src).map(item=>({src:item.src,async:item.async,defer:item.defer})),
      resources:performance.getEntriesByType("resource").filter(item=>/github\.io|jsdelivr\.net|supabase\.co/.test(item.name)).map(item=>({name:item.name,duration:Math.round(item.duration),transferSize:item.transferSize,responseEnd:item.responseEnd}))
    })).catch(error=>({evaluationError:error.message}));
    const output = {
      name,url:page.url(),documentState,domContentLoadedError,navigationTrace,requestFailures,
      pageErrors,consoleErrors,httpFailures,
      assertionFailures:[name + ": DOMContentLoaded did not fire within 30 seconds"]
    };
    await page.screenshot({path:path.join(artifactDir,name+"-navigation-failure.png"),fullPage:true}).catch(()=>{});
    fs.writeFileSync(path.join(artifactDir,name+"-navigation-report.json"),JSON.stringify(output,null,2));
    console.log(JSON.stringify(output,null,2));
    throw new Error(name + ": DOMContentLoaded timeout; diagnostics saved to artifact");
  }

  const splashInitialProbe = await page.evaluate(() => {
    const splash = document.querySelector("#sckSplash");
    const brand = splash?.querySelector(".sck-splash-mark");
    return {
      present:Boolean(splash),
      visible:Boolean(splash && getComputedStyle(splash).display !== "none" &&
        getComputedStyle(splash).visibility !== "hidden" && Number(getComputedStyle(splash).opacity) > 0),
      branded:Boolean(brand && brand.textContent.trim() === "SCK")
    };
  });
  assert(splashInitialProbe.present && splashInitialProbe.visible && splashInitialProbe.branded,
    name + ": branded startup splash did not render: " + JSON.stringify(splashInitialProbe));

  const assetBase = base.endsWith("/") ? base : base + "/";
  const [robotsResponse, sitemapResponse, faviconResponse, missingPageResponse, privacyResponse, deletionResponse] = await Promise.all([
    page.request.get(new URL("robots.txt", assetBase).toString()),
    page.request.get(new URL("sitemap.xml", assetBase).toString()),
    page.request.get(new URL("favicon.svg", assetBase).toString()),
    page.request.get(new URL("qa-missing-page-check", assetBase).toString()),
    page.request.get(new URL("privacy-policy.html", assetBase).toString()),
    page.request.get(new URL("account-deletion.html", assetBase).toString())
  ]);
  const [robotsText, sitemapText, missingPageText, privacyText, deletionText] = await Promise.all([
    robotsResponse.text(), sitemapResponse.text(), missingPageResponse.text(), privacyResponse.text(), deletionResponse.text()
  ]);
  assert(robotsResponse.ok() && /Sitemap:/i.test(robotsText),
    name + ": robots.txt missing or does not advertise sitemap");
  assert(sitemapResponse.ok() && sitemapText.includes("https://divyanshutrivedi900-bot.github.io/smart-cheap-kart/"),
    name + ": sitemap.xml missing or does not contain the storefront URL");
  assert(faviconResponse.ok() && /<svg[\s>]/i.test(await faviconResponse.text()),
    name + ": branded SVG favicon failed to load");
  assert(missingPageResponse.status() === 404 && missingPageText.includes("यह पेज नहीं मिला"),
    name + ": branded 404 page did not return the expected not-found response");
  assert(privacyResponse.ok() && /<title>Privacy Policy \| Smart Cheap Kart<\/title>/i.test(privacyText),
    name + ": public Privacy Policy page is missing or invalid");
  assert(deletionResponse.ok() && /account deletion request/i.test(deletionText) && /wa\.me/i.test(deletionText),
    name + ": public account deletion request page is missing or incomplete");

  await page.waitForFunction(() =>
    window.sckProductsLoadState === "ready" ||
    window.sckProductsLoadState === "error", null, { timeout: 60000 });
  await page.waitForTimeout(1800);

  const localeContentProbe = await page.evaluate(async () => {
    const services = [...document.querySelectorAll("#sckHomeServiceStrip article")];
    const serviceLabelsPresent = services.every(card => Boolean(card.querySelector("b")?.textContent.trim()) &&
      Boolean(card.querySelector("small")?.textContent.trim()));
    const originalSession = localStorage.getItem("sck_auth_session");
    const originalAuthRequest = window.authRequest;
    const originalCart = JSON.parse(window.eval("JSON.stringify(cart)") || "{}");
    const product = products.find(item => Number(item.stock ?? 1) > 0) || products[0];
    if (!product) return {productFound:false,services:services.length,serviceLabelsPresent};
    localStorage.setItem("sck_auth_session",JSON.stringify({
      access_token:"qa-only-no-network-token",
      user:{id:"00000000-0000-0000-0000-000000000001",email:"qa@example.invalid"}
    }));
    window.authRequest = async () => [];
    window.eval("cart = " + JSON.stringify({[String(product.id)]:1}) + "; updateCart();");
    try {
      await window.checkout();
      const overlay = document.querySelector("#sckCheckoutOverlay");
      const checkoutHeadings = [...document.querySelectorAll("#sckCheckoutFormView h3")];
      const result = {
        productFound:true,
        services:services.length,
        serviceLabelsPresent,
        checkoutOpened:Boolean(overlay?.classList.contains("is-open")),
        checkoutHeadings:checkoutHeadings.length,
        checkoutHeadingText:checkoutHeadings.map(node=>node.textContent.trim())
      };
      document.querySelector("#sckCheckoutClose")?.click();
      return result;
    } catch(error) {
      return {productFound:true,services:services.length,serviceLabelsPresent,error:error?.message||String(error)};
    } finally {
      document.querySelector("#sckCheckoutClose")?.click();
      window.authRequest = originalAuthRequest;
      window.eval("cart = " + JSON.stringify(originalCart) + "; updateCart();");
      if (originalSession === null) localStorage.removeItem("sck_auth_session");
      else localStorage.setItem("sck_auth_session",originalSession);
    }
  });
  assert(localeContentProbe.productFound && localeContentProbe.services === 3 &&
         localeContentProbe.serviceLabelsPresent && localeContentProbe.checkoutOpened &&
         localeContentProbe.checkoutHeadings === 2,
    name + ": service/checkout translation targets failed to render: " + JSON.stringify(localeContentProbe));

  const localeObserverProbe = await page.evaluate(async () => {
    const brandBefore = document.querySelector(".logo b")?.textContent?.trim() || "";
    const servicesBefore = [...document.querySelectorAll("#sckHomeServiceStrip article")].map(card => [
      card.querySelector("b")?.textContent?.trim() || "",
      card.querySelector("small")?.textContent?.trim() || ""
    ]);
    await new Promise(resolve => setTimeout(resolve, 350));
    const brandAfter = document.querySelector(".logo b")?.textContent?.trim() || "";
    const servicesAfter = [...document.querySelectorAll("#sckHomeServiceStrip article")].map(card => [
      card.querySelector("b")?.textContent?.trim() || "",
      card.querySelector("small")?.textContent?.trim() || ""
    ]);
    return {brandBefore,brandAfter,servicesBefore,servicesAfter};
  });
  assert(localeObserverProbe.brandBefore === "CHEAP" &&
         localeObserverProbe.brandAfter === "CHEAP" &&
         JSON.stringify(localeObserverProbe.servicesBefore) === JSON.stringify(localeObserverProbe.servicesAfter),
    name + ": locale MutationObserver kept changing unrelated storefront text: " + JSON.stringify(localeObserverProbe));

  const productFetchCount = navigationTrace.filter(item =>
    item.event === "request" && item.url.includes("/rest/v1/products")
  ).length;
  assert(productFetchCount <= 1,
    name + ": initial catalogue loaded more than once (" + productFetchCount + " product requests)");

  const adminCounterProbe = await page.evaluate(() => {
    const node = document.querySelector("#statOrders");
    if (!node || typeof window.renderAdmin !== "function") return {supported:false};
    const originalStat = node.textContent;
    const originalOrders = window.eval("JSON.stringify(orders)");
    try {
      window.eval("orders = []; renderAdmin();");
      node.textContent = "3";
      window.renderAdmin();
      return {supported:true,preservedSupabaseCount:node.textContent === "3"};
    } finally {
      node.textContent = originalStat;
      window.eval("orders = " + originalOrders + "; renderAdmin();");
    }
  });
  assert(adminCounterProbe.supported && adminCounterProbe.preservedSupabaseCount,
    name + ": Admin render overwrote the Supabase Orders counter with local orders: " + JSON.stringify(adminCounterProbe));

  const deliveryProbe = await page.evaluate(() => {
    const previous = localStorage.getItem("sck_delivery_location");
    const button = document.querySelector("#sckDeliveryButton");
    const dialog = document.querySelector("#sckDeliveryDialog");
    const input = document.querySelector("#sckDeliveryPin");
    if (!button || !dialog || !input) return {mounted:false};
    button.click();
    const opened = !dialog.hidden;
    input.value = "123";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    document.querySelector("#sckDeliverySave")?.click();
    const invalidRejected = Boolean(document.querySelector("#sckDeliveryError")?.textContent) &&
      localStorage.getItem("sck_delivery_location") === previous;
    input.value = "226001";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    document.querySelector("#sckDeliverySave")?.click();
    const validSaved = localStorage.getItem("sck_delivery_location") === "226001" && dialog.hidden;
    if (previous === null) localStorage.removeItem("sck_delivery_location");
    else localStorage.setItem("sck_delivery_location",previous);
    const label = document.querySelector("#sckDeliveryText");
    if (label) label.textContent = previous && /^\\d{6}$/.test(previous) ? "PIN: " + previous : "Choose delivery PIN code";
    return {mounted:true,opened,invalidRejected,validSaved};
  });
  assert(deliveryProbe.mounted && deliveryProbe.opened && deliveryProbe.invalidRejected && deliveryProbe.validSaved,
    name + ": delivery PIN dialog validation/save failed: " + JSON.stringify(deliveryProbe));

  const cartUiProbe = await page.evaluate(() => {
    const previous = localStorage.getItem("sck_cart");
    const previousCart = JSON.parse(window.eval("JSON.stringify(cart)") || "{}");
    const product = products.find(item => /earbud|headphone/i.test(item.name || "") && !String(item.image_url || "").trim());
    if (!product) return {productFound:false};
    window.eval("cart = {}; cart[" + JSON.stringify(String(product.id)) + "] = 1; updateCart();");
    const summary = document.querySelector("#sckCartSummary");
    const subtotal = document.querySelector("#cartTotal")?.textContent || "";
    const fallback = document.querySelector("#cartItems .sck-cart-no-image span")?.textContent || "";
    const result = {productFound:true,summary:Boolean(summary),subtotal,earbudFallback:fallback};
    window.eval("cart = " + JSON.stringify(previousCart) + "; updateCart();");
    if (previous === null) localStorage.removeItem("sck_cart");
    else localStorage.setItem("sck_cart",previous);
    return result;
  });
  assert(cartUiProbe.productFound && cartUiProbe.summary && /Subtotal/.test(cartUiProbe.subtotal) &&
         cartUiProbe.earbudFallback === "🎧",
    name + ": cart price summary or truthful earbuds photo fallback failed: " + JSON.stringify(cartUiProbe));

  const campaignProbe = await page.evaluate(async () => {
    const now = new Date().toISOString();
    const url = "https://lxuvisuylgtxnhplwjgc.supabase.co/rest/v1/campaigns?select=id&is_enabled=eq.true&starts_at=lte." +
      encodeURIComponent(now) + "&ends_at=gt." + encodeURIComponent(now) + "&order=starts_at.desc&limit=1";
    const key = "sb_publishable_vpwfZ5c1-yXoQ0jMZVvxcA_2dbZjF0m";
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { headers: { apikey: key }, signal: controller.signal });
      return { status: response.status, ok: response.ok, body: (await response.text()).slice(0, 500) };
    } catch (error) {
      return { status: 0, ok: false, error: error?.name || error?.message || String(error) };
    } finally {
      clearTimeout(timeoutId);
    }
  });
  assert(campaignProbe.ok, name + ": public active-campaign query failed: " + JSON.stringify(campaignProbe));

  const authRefreshProbe = await page.evaluate(async () => {
    const auth = window.sckSupabase?.auth;
    if (!auth || typeof auth.getSession !== "function" ||
        typeof auth.refreshSession !== "function" ||
        typeof window.authRequest !== "function") return { supported:false };
    const originalGetSession = Object.getOwnPropertyDescriptor(auth,"getSession");
    const originalRefreshSession = Object.getOwnPropertyDescriptor(auth,"refreshSession");
    const originalFetch = window.fetch;
    const authorizationHeaders = [];
    let requestCount = 0;
    Object.defineProperty(auth,"getSession",{configurable:true,value:async()=>({
      data:{session:{access_token:"qa-fresh-session-token"}},error:null
    })});
    Object.defineProperty(auth,"refreshSession",{configurable:true,value:async()=>({
      data:{session:{access_token:"qa-refreshed-session-token"}},error:null
    })});
    window.fetch = async (input,init) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/rest/v1/__sck_auth_refresh_qa__")) {
        authorizationHeaders.push(init?.headers?.Authorization || init?.headers?.authorization || "");
        requestCount += 1;
        return requestCount === 1
          ? new Response(JSON.stringify({message:"JWT expired"}),{status:401,headers:{"Content-Type":"application/json"}})
          : new Response("[]",{status:200,headers:{"Content-Type":"application/json"}});
      }
      return originalFetch(input,init);
    };
    try {
      const rows = await window.authRequest("/rest/v1/__sck_auth_refresh_qa__",null,"GET","qa-stale-session-token");
      return {supported:true,ok:Array.isArray(rows),requestCount,authorizationHeaders};
    } catch(error) {
      return {supported:true,ok:false,requestCount,authorizationHeaders,error:error?.message||String(error)};
    } finally {
      window.fetch = originalFetch;
      if (originalGetSession) Object.defineProperty(auth,"getSession",originalGetSession);
      else delete auth.getSession;
      if (originalRefreshSession) Object.defineProperty(auth,"refreshSession",originalRefreshSession);
      else delete auth.refreshSession;
    }
  });
  assert(authRefreshProbe.supported && authRefreshProbe.ok &&
         authRefreshProbe.requestCount === 2 &&
         authRefreshProbe.authorizationHeaders[0] === "Bearer qa-fresh-session-token" &&
         authRefreshProbe.authorizationHeaders[1] === "Bearer qa-refreshed-session-token",
    name + ": authRequest did not refresh and retry an expired access token: " + JSON.stringify(authRefreshProbe));

  const authDenialProbe = await page.evaluate(async () => {
    const auth = window.sckSupabase?.auth;
    if (!auth || typeof auth.getSession !== "function" ||
        typeof auth.refreshSession !== "function" ||
        typeof window.authRequest !== "function") return { supported:false };
    const originalGetSession = Object.getOwnPropertyDescriptor(auth,"getSession");
    const originalRefreshSession = Object.getOwnPropertyDescriptor(auth,"refreshSession");
    const originalFetch = window.fetch;
    const originalStoredSession = localStorage.getItem("sck_auth_session");
    const markerSession = JSON.stringify({
      access_token:"qa-marker-access-token",
      refresh_token:"qa-marker-refresh-token",
      user:{id:"00000000-0000-0000-0000-000000000001"}
    });
    localStorage.setItem("sck_auth_session",markerSession);
    let requestCount = 0;
    Object.defineProperty(auth,"getSession",{configurable:true,value:async()=>({
      data:{session:{access_token:"qa-fresh-session-token"}},error:null
    })});
    Object.defineProperty(auth,"refreshSession",{configurable:true,value:async()=>({
      data:{session:{access_token:"qa-refreshed-session-token"}},error:null
    })});
    window.fetch = async (input,init) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/rest/v1/__sck_auth_denial_qa__")) {
        requestCount += 1;
        return new Response(JSON.stringify({message:"Insufficient privilege to access this resource"}),{
          status:401,headers:{"Content-Type":"application/json"}
        });
      }
      return originalFetch(input,init);
    };
    let errorMessage = "";
    try {
      await window.authRequest("/rest/v1/__sck_auth_denial_qa__",null,"GET","qa-stale-session-token");
    } catch(error) {
      errorMessage = error?.message || String(error);
    }
    const sessionPreserved = localStorage.getItem("sck_auth_session") === markerSession;
    window.fetch = originalFetch;
    if (originalGetSession) Object.defineProperty(auth,"getSession",originalGetSession);
    else delete auth.getSession;
    if (originalRefreshSession) Object.defineProperty(auth,"refreshSession",originalRefreshSession);
    else delete auth.refreshSession;
    if (originalStoredSession === null) localStorage.removeItem("sck_auth_session");
    else localStorage.setItem("sck_auth_session",originalStoredSession);
    return {supported:true,requestCount,sessionPreserved,errorMessage};
  });
  assert(authDenialProbe.supported && authDenialProbe.requestCount === 1 &&
         authDenialProbe.sessionPreserved,
    name + ": a generic authorization 401 cleared the signed-in session: " + JSON.stringify(authDenialProbe));

  const report = await page.evaluate(() => {
    const $ = selector => document.querySelector(selector);
    const $$ = selector => [...document.querySelectorAll(selector)];
    const cards = $$("#products .sck-product-card");
    const images = cards.flatMap(card => [...card.querySelectorAll("img")]).map(img => ({
      src: img.currentSrc || img.src,
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      alt: img.alt
    }));
    return {
      title: document.title,
      seo: {
        description: $("meta[name='description']")?.content || "",
        canonical: $("link[rel='canonical']")?.href || "",
        ogTitle: $("meta[property='og:title']")?.content || "",
        ogUrl: $("meta[property='og:url']")?.content || "",
        favicon: $("link[rel='icon']")?.getAttribute("href") || "",
        structuredData: $$("script[type='application/ld+json']").map(node => {
          try { const value = JSON.parse(node.textContent || "{}"); return {type:value["@type"],name:value.name,url:value.url}; }
          catch (_) { return {invalid:true}; }
        })
      },
      readyState: document.readyState,
      loadState: window.sckProductsLoadState,
      authSdkAvailable: Boolean(window.sckSupabase && window.sckSupabase.auth),
      authControls: {
        accountAuthMounted: $("#sckAcAuth") !== null,
        googleLogin: $("#sckAcGoogleLogin") !== null,
        mobilePhoneInput: $("#sckAcPhoneNumber") !== null,
        sendOtpButton: $("#sckAcSendPhoneOtp") !== null,
        verifyOtpButton: $("#sckAcVerifyPhoneOtp") !== null,
        emailLogin: $("#sckAcLogin") !== null,
        emailSignup: $("#sckAcSignup") !== null,
        linkGoogle: $("#sckAcLinkGoogle") !== null,
        linkPhoneSend: $("#sckAcLinkPhoneSend") !== null,
        linkPhoneVerify: $("#sckAcLinkPhoneVerify") !== null,
        linkedMethodsStatus: $("#sckAcLinkedMethods") !== null
      },
      checkoutExperience: typeof window.sckOpenCheckout === "function",
      homeExperience: {
        picksVisible: Boolean($("#sckHomePicks") && !$("#sckHomePicks").hidden && getComputedStyle($("#sckHomePicks")).display !== "none"),
        featuredProducts: $$("#sckHomeProductRail .sck-home-product").filter(node => getComputedStyle(node.closest("#sckHomePicks")).display !== "none").length,
        serviceStrip: Boolean($("#sckHomeServiceStrip") && getComputedStyle($("#sckHomeServiceStrip")).display !== "none"),
        serviceCards: $$("#sckHomeServiceStrip article").filter(node => getComputedStyle(node.closest("#sckHomeServiceStrip")).display !== "none").length,
        categoryChipsHiddenOnHome: getComputedStyle($("#categories")).display === "none" && getComputedStyle($("#catalog > .section")).display === "none",
        categoryRailPresent: Boolean($("#sckCategoryRail")),
        catalogueSectionPresent: Boolean($("#catalog") && $("#products")),
        catalogueProductCount: $$("#products .sck-product-card").length,
        legacyWhatsAppOrderClaim: [...document.querySelectorAll(".trustbar b")].some(node => /WhatsApp Order/i.test(node.textContent))
      },
      productCards: cards.length,
      productNames: cards.map(card => card.querySelector("h3")?.textContent?.trim()),
      legacyControls: {
        oldFilterToolbar: $("#sckCatalogFilterTools") !== null,
        oldFilterButton: $("#sckFilterToggle") !== null,
        oldSort: $("#sckSort") !== null,
        oldFilterScript: $$('script[src*="catalog-controls.js"]').length
      },
      newControls: {
        filterToolbar: $$("#sckCatalogToolsV2").length,
        filterButton: $$("#sckFilterOpenV2").length,
        sortSelect: $$("#sckSortSelectV2").length
      },
      navigation: {
        main: $$("#sckMainBottomBar").length,
        legacyMarket: $$("#sckMarketBottomBar").length,
        oldApp: $$("#sckBottomBar").length
      },
      adminImageTools: {
        adminPanelPresent: $("#adminPanel") !== null,
        productImageUrlInputPresent: $("#pimage") !== null,
        oldPriceInputPresent: $("#pold") !== null,
        openingStockInputPresent: $("#pstock") !== null,
        productCreateReadsOldPrice: typeof window.addProduct === "function" && window.addProduct.toString().includes("old_price: oldPrice"),
        productCreateUsesEnteredStock: typeof window.addProduct === "function" && window.addProduct.toString().includes("image_url: imageUrl || null, stock, is_active: true"),
        bulkImportPanel: $("#sckBulkProductImport") !== null,
        bulkImportFileInput: $("#sckBulkProductCsvFile") !== null,
        bulkImportTemplateButton: $("#sckBulkProductTemplateButton") !== null,
        bulkImportButton: $("#sckBulkProductImportButton") !== null,
        newProductUploadButton: $$("#sckImageUploadButton").length,
        productRows: $$("#adminProducts .adminItem").length,
        replacePhotoButtons: $$("#adminProducts [data-edit-image]").length,
        photoStatusRows: $$("#adminProducts [data-photo-status]").length,
        legacyImagePromptButtons: $$('#adminProducts button[onclick*="editImageUrl"]').length,
        demoOrderLabels: [...document.querySelectorAll("body *")].filter(el => !["SCRIPT","STYLE","NOSCRIPT"].includes(el.tagName) && el.children.length === 0 && el.getClientRects().length > 0 && /Demo orders|Recent demo orders/i.test((el.textContent || "").trim())).length
      },
      fakeBrandPlaceholder: cards.some(card =>
        [...card.querySelectorAll("small")].some(el => /SMART CHEAP KART/i.test(el.textContent))
      ),
      missingPhotoFallbacks: cards.filter(card => !card.querySelector("img")).length,
      images,
      splashPresent: $("#sckSplash") !== null,
      splashVisible: Boolean($("#sckSplash") && getComputedStyle($("#sckSplash")).display !== "none" &&
        getComputedStyle($("#sckSplash")).opacity !== "0"),
      searchPlaceholder: $("#search")?.placeholder || "",
      headerHeight: $(".head")?.getBoundingClientRect().height || 0,
      cssHeaderOffset: getComputedStyle(document.documentElement).getPropertyValue("--sck-sticky-header-offset").trim(),
      cssBottomSpace: getComputedStyle(document.documentElement).getPropertyValue("--sck-bottom-content-space").trim()
    };
  });

  await page.locator("#sckMainBottomBar button[data-tab='offers']").click();
  await page.waitForFunction(() => document.querySelector("#sckViewOffers")?.classList.contains("is-active"), null, {timeout:8000});
  await page.waitForTimeout(4700);
  await page.evaluate(() => window.sckEnsureStorefrontVisible?.());
  const routeStabilityProbe = await page.evaluate(() => ({
    offersActive: Boolean(document.querySelector("#sckViewOffers")?.classList.contains("is-active")),
    homeActive: Boolean(document.querySelector("#sckViewHome")?.classList.contains("is-active")),
    cartNavigationPresent: Boolean(document.querySelector("#sckMainBottomBar button[data-tab='cart']")),
    accountNavigationPresent: Boolean(document.querySelector("#sckMainBottomBar button[data-tab='account']")),
    desktopNavVisible: window.innerWidth <= 700 || Boolean(document.querySelector("#sckMainBottomBar") &&
      getComputedStyle(document.querySelector("#sckMainBottomBar")).display !== "none" &&
      document.querySelector("#sckMainBottomBar").getClientRects().length),
    desktopAccountButtonVisible: window.innerWidth <= 700 || Boolean(document.querySelector("#accountHeaderBtn") &&
      getComputedStyle(document.querySelector("#accountHeaderBtn")).display !== "none" &&
      document.querySelector("#accountHeaderBtn").getClientRects().length)
  }));
  assert(routeStabilityProbe.offersActive && !routeStabilityProbe.homeActive &&
         routeStabilityProbe.cartNavigationPresent && routeStabilityProbe.accountNavigationPresent &&
         routeStabilityProbe.desktopNavVisible && routeStabilityProbe.desktopAccountButtonVisible,
    name + ": emergency loading fallback switched away from the selected page: " + JSON.stringify(routeStabilityProbe));

  await page.locator("#sckMainBottomBar button[data-tab='cart']").click();
  await page.waitForFunction(() => document.querySelector("#sckViewCart")?.classList.contains("is-active"), null, {timeout:8000});
  const cartRouteProbe = await page.evaluate(() => ({
    cartActive: Boolean(document.querySelector("#sckViewCart")?.classList.contains("is-active")),
    homeActive: Boolean(document.querySelector("#sckViewHome")?.classList.contains("is-active"))
  }));
  assert(cartRouteProbe.cartActive && !cartRouteProbe.homeActive,
    name + ": Cart tab did not open independently: " + JSON.stringify(cartRouteProbe));

  await page.locator("#sckMainBottomBar button[data-tab='account']").click();
  await page.waitForFunction(() => {
    const view = document.querySelector("#sckViewAccount");
    const control = document.querySelector("#sckPrefLanguage");
    return Boolean(view?.classList.contains("is-active") && getComputedStyle(view).display !== "none" &&
      control && getComputedStyle(control).display !== "none" && control.getClientRects().length);
  }, null, {timeout:8000});
  await page.waitForTimeout(200);
  const guestAccountProbe = await page.evaluate(() => {
    const $ = selector => document.querySelector(selector);
    const visible = node => Boolean(node && !node.hidden && node.getClientRects().length);
    const pref = $("#sckAccountPreferences");
    return {
      preferencesVisible: visible(pref),
      languageControl: visible($("#sckPrefLanguage")),
      themeControl: visible($("#sckPrefTheme")),
      textSizeControl: visible($("#sckPrefTextSize")),
      readAloudButton: visible($("#sckPrefReadAloud")),
      stopVoiceButton: visible($("#sckPrefStopVoice")),
      phoneOtpUnavailableNote: visible($("#sckAcPhoneUnavailableNote")),
      phoneOtpInputHidden: Boolean($("#sckAcPhoneNumber")?.closest("label")?.hidden),
      phoneOtpButtonHidden: Boolean($("#sckAcSendPhoneOtp")?.hidden),
      adminCardHidden: Boolean($("#sckAcAdmin")?.hidden),
      welcomeCardHidden: Boolean($("#sckAcWelcome")?.hidden),
      roleText: $("#sckAcRole")?.textContent || "",
      accountOverflow: Boolean(pref && pref.scrollWidth > pref.clientWidth + 4)
    };
  });
  assert(guestAccountProbe.preferencesVisible &&
         guestAccountProbe.languageControl &&
         guestAccountProbe.themeControl &&
         guestAccountProbe.textSizeControl &&
         guestAccountProbe.readAloudButton &&
         guestAccountProbe.stopVoiceButton,
    name + ": Account preferences/accessibility controls are missing: " + JSON.stringify(guestAccountProbe));
  assert(guestAccountProbe.phoneOtpUnavailableNote &&
         guestAccountProbe.phoneOtpInputHidden &&
         guestAccountProbe.phoneOtpButtonHidden,
    name + ": disabled SMS provider is still presented as an available phone OTP option: " + JSON.stringify(guestAccountProbe));
  assert(guestAccountProbe.adminCardHidden &&
         guestAccountProbe.welcomeCardHidden &&
         !/Administrator/i.test(guestAccountProbe.roleText),
    name + ": unauthenticated customer view exposed an Admin role/card");
  assert(!guestAccountProbe.accountOverflow,
    name + ": Account preferences panel overflows its container");

  const languageOptionCount = await page.locator("#sckPrefLanguage option").count();
  await page.locator("#sckPrefLanguage").selectOption("bn");
  await page.waitForFunction(() =>
    document.documentElement.lang === "bn" &&
    document.querySelector("#sckSearchSubmit")?.textContent === "খুঁজুন",
    null, {timeout:5000});
  const bengaliPreference = await page.evaluate(() => ({
    lang:document.documentElement.lang,
    search:document.querySelector("#sckSearchSubmit")?.textContent,
    nav:document.querySelector("#sckMainBottomBar button[data-tab='home'] small")?.textContent
  }));
  assert(languageOptionCount === 12 && bengaliPreference.lang === "bn" &&
         bengaliPreference.search === "খুঁজুন" && bengaliPreference.nav === "হোম",
    name + ": 12-language selector or Bengali storefront labels failed: " + JSON.stringify({languageOptionCount,bengaliPreference}));

  await page.locator("#sckPrefLanguage").selectOption("en");
  const englishPreference = await page.evaluate(() => ({
    language: document.documentElement.lang,
    subtitle: document.querySelector("#sckAcSubtitle")?.textContent || "",
    hero: document.querySelector(".hero h1")?.textContent || ""
  }));
  assert(englishPreference.language === "en" &&
         /Manage your profile/i.test(englishPreference.subtitle) &&
         /Shop smart/i.test(englishPreference.hero),
    name + ": English preference did not apply to Account and Home");
  await page.locator("#sckPrefTheme").selectOption("dark");
  await page.locator("#sckPrefTextSize").selectOption("large");
  const accessibilityPreference = await page.evaluate(() => ({
    dark: document.body.classList.contains("sck-dark-mode"),
    large: document.body.classList.contains("sck-large-text")
  }));
  assert(accessibilityPreference.dark && accessibilityPreference.large,
    name + ": dark theme or large text preference failed");
  await page.locator("#sckPrefTheme").selectOption("system");
  await page.locator("#sckPrefTextSize").selectOption("normal");
  await page.locator("#sckPrefLanguage").selectOption("hi");
  await page.locator("#sckMainBottomBar button[data-tab='home']").click();
  await page.waitForTimeout(300);

  const operationsSource = fs.readFileSync(path.join(process.cwd(),"operations-center.js"),"utf8");
  const checkoutSource = fs.readFileSync(path.join(process.cwd(),"checkout-experience.js"),"utf8");
  const accountSource = fs.readFileSync(path.join(process.cwd(),"account-console.js"),"utf8");
  const prefsSource = fs.readFileSync(path.join(process.cwd(),"account-preferences.js"),"utf8");
  const orderSource = fs.readFileSync(path.join(process.cwd(),"customer-orders.js"),"utf8");
  assert(operationsSource.includes('data-order-decision="confirmed"') &&
         operationsSource.includes('data-order-decision="cancelled"') &&
         operationsSource.includes('rpc/admin_set_order_pre_shipment_status'),
    name + ": Admin queue is missing the secure order confirm/cancel flow");
  assert(checkoutSource.includes("You do not need to confirm again.") &&
         checkoutSource.includes("optional"),
    name + ": checkout success does not explain the optional WhatsApp follow-up / store confirmation");
  assert(!accountSource.includes("window.__SCK_IS_ADMIN === true") &&
         accountSource.includes("accountRenderSequence") &&
         accountSource.includes("maskAccountIdentity"),
    name + ": Account role verification still trusts a cached Admin flag or displays unmasked identity");
  assert(prefsSource.includes("speechSynthesis") &&
         prefsSource.includes("sckPrefLanguage") &&
         prefsSource.includes("sckPrefTheme") &&
         prefsSource.includes("sckPrefTextSize"),
    name + ": Account language, theme, text size or read-aloud source is missing");
  assert(orderSource.includes("आपको दोबारा कन्फर्म करने की जरूरत नहीं है") &&
         orderSource.includes("awaitingStore"),
    name + ": customer order timeline is missing the store-pending explanation");

  const qaCsvMissingPhoto = Buffer.from([
    "name,category,price,old_price,description,image_url,stock",
    '"QA CSV Missing Photo",Electronics,249,399,"portable, wireless",,8'
  ].join("\n"), "utf8");
  await page.locator("#sckBulkProductCsvFile").setInputFiles({
    name:"qa-products-missing-photo.csv",
    mimeType:"text/csv",
    buffer:qaCsvMissingPhoto
  });
  await page.waitForFunction(() => {
    const status = document.querySelector("#sckBulkProductImportStatus")?.textContent || "";
    const preview = document.querySelector("#sckBulkProductImportPreview")?.textContent || "";
    return /image_url|required/i.test(status + " " + preview);
  }, null, {timeout:8000});
  const missingPhotoCsvProbe = await page.evaluate(() => ({
    status:document.querySelector("#sckBulkProductImportStatus")?.textContent || "",
    importDisabled:document.querySelector("#sckBulkProductImportButton")?.disabled !== false
  }));
  assert(missingPhotoCsvProbe.importDisabled && /image_url|required/i.test(missingPhotoCsvProbe.status),
    name + ": CSV importer accepted a product without a photo: " + JSON.stringify(missingPhotoCsvProbe));

  const qaCsv = Buffer.from([
    "name,category,price,old_price,description,image_url,stock",
    '"QA CSV Speaker",Electronics,249,399,"portable, wireless",https://images.example.invalid/qa-speaker.png,8'
  ].join("\n"), "utf8");
  await page.locator("#sckBulkProductCsvFile").setInputFiles({
    name:"qa-products.csv",
    mimeType:"text/csv",
    buffer:qaCsv
  });
  await page.waitForFunction(() =>
    document.querySelector("#sckBulkProductImportStatus")?.textContent.includes("1 product row(s) valid"),
    null, {timeout:8000});
  const bulkImportProbe = await page.evaluate(() => ({
    status: document.querySelector("#sckBulkProductImportStatus")?.textContent || "",
    preview: document.querySelector("#sckBulkProductImportPreview")?.textContent || "",
    importEnabled: document.querySelector("#sckBulkProductImportButton")?.disabled === false
  }));
  assert(bulkImportProbe.preview.includes("Valid rows: 1") && bulkImportProbe.importEnabled,
    name + ": CSV preview or valid-row import preparation failed: " + JSON.stringify(bulkImportProbe));

  const productPhotoGuardProbe = await page.evaluate(() => {
    const input = document.querySelector("#pimage");
    const button = document.querySelector('#adminPanel button[onclick="addProduct()"]');
    if (!input || !button) return {supported:false};
    const previousValue = input.value;
    const originalAddProduct = window.addProduct;
    const originalAlert = window.alert;
    let addHandlerCalls = 0;
    const alerts = [];
    try {
      window.addProduct = () => { addHandlerCalls += 1; };
      window.alert = message => alerts.push(String(message || ""));
      input.value = "";
      button.click();
      return {
        supported:true,
        addHandlerCalls,
        requiredMessage:alerts.some(message => /photo upload|product photo/i.test(message))
      };
    } finally {
      input.value = previousValue;
      window.addProduct = originalAddProduct;
      window.alert = originalAlert;
    }
  });
  assert(productPhotoGuardProbe.supported && productPhotoGuardProbe.addHandlerCalls === 0 &&
         productPhotoGuardProbe.requiredMessage,
    name + ": Admin Add Product click bypassed the required-photo guard: " + JSON.stringify(productPhotoGuardProbe));

  assert(report.seo.description.length >= 60, name + ": SEO description is missing or too short");
  assert(report.seo.canonical === "https://divyanshutrivedi900-bot.github.io/smart-cheap-kart/" &&
         report.seo.ogUrl === report.seo.canonical &&
         report.seo.ogTitle === report.title &&
         report.seo.favicon === "/smart-cheap-kart/favicon.svg",
    name + ": canonical, social preview or favicon metadata is inconsistent");
  assert(report.seo.structuredData.length === 2 &&
         report.seo.structuredData.every(item => !item.invalid) &&
         report.seo.structuredData.some(item => item.type === "Organization" && item.name === "Smart Cheap Kart") &&
         report.seo.structuredData.some(item => item.type === "WebSite" && item.url === report.seo.canonical),
    name + ": structured data is missing or invalid");
  assert(report.loadState === "ready", name + ": Supabase catalogue did not load");
  assert(report.authSdkAvailable, name + ": Supabase Auth SDK was blocked or not initialized");
  assert(report.authControls.accountAuthMounted &&
         report.authControls.googleLogin &&
         report.authControls.mobilePhoneInput &&
         report.authControls.sendOtpButton &&
         report.authControls.verifyOtpButton &&
         report.authControls.emailLogin &&
         report.authControls.emailSignup &&
         report.authControls.linkGoogle &&
         report.authControls.linkPhoneSend &&
         report.authControls.linkPhoneVerify &&
         report.authControls.linkedMethodsStatus,
    name + ": Google, mobile OTP, email login or same-account identity-link controls are missing");
  assert(report.checkoutExperience, name + ": secure checkout experience did not load");
  assert(report.productCards > 0, name + ": no real product cards rendered");
  assert(!report.homeExperience.picksVisible &&
         report.homeExperience.featuredProducts === 0 &&
         !report.homeExperience.serviceStrip &&
         report.homeExperience.serviceCards === 0 &&
         report.homeExperience.categoryChipsHiddenOnHome &&
         report.homeExperience.categoryRailPresent &&
         report.homeExperience.catalogueSectionPresent &&
         report.homeExperience.catalogueProductCount === report.productCards &&
         !report.homeExperience.legacyWhatsAppOrderClaim,
    name + ": duplicate Home catalogue/category/service content remains: " + JSON.stringify(report.homeExperience));
  assert(report.legacyControls.oldFilterToolbar === false &&
         report.legacyControls.oldFilterButton === false &&
         report.legacyControls.oldSort === false &&
         report.legacyControls.oldFilterScript === 0,
    name + ": duplicate legacy filters/sort controls remain");
  assert(report.newControls.filterToolbar === 1 &&
         report.newControls.filterButton === 1 &&
         report.newControls.sortSelect === 1,
    name + ": new catalogue filters/sort should appear exactly once");
  assert(report.navigation.main === 1 &&
         report.navigation.legacyMarket === 0 &&
         report.navigation.oldApp === 0,
    name + ": duplicate bottom navigation detected");
  assert(report.adminImageTools.adminPanelPresent &&
         report.adminImageTools.productImageUrlInputPresent &&
         report.adminImageTools.newProductUploadButton === 1,
    name + ": Admin new-product photo uploader is missing");
  assert(report.adminImageTools.oldPriceInputPresent &&
         report.adminImageTools.openingStockInputPresent &&
         report.adminImageTools.productCreateReadsOldPrice &&
         report.adminImageTools.productCreateUsesEnteredStock,
    name + ": Admin product creation is not wired to old price and opening stock");
  assert(report.adminImageTools.bulkImportPanel &&
         report.adminImageTools.bulkImportFileInput &&
         report.adminImageTools.bulkImportTemplateButton &&
         report.adminImageTools.bulkImportButton,
    name + ": Admin bulk CSV importer is missing or incomplete");
  assert(report.adminImageTools.productRows > 0 &&
         report.adminImageTools.replacePhotoButtons === report.adminImageTools.productRows &&
         report.adminImageTools.photoStatusRows === report.adminImageTools.productRows,
    name + ": Admin product photo status/replace controls are incomplete");
  assert(report.adminImageTools.legacyImagePromptButtons === 0 &&
         report.adminImageTools.demoOrderLabels === 0,
    name + ": obsolete Admin controls or demo labels remain");
  assert(report.fakeBrandPlaceholder === false, name + ": generic shop-logo placeholder appears on product images");
  assert(report.searchPlaceholder === "प्रोडक्ट या कैटेगरी खोजें...", name + ": unsupported search placeholder: " + JSON.stringify(report.searchPlaceholder));
  assert(report.splashVisible === false, name + ": splash overlay remained visible after startup");

  await page.evaluate(() => {
    const target = document.querySelector("#catalog");
    target?.scrollIntoView({ block: "start", behavior: "instant" });
  });
  await page.waitForTimeout(300);
  const anchor = await page.evaluate(() => {
    const header = document.querySelector(".head")?.getBoundingClientRect();
    const catalog = document.querySelector("#catalog")?.getBoundingClientRect();
    return { headerBottom: header?.bottom ?? 0, catalogTop: catalog?.top ?? -999 };
  });
  assert(anchor.catalogTop >= anchor.headerBottom - 3,
    name + ": catalogue heading is obscured by sticky header (" + JSON.stringify(anchor) + ")");

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  const footer = await page.evaluate(() => {
    const foot = document.querySelector("footer.foot")?.getBoundingClientRect();
    const nav = document.querySelector("#sckMainBottomBar")?.getBoundingClientRect();
    return {
      footerBottom: foot?.bottom ?? 0,
      navTop: nav?.top ?? window.innerHeight,
      overlaps: Boolean(foot && nav && foot.bottom > nav.top + 4 && foot.top < nav.bottom)
    };
  });
  assert(footer.overlaps === false,
    name + ": footer is hidden behind fixed bottom navigation (" + JSON.stringify(footer) + ")");

  await page.screenshot({
    path: path.join(artifactDir, name + "-top-viewport.png"),
    fullPage: false,
    animations: "disabled"
  });
  await page.screenshot({
    path: path.join(artifactDir, name + "-full-page.png"),
    fullPage: true,
    animations: "disabled"
  });

  const checkoutProbe = await page.evaluate(async () => {
    const previousSession = localStorage.getItem("sck_auth_session");
    const previousSavedCart = localStorage.getItem("sck_cart");
    const previousSavedPin = localStorage.getItem("sck_delivery_location");
    const previousCart = JSON.parse(window.eval("JSON.stringify(cart)") || "{}");
    const previousAuthRequest = window.authRequest;
    try {
      localStorage.setItem("sck_auth_session", JSON.stringify({
        access_token: "qa-only-not-a-real-token",
        user: { id: "00000000-0000-4000-8000-000000000001", email: "qa@example.invalid" }
      }));
      localStorage.setItem("sck_delivery_location","226001");
      window.authRequest = async () => { throw new Error("QA-only profile prefill stub"); };
      window.eval("cart = {}; cart[products[0].id] = 1; updateCart();");
      await window.sckOpenCheckout();
      const dialog = document.querySelector("#sckCheckoutOverlay");
      return {
        opened: Boolean(dialog && dialog.classList.contains("is-open")),
        nameField: Boolean(document.querySelector("#sckCheckoutName")),
        phoneField: Boolean(document.querySelector("#sckCheckoutPhone")),
        addressField: Boolean(document.querySelector("#sckCheckoutAddress")),
        pinField: Boolean(document.querySelector("#sckCheckoutPin")),
        pinPrefilled: document.querySelector("#sckCheckoutPin")?.value === "226001",
        orderSummary: Boolean(document.querySelector("#sckCheckoutProducts")?.textContent.trim()),
        cashOnDelivery: Boolean(document.querySelector(".sck-checkout-payment")),
        deliveryFeeDisclosure: /Delivery charges are not calculated automatically|डिलीवरी शुल्क अभी अपने आप नहीं जुड़ता/.test(document.querySelector(".sck-checkout-note")?.textContent || ""),
        placeOrderButton: Boolean(document.querySelector("#sckCheckoutSubmit"))
      };
    } finally {
      document.querySelector("#sckCheckoutClose")?.click();
      window.authRequest = previousAuthRequest;
      window.eval("cart = " + JSON.stringify(previousCart) + "; updateCart();");
      if (previousSession === null) localStorage.removeItem("sck_auth_session");
      else localStorage.setItem("sck_auth_session", previousSession);
      if (previousSavedCart === null) localStorage.removeItem("sck_cart");
      else localStorage.setItem("sck_cart", previousSavedCart);
      if (previousSavedPin === null) localStorage.removeItem("sck_delivery_location");
      else localStorage.setItem("sck_delivery_location", previousSavedPin);
    }
  });
  assert(checkoutProbe.opened && checkoutProbe.nameField && checkoutProbe.phoneField &&
         checkoutProbe.addressField && checkoutProbe.pinField && checkoutProbe.pinPrefilled &&
         checkoutProbe.orderSummary && checkoutProbe.cashOnDelivery &&
         checkoutProbe.deliveryFeeDisclosure && checkoutProbe.placeOrderButton,
    name + ": checkout modal delivery fields, summary or COD controls failed: " + JSON.stringify(checkoutProbe));

  const brokenImages = report.images.filter(image => image.complete && image.naturalWidth === 0);
  assert(brokenImages.length === 0, name + ": product image(s) failed to load: " + JSON.stringify(brokenImages));
  assert(pageErrors.length === 0, name + ": JavaScript runtime errors: " + pageErrors.join(" | "));
  assert(!consoleErrors.some(error => /Content Security Policy|violates the following/i.test(error)),
    name + ": browser CSP blocked a resource: " + consoleErrors.filter(error => /Content Security Policy|violates the following/i.test(error)).join(" | "));
  assert(assetFailures.length === 0, name + ": failed first-party JS/CSS assets: " + JSON.stringify(assetFailures));

  const output = {
    name,
    url: page.url(),
    report,
    campaignProbe,
    anchor,
    footer,
    pageErrors,
    consoleErrors,
    assetFailures,
    httpFailures,
    requestFailures,
    navigationTrace,
    assertionFailures
  };
  fs.writeFileSync(path.join(artifactDir, name + "-report.json"), JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
  if(assertionFailures.length)throw new Error(name + ": " + assertionFailures.join(" | "));
  return output;
}

async function inspectCustomerMode(browser,name,seedAdminSession){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const errors=[];page.on("pageerror",error=>errors.push(error.stack||error.message));
 const adminId="00000000-0000-4000-8000-000000000123";
 if(seedAdminSession){
  await page.route("**/auth/v1/user*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({id:adminId,aud:"authenticated",role:"authenticated",email:"qa-admin@example.invalid",app_metadata:{provider:"email",providers:["email"]},user_metadata:{},identities:[]})}));
  await page.route("**/rest/v1/admin_users*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify([{user_id:adminId}])}));
  await page.route("**/auth/v1/logout*",r=>r.fulfill({status:204,body:""}));
  const warm=new URL(base);warm.searchParams.set("mode","admin");warm.searchParams.set("warm",runId);
  await page.goto(warm.toString(),{waitUntil:"domcontentloaded",timeout:45000});
  await page.evaluate(userId=>{
   const enc=v=>btoa(unescape(encodeURIComponent(JSON.stringify(v)))).replaceAll("=","").replaceAll("+","-").replaceAll("/","_");
   const h=enc({alg:"HS256",typ:"JWT"}),p=enc({sub:userId,role:"authenticated",aud:"authenticated",exp:Math.floor(Date.now()/1000)+3600,email:"qa-admin@example.invalid"});
   localStorage.setItem("sck_auth_session",JSON.stringify({access_token:h+"."+p+".qa-signature",refresh_token:"qa-only-refresh-token",token_type:"bearer",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user:{id:userId,aud:"authenticated",role:"authenticated",email:"qa-admin@example.invalid",app_metadata:{provider:"email",providers:["email"]},user_metadata:{},identities:[]}}));
  },adminId);
 }
 const u=new URL(base);u.searchParams.set("mode","customer");u.searchParams.set("customer_qa",runId+"-"+name);
 const response=await page.goto(u.toString(),{waitUntil:"domcontentloaded",timeout:45000});
 await page.waitForFunction(()=>window.SCK_CUSTOMER_MODE===true&&document.body?.dataset?.sckPage==="account"&&Boolean(document.querySelector("#sckAcAuth")),null,{timeout:20000});
 await page.waitForTimeout(250);
 const probe=await page.evaluate(()=>({mode:window.SCK_CUSTOMER_MODE===true,route:document.body.dataset.sckPage||"",login: Boolean(document.querySelector("#sckAcAuth")&&!document.querySelector("#sckAcAuth").hidden&&getComputedStyle(document.querySelector("#accountPanel")).display!=="none"),homeHidden:getComputedStyle(document.querySelector(".hero")).display==="none",catalogHidden:getComputedStyle(document.querySelector("#catalog")).display==="none",adminButtonHidden:getComputedStyle(document.querySelector("#adminHeaderBtn")).display==="none",adminPanelHidden:getComputedStyle(document.querySelector("#adminPanel")).display==="none",adminCardHidden:Boolean(document.querySelector("#sckAcAdmin")?.hidden),storedSession:localStorage.getItem("sck_auth_session")!==null,tabs:[...document.querySelectorAll("#sckMainBottomBar button")].filter(x=>getComputedStyle(x).display!=="none").map(x=>x.dataset.tab)}));
 assert(response?.ok()&&probe.mode&&probe.route==="account"&&probe.login&&probe.homeHidden&&probe.catalogHidden&&probe.adminButtonHidden&&probe.adminPanelHidden&&probe.adminCardHidden&&probe.tabs.length===1&&probe.tabs[0]==="account",name+": customer gate failed: "+JSON.stringify(probe));
 if(seedAdminSession)assert(!probe.storedSession&&await page.evaluate(()=>window.SCK_CUSTOMER_ADMIN_BLOCKED===true),name+": stored Admin session was not cleared: "+JSON.stringify(probe));
 else assert(!probe.storedSession,name+": fresh browser unexpectedly had a session");
 await page.evaluate(()=>{window.sckNavigate?.("admin");window.sckNavigate?.("offers");window.sckNavigate?.("cart")});
 await page.waitForTimeout(150);
 const route=await page.evaluate(()=>document.body.dataset.sckPage||"");
 assert(route==="account",name+": unauthenticated customer navigated past login gate: "+route);
 await page.screenshot({path:path.join(artifactDir,name+"-customer-login-gate.png"),fullPage:true,animations:"disabled"});
 fs.writeFileSync(path.join(artifactDir,name+"-customer-gate-report.json"),JSON.stringify({name,url:page.url(),probe,route,errors},null,2));
 assert(errors.length===0,name+": customer-mode JS errors: "+errors.join(" | "));
 await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  let failures = [];
  try {
    const mobile = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    try {
      await inspectPage(mobile, "mobile");
    } catch (error) {
      failures.push("mobile: " + error.stack);
      await mobile.screenshot({ path: path.join(artifactDir, "mobile-failure.png"), fullPage: true }).catch(() => {});
    }
    const desktop = await browser.newPage({ viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1 });
    try {
      await inspectPage(desktop, "desktop");
    } catch (error) {
      failures.push("desktop: " + error.stack);
      await desktop.screenshot({ path: path.join(artifactDir, "desktop-failure.png"), fullPage: true }).catch(() => {});
    }
    try {
      await inspectCustomerMode(browser,"customer-fresh-visitor",false);
      await inspectCustomerMode(browser,"customer-blocks-existing-admin",true);
    } catch(error) { failures.push("customer-mode: " + error.stack); }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(artifactDir, "summary.json"), JSON.stringify({ failures }, null, 2));
  if (failures.length) {
    console.error(failures.join("\n\n"));
    process.exitCode = 1;
  } else {
    console.log("LIVE STOREFRONT BROWSER QA: PASS");
  }
})();

// QA rerun marker: campaigns anonymous SELECT policy is now isolated from authenticated staff/admin checks.
