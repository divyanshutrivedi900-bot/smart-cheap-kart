
(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const getSession = () => {
    try { return JSON.parse(localStorage.getItem("sck_auth_session") || "null"); }
    catch (_) { return null; }
  };
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN");

  function addInventoryField() {
    if (!byId("pstock") && byId("pprice")) {
      const priceField = byId("pprice").closest(".field");
      if (priceField) priceField.insertAdjacentHTML("afterend",
        '<label class="field">Opening stock<input id="pstock" type="number" min="0" step="1" value="10" placeholder="10"></label>');
    }
    const grid = document.querySelector("#adminPanel .adminGrid");
    if (grid && !byId("statLowStock")) {
      const stat = document.createElement("div");
      stat.className = "stat";
      stat.innerHTML = '<span class="muted">Low stock ≤ 5</span><strong id="statLowStock">0</strong>';
      grid.appendChild(stat);
    }
  }

  async function loadInventoryProducts() {
    const response = await fetch(
      SUPABASE_URL + "/rest/v1/products?select=id,name,description,price,old_price,category,image_url,gallery_images,stock,is_active,created_at&is_active=eq.true",
      { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } }
    );
    if (!response.ok) throw new Error("Supabase products request failed (" + response.status + ")");
    const data = await response.json();
    products.splice(0, products.length, ...data.map((p) => ({
      id: p.id,
      name: p.name,
      cat: p.category,
      price: Number(p.price),
      old: Number(p.old_price || p.price),
      stock: Number(p.stock ?? 0),
      is_active: Boolean(p.is_active),
      emoji: "🛍️",
      image_url: p.image_url || "",
      gallery_images: Array.isArray(p.gallery_images) ? p.gallery_images : [],
      created_at: p.created_at || null,
      desc: p.description || "Smart choice"
    })));
    renderCats();
    renderProducts();
    updateCart();
    renderAdmin();
    return data;
  }

  async function editStock(id) {
    const p = products.find((item) => String(item.id) === String(id));
    if (!p) return;
    const entered = prompt("Available stock (0 or more)", String(p.stock ?? 0));
    if (entered === null) return;
    const stock = Number(entered);
    if (!Number.isInteger(stock) || stock < 0) {
      alert("Stock 0 ya usse bada poora number hona chahiye.");
      return;
    }
    const s = getSession();
    if (!s || !s.access_token) {
      alert("Admin session expire ho gaya. Dobara login karein.");
      return;
    }
    try {
      await authRequest("/rest/v1/products?id=eq." + encodeURIComponent(id),
        { stock }, "PATCH", s.access_token);
      await loadInventoryProducts();
      alert("Inventory updated successfully.");
    } catch (error) {
      alert("Stock update nahi hua: " + (error.message || "Unknown error"));
    }
  }
  async function updateProductGallery(id) {
    const s = getSession();
    if (!s?.access_token || !s?.user?.id) {
      alert("Admin session expire ho gaya. Dobara login karein.");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/avif";
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files || []);
      if (!files.length) return;
      if (files.length > 5) {
        alert("Ek baar mein maximum 5 gallery photos upload kar sakte hain.");
        return;
      }
      const allowed = ["image/jpeg","image/png","image/webp","image/avif"];
      for (const file of files) {
        if (!allowed.includes(file.type)) {
          alert("JPG, PNG, WebP ya AVIF image hi select karein.");
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          alert(file.name + " 5 MB se badi hai.");
          return;
        }
      }
      try {
        const check = await authRequest("/rest/v1/admin_users?select=user_id&user_id=eq."+encodeURIComponent(s.user.id),null,"GET",s.access_token);
        if (!Array.isArray(check) || !check.length) throw new Error("Only authorized admins can manage product gallery.");
        const current = await authRequest("/rest/v1/products?id=eq."+encodeURIComponent(id)+"&select=gallery_images",null,"GET",s.access_token);
        if (!Array.isArray(current) || !current.length) throw new Error("Product not found.");
        const existing = Array.isArray(current[0].gallery_images) ? current[0].gallery_images : [];
        if (existing.length + files.length > 12) throw new Error("A product gallery can contain up to 12 images.");
        const extByType = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
        const uploaded = [];
        for (const file of files) {
          const key = (window.crypto?.randomUUID?.() || (Date.now()+"-"+Math.random().toString(36).slice(2)));
          const path = "products/"+id+"/"+key+"."+extByType[file.type];
          const response = await fetch(SUPABASE_URL+"/storage/v1/object/product-images/"+path.split("/").map(encodeURIComponent).join("/"),{
            method:"POST",
            headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+s.access_token,"Content-Type":file.type,"x-upsert":"false"},
            body:file
          });
          const data = await response.json().catch(()=>({}));
          if(!response.ok) throw new Error(data.message||data.error||"Gallery upload failed ("+response.status+")");
          uploaded.push(SUPABASE_URL+"/storage/v1/object/public/product-images/"+path);
        }
        const combined = [...new Set([...existing,...uploaded])];
        await authRequest("/rest/v1/products?id=eq."+encodeURIComponent(id),{gallery_images:combined},"PATCH",s.access_token);
        await loadInventoryProducts();
        alert(uploaded.length+" gallery photo(s) saved. Product detail page will show them.");
      } catch(error) {
        alert("Gallery update failed: "+(error.message||"Unknown error")+". Agar upload ho gaya lekin save fail hua, unused Storage image reh sakti hai.");
      }
    };
    input.click();
  }
  window.updateProductGallery = updateProductGallery;

  window.editStock = editStock;

  const priorRenderAdmin = window.renderAdmin;
  if (typeof priorRenderAdmin === "function") {
    window.renderAdmin = function () {
      priorRenderAdmin();
      const low = products.filter((p) => Number(p.stock ?? 0) <= 5).length;
      if (byId("statLowStock")) byId("statLowStock").textContent = String(low);
      document.querySelectorAll("#adminProducts .adminItem").forEach((row, index) => {
        const p = products[index];
        if (!p) return;
        const info = row.querySelector(".muted");
        if (info && !info.dataset.stockAdded) {
          info.textContent += " · Stock: " + Number(p.stock ?? 0);
          info.dataset.stockAdded = "1";
        }
        const actions = row.lastElementChild;
        if (actions && !actions.querySelector("[data-edit-image]")) {
          const imageButton = document.createElement("button");
          imageButton.className = "btn light small";
          imageButton.type = "button";
          imageButton.textContent = "Update image";
          imageButton.dataset.editImage = String(p.id);
          imageButton.addEventListener("click", () => updateProductImage(p.id));
          actions.appendChild(imageButton);
        }
        if (actions && !actions.querySelector("[data-edit-gallery]")) {
          const galleryButton = document.createElement("button");
          galleryButton.className = "btn light small";
          galleryButton.type = "button";
          galleryButton.textContent = "Add gallery photos";
          galleryButton.dataset.editGallery = String(p.id);
          galleryButton.addEventListener("click", () => updateProductGallery(p.id));
          actions.appendChild(galleryButton);
        }
        if (actions && !actions.querySelector("[data-edit-stock]")) {
          const button = document.createElement("button");
          button.className = "btn light small";
          button.type = "button";
          button.textContent = "Edit stock";
          button.dataset.editStock = String(p.id);
          button.addEventListener("click", () => editStock(button.dataset.editStock));
          actions.appendChild(button);
        }
        if (info && Number(p.stock ?? 0) <= 5) {
          info.style.color = "#a16207";
          info.style.fontWeight = "750";
        }
      });
    };
  }

  async function updateProductImage(id) {
    const p = products.find((item) => String(item.id) === String(id));
    if (!p) return;
    const url = prompt("Product image ka public HTTPS URL daalein. Behtar: pehle Upload product image se file upload karein.", p.image_url || "");
    if (url === null) return;
    const clean = url.trim();
    if (clean && !/^https:\/\//i.test(clean)) { alert("Image URL https:// se shuru hona chahiye."); return; }
    const s = getSession();
    if (!s?.access_token) { alert("Admin session expire ho gaya. Dobara login karein."); return; }
    try {
      await authRequest("/rest/v1/products?id=eq." + encodeURIComponent(id), { image_url: clean || null }, "PATCH", s.access_token);
      await loadInventoryProducts();
      alert("Product image update ho gayi.");
    } catch (error) { alert("Image update nahi hui: " + (error.message || "Unknown error")); }
  }

  const priorAddProduct = window.addProduct;
  window.addProduct = async function () {
    const name = byId("pname")?.value.trim() || "";
    const price = Number(byId("pprice")?.value);
    const oldPriceRaw = byId("pold")?.value.trim() || "";
    const oldPrice = oldPriceRaw ? Number(oldPriceRaw) : null;
    const stock = Number(byId("pstock")?.value ?? 10);
    const category = byId("pcat")?.value || "Electronics";
    const description = byId("pdesc")?.value.trim() || "Smart choice";
    const imageUrl = byId("pimage")?.value.trim() || "";
    const s = getSession();
    if (!s || !s.access_token) { alert("Admin session expire ho gaya. Dobara login karein."); return; }
    if (!name || !Number.isFinite(price) || price <= 0) { alert("Product name aur valid price bharein."); return; }
    if (!Number.isInteger(stock) || stock < 0) { alert("Opening stock 0 ya usse bada poora number hona chahiye."); return; }
    if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice < price)) { alert("Old price current price se kam nahi ho sakta."); return; }
    if (imageUrl && !/^https:\/\//i.test(imageUrl)) { alert("Image URL https:// se shuru hona chahiye."); return; }
    try {
      await authRequest("/rest/v1/products", {
        name, category, price, old_price: oldPrice, description,
        image_url: imageUrl || null, stock, is_active: true
      }, "POST", s.access_token);
      ["pname","pprice","pold","pemoji","pimage","pdesc"].forEach((id) => { if (byId(id)) byId(id).value = ""; });
      if (byId("pstock")) byId("pstock").value = "10";
      await loadInventoryProducts();
      alert("Product database mein add ho gaya.");
    } catch (error) {
      alert("Product add nahi hua: " + (error.message || "Unknown error"));
    }
  };

  const priorAddCart = window.addCart;
  window.addCart = function (id) {
    const p = products.find((item) => String(item.id) === String(id));
    if (!p) { alert("Product available nahi hai."); return; }
    const stock = Number(p.stock);
    if (Number.isFinite(stock) && stock <= 0) { alert("Yeh product abhi out of stock hai."); return; }
    if (Number.isFinite(stock) && (cart[id] || 0) >= stock) {
      alert("Stock limit reached. Available quantity: " + stock);
      return;
    }
    if (typeof priorAddCart === "function") priorAddCart(id);
  };

  const priorRenderProducts = window.renderProducts;
  if (typeof priorRenderProducts === "function") {
    window.renderProducts = function () {
      priorRenderProducts();
      document.querySelectorAll("#products .card").forEach((card) => {
        const title = card.querySelector("h3")?.textContent || "";
        const p = products.find((item) => item.name === title);
        if (!p) return;
        const details = card.querySelector(".details");
        if (!details || details.querySelector(".sck-stock-label")) return;
        const label = document.createElement("div");
        label.className = "sck-stock-label";
        const stock = Number(p.stock ?? 0);
        label.textContent = stock <= 0 ? "Out of stock" : stock <= 5 ? "Only " + stock + " left" : "In stock";
        label.style.cssText = "font-size:11px;font-weight:750;margin:6px 0;color:" + (stock <= 5 ? "#a16207" : "#087b43");
        const price = details.querySelector(".price");
        if (price) price.before(label);
        const add = details.querySelector(".add");
        if (add && stock <= 0) { add.disabled = true; add.textContent = "Out of stock"; }
      });
    };
  }

  const style = document.createElement("style");
  style.textContent = ".sck-stock-label{letter-spacing:.1px}.adminGrid{grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}.adminItem{flex-wrap:wrap}.adminItem>span:last-child{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end}@media(max-width:600px){.adminItem>span:last-child{justify-content:flex-start}.adminGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}";
  document.head.appendChild(style);

  const originalLoad = window.loadSupabaseProducts;
  window.loadSupabaseProducts = async function () {
    try { return await loadInventoryProducts(); }
    catch (error) {
      console.error(error);
      if (typeof originalLoad === "function") {
        alert("Inventory data load nahi hua: " + (error.message || "Unknown error"));
      }
    }
  };

  function init() {
    addInventoryField();
    window.renderAdmin?.();
    window.renderProducts?.();
    setTimeout(addInventoryField, 700);
    window.loadSupabaseProducts?.();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
