(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeImage = value => {
    const src = String(value || "");
    return src.startsWith("https://") || src.startsWith("http://") ? src : "";
  };

  function persistCart() {
    try { localStorage.setItem("sck_cart", JSON.stringify(cart)); } catch (_) {}
  }

  function normalizeCart() {
    try {
      const saved = JSON.parse(localStorage.getItem("sck_cart") || "{}");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        cart = Object.fromEntries(Object.entries(saved)
          .map(([id, qty]) => [String(id), Math.max(0, Math.min(99, Math.floor(Number(qty) || 0)))])
          .filter(([, qty]) => qty > 0));
      }
    } catch (_) { cart = {}; }
  }

  function renderCart() {
    const lines = $("cartItems");
    const totalEl = $("cartTotal");
    const countEl = $("cartCount");
    if (!lines || !totalEl || !countEl) return;

    const entries = Object.entries(cart || {}).map(([id, qty]) => {
      const product = (typeof products !== "undefined" ? products : []).find(p => String(p.id) === String(id));
      return product && Number(qty) > 0 ? {product, qty:Number(qty)} : null;
    }).filter(Boolean);

    const count = entries.reduce((sum, item) => sum + item.qty, 0);
    const total = entries.reduce((sum, item) => sum + Number(item.product.price || 0) * item.qty, 0);
    countEl.textContent = String(count);
    if ($("statCart")) $("statCart").textContent = String(count);

    if (!entries.length) {
      lines.innerHTML = '<div class="sck-cart-empty"><span>🛍️</span><h3>Your cart is empty</h3><p>Browse the store and add products you like. Your selected items will appear here.</p><button type="button" id="sckCartContinue">Continue shopping</button></div>';
    } else {
      lines.innerHTML = entries.map(({product:p,qty}) => {
        const src = safeImage(p.image_url);
        const name = String(p.name || "");
        const fallbackIcon = /earbud|headphone|headset|audio/i.test(name) ? "🎧"
          : /mobile|phone|smartphone/i.test(name) ? "📱"
          : /shoe|sandal|footwear/i.test(name) ? "👟"
          : /watch/i.test(name) ? "⌚"
          : /book/i.test(name) ? "📚" : (p.emoji && !/🛍|🛒/.test(p.emoji) ? p.emoji : "📦");
        const image = src
          ? '<img src="' + escapeHTML(src) + '" alt="' + escapeHTML(p.name) + '" loading="lazy">'
          : '<div class="sck-cart-no-image"><span aria-hidden="true">' + fallbackIcon + '</span><small>Product photo pending</small></div>';
        const old = Number(p.old) > Number(p.price) ? '<del>₹' + Number(p.old).toLocaleString("en-IN") + '</del>' : "";
        return '<article class="sck-cart-item" data-cart-id="' + escapeHTML(p.id) + '">' +
          '<div class="sck-cart-image">' + image + '</div>' +
          '<div class="sck-cart-info"><b>' + escapeHTML(p.name) + '</b><small>' + escapeHTML(p.cat || "Shopping") + '</small>' +
          '<strong>₹' + (Number(p.price) * qty).toLocaleString("en-IN") + '</strong>' + old +
          '<div class="sck-cart-controls"><button type="button" data-cart-action="minus" aria-label="Decrease quantity">−</button><span>' + qty + '</span><button type="button" data-cart-action="plus" aria-label="Increase quantity">+</button><button type="button" data-cart-action="remove">Remove</button></div></div></article>';
      }).join("");
    }

    totalEl.textContent = "Subtotal: ₹" + total.toLocaleString("en-IN");
    let summary = $("sckCartSummary");
    if (!summary && lines.parentNode) {
      summary = document.createElement("section");
      summary.id = "sckCartSummary";
      summary.setAttribute("aria-label","Order price summary");
      lines.insertAdjacentElement("afterend",summary);
    }
    if (summary) summary.innerHTML =
      '<div><span>Item subtotal</span><b>₹' + total.toLocaleString("en-IN") + '</b></div>' +
      '<div><span>Delivery charges</span><b class="sck-cart-pending">Confirmed before order</b></div>' +
      '<p>Final payable amount and delivery availability will be shown before you place the order.</p>';
    const checkout = document.querySelector('#cartPanel button[onclick="checkout()"]');
    if (checkout) {
      checkout.disabled = !entries.length;
      checkout.setAttribute("aria-disabled", entries.length ? "false" : "true");
      checkout.title = entries.length ? "Proceed to checkout" : "Add a product before checkout";
    }

    if (!lines.dataset.sckCartBound) {
      lines.addEventListener("click", event => {
        const continueButton = event.target.closest("#sckCartContinue");
        if (continueButton) { window.sckNavigate?.("home"); return; }
        const button = event.target.closest("button[data-cart-action]");
        if (!button) return;
        const id = button.closest("[data-cart-id]")?.dataset.cartId;
        if (!id) return;
        if (button.dataset.cartAction === "minus") window.changeQty?.(id, -1);
        if (button.dataset.cartAction === "plus") window.changeQty?.(id, 1);
        if (button.dataset.cartAction === "remove") {
          delete cart[id];
          persistCart();
          renderCart();
        }
      });
      lines.dataset.sckCartBound = "1";
    }
    persistCart();
  }

  window.addCart = function(id) {
    const product = (typeof products !== "undefined" ? products : []).find(p => String(p.id) === String(id));
    if (!product) { alert("Product abhi load nahi hua. Page refresh karke dobara try karein."); return; }
    cart[id] = Math.min(99, (Number(cart[id]) || 0) + 1);
    renderCart();
  };

  window.changeQty = function(id, amount) {
    const next = (Number(cart[id]) || 0) + Number(amount || 0);
    if (next <= 0) delete cart[id];
    else cart[id] = Math.min(99, next);
    renderCart();
  };

  window.updateCart = renderCart;
  normalizeCart();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderCart, {once:true});
  } else {
    renderCart();
  }
  window.addEventListener("storage", event => {
    if (event.key === "sck_cart") {
      normalizeCart();
      renderCart();
    }
  });

  const style = document.createElement("style");
  style.id = "sckCartExperienceStyles";
  style.textContent = `
    .sck-cart-empty{display:grid;justify-items:center;text-align:center;gap:8px;padding:30px 14px 24px;color:#252a40}
    .sck-cart-empty>span{width:66px;height:66px;border-radius:50%;display:grid;place-items:center;background:#f0efff;font-size:31px}
    .sck-cart-empty h3{margin:3px 0 0;font-size:18px}
    .sck-cart-empty p{max-width:330px;margin:0;color:#7a8191;font-size:13px;line-height:1.5}
    .sck-cart-empty button{margin-top:7px;border:0;border-radius:10px;background:#24264d;color:#fff;padding:11px 18px;font-weight:800}
    .sck-cart-item{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #e8eaf1}
    .sck-cart-image{width:92px;height:92px;flex:0 0 92px;display:grid;place-items:center;overflow:hidden;border-radius:12px;background:#f0efff}
    .sck-cart-image img{width:100%;height:100%;object-fit:contain}
    .sck-cart-no-image{display:grid;justify-items:center;gap:3px;text-align:center;padding:5px}
    .sck-cart-no-image span{font-size:34px}
    .sck-cart-no-image small{font-size:8px;color:#72798a}
    #sckCartSummary{margin:12px 0;padding:13px 14px;border:1px solid #e7e8f1;border-radius:13px;background:#fafaff}
    #sckCartSummary>div{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:4px 0;font-size:12px;color:#555d70}
    #sckCartSummary>div b{color:#20243a;font-size:12px}
    #sckCartSummary .sck-cart-pending{font-size:10px;color:#6858bd;text-align:right}
    #sckCartSummary p{margin:7px 0 0;color:#777e8f;font-size:10px;line-height:1.45}
    .sck-cart-info{min-width:0;flex:1;display:grid;gap:5px}
    .sck-cart-info>b{font-size:14px;line-height:1.35;color:#22263a}
    .sck-cart-info>small{font-size:11px;color:#7a8191}
    .sck-cart-info>strong{font-size:16px;color:#20243a}
    .sck-cart-info>del{font-size:11px;color:#9297a5}
    .sck-cart-controls{display:flex;align-items:center;gap:8px;margin-top:4px}
    .sck-cart-controls button{min-width:30px;min-height:29px;border:1px solid #e1e4ed;border-radius:8px;background:#fff;color:#5046bf;font-weight:850}
    .sck-cart-controls button[data-cart-action="remove"]{margin-left:auto;padding:4px 8px;font-size:11px;color:#ad3442}
    #cartPanel button[aria-disabled="true"]{opacity:.45;cursor:not-allowed}
    @media(max-width:500px){.sck-cart-image{width:78px;height:78px;flex-basis:78px}.sck-cart-info>b{font-size:13px}}
  `;
  if (!$("sckCartExperienceStyles")) document.head.appendChild(style);
})();