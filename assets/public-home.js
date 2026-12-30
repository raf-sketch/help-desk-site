
// Placeholder: replace with https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1 at go-live, after Raf approves.
var API_BASE_URL="https://otzizwvltiiaaimjnwzd.supabase.co/functions/v1";
(function(){
var names={"aliquot":"Aliquot","precisely":"Precisely Skin","bloodwork":"Bloodwork Studio"};
var site=document.getElementById("site");
var p=new URLSearchParams(location.search).get("site");
if(p){p=p.toLowerCase();if(names[p])site.value=names[p];}
var form=document.getElementById("cform"),err=document.getElementById("err"),btn=document.getElementById("send");
var MSGS={validation:"Please check the form fields and try again.",turnstile:"The spam check failed. Please try again.",rate_limited:"Too many requests. Please try again later.",server:"Something went wrong on our side. Please try again shortly.",phi_blocked:"This request looks like it includes health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information, then send it again.",attachments_disabled:"File attachments are disabled for this healthcare platform. Please send the request without files."};
var msg=document.getElementById("msg"),cnt=document.getElementById("msg-count");
var healthApi=window.ArkeHealthcare;
var attachWrap=document.getElementById("attach-wrap"),healthNote=document.getElementById("health-attach-note"),phiWarn=document.getElementById("phi-warn");
function healthcareSelected(){return !!(healthApi&&healthApi.isHealthcareSite(site.value));}
function syncPhiWarning(){
 var show=healthcareSelected()&&healthApi&&healthApi.containsPhiTerms(msg.value);
 phiWarn.textContent=show?(healthApi.PHI_WARNING||""):"";
 phiWarn.hidden=!show;
}
function syncHealthcare(){
 var on=healthcareSelected();
 if(healthNote){healthNote.textContent=on?(healthApi.HEALTHCARE_ATTACH_NOTE||""):"";healthNote.hidden=!on;}
 if(attachWrap)attachWrap.hidden=on;
 if(fileInput){fileInput.disabled=on;if(on){files=[];fileInput.value="";showFileErr("");renderFiles();}}
 syncPhiWarning();
}
msg.addEventListener("input",function(){cnt.textContent=msg.value.length+" / 2000";syncPhiWarning();});
site.addEventListener("input",syncHealthcare);
site.addEventListener("change",syncHealthcare);
var ROLES=["Business owner","Website manager","Agency","Other"];
var TYPES=["Website down","Change request","Billing","Other"];
var rules=[["site","e-site",function(v){v=v.trim();return v.length>=2&&v.length<=100;}],["role","e-role",function(v){return ROLES.indexOf(v)>=0;}],["type","e-type",function(v){return TYPES.indexOf(v)>=0;}],["msg","e-msg",function(v){return v.trim().length>=10;}],["email","e-email",function(v){return /^\S+@\S+\.\S+$/.test(v.trim());}]];
function check(r,quiet){var f=document.getElementById(r[0]),e=document.getElementById(r[1]),good=r[2](f.value);
 if(!quiet||good){e.hidden=good;f.classList.toggle("invalid",!good);f.setAttribute("aria-invalid",String(!good));}return good;}
rules.forEach(function(r){var f=document.getElementById(r[0]);f.addEventListener("blur",function(){check(r,false);});f.addEventListener("input",function(){check(r,true);});f.addEventListener("change",function(){check(r,true);});});
var files=[],fileInput=document.getElementById("attachments"),drop=document.getElementById("dropzone"),fileErr=document.getElementById("e-attachments"),fileList=document.getElementById("attach-list");
var attachApi=window.ArkeAttachments;
function showFileErr(m){fileErr.textContent=m||"";fileErr.hidden=!m;fileInput.classList.toggle("invalid",!!m);fileInput.setAttribute("aria-invalid",String(!!m));}
function renderFiles(){
 fileList.textContent="";
 files.forEach(function(file,idx){
  var li=document.createElement("li");li.className="attach-item";
  var thumb=document.createElement("span");thumb.className="attach-thumb";thumb.setAttribute("aria-hidden","true");
  if(attachApi&&attachApi.isImageMime(file.type)){
   var img=document.createElement("img");img.className="attach-thumb";img.alt="";
   var reader=new FileReader();
   reader.onload=function(){if(typeof reader.result==="string"&&reader.result.indexOf("data:")===0)img.src=reader.result;};
   reader.readAsDataURL(file);li.appendChild(img);
  }else{thumb.textContent=attachApi&&attachApi.typeBadge(file.type)?attachApi.typeBadge(file.type):"FILE";li.appendChild(thumb);}
  var meta=document.createElement("div");meta.className="attach-meta";
  var nm=document.createElement("span");nm.className="attach-name";nm.textContent=attachApi?attachApi.displayFileName(file.name):String(file.name||"");
  var sz=document.createElement("span");sz.className="attach-size";sz.textContent=attachApi?attachApi.formatFileSize(file.size):String(file.size||0);
  meta.appendChild(nm);meta.appendChild(sz);li.appendChild(meta);
  var rm=document.createElement("button");rm.type="button";rm.className="attach-remove";rm.textContent="Remove";rm.setAttribute("aria-label","Remove "+(file.name||"file"));
  rm.addEventListener("click",function(){files.splice(idx,1);showFileErr("");renderFiles();fileInput.focus();});
  li.appendChild(rm);fileList.appendChild(li);
 });
 fileList.hidden=!files.length;
}
function addFiles(list){
 if(healthcareSelected()){showFileErr("");return;}
 if(!attachApi){showFileErr("Attachments are unavailable. Please try again.");return;}
 var incoming=Array.prototype.slice.call(list||[]);
 var checkFiles=attachApi.validatePublicFiles(incoming,files);
 files=checkFiles.files;showFileErr(checkFiles.ok?"":checkFiles.error);renderFiles();
}
fileInput.addEventListener("change",function(){addFiles(fileInput.files);fileInput.value="";});
["dragenter","dragover"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("over");});});
["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("over");});});
drop.addEventListener("drop",function(e){addFiles(e.dataTransfer&&e.dataTransfer.files);});
syncHealthcare();
form.addEventListener("submit",function(e){
 e.preventDefault();err.hidden=true;
 var first=null;rules.forEach(function(r){if(!check(r,false)&&!first)first=document.getElementById(r[0]);});
 if(!healthcareSelected()&&files.length&&attachApi){var ready=attachApi.validatePublicFiles([],files);if(!ready.ok){showFileErr(ready.error);if(!first)first=fileInput;}}
 if(first){first.focus();return;}
 if(!form.checkValidity()){form.reportValidity();return;}
 var tok=form.querySelector('[name="cf-turnstile-response"]');
 var payload={site:site.value.trim(),role:document.getElementById("role").value,type:document.getElementById("type").value,
  message:document.getElementById("msg").value.trim(),email:document.getElementById("email").value.trim(),name:document.getElementById("name").value.trim(),
  phone:document.getElementById("phone").value.trim(),website:document.getElementById("website").value,
  page_path:location.pathname,turnstile_token:tok?tok.value:""};
 btn.disabled=true;btn.textContent="Sending...";
 var req;
 if(!healthcareSelected()&&files.length){
  var fd=new FormData();
  Object.keys(payload).forEach(function(k){fd.append(k,payload[k]);});
  files.forEach(function(file){fd.append("attachments",file);});
  req=fetch(API_BASE_URL+"/submit-ticket",{method:"POST",body:fd});
 }else req=fetch(API_BASE_URL+"/submit-ticket",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
 req.then(function(r){return r.json().then(function(j){return{s:r.status,j:j};});})
 .then(function(o){
  if(o.s===200&&o.j.number){
   document.getElementById("tnum").textContent=o.j.number;
   document.getElementById("hw").hidden=!o.j.health_warning;
   form.hidden=true;var ok=document.getElementById("success");ok.hidden=false;ok.scrollIntoView({behavior:"smooth"});ok.focus();
  }else{
   var attachMsg=o.j&&o.j.fields&&o.j.fields.attachments;
   var mapped=healthApi?healthApi.submitTicketErrorMessage(o.s,o.j):"";
   if(attachMsg)showFileErr(attachApi?attachApi.attachmentErrorMessage(attachMsg):"Please check your attached files and try again.");
   err.textContent=mapped||MSGS[o.j&&o.j.error]||MSGS.server;err.hidden=false;if(window.turnstile)turnstile.reset("#ts-form");
  }
 })
 .catch(function(){err.textContent=MSGS.server;err.hidden=false;})
 .then(function(){btn.disabled=false;btn.textContent="Send request";});
});
})();

// ---- Live chat (white-label, our Supabase only) ----
(function(){
var SITEKEY="0x4AAAAAAFZpcIJ9aiQbkdvD",POLL_MS=6000,KEY="arke_chat_v1";
var $=function(i){return document.getElementById(i);};
var tsIds={};function renderTs(id,el){if(window.turnstile){if(tsIds[id]===undefined)tsIds[id]=turnstile.render(el,{sitekey:SITEKEY});return true;}return false;}
function initTs(){var a=renderTs("form","#ts-form");var h=document.getElementById("ts-health")?renderTs("health","#ts-health"):true;var b=document.querySelector("#chat")&&!$("chat").hidden?renderTs("chat","#ts-chat"):true;if(!a||!h)setTimeout(initTs,300);}
initTs();
var ERR={validation:"Please check your details and try again.",turnstile:"The spam check failed. Please try again.",rate_limited:"Too many messages. Please try again later.",closed:"This chat has been closed. Please start a new one.",session:"This chat has expired. Please start a new one.",server:"Something went wrong on our side. Please try again shortly.",too_fast:""};
var st={session:null,after:null,seen:{},timer:null};
function showErr(m){var e=$("chat-err");e.textContent=m||"";e.hidden=!m;}
function post(path,body){return fetch(API_BASE_URL+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(function(r){return r.json().catch(function(){return{};}).then(function(j){return{s:r.status,j:j};});});}
function addMsg(m){if(st.seen[m.id])return;st.seen[m.id]=1;var d=document.createElement("div");d.className="m "+m.from;d.textContent=m.body;$("chat-log").appendChild(d);$("chat-log").scrollTop=1e9;if(!st.after||m.at>st.after)st.after=m.at;}
function save(num){try{sessionStorage.setItem(KEY,JSON.stringify({s:st.session,n:num}));}catch(e){}}
function goLive(num){$("c-num").textContent=num;$("chat-start-form").hidden=true;$("chat-live").hidden=false;save(num);poll();}
function poll(){clearTimeout(st.timer);if(!st.session||$("chat").hidden)return;
 post("/chat-message/poll",{session:st.session,after:st.after}).then(function(o){
  if(o.s===200){(o.j.messages||[]).forEach(addMsg);if(o.j.closed){showErr(ERR.closed);}}
  else if(o.s===401){showErr(ERR.session);st.session=null;try{sessionStorage.removeItem(KEY);}catch(e){}return;}
  st.timer=setTimeout(poll,POLL_MS);}).catch(function(){st.timer=setTimeout(poll,POLL_MS*2);});}
$("chat-btn").addEventListener("click",function(){var c=$("chat");c.hidden=!c.hidden;this.setAttribute("aria-expanded",String(!c.hidden));
 if(!c.hidden){if(!$("chat-live").hidden){poll();}else renderTs("chat","#ts-chat");}});
$("chat-x").addEventListener("click",function(){$("chat").hidden=true;$("chat-btn").setAttribute("aria-expanded","false");clearTimeout(st.timer);$("chat-btn").focus();});
var names={"aliquot":"Aliquot","precisely":"Precisely Skin","bloodwork":"Bloodwork Studio"};
var p=new URLSearchParams(location.search).get("site");if(p){p=p.toLowerCase();if(names[p])$("c-site").value=names[p];}
try{var sv=JSON.parse(sessionStorage.getItem(KEY)||"null");if(sv&&sv.s){st.session=sv.s;goLive(sv.n);$("chat").hidden=true;}}catch(e){}
$("chat-start-form").addEventListener("submit",function(e){e.preventDefault();showErr("");
 var site=$("c-site").value.trim(),email=$("c-email").value.trim(),msg=$("c-msg").value.trim();
 if(site.length<2||!email||!msg||!/^\S+@\S+\.\S+$/.test(email)){showErr(ERR.validation);return;}
 var tok=$("chat").querySelector('[name="cf-turnstile-response"]');var b=$("chat-start");b.disabled=true;
 post("/chat-message",{site:site,email:email,name:$("c-name").value.trim(),message:msg,website:$("c-web").value,page_path:location.pathname,turnstile_token:tok?tok.value:""}).then(function(o){
  if(o.s===200&&o.j.session){st.session=o.j.session;goLive(o.j.number);
   if(o.j.health_warning)showErr("Your message may include health details. Please do not share them here.");}
  else if(o.s===200){showErr("");}
  else{showErr(ERR[o.j&&o.j.error]||ERR.server);if(window.turnstile&&tsIds.chat!==undefined)turnstile.reset("#ts-chat");}
 }).catch(function(){showErr(ERR.server);}).then(function(){b.disabled=false;});});
$("chat-send-form").addEventListener("submit",function(e){e.preventDefault();showErr("");var t=$("c-reply").value.trim();if(!t||!st.session)return;
 var b=$("chat-send");b.disabled=true;
 post("/chat-message",{session:st.session,message:t,website:""}).then(function(o){
  if(o.s===200){$("c-reply").value="";addMsg({id:o.j.message_id||("l"+Date.now()),from:"you",body:t,at:""});if(o.j.health_warning)showErr("Your message may include health details. Please do not share them here.");}
  else showErr(ERR[o.j&&o.j.error]||ERR.server);
 }).catch(function(){showErr(ERR.server);}).then(function(){b.disabled=false;});});
})();

// ---- Free website health check request (lead form; live scanner is at /health-check/) ----
(function(){
var form=document.getElementById("hform");
if(!form)return;
var err=document.getElementById("h-err"),btn=document.getElementById("h-send"),ok=document.getElementById("h-success");
var MSGS={validation:"Please check the form fields and try again.",turnstile:"The spam check failed. Please try again.",rate_limited:"Too many requests. Please try again later.",server:"Something went wrong on our side. Please try again shortly.",phi_blocked:"This request looks like it includes health or patient details. Please remove patient names, Medicare numbers, dates of birth and clinical information, then send it again."};
function showErr(m){err.textContent=m||"";err.hidden=!m;}
function siteValue(url){
 var v=url.trim();
 if(v.length<=100)return v;
 try{return new URL(v.indexOf("://")>-1?v:"https://"+v).hostname.slice(0,100);}catch(e){return v.slice(0,100);}
}
form.addEventListener("submit",function(e){
 e.preventDefault();showErr("");
 var url=document.getElementById("h-url").value.trim();
 var name=document.getElementById("h-name").value.trim();
 var email=document.getElementById("h-email").value.trim();
 var type=document.getElementById("h-type").value;
 if(url.length<4||!name||name.length<2||!/^\S+@\S+\.\S+$/.test(email)||!type){showErr(MSGS.validation);return;}
 var tok=form.querySelector('[name="cf-turnstile-response"]');
 var message="Free website health check request.\nWebsite: "+url+"\nBusiness type: "+type+"\nPlease review publicly available signals and follow up. Do not include health or patient details.";
 var payload={site:siteValue(url),role:"other",type:"other",message:message,email:email,name:name,phone:"",website:document.getElementById("h-web").value,page_path:location.pathname,turnstile_token:tok?tok.value:""};
 btn.disabled=true;btn.textContent="Sending...";
 fetch(API_BASE_URL+"/submit-ticket",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)})
 .then(function(r){return r.json().then(function(j){return{s:r.status,j:j};});})
 .then(function(o){
  if(o.s===200&&o.j.number){
   document.getElementById("h-tnum").textContent=o.j.number;
   form.hidden=true;ok.hidden=false;ok.scrollIntoView({behavior:"smooth"});ok.focus();
  }else{
   showErr(MSGS[o.j&&o.j.error]||MSGS.server);
   if(window.turnstile)turnstile.reset("#ts-health");
  }
 })
 .catch(function(){showErr(MSGS.server);})
 .then(function(){btn.disabled=false;btn.textContent="Request Free Health Check";});
});
})();

