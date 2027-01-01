(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const state = {min:"", max:"", inStock:false, open:false};
  const safeNumber = (value) => {
    if (value === "" || value == null) return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  };

  function catalogHeading() {
    return document.querySelectorAll("#catalog .section")[1] || null;
  }

  function mount() {
    const heading = catalogHeading();
    if (!heading || $("sckCatalogFilterTools")) return;
    const tools = document.createElement("div");
    tools.id = "sckCatalogFilterTools";
    tools.className = "sck-catalog-tools";
    tools.innerHTML =
      '<button type="button" id="sckFilterToggle" class="sck-filter-toggle" aria-expanded="false" aria-controls="sckFilterPanel">⚙ Filters <span id="sckFilterCount" class="sck-filter-count" hidden>0</span></button>';
    heading.insertAdjacentElement("afterend", tools);

    const panel = document.createElement("section");
    panel.id = "sckFilterPanel";
    panel.className = "sck-filter-panel";
    panel.setAttribute("aria-label", "Filter products");
    panel.innerHTML =
      '<h3 class="sck-filter-title">अपनी जरूरत के हिसाब से filter करें</h3>' +
      '<p class="sck-filter-summary">Price range और stock के आधार पर products छाँटें।</p>' +
      '<div class="sck-filter-fields">' +
        '<label class="sck-filter-field">कम से कम कीमत (₹)<input id="sckMinPrice" type="number" min="0" inputmode="numeric" placeholder="जैसे 100"></label>' +
        '<label class="sck-filter-field">अधिकतम कीमत (₹)<input id="sckMaxPrice" type="number" min="0" inputmode="numeric" placeholder="जैसे 1000"></label>' +
      '</div>' +
      '<label class="sck-filter-stock"><input id="sckOnlyStock" type="checkbox"> केवल उपलब्ध stock वाले products</label>' +
      '<div class="sck-filter-actions"><button type="button" id="sckFilterReset" class="sck-filter-reset">Reset</button><button type="button" id="sckFilterApply" class="sck-filter-apply">Apply filters</button></div>';
    tools.insertAdjacentElement("afterend", panel);

    $("sckFilterToggle").addEventListener("click", () => {
      state.open = !state.open;
      panel.classList.toggle("is-open", state.open);
      $("sckFilterToggle").setAttribute("aria-expanded", String(state.open));
    });
    $("sckFilterApply").addEventListener("click", () => {
      const min = safeNumber($("sckMinPrice").value);
      const max = safeNumber($("sckMaxPrice").value);
      if (min !== null && max !== null && min > max) {
        alert("Minimum price, maximum price se zyada nahi ho sakti.");
        return;
      }
      state.min = $("sckMinPrice").value.trim();
      state.max = $("sckMaxPrice").value.trim();
      state.inStock = $("sckOnlyStock").checked;
      panel.classList.remove("is-open");
      state.open = false;
      $("sckFilterToggle").setAttribute("aria-expanded", "false");
      render();
    });
    $("sckFilterReset").addEventListener("click", () => {
      state.min = "";
      state.max = "";
      state.inStock = false;
      $("sckMinPrice").value = "";
      $("sckMaxPrice").value = "";
      $("sckOnlyStock").checked = false;
      render();
    });
  }

  function activeCount() {
    return (safeNumber(state.min) !== null ? 1 : 0) +
      (safeNumber(state.max) !== null ? 1 : 0) + (state.inStock ? 1 : 0);
  }

  function updateCount() {
    const badge = $("sckFilterCount");
    if (!badge) return;
    const count = activeCount();
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  function render() {
    updateCount();
    window.renderProducts?.();
  }

  function wrapRender() {
    const original = window.renderProducts;
    if (typeof original !== "function" || original.__sckCatalogFilters) return;
    const wrapped = function(...args) {
      const allProducts = products.slice();
      const min = safeNumber(state.min);
      const max = safeNumber(state.max);
      const visible = allProducts.filter((product) => {
        const price = Number(product.price);
        if (min !== null && price < min) return false;
        if (max !== null && price > max) return false;
        if (state.inStock && Number(product.stock) <= 0) return false;
        return true;
      });
      products.splice(0, products.length, ...visible);
      try {
        return original.apply(this, args);
      } finally {
        products.splice(0, products.length, ...allProducts);
      }
    };
    wrapped.__sckCatalogFilters = true;
    window.renderProducts = wrapped;
  }

  function init() {
    mount();
    wrapRender();
    updateCount();
    window.addEventListener("sck:page-changed", (event) => {
      if (event.detail?.page === "home") {
        mount();
        wrapRender();
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();