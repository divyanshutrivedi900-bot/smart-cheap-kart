(() => {
  "use strict";
  const BASE = "https://lxuvisuylgtxnhplwjgc.supabase.co";
  const KEY = "sb_publishable_vpwfZ5c1-yXoQ0jMZVvxcA_2dbZjF0m";
  const $ = (id) => document.getElementById(id);
  const allowed = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif"
  };
  const session = () => {
    try { return JSON.parse(localStorage.getItem("sck_auth_session") || "null"); }
    catch (_) { return null; }
  };
  const headers = (s) => ({
    apikey: KEY,
    Authorization: "Bearer " + s.access_token,
    ...(window.sckAdminDeviceHeaders ? window.sckAdminDeviceHeaders(s.access_token) : {})
  });
  async function message(response) {
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch (_) { data = { message: raw }; }
    return data.message || data.error_description || data.error || data.hint ||
      ("Request failed (" + response.status + ")");
  }
  function storagePath(productId, file) {
    const id = window.crypto?.randomUUID?.() ||
      (Date.now() + "-" + Math.random().toString(36).slice(2));
    const folder = productId ? "products/" + productId : "products/new";
    return folder + "/" + id + "." + allowed[file.type];
  }
  async function uploadProductImage(file, productId) {
    if (!file) throw new Error("Pehle image file select karein.");
    if (!Object.prototype.hasOwnProperty.call(allowed, file.type)) {
      throw new Error("Only JPG, PNG, WebP or AVIF images are allowed.");
    }
    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      throw new Error("Image 5 MB se chhoti aur empty nahi honi chahiye.");
    }
    let s = session();
    if (window.sckSupabase?.auth?.getSession) {
      try {
        const current = await window.sckSupabase.auth.getSession();
        if (!current.error && current.data?.session?.access_token) s = current.data.session;
      } catch (_) {}
    }
    if (!s?.access_token || !s?.user?.id) throw new Error("Admin account se login karein.");

    let admins;
    if (typeof window.authRequest === "function") {
      admins = await window.authRequest(
        "/rest/v1/admin_users?select=user_id&user_id=eq." + encodeURIComponent(s.user.id),
        null, "GET", s.access_token
      );
    } else {
      const check = await fetch(
        BASE + "/rest/v1/admin_users?select=user_id&user_id=eq." + encodeURIComponent(s.user.id),
        { headers: headers(s) }
      );
      if (!check.ok) throw new Error("Admin permission check failed: " + await message(check));
      admins = await check.json();
    }
    if (!Array.isArray(admins) || !admins.length) {
      throw new Error("Only an authorized Admin can upload product photos.");
    }

    const path = storagePath(productId, file);
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const endpoint = BASE + "/storage/v1/object/product-images/" + encodedPath;
    const sendUpload = token => fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: "Bearer " + token,
        "Content-Type": file.type,
        "x-upsert": "false"
      },
      body: file
    });
    let uploaded = await sendUpload(s.access_token);
    if (uploaded.status === 401 && window.sckSupabase?.auth?.refreshSession) {
      const refreshed = await window.sckSupabase.auth.refreshSession();
      if (!refreshed.error && refreshed.data?.session?.access_token) {
        s = refreshed.data.session;
        uploaded = await sendUpload(s.access_token);
      }
    }
    if (!uploaded.ok) throw new Error("Storage upload failed: " + await message(uploaded));

    const publicUrl = BASE + "/storage/v1/object/public/product-images/" + path;
    if (productId) {
      try {
        if (typeof window.authRequest === "function") {
          await window.authRequest(
            "/rest/v1/products?id=eq." + encodeURIComponent(productId),
            { image_url: publicUrl }, "PATCH", s.access_token
          );
        } else {
          const saved = await fetch(
            BASE + "/rest/v1/products?id=eq." + encodeURIComponent(productId),
            {
              method: "PATCH",
              headers: { ...headers(s), "Content-Type": "application/json", Prefer: "return=minimal" },
              body: JSON.stringify({ image_url: publicUrl })
            }
          );
          if (!saved.ok) throw new Error(await message(saved));
        }
      } catch (error) {
        // Best-effort rollback if the product row cannot be updated.
        let rollbackSession = s;
        try {
          const current = await window.sckSupabase?.auth?.getSession?.();
          if (current?.data?.session?.access_token) rollbackSession = current.data.session;
        } catch (_) {}
        await fetch(endpoint, { method: "DELETE", headers: headers(rollbackSession) }).catch(() => {});
        throw new Error("Photo uploaded, but product record could not be updated: " + (error.message || "Request failed"));
      }
    }
    return publicUrl;
  }
  // Shared, admin-verified upload helper for both new and existing products.
  window.sckUploadProductImage = uploadProductImage;

  // Capture the Admin button before any legacy inline addProduct handler runs.
  // This keeps photo-less or non-HTTPS products out of the catalogue even if a stale handler is present.
  document.addEventListener("click", event => {
    const button = event.target?.closest?.('#adminPanel button[onclick="addProduct()"]');
    if (!button) return;
    const imageUrl = String($("pimage")?.value || "").trim();
    let valid = false;
    try { valid = Boolean(imageUrl) && new URL(imageUrl).protocol === "https:"; } catch (_) {}
    if (valid) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const message = imageUrl
      ? "Product photo URL valid HTTPS image hona chahiye."
      : "Product photo upload karein ya valid HTTPS image URL add karein. Photo ke bina product publish nahi hoga.";
    const status = $("sckImageUploadStatus");
    if (status) status.textContent = message;
    $("sckImageFile")?.focus();
    alert(message);
  }, true);

  function mount() {
    const url = $("pimage");
    if (!url || $("sckImageUpload")) return;
    const wrap = document.createElement("div");
    wrap.id = "sckImageUpload";
    wrap.style.cssText = "display:grid;gap:7px;margin-top:8px";
    wrap.innerHTML =
      '<input id="sckImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif" aria-label="Choose a product photo">' +
      '<button id="sckImageUploadButton" class="btn light" type="button">Upload product image</button>' +
      '<small id="sckImageUploadStatus" class="muted" aria-live="polite">JPG, PNG, WebP or AVIF · maximum 5 MB. Admin login required.</small>' +
      '<img id="sckImageUploadPreview" alt="Selected product photo preview" hidden style="max-width:110px;max-height:90px;object-fit:contain;border:1px solid #e5e7ef;border-radius:9px">';
    url.insertAdjacentElement("afterend", wrap);
    $("sckImageFile").addEventListener("change", () => {
      const file = $("sckImageFile").files?.[0];
      const preview = $("sckImageUploadPreview");
      if (!file) { preview.hidden = true; return; }
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    });
    $("sckImageUploadButton").addEventListener("click", async () => {
      const file = $("sckImageFile").files?.[0];
      const button = $("sckImageUploadButton");
      const status = $("sckImageUploadStatus");
      button.disabled = true;
      status.textContent = "Admin permission verify aur image upload ho raha hai…";
      try {
        const publicUrl = await uploadProductImage(file, null);
        url.value = publicUrl;
        status.textContent = "Image upload ho gayi. Ab Add product dabayein; photo naye product ke saath save hogi.";
      } catch (error) {
        status.textContent = "Upload failed: " + (error.message || "Unknown error");
      } finally {
        button.disabled = false;
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 500));
  } else {
    setTimeout(mount, 500);
  }
})();