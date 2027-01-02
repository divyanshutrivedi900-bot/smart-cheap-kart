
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

  function parseProductCsv(source) {
    const rows = [];
    let row = [], value = "", quoted = false;
    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"' && source[i + 1] === '"') { value += '"'; i++; }
        else if (ch === '"') quoted = false;
        else value += ch;
      } else if (ch === '"' && value === "") {
        quoted = true;
      } else if (ch === ",") {
        row.push(value); value = "";
      } else if (ch === "\n") {
        row.push(value); value = "";
        if (row.some(cell => String(cell).trim() !== "")) rows.push(row);
        row = [];
      } else if (ch !== "\r") {
        value += ch;
      }
    }
    if (quoted) throw new Error("CSV mein closing double quote missing hai.");
    row.push(value);
    if (row.some(cell => String(cell).trim() !== "")) rows.push(row);
    return rows;
  }

  function mountBulkProductImport() {
    const panel = byId("adminPanel");
    const addButton = panel?.querySelector('button[onclick="addProduct()"]');
    if (!panel || !addButton || byId("sckBulkProductImport")) return;
    const section = document.createElement("section");
    section.id = "sckBulkProductImport";
    section.style.cssText = "margin:16px 0;padding:14px;border:1px solid #e2e5f0;border-radius:14px;background:#fafaff";
    const heading = document.createElement("h3");
    heading.textContent = "Bulk product import (CSV)";
    heading.style.margin = "0 0 6px";
    const help = document.createElement("p");
    help.className = "muted";
    help.textContent = "Spreadsheet se 1–100 products ek saath import karein. Required columns: name, category, price, image_url (HTTPS product photo). Optional: old_price (enter only the verified lowest price in the previous 30 days; otherwise leave blank), description, stock (default 10).";
    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
    const fileLabel = document.createElement("label");
    fileLabel.className = "btn light small";
    fileLabel.textContent = "Choose CSV file";
    const input = document.createElement("input");
    input.type = "file";
    input.id = "sckBulkProductCsvFile";
    input.accept = ".csv,text/csv";
    input.style.cssText = "display:block;max-width:100%;margin-top:8px";
    input.setAttribute("aria-label", "Choose products CSV file");
    fileLabel.appendChild(input);
    const template = document.createElement("button");
    template.type = "button";
    template.id = "sckBulkProductTemplateButton";
    template.className = "btn light small";
    template.textContent = "Download CSV template";
    const importButton = document.createElement("button");
    importButton.type = "button";
    importButton.id = "sckBulkProductImportButton";
    importButton.className = "btn small";
    importButton.textContent = "Import valid products";
    importButton.disabled = true;
    const status = document.createElement("p");
    status.id = "sckBulkProductImportStatus";
    status.className = "muted";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.style.margin = "10px 0 0";
    const preview = document.createElement("div");
    preview.id = "sckBulkProductImportPreview";
    preview.style.cssText = "margin-top:8px;font-size:12px;line-height:1.5;overflow-wrap:anywhere";
    actions.append(fileLabel, template, importButton);
    section.append(heading, help, actions, status, preview);
    addButton.insertAdjacentElement("afterend", section);

    let pendingProducts = [];
    let pendingErrors = [];
    const resetPreview = () => {
      importButton.disabled = true;
      pendingProducts = [];
      pendingErrors = [];
      preview.textContent = "";
    };

    template.addEventListener("click", () => {
      const csv = "name,category,price,old_price,description,image_url,stock\r\n";
      const blob = new Blob(["\uFEFF", csv], {type:"text/csv;charset=utf-8"});
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "smart-cheap-kart-products-template.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    input.addEventListener("change", async () => {
      resetPreview();
      const file = input.files?.[0];
      if (!file) { status.textContent = "CSV file select karein."; return; }
      if (file.size > 1024 * 1024) {
        status.textContent = "CSV file maximum 1 MB ki honi chahiye.";
        return;
      }
      try {
        const rows = parseProductCsv(await file.text());
        if (rows.length < 2) throw new Error("CSV mein header ke neeche kam se kam ek product row honi chahiye.");
        const headers = rows[0].map((cell, index) =>
          String(cell || "").replace(index === 0 ? /^\uFEFF/ : /$^/, "").trim().toLowerCase().replace(/[\s-]+/g, "_")
        );
        if (new Set(headers).size !== headers.length) throw new Error("CSV header mein duplicate column names hain.");
        for (const required of ["name","category","price","image_url"]) {
          if (!headers.includes(required)) throw new Error("Required column missing: " + required);
        }
        const dataRows = rows.slice(1);
        if (dataRows.length > 100) throw new Error("Ek baar mein maximum 100 products import kar sakte hain.");
        const seen = new Set();
        dataRows.forEach((cells, index) => {
          const rowNumber = index + 2;
          const valueFor = key => {
            const column = headers.indexOf(key);
            return column < 0 ? "" : String(cells[column] ?? "").trim();
          };
          const name = valueFor("name");
          const category = valueFor("category");
          const price = Number(valueFor("price"));
          const oldText = valueFor("old_price");
          const oldPrice = oldText === "" ? null : Number(oldText);
          const stockText = valueFor("stock");
          const stock = stockText === "" ? 10 : Number(stockText);
          const description = valueFor("description") || "Smart choice";
          const imageUrl = valueFor("image_url");
          const errors = [];
          if (name.length < 2 || name.length > 160) errors.push("name 2–160 characters ka hona chahiye");
          if (category.length < 2 || category.length > 80) errors.push("category 2–80 characters ki honi chahiye");
          if (!Number.isFinite(price) || price <= 0) errors.push("price 0 se zyada hona chahiye");
          if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price)) errors.push("old_price current price se zyada hona chahiye");
          if (!Number.isInteger(stock) || stock < 0) errors.push("stock 0 ya usse bada poora number hona chahiye");
          if (description.length > 1000) errors.push("description maximum 1000 characters ho sakta hai");
          if (!imageUrl) {
            errors.push("image_url required hai; HTTPS product photo URL add karein");
          } else {
            try { if (new URL(imageUrl).protocol !== "https:") errors.push("image_url HTTPS hona chahiye"); }
            catch (_) { errors.push("image_url valid HTTPS URL hona chahiye"); }
          }
          const normalizedName = name.toLocaleLowerCase();
          if (normalizedName && seen.has(normalizedName)) errors.push("CSV mein duplicate product name");
          if (normalizedName) seen.add(normalizedName);
          if (errors.length) pendingErrors.push("Row " + rowNumber + ": " + errors.join("; "));
          else pendingProducts.push({
            name, category, price, old_price:oldPrice, description,
            image_url:imageUrl, stock, is_active:true
          });
        });
        if (!pendingProducts.length && !pendingErrors.length) throw new Error("CSV mein import karne ke liye product rows nahi hain.");
        status.textContent = pendingErrors.length
          ? pendingErrors.length + " row(s) mein error hai: " + pendingErrors[0] + ". File theek karke dobara select karein."
          : pendingProducts.length + " product row(s) valid hain. Import se pehle duplicates check honge.";
        const sample = pendingProducts.slice(0, 5).map(p =>
          p.name + " · " + p.category + " · " + money(p.price) + " · Stock " + p.stock
        );
        const previewLines = [
          "Valid rows: " + pendingProducts.length,
          "Rows with errors: " + pendingErrors.length,
          ...sample,
          ...pendingErrors.slice(0, 5)
        ];
        preview.textContent = previewLines.join("\n");
        importButton.disabled = pendingProducts.length === 0 || pendingErrors.length > 0;
      } catch (error) {
        resetPreview();
        status.textContent = "CSV read nahi hui: " + (error.message || "Unknown error");
      }
    });

    importButton.addEventListener("click", async () => {
      if (!pendingProducts.length || pendingErrors.length) return;
      importButton.disabled = true;
      let s = getSession();
      try {
        if (window.sckSupabase?.auth?.getSession) {
          const current = await window.sckSupabase.auth.getSession();
          if (!current.error && current.data?.session?.access_token) s = current.data.session;
        }
        if (!s?.access_token || !s?.user?.id) throw new Error("Admin login session available nahi hai.");
        const admins = await authRequest(
          "/rest/v1/admin_users?select=user_id&user_id=eq." + encodeURIComponent(s.user.id),
          null, "GET", s.access_token
        );
        if (!Array.isArray(admins) || !admins.length) throw new Error("Only authorized Admin can import products.");
        const existing = await authRequest("/rest/v1/products?select=name&limit=1000",null,"GET",s.access_token);
        const existingNames = new Set((Array.isArray(existing) ? existing : [])
          .map(p => String(p.name || "").trim().toLocaleLowerCase()).filter(Boolean));
        const unique = pendingProducts.filter(p => !existingNames.has(p.name.toLocaleLowerCase()));
        const duplicateCount = pendingProducts.length - unique.length;
        if (!unique.length) throw new Error("Ye saare products already store mein maujood hain. Duplicate import nahi kiya.");
        const proceed = window.confirm(
          unique.length + " new products import honge." +
          (duplicateCount ? " " + duplicateCount + " duplicate name(s) skip honge." : "") +
          " Import shuru karein?"
        );
        if (!proceed) { importButton.disabled = false; return; }
        let imported = 0;
        for (let offset = 0; offset < unique.length; offset += 20) {
          const batch = unique.slice(offset, offset + 20);
          await authRequest("/rest/v1/products",batch,"POST",s.access_token);
          imported += batch.length;
          status.textContent = imported + " / " + unique.length + " products save ho gaye…";
        }
        let refreshWarning = "";
        try { await loadInventoryProducts(); }
        catch (refreshError) { refreshWarning = " Catalogue refresh nahi hua: " + (refreshError.message || "refresh error") + "."; }
        resetPreview();
        input.value = "";
        status.textContent = imported + " products successfully import hue. Duplicate rows skipped: " + duplicateCount + "." + refreshWarning;
      } catch (error) {
        status.textContent = "Import error: " + (error.message || "Unknown error") + ". Agar kuch batches save ho gaye, unhe Admin product list mein check karein.";
      } finally {
        importButton.disabled = !pendingProducts.length || pendingErrors.length > 0;
      }
    });
  }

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
    mountBulkProductImport();
  }

  async function loadInventoryProducts() {
    const response = await fetch(
      SUPABASE_URL + "/rest/v1/products?select=id,name,description,price,old_price,category,image_url,gallery_images,stock,is_active,created_at&is_active=eq.true",
      { headers: { apikey: SUPABASE_KEY } }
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
    let s = getSession();
    if (window.sckSupabase?.auth?.getSession) {
      try {
        const current = await window.sckSupabase.auth.getSession();
        if (!current.error && current.data?.session?.access_token) s = current.data.session;
      } catch (_) {}
    }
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
      const uploadedPaths = [];
      try {
        const check = await authRequest("/rest/v1/admin_users?select=user_id&user_id=eq."+encodeURIComponent(s.user.id),null,"GET",s.access_token);
        if (window.sckSupabase?.auth?.getSession) {
          const fresh = await window.sckSupabase.auth.getSession();
          if (!fresh.error && fresh.data?.session?.access_token) s = fresh.data.session;
        }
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
          const endpoint = SUPABASE_URL+"/storage/v1/object/product-images/"+path.split("/").map(encodeURIComponent).join("/");
          const send = token => fetch(endpoint,{
            method:"POST",
            headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+token,"Content-Type":file.type,"x-upsert":"false",...(window.sckAdminDeviceHeaders?window.sckAdminDeviceHeaders(token):{})},
            body:file
          });
          let response = await send(s.access_token);
          if(response.status===401 && window.sckSupabase?.auth?.refreshSession) {
            const refreshed = await window.sckSupabase.auth.refreshSession();
            if(!refreshed.error && refreshed.data?.session?.access_token) {
              s = refreshed.data.session;
              response = await send(s.access_token);
            }
          }
          const data = await response.json().catch(()=>({}));
          if(!response.ok) throw new Error(data.message||data.error||"Gallery upload failed ("+response.status+")");
          uploadedPaths.push(path);
          uploaded.push(SUPABASE_URL+"/storage/v1/object/public/product-images/"+path);
        }
        const combined = [...new Set([...existing,...uploaded])];
        await authRequest("/rest/v1/products?id=eq."+encodeURIComponent(id),{gallery_images:combined},"PATCH",s.access_token);
        uploadedPaths.length = 0; // Storage objects are now referenced by the saved product record.
        await loadInventoryProducts().catch(() => {});
        alert(uploaded.length+" gallery photo(s) saved. Product detail page will show them.");
      } catch(error) {
        let cleanupSession = s;
        try {
          const current = await window.sckSupabase?.auth?.getSession?.();
          if(current?.data?.session?.access_token) cleanupSession = current.data.session;
        } catch (_) {}
        const cleanup = (uploadedPaths||[]).map(path =>
          fetch(SUPABASE_URL+"/storage/v1/object/product-images/"+path.split("/").map(encodeURIComponent).join("/"),{
            method:"DELETE",headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+cleanupSession.access_token,...(window.sckAdminDeviceHeaders?window.sckAdminDeviceHeaders(cleanupSession.access_token):{})}
          }).catch(()=>{})
        );
        await Promise.all(cleanup);
        alert("Gallery update failed: "+(error.message||"Unknown error")+". Uploaded files ka cleanup attempt kiya gaya.");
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
        if (info && !row.querySelector("[data-photo-status]")) {
          const photoBox = document.createElement("span");
          photoBox.dataset.photoStatus = "1";
          photoBox.className = "sck-admin-photo-status";
          const imageUrl = String(p.image_url || "").trim();
          let safeImageUrl = "";
          try {
            const parsed = new URL(imageUrl);
            if (parsed.protocol === "https:") safeImageUrl = parsed.href;
          } catch (_) {}
          if (safeImageUrl) {
            const thumb = document.createElement("img");
            thumb.src = safeImageUrl;
            thumb.alt = "Main photo for " + p.name;
            thumb.loading = "lazy";
            thumb.width = 42;
            thumb.height = 42;
            thumb.addEventListener("error", () => {
              thumb.remove();
              photoBox.append("Photo URL could not load · upload a replacement");
              photoBox.classList.add("is-missing");
            }, { once: true });
            photoBox.appendChild(thumb);
            const label = document.createElement("small");
            label.textContent = "Main photo saved";
            photoBox.appendChild(label);
          } else {
            photoBox.textContent = "Main photo missing · upload required";
            photoBox.classList.add("is-missing");
          }
          info.insertAdjacentElement("afterend", photoBox);
        }
        if (info && !info.dataset.stockAdded) {
          info.textContent += " · Stock: " + Number(p.stock ?? 0);
          info.dataset.stockAdded = "1";
        }
        const actions = row.lastElementChild;
        if (actions && !actions.querySelector("[data-edit-image]")) {
          const imageButton = document.createElement("button");
          imageButton.className = "btn light small";
          imageButton.type = "button";
          imageButton.textContent = "Upload / replace photo";
          imageButton.dataset.editImage = String(p.id);
          imageButton.setAttribute("aria-label", "Upload or replace main photo for " + p.name);
          imageButton.addEventListener("click", () => updateProductImage(p.id, imageButton));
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

  async function updateProductImage(id, button) {
    const p = products.find((item) => String(item.id) === String(id));
    if (!p) return;
    if (typeof window.sckUploadProductImage !== "function") {
      alert("Photo uploader abhi load nahi hua. Page refresh karke dobara try karein.");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/avif";
    input.setAttribute("aria-label", "Choose replacement product photo");
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (button) { button.disabled = true; button.textContent = "Uploading…"; }
      try {
        await window.sckUploadProductImage(file, id);
        await loadInventoryProducts();
        alert("Main product photo securely uploaded and linked to this product.");
      } catch (error) {
        alert("Product photo update nahi hui: " + (error.message || "Unknown error"));
      } finally {
        if (button?.isConnected) { button.disabled = false; button.textContent = "Upload / replace photo"; }
      }
    });
    input.click();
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
    if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price)) { alert("Old price current price se kam nahi ho sakta."); return; }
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
  style.textContent = ".sck-stock-label{letter-spacing:.1px}.adminGrid{grid-template-columns:repeat(auto-fit,minmax(120px,1fr))}.adminItem{flex-wrap:wrap}.adminItem>span:last-child{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end}.sck-admin-photo-status{display:flex;align-items:center;gap:7px;margin-top:6px;font-size:10px;color:#087b43}.sck-admin-photo-status img{width:42px;height:42px;object-fit:contain;border-radius:7px;background:#f4f5fb;border:1px solid #e5e7ef}.sck-admin-photo-status.is-missing{color:#a16207;font-weight:750}@media(max-width:600px){.adminItem>span:last-child{justify-content:flex-start}.adminGrid{grid-template-columns:repeat(2,minmax(0,1fr))}.sck-admin-photo-status{flex-wrap:wrap}}";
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
    // index.html already performs the single initial catalogue request; do not fetch it again here.
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
