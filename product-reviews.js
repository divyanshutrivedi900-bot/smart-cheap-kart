(() => {
"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?"":d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})};
const stars=v=>{const n=Math.max(0,Math.min(5,Math.round(Number(v)||0)));return "★".repeat(n)+"☆".repeat(5-n)};
const session=()=>{try{return JSON.parse(localStorage.getItem("sck_auth_session")||"null")}catch(_){return null}};
const api=(path,body,method,token)=>window.authRequest(path,body,method||"POST",token||null);
async function loadProductReviews(productId){
 const box=$("sckProductReviews");if(!box)return;box.dataset.productId=String(productId);box.innerHTML='<div class="sck-rv-note">Reviews load हो रहे हैं…</div>';
 try{
  const summaryResult=await api("/rest/v1/rpc/get_product_review_summary",{p_product_id:productId},"POST");
  const summary=Array.isArray(summaryResult)?summaryResult[0]:summaryResult;
  const rows=await api("/rest/v1/product_reviews?select=id,rating,title,review_text,created_at&product_id=eq."+encodeURIComponent(productId)+"&status=eq.published&order=created_at.desc&limit=5",null,"GET");
  const count=Number(summary?.review_count||0),avg=Number(summary?.average_rating||0);
  box.innerHTML='<div class="sck-rv-head"><b>Ratings & Reviews</b><small class="sck-rv-count">'+count+' reviews</small></div>'+
   (count?'<div><span class="sck-rv-stars">'+stars(avg)+'</span> <b class="sck-rv-score">'+avg.toFixed(1)+'</b></div>':'<div class="sck-rv-empty">अभी कोई approved review नहीं है। Delivered order के बाद verified review दें।</div>')+
   (Array.isArray(rows)?rows.map(r=>'<article class="sck-rv-item"><b><span class="sck-rv-stars">'+stars(r.rating)+'</span> '+esc(r.title)+'</b><p>'+esc(r.review_text)+'</p><small>Verified buyer · '+esc(date(r.created_at))+'</small></article>').join(""):"");
 }catch(_){box.innerHTML='<div class="sck-rv-note">Reviews अभी load नहीं हो पाए।</div>'}
 const s=session();
 if(!s?.access_token||!s?.user?.id){box.insertAdjacentHTML("beforeend",'<div class="sck-rv-form"><div class="sck-rv-note">Review के लिए login और delivered order जरूरी है।</div><button type="button" class="sck-rv-login" id="sckReviewLogin">Login to review</button></div>');$("sckReviewLogin")?.addEventListener("click",()=>window.sckNavigate?.("account"));return}
 try{
  const eligible=await api("/rest/v1/rpc/get_eligible_review_orders",{p_product_id:productId},"POST",s.access_token);
  if(!Array.isArray(eligible)||!eligible.length){box.insertAdjacentHTML("beforeend",'<div class="sck-rv-form"><div class="sck-rv-note">Review option तब खुलेगा जब यह product Delivered हो जाएगा।</div></div>');return}
  const opts=eligible.map(o=>'<option value="'+esc(o.order_id)+'">Order · '+esc(date(o.created_at))+'</option>').join("");
  box.insertAdjacentHTML("beforeend",'<div class="sck-rv-form"><b>आपका verified review</b><label>Delivered order<select id="sckReviewOrder">'+opts+'</select></label><label>Rating<select id="sckReviewRating"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Average</option><option value="2">2 - Poor</option><option value="1">1 - Very poor</option></select></label><label>Title<input id="sckReviewTitle" maxlength="100"></label><label>Review<textarea id="sckReviewText" minlength="10" maxlength="2000"></textarea></label><button id="sckReviewSubmit" type="button">Submit verified review</button><small>Admin approval के बाद ही public होगा।</small></div>');
  $("sckReviewSubmit").onclick=async()=>{const title=$("sckReviewTitle").value.trim(),text=$("sckReviewText").value.trim();if(title.length<3||text.length<10){alert("Title कम से कम 3 और review 10 characters का लिखें।");return}try{await api("/rest/v1/rpc/submit_product_review",{p_product_id:productId,p_order_id:$("sckReviewOrder").value,p_rating:Number($("sckReviewRating").value),p_title:title,p_review_text:text},"POST",s.access_token);alert("Review approval के लिए भेज दिया गया है।");await loadProductReviews(productId)}catch(e){alert("Review submit नहीं हुआ: "+e.message)}};
 }catch(_){box.insertAdjacentHTML("beforeend",'<div class="sck-rv-note">Delivered orders check नहीं हो पाए।</div>')}
}
function mountQueue(){const panel=$("adminPanel");if(!panel||$("sckAdminReviewQueue"))return;const sec=document.createElement("section");sec.id="sckAdminReviewQueue";sec.className="sck-admin-reviews";sec.innerHTML='<h3>Product review moderation</h3><button id="sckRefreshReviewQueue" type="button">Refresh</button><div id="sckAdminReviewList">Queue load होगी।</div>';const target=$("adminOrders")?.parentElement||panel;target.insertAdjacentElement("afterend",sec);$("sckRefreshReviewQueue").onclick=loadQueue}
async function loadQueue(){const list=$("sckAdminReviewList"),s=session();if(!list)return;if(!s?.access_token||!s?.user?.id){list.textContent="Admin login required to load the review queue.";return}try{const own=await api("/rest/v1/admin_users?user_id=eq."+encodeURIComponent(s.user.id)+"&select=user_id",null,"GET",s.access_token);if(!Array.isArray(own)||!own.length){list.textContent="Admin access required.";return}const rows=await api("/rest/v1/product_reviews?select=id,product_id,order_id,rating,title,review_text,created_at&status=eq.pending&order=created_at.asc&limit=50",null,"GET",s.access_token);list.innerHTML=rows.length?rows.map(r=>'<article class="sck-admin-review" data-id="'+esc(r.id)+'"><b>'+esc((products||[]).find(p=>String(p.id)===String(r.product_id))?.name||"Product")+' · '+stars(r.rating)+'</b><p>'+esc(r.title)+'<br>'+esc(r.review_text)+'</p><button data-status="published">Approve</button> <button data-status="rejected">Reject</button></article>').join(""):'No pending reviews';if(!list.dataset.bound){list.addEventListener("click",async e=>{const b=e.target.closest("button[data-status]");if(!b)return;const card=b.closest("[data-id]");try{await api("/rest/v1/product_reviews?id=eq."+encodeURIComponent(card.dataset.id),{status:b.dataset.status},"PATCH",s.access_token);await loadQueue()}catch(err){alert(err.message)}});list.dataset.bound="1"}}catch(e){list.textContent="Queue unavailable: "+e.message}}
function init(){mountQueue();loadQueue();document.addEventListener("sck:page-changed",e=>{if(e.detail?.page==="admin"){mountQueue();loadQueue()}})}
window.sckLoadProductReviews=loadProductReviews;
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();