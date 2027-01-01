(() => {
  "use strict";
  const BASE = "https://lxuvisuylgtxnhplwjgc.supabase.co";
  const KEY = "sb_publishable_vpwfZ5c1-yXoQ0jMZVvxcA_2dbZjF0m";
  const $ = (id) => document.getElementById(id);
  const session = () => { try { return JSON.parse(localStorage.getItem("sck_auth_session") || "null"); } catch (_) { return null; } };
  function mount() {
    const url = $("pimage");
    if (!url || $("sckImageUpload")) return;
    const wrap = document.createElement("div");
    wrap.id = "sckImageUpload";
    wrap.style.cssText = "display:grid;gap:7px;margin-top:8px";
    wrap.innerHTML = '<input id="sckImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif"><button id="sckImageUploadButton" class="btn light" type="button">Upload product image</button><small id="sckImageUploadStatus" class="muted" aria-live="polite">JPG, PNG, WebP or AVIF · maximum 5 MB. Admin login required.</small>';
    url.insertAdjacentElement("afterend", wrap);
    $("sckImageUploadButton").addEventListener("click", upload);
  }
  async function upload() {
    const file = $("sckImageFile").files?.[0], button = $("sckImageUploadButton"), status = $("sckImageUploadStatus");
    if (!file) { status.textContent = "Pehle image file select karein."; return; }
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowed.includes(file.type)) { status.textContent = "Only JPG, PNG, WebP or AVIF images are allowed."; return; }
    if (file.size > 5 * 1024 * 1024) { status.textContent = "Image 5 MB se chhoti honi chahiye."; return; }
    const s = session();
    if (!s?.access_token || !s?.user?.id) { status.textContent = "Admin account se login karein."; return; }
    button.disabled = true; status.textContent = "Admin permission verify ho rahi hai…";
    try {
      const check = await fetch(BASE + "/rest/v1/admin_users?select=user_id&user_id=eq." + encodeURIComponent(s.user.id), {
        headers: { apikey: KEY, Authorization: "Bearer " + s.access_token }
      });
      if (!check.ok || !(await check.json()).length) throw new Error("Only authorized admins can upload product images.");
      const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" })[file.type];
      const id = (window.crypto?.randomUUID?.() || (Date.now() + "-" + Math.random().toString(36).slice(2)));
      const path = "products/" + id + "." + ext;
      status.textContent = "Secure storage par upload ho raha hai…";
      const response = await fetch(BASE + "/storage/v1/object/product-images/" + path.split("/").map(encodeURIComponent).join("/"), {
        method: "POST",
        headers: { apikey: KEY, Authorization: "Bearer " + s.access_token, "Content-Type": file.type, "x-upsert": "false" },
        body: file
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "Upload failed (" + response.status + ")");
      $("pimage").value = BASE + "/storage/v1/object/public/product-images/" + path;
      status.textContent = "Image upload successful. URL product form mein add ho gaya; ab Add product dabayein.";
    } catch (error) { status.textContent = "Upload failed: " + error.message; }
    finally { button.disabled = false; }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 500));
  else setTimeout(mount, 500);
})();
