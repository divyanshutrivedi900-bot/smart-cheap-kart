(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN", {maximumFractionDigits:2});
  const readSession = () => { try { const s=JSON.parse(localStorage.getItem("sck_auth_session")||"null"); return s&&s.access_token&&s.user?.id?s:null; } catch (_) { return null; } };
  const readCart = () => { try { return Object.entries(cart||{}).filter(([,q])=>Number(q)>0); } catch (_) { return []; } };
  let currentOrder=null, lastFocus=null;

  function ensureStyles() {
    if ($("sckCheckoutStyles")) return;
    const style=document.createElement("style");
    style.id="sckCheckoutStyles";
    style.textContent=[
      "#sckCheckoutOverlay{position:fixed;inset:0;z-index:10040;display:none;align-items:center;justify-content:center;padding:16px;background:#10152dcc;backdrop-filter:blur(5px)}",
      "#sckCheckoutOverlay.is-open{display:flex}",
      "#sckCheckoutDialog{width:min(100%,620px);max-height:min(92dvh,900px);overflow:auto;border:1px solid #e5e7f0;border-radius:22px;background:#fff;box-shadow:0 24px 80px #080b2470;color:#20243a}",
      ".sck-checkout-head{position:sticky;top:0;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:19px 20px;background:#fff;border-bottom:1px solid #eceef4}",
      ".sck-checkout-head small{color:#777f91;font-size:10px;font-weight:850;letter-spacing:1px}.sck-checkout-head h2{margin:4px 0 0;font-size:22px;line-height:1.2}",
      ".sck-checkout-close{width:36px;height:36px;flex:0 0 36px;border:1px solid #e4e6ee;border-radius:50%;background:#fff;color:#33394b;font-size:18px}",
      ".sck-checkout-body{padding:18px 20px 22px}.sck-checkout-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}",
      ".sck-checkout-field{display:grid;gap:6px;margin:0 0 12px;color:#4f5769;font-size:12px;font-weight:750}.sck-checkout-field.full{grid-column:1/-1}",
      ".sck-checkout-field input,.sck-checkout-field textarea{width:100%;min-width:0;border:1px solid #dfe3ed;border-radius:10px;padding:12px;background:#fff;color:#23283c;font:inherit;font-size:14px;font-weight:450;outline:none}",
      ".sck-checkout-field textarea{min-height:86px;resize:vertical;line-height:1.45}.sck-checkout-field input:focus,.sck-checkout-field textarea:focus{border-color:#5b4bd4;box-shadow:0 0 0 3px #5b4bd41b}",
      ".sck-checkout-products{display:grid;gap:9px;padding:12px;border:1px solid #e9ebf2;border-radius:13px;background:#fafaff}",
      ".sck-checkout-product{display:flex;justify-content:space-between;gap:12px;color:#41495b;font-size:12px;line-height:1.4}.sck-checkout-product b{white-space:nowrap;color:#242a3c}",
      ".sck-checkout-total{display:flex;justify-content:space-between;gap:12px;margin-top:11px;padding-top:11px;border-top:1px solid #e7e8f0;font-size:15px;font-weight:900}",
      ".sck-checkout-payment{display:flex;align-items:center;gap:11px;margin:14px 0;padding:13px;border:1px solid #dcefe4;border-radius:12px;background:#f5fbf7}",
      ".sck-checkout-payment-icon{width:37px;height:37px;display:grid;place-items:center;border-radius:10px;background:#e5f5eb;font-size:20px}.sck-checkout-payment b{display:block;font-size:12px;color:#1f6a41}.sck-checkout-payment small{display:block;margin-top:2px;color:#63786b;font-size:10px}",
      ".sck-checkout-note{margin:10px 0 14px;color:#7b8290;font-size:10px;line-height:1.55}.sck-checkout-error{display:none;margin:10px 0;padding:10px;border:1px solid #f2c9cc;border-radius:10px;background:#fff6f6;color:#a62938;font-size:12px;line-height:1.5}",
      ".sck-checkout-submit{width:100%;min-height:47px;border:0;border-radius:12px;background:linear-gradient(100deg,#24264d,#5948d8);color:#fff;font-size:13px;font-weight:900}.sck-checkout-submit:disabled{opacity:.6;cursor:wait}",
      ".sck-checkout-success{text-align:center;padding:24px 10px 8px}.sck-checkout-success-mark{width:62px;height:62px;display:grid;place-items:center;margin:0 auto 13px;border-radius:50%;background:#e7f7ed;color:#16844e;font-size:31px;font-weight:900}",
      ".sck-checkout-success h3{margin:0 0 7px;font-size:22px}.sck-checkout-success p{color:#697184;font-size:12px;line-height:1.6}.sck-checkout-orderid{display:block;margin:14px 0;padding:11px;border:1px dashed #d8dceb;border-radius:10px;background:#fafaff;font-size:11px;overflow-wrap:anywhere}",
      ".sck-checkout-success-actions{display:grid;gap:9px;margin-top:18px}.sck-checkout-whatsapp{display:grid;place-items:center;min-height:45px;border-radius:11px;background:#16844e;color:#fff;text-decoration:none;font-size:13px;font-weight:900}.sck-checkout-secondary{min-height:43px;border:1px solid #e3e5ee;border-radius:11px;background:#fff;color:#4d45a6;font-size:12px;font-weight:850}",
      "@media(max-width:560px){#sckCheckoutOverlay{align-items:flex-end;padding:0}#sckCheckoutDialog{width:100%;max-height:94dvh;border-radius:22px 22px 0 0;border-bottom:0}.sck-checkout-head{padding:16px 16px 13px}.sck-checkout-body{padding:15px 16px calc(18px + env(safe-area-inset-bottom))}.sck-checkout-grid{grid-template-columns:1fr}.sck-checkout-field.full{grid-column:auto}}",
      "@media(prefers-reduced-motion:reduce){#sckCheckoutOverlay{backdrop-filter:none}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function closeDialog(){
    const overlay=$("sckCheckoutOverlay"); if(!overlay)return;
    overlay.classList.remove("is-open"); document.body.style.overflow="";
    if(lastFocus?.isConnected)lastFocus.focus();
  }

  function buildDialog(){
    if($("sckCheckoutOverlay"))return;
    const overlay=document.createElement("div"); overlay.id="sckCheckoutOverlay";
    overlay.innerHTML=
      '<section id="sckCheckoutDialog" role="dialog" aria-modal="true" aria-labelledby="sckCheckoutTitle">' +
        '<header class="sck-checkout-head"><div><small>SMART CHEAP KART</small><h2 id="sckCheckoutTitle">Secure checkout</h2></div><button class="sck-checkout-close" id="sckCheckoutClose" type="button" aria-label="Close checkout">×</button></header>' +
        '<div class="sck-checkout-body"><div id="sckCheckoutFormView"><h3 style="margin:0 0 11px;font-size:14px">Delivery details</h3>' +
        '<form id="sckCheckoutForm" novalidate><div class="sck-checkout-grid">' +
        '<label class="sck-checkout-field">Full name<input id="sckCheckoutName" name="name" autocomplete="name" maxlength="120" required placeholder="Enter recipient name"></label>' +
        '<label class="sck-checkout-field">Mobile number<input id="sckCheckoutPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="18" required placeholder="10-digit mobile number"></label>' +
        '<label class="sck-checkout-field full">House / flat, street, area, landmark, city and state<textarea id="sckCheckoutAddress" name="address" autocomplete="street-address" maxlength="450" required placeholder="Enter house number, street, area, landmark, city and state"></textarea></label>' +
        '<label class="sck-checkout-field">6-digit PIN code<input id="sckCheckoutPin" name="postalCode" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="6" pattern="[1-9][0-9]{5}" required placeholder="e.g. 226001"></label></div>' +
        '<h3 style="margin:8px 0 10px;font-size:14px">Order summary</h3><div id="sckCheckoutProducts" class="sck-checkout-products"></div>' +
        '<div class="sck-checkout-payment"><span class="sck-checkout-payment-icon">💵</span><span><b>Cash on Delivery</b><small>Pay when your order is delivered</small></span></div>' +
        '<p class="sck-checkout-note">Product prices and stock are checked by the store database. Delivery charges are not calculated automatically yet; confirm delivery availability and charges with the store before ordering. Cash on Delivery only; online payment is not enabled.</p>' +
        '<div id="sckCheckoutError" class="sck-checkout-error" role="alert"></div><button id="sckCheckoutSubmit" class="sck-checkout-submit" type="submit">Place order · Cash on Delivery</button></form></div>' +
        '<div id="sckCheckoutSuccessView" hidden></div></div></section>';
    document.body.appendChild(overlay);
    $("sckCheckoutClose").addEventListener("click",closeDialog);
    overlay.addEventListener("click",event=>{if(event.target===overlay)closeDialog();});
    $("sckCheckoutForm").addEventListener("submit",submitOrder);
    document.addEventListener("keydown",event=>{if(event.key==="Escape"&&$("sckCheckoutOverlay")?.classList.contains("is-open"))closeDialog();});
  }

  function showError(message){
    const node=$("sckCheckoutError"); if(!node)return;
    node.textContent=String(message||"Checkout failed. Please try again."); node.style.display="block";
  }

  function renderSummary(){
    const entries=readCart(); if(!entries.length)throw new Error("Cart is empty.");
    const items=entries.map(([id,q])=>({id,quantity:Number(q),product:products.find(item=>String(item.id)===String(id))}));
    if(items.some(item=>!item.product||!Number.isInteger(item.quantity)||item.quantity<1))throw new Error("Cart has an unavailable product. Refresh the page and check your cart.");
    const root=$("sckCheckoutProducts"); root.textContent="";
    items.forEach(({product,quantity})=>{
      const row=document.createElement("div"); row.className="sck-checkout-product";
      const name=document.createElement("span"); name.textContent=product.name+" × "+quantity;
      const price=document.createElement("b"); price.textContent=money(Number(product.price)*quantity);
      row.append(name,price); root.appendChild(row);
    });
    const estimate=items.reduce((sum,item)=>sum+Number(item.product.price)*item.quantity,0);
    const total=document.createElement("div"); total.className="sck-checkout-total";
    const label=document.createElement("span"); label.textContent="Product subtotal (delivery not included)";
    const value=document.createElement("span"); value.textContent=money(estimate);
    total.append(label,value); root.appendChild(total);
  }

  async function prefillDeliveryDetails(session){
    const savedPin=(()=>{try{return localStorage.getItem("sck_delivery_location")||""}catch(_){return""}})();
    if(/^[1-9][0-9]{5}$/.test(savedPin))$("sckCheckoutPin").value=savedPin;
    try{
      if(typeof window.authRequest!=="function")return;
      const rows=await window.authRequest("/rest/v1/customer_profiles?id=eq."+encodeURIComponent(session.user.id)+"&select=full_name,phone,address&limit=1",null,"GET",session.access_token);
      const profile=Array.isArray(rows)?rows[0]:null;
      const profileAddress=String(profile?.address||"");
      const addressPin=profileAddress.match(/\b([1-9][0-9]{5})\b/);
      if(profile){
        $("sckCheckoutName").value=profile.full_name||"";
        $("sckCheckoutPhone").value=profile.phone||session.user.phone||"";
        $("sckCheckoutAddress").value=profileAddress.replace(/[,\s]*(?:PIN\s*:?)?\s*[1-9][0-9]{5}\s*$/i,"").trim();
      }else if(session.user.phone)$("sckCheckoutPhone").value=session.user.phone;
      if(!/^[1-9][0-9]{5}$/.test(savedPin)&&addressPin)$("sckCheckoutPin").value=addressPin[1];
    }catch(_){
      if(session.user.phone)$("sckCheckoutPhone").value=session.user.phone;
      if(/^[1-9][0-9]{5}$/.test(savedPin))$("sckCheckoutPin").value=savedPin;
    }
  }

  async function openCheckout(){
    if(!readCart().length){alert("Cart is empty.");return;}
    const session=readSession();
    if(!session){alert("Order place karne se pehle apne account mein login karein.");window.toggleAccount?.();return;}
    ensureStyles();buildDialog();lastFocus=document.activeElement;
    $("sckCheckoutError").style.display="none";$("sckCheckoutFormView").hidden=false;$("sckCheckoutSuccessView").hidden=true;$("sckCheckoutForm").reset();
    try{renderSummary();}catch(error){alert(error.message||"Cart check nahi ho paaya.");return;}
    $("sckCheckoutOverlay").classList.add("is-open");document.body.style.overflow="hidden";$("sckCheckoutName").focus();
    await prefillDeliveryDetails(session);
  }

  async function submitOrder(event){
    event.preventDefault();
    const session=readSession();if(!session){showError("Login session expire ho gaya. Dobara login karke checkout karein.");return;}
    const name=$("sckCheckoutName").value.trim(),phone=$("sckCheckoutPhone").value.trim(),address=$("sckCheckoutAddress").value.trim(),pin=$("sckCheckoutPin").value.trim(),digits=phone.replace(/\D/g,""),shippingAddress=address+", PIN: "+pin;
    if(name.length<2||name.length>120){showError("Full name 2 se 120 characters ka hona chahiye.");return;}
    if(digits.length<10||digits.length>13){showError("Valid mobile number enter karein.");return;}
    if(address.length<10||address.length>450){showError("House, street, area, city aur state ka complete address enter karein.");return;}
    if(!/^[1-9][0-9]{5}$/.test(pin)){showError("Valid 6-digit Indian PIN code enter karein.");$("sckCheckoutPin").focus();return;}
    try{localStorage.setItem("sck_delivery_location",pin)}catch(_){};
    const entries=readCart();if(!entries.length){showError("Cart empty ho gaya. Products dobara add karein.");return;}
    const button=$("sckCheckoutSubmit");button.disabled=true;button.textContent="Securely placing your order…";$("sckCheckoutError").style.display="none";
    try{
      if(typeof window.authRequest!=="function")throw new Error("Secure order service abhi ready nahi hai. Page refresh karein.");
      const items=entries.map(([id,q])=>({product_id:id,quantity:Number(q)}));
      const result=await window.authRequest("/rest/v1/rpc/place_order_secure",{p_customer_name:name,p_phone:phone,p_shipping_address:shippingAddress,p_items:items},"POST",session.access_token);
      if(!result||!result.order_id||typeof result.total_amount==="undefined")throw new Error("Server response verify nahi ho paaya. Orders check kiye bina dobara submit na karein.");
      currentOrder={orderId:String(result.order_id),total:Number(result.total_amount),name,phone,address:shippingAddress,items:entries.map(([id,q])=>({name:products.find(item=>String(item.id)===String(id))?.name||"Store product",quantity:Number(q)}))};
      cart={};if(typeof window.updateCart==="function")window.updateCart();
      if(typeof window.sckRefreshOrders==="function")window.sckRefreshOrders().catch(()=>{});
      if(typeof window.sckRefreshAccount==="function")window.sckRefreshAccount().catch(()=>{});
      showSuccess();
    }catch(error){showError(error?.message||"Order save nahi hua. Please try again.");}
    finally{button.disabled=false;button.textContent="Place order · Cash on Delivery";}
  }

  function showSuccess(){
    const order=currentOrder;if(!order)return;
    const lines=order.items.map(item=>item.name+" × "+item.quantity).join("\n");
    const message="NEW ORDER - SMART CHEAP KART\n\nOrder ID: "+order.orderId+"\nName: "+order.name+"\nCustomer mobile: "+order.phone+"\nDelivery address: "+order.address+"\n\nProducts:\n"+lines+"\n\nServer-confirmed total: "+money(order.total)+"\nPayment: Cash on Delivery";
    const waUrl="https://wa.me/918423481461?text="+encodeURIComponent(message);
    $("sckCheckoutFormView").hidden=true;const view=$("sckCheckoutSuccessView");view.hidden=false;view.textContent="";
    const wrap=document.createElement("div");wrap.className="sck-checkout-success";
    const mark=document.createElement("div");mark.className="sck-checkout-success-mark";mark.textContent="✓";mark.setAttribute("aria-hidden","true");
    const heading=document.createElement("h3");heading.textContent="Order placed successfully!";
    let accountLanguage="hi";try{accountLanguage=JSON.parse(localStorage.getItem("sck_preferences_v1")||"{}").language==="en"?"en":"hi"}catch(_){}
    const note=document.createElement("p");note.textContent=accountLanguage==="hi"
      ?"आपका ऑर्डर सुरक्षित रूप से मिल गया है। स्टोर डिस्पैच से पहले इसे कन्फर्म करेगा। आपको दोबारा कन्फर्म करने की जरूरत नहीं है।"
      :"Your order is saved securely. The store will confirm it before dispatch. You do not need to confirm again.";
    const idNode=document.createElement("span");idNode.className="sck-checkout-orderid";idNode.textContent="Order ID: "+order.orderId;
    const total=document.createElement("div");total.className="sck-checkout-total";
    const totalLabel=document.createElement("span");totalLabel.textContent="Server-confirmed total";
    const totalValue=document.createElement("span");totalValue.textContent=money(order.total);total.append(totalLabel,totalValue);
    const actions=document.createElement("div");actions.className="sck-checkout-success-actions";
    const whatsapp=document.createElement("a");whatsapp.className="sck-checkout-whatsapp";whatsapp.href=waUrl;whatsapp.target="_blank";whatsapp.rel="noopener noreferrer";whatsapp.textContent=accountLanguage==="hi"?"WhatsApp पर ऑर्डर विवरण साझा करें (वैकल्पिक)":"Share order details on WhatsApp (optional)";
    const done=document.createElement("button");done.type="button";done.className="sck-checkout-secondary";done.textContent="Continue shopping";done.addEventListener("click",closeDialog);
    actions.append(whatsapp,done);wrap.append(mark,heading,note,idNode,total,actions);view.appendChild(wrap);
  }

  window.checkout=openCheckout;
  window.sckOpenCheckout=openCheckout;
})();