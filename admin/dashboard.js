(function(){
var SB_URL="https://otzizwvltiiaaimjnwzd.supabase.co";
var SB_KEY="sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
var REDIRECT="https://arkehelp.com/admin/";
var sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,detectSessionInUrl:true,flowType:"pkce"}});
var $=function(i){return document.getElementById(i)};
var me=null,tickets=[],staff=[],siteBots={},current=null,existingDraft=null,LIMIT=500,view="tickets",sortK="updated_at",sortD=-1,lastFocus=null,tt=null,channel=null,pollTimer=null,refreshTimer=null,painting=false,countKey=null,queueMode=null,fresh={};
function when(v){return hd.formatBrisbane(v)}
function show(id){["loading","login","denied","app"].forEach(function(x){$(x).classList.toggle("hide",x!==id)})}
function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function err(m){var b=$("apperr");b.textContent=m;b.classList.remove("hide")}
function toast(m){var t=$("toast");t.textContent=m;t.classList.remove("hide");clearTimeout(tt);tt=setTimeout(function(){t.classList.add("hide")},3500)}
function canWrite(){return me&&(me.role==="owner"||me.role==="agent")}
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):""}
function badge(status){return el("span",status,"badge b-"+status)}
$("gbtn").addEventListener("click",function(){
 sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:REDIRECT}});
});
$("signout").addEventListener("click",function(){
 stopPoll();clearTimeout(refreshTimer);
 if(channel&&sb.removeChannel)sb.removeChannel(channel);
 sb.auth.signOut().then(function(){location.href=REDIRECT});
});

async function boot(){
 var r=await sb.auth.getSession();
 var s=r.data&&r.data.session;
 if(!s){show("login");return}
 var email=(s.user.email||"").toLowerCase().trim();
 var q=await sb.from("staff_users").select("id,email,role,active").eq("email",email).eq("active",true).maybeSingle();
 if(q.error||!q.data){show("denied");await sb.auth.signOut();setTimeout(function(){location.replace(REDIRECT)},4000);return}
 me={id:s.user.id,email:email,role:q.data.role,staffId:q.data.id};
 $("whotxt").textContent=email+" ("+me.role+")";
 $("hwake").textContent=hd.WAKE_NOTE;
 $("hdestnote").textContent=hd.DESTRUCTIVE_NOTE;
 show("app");
 if(me.role==="owner"){$("nav-staff").classList.remove("hide");loadUsers()}
 if(!canWrite()){$("draftbox").classList.add("hide");$("statusbox").classList.add("hide");$("assignbox").classList.add("hide");$("hform").classList.add("hide")}
 loadOverview();loadCounts();loadStaff();loadSites();loadTickets().then(function(ok){if(ok)openLinkedTicket()});subscribeLive();
}

/* navigation */
function markNav(v){
 document.querySelectorAll("nav button").forEach(function(b){if(b.dataset.view===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 $("side").classList.remove("open");$("menu").setAttribute("aria-expanded","false");
}
function setView(v){
 view=v;
 if(v==="approvals"||v==="with_bot"||v==="stale"){showQueue(v);return}
 queueMode=null;
 if(v==="tickets"||v==="chats")countKey=null;
 markNav(v);
 $("v-queues").classList.add("hide");
 $("v-tickets").classList.toggle("hide",v==="staff");
 $("v-staff").classList.toggle("hide",v!=="staff");
 if(v!=="staff"){$("vtitle").textContent=v==="chats"?"Chats":"Tickets";$("vsub").textContent=v==="chats"?"Live chat conversations.":"All requests from the contact form.";renderRows()}
}
document.querySelectorAll("nav button").forEach(function(b){b.addEventListener("click",function(){setView(b.dataset.view)})});
$("menu").addEventListener("click",function(){var o=$("side").classList.toggle("open");this.setAttribute("aria-expanded",String(o))});

async function loadOverview(){
 var r=await sb.rpc("staff_overview");
 if(r.error){err("Could not load overview.");return}
 var d=r.data||[],sum={total:0,new_count:0,open_count:0,waiting_count:0,resolved_count:0,closed_count:0,health_flagged:0};
 var body=$("ovrows");body.textContent="";
 var sel=$("fsite"),have={};Array.prototype.forEach.call(sel.options,function(o){have[o.value]=1});
 d.forEach(function(x){
  var tr=document.createElement("tr");
  [x.site_name,x.total,x.new_count,x.open_count,x.waiting_count,x.resolved_count,x.closed_count,x.health_flagged].forEach(function(v){tr.appendChild(el("td",String(v)))});
  body.appendChild(tr);
  Object.keys(sum).forEach(function(k){sum[k]+=Number(x[k]||0)});
  if(!have[x.site_code]){var o=el("option",x.site_name);o.value=x.site_code;sel.appendChild(o)}
 });
 var t=$("totals");t.textContent="";
 [["Total","total","","",""],["New","new_count","s-new","","new"],["Open","open_count","s-open","","open"],["Waiting","waiting_count","s-waiting","","waiting"],["Resolved","resolved_count","s-resolved","","resolved"],["Closed","closed_count","s-closed","","closed"],["Health flagged","health_flagged","s-health","",""]].forEach(function(p){
  var d=el(p[4]?"button":"div",null,"stat "+p[2]);if(p[4]){d.type="button";d.setAttribute("aria-label","Filter by status "+p[4]);d.addEventListener("click",function(){countKey=null;queueMode=null;setView("tickets");$("fstatus").value=p[4];loadTickets()})}
  d.appendChild(el("b",String(sum[p[1]])));d.appendChild(el("span",p[0]));t.appendChild(d)});
}

function skeleton(){var b=$("rows");b.textContent="";for(var i=0;i<6;i++){var tr=el("tr",null,"skel");for(var j=0;j<7;j++){var td=el("td");td.appendChild(el("div"));tr.appendChild(td)}b.appendChild(tr)}$("empty").classList.add("hide")}

async function loadCounts(){
 var r=await sb.rpc("staff_dashboard_counts");
 if(r.error)return;
 var t=$("livecounts");t.textContent="";
 hd.countModel(r.data).forEach(function(c){
  var d=el("button",null,"stat");d.type="button";d.id=c.id;
  d.setAttribute("aria-label",c.label);
  if(countKey===c.key||(c.key==="awaiting_approval"&&queueMode==="approvals")||(c.key==="with_bot"&&queueMode==="with_bot")||(c.key==="stale_handoffs"&&queueMode==="stale"))d.setAttribute("aria-pressed","true");
  d.appendChild(el("b",String(c.value)));d.appendChild(el("span",c.label));
  d.addEventListener("click",function(){openCount(c.key)});
  t.appendChild(d);
 });
}
function openCount(key){
 if(key==="with_bot"){showQueue("with_bot");return}
 if(key==="awaiting_approval"){showQueue("approvals");return}
 if(key==="stale_handoffs"){showQueue("stale");return}
 queueMode=null;
 countKey=countKey===key?null:key;
 view="tickets";
 $("fstatus").value=countKey==="new"?"new":"";
 markNav("tickets");
 $("v-queues").classList.add("hide");
 $("v-staff").classList.add("hide");
 $("v-tickets").classList.remove("hide");
 $("vtitle").textContent="Tickets";
 $("vsub").textContent=countKey==="overdue"?"Open tickets older than 24 hours.":(countKey==="assigned"?"Tickets with an assignee.":"All requests from the contact form.");
 renderRows();
 loadCounts();
}
async function showQueue(mode){
 queueMode=mode;view=mode;countKey=null;
 markNav(mode==="with_bot"?"with_bot":mode);
 $("v-tickets").classList.add("hide");
 $("v-staff").classList.add("hide");
 $("v-queues").classList.remove("hide");
 var titles={approvals:["Approvals","Handoffs waiting for an owner."],with_bot:["With a bot","Queued, sent and in progress."],stale:["Stale","Handoffs that have gone quiet."]};
 var pair=titles[mode]||titles.approvals;
 $("qtitle").textContent=pair[0];$("qsub").textContent=pair[1];
 var statuses=mode==="approvals"?["proposed"]:mode==="with_bot"?hd.WITH_BOT.slice():null;
 var r=await sb.rpc("staff_list_handoffs",hd.listHandoffsArgs(statuses));
 var box=$("queue");
 if(r.error){box.textContent="Could not load handoffs.";return}
 var items=hd.handoffItems(r.data||[]);
 if(mode==="stale")items=items.filter(function(h){return h.stale});
 renderHandoffs(box,items);
 loadCounts();
}
async function loadStaff(){
 var r=await sb.rpc("staff_list_assignees");
 staff=r.error?[]:(r.data||[]);
 if(current)paintAssignee(current);else fillAssigneeOptions(null);
}
function fillAssigneeOptions(ticket){
 var sel=$("dassign"),choices=hd.assigneeChoices(staff,ticket);
 var keep=ticket?hd.assigneeValue(ticket):sel.value;
 sel.textContent="";
 var un=el("option","Unassigned");un.value="";sel.appendChild(un);
 choices.forEach(function(u){var o=el("option",u.email||"Assigned");o.value=u.id;sel.appendChild(o)});
 painting=true;sel.value=keep||"";if(sel.value!==(keep||""))sel.value="";painting=false;
}
async function loadSites(){
 var r=await sb.from("sites").select("code,name,owner_bot");
 if(r.error||!r.data)return;
 r.data.forEach(function(s){if(s.code)siteBots[s.code]=s.owner_bot||""});
 if(current&&!handoffDirty())fillBots(hd.ownerBotFor(current,siteBots));
}
function subscribeLive(){
 try{
  var ch=sb.channel("staff-dashboard");
  hd.REALTIME_TABLES.forEach(function(table){
   ch=ch.on("postgres_changes",{event:"*",schema:"public",table:table},function(payload){
    var hit=hd.inboundAlert(table,payload,tickets);
    if(hit){fresh[hit.ticketId]=true;toast("New reply on "+hit.number+".");renderRows()}
    clearTimeout(refreshTimer);refreshTimer=setTimeout(refreshLive,150);
   });
  });
  channel=ch.subscribe(function(status){
   if(!me)return;
   if(status==="SUBSCRIBED")stopPoll();
   else if(hd.channelNeedsPoll(status))startPoll();
  });
 }catch(e){startPoll()}
}
function startPoll(){
 if(pollTimer)return;
 $("livestate").textContent="Checking every 15 seconds";
 pollTimer=setInterval(refreshLive,hd.POLL_MS);
}
function stopPoll(){
 if(pollTimer){clearInterval(pollTimer);pollTimer=null}
 if($("livestate"))$("livestate").textContent="Live";
}
function refreshLive(){
 var openId=current&&current.id;
 loadCounts();
 if(queueMode)showQueue(queueMode);
 loadTickets({silent:true}).then(function(){if(openId&&current&&current.id===openId)return refreshOpen(openId)});
}

async function loadTickets(opts){
 if(!opts||!opts.silent)skeleton();
 var q=sb.from("staff_tickets_v").select("*").order("updated_at",{ascending:false}).limit(LIMIT);
 if($("fsite").value)q=q.eq("site_tag",$("fsite").value);
 if($("ftype").value)q=q.eq("type",$("ftype").value);
 if($("fstatus").value)q=q.eq("status",$("fstatus").value);
 var r=await q;
 if(r.error){$("rows").textContent="";err("Could not load tickets. Please refresh and try again.");return false}
 tickets=r.data||[];
 $("n-chats").textContent=String(tickets.filter(hd.isChat).length);
 $("n-tickets").textContent=String(tickets.filter(function(t){return !hd.isChat(t)}).length);
 renderRows();
 $("limitnote").textContent=tickets.length>=LIMIT?"Showing the latest "+LIMIT+". Use filters to narrow.":"";
 return true;
}
function openLinkedTicket(){
 var id="";
 try{id=new URLSearchParams(location.search).get("ticket")||""}catch(e){id=""}
 id=String(id).trim();
 if(!id)return;
 var found=null;
 for(var i=0;i<tickets.length;i++)if(String(tickets[i].id)===id)found=tickets[i];
 if(found)openTicket(found);
 else err("Ticket not found");
}
function filtered(){
 var now=Date.now();
 var list=hd.filterTickets(tickets,{
  view:view,q:$("fq").value,site:$("fsite").value,type:$("ftype").value,status:$("fstatus").value,
  age:$("fage").value,assignedToMe:$("fme").checked,me:me,now:now
 });
 if(countKey&&countKey!=="new")list=hd.applyCountFilter(list,countKey,now);
 return list.sort(function(a,b){
  var x=a[sortK],y=b[sortK];if(x==null)x="";if(y==null)y="";
  return (x<y?-1:x>y?1:0)*sortD;
 });
}
function renderRows(){
 if(!me)return;
 var list=filtered(),b=$("rows");b.textContent="";
 list.forEach(function(t){
  var tr=document.createElement("tr");tr.className=fresh[t.id]?"row fresh":"row";tr.tabIndex=0;tr.dataset.id=t.id;
  var n=el("td",t.number,"num");tr.appendChild(n);
  var c=el("td",t.site_name);c.dataset.l="Site";
  if(t.site_text&&t.site_text!==t.site_name)c.appendChild(el("div",t.site_text,"note"));
  tr.appendChild(c);
  c=el("td",t.type);c.dataset.l="Type";tr.appendChild(c);
  var st=el("td");st.appendChild(badge(t.status));
  if(t.health_flag)st.appendChild(el("span","\u26A0 Health flag","badge b-health"));
  if(hd.customerReplied(t))st.appendChild(el("span","Customer replied","badge b-replied"));
  tr.appendChild(st);
  tr.appendChild(el("td",t.subject||"(hidden for your role)","sub2"));
  c=el("td",hd.assigneeLabel(t,staff,me));c.dataset.l="Assignee";tr.appendChild(c);
  c=el("td",when(t.updated_at));c.dataset.l="Updated";c.className="note";tr.appendChild(c);
  var go=function(){openTicket(t)};
  tr.addEventListener("click",go);
  tr.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}});
  b.appendChild(tr);
 });
 var any=list.length>0;
 $("empty").classList.toggle("hide",any);
 if(!any){
  var filt=$("fq").value||$("fsite").value||$("ftype").value||$("fstatus").value||$("fage").value||$("fme").checked||countKey;
  $("empty-t").textContent=filt?"No tickets match":(view==="chats"?"No chats yet":"No tickets yet");
  $("empty-s").textContent=filt?"Try clearing the filters or searching for something else.":"New requests will appear here.";
 }
 $("count").textContent=list.length+(list.length===1?" result":" results");
}
["fsite","ftype","fstatus"].forEach(function(i){$(i).addEventListener("change",loadTickets)});
["fage","fme"].forEach(function(i){$(i).addEventListener("change",renderRows)});
$("fq").addEventListener("input",renderRows);
$("fclear").addEventListener("click",function(){countKey=null;$("fq").value="";$("fsite").value="";$("ftype").value="";$("fstatus").value="";$("fage").value="";$("fme").checked=false;loadTickets();loadCounts()});
document.querySelectorAll("th[data-k]").forEach(function(th){th.querySelector("button").addEventListener("click",function(){
 var k=th.dataset.k;if(sortK===k)sortD=-sortD;else{sortK=k;sortD=1}
 document.querySelectorAll("th[data-k]").forEach(function(o){var on=o.dataset.k===sortK;o.setAttribute("aria-sort",on?(sortD>0?"ascending":"descending"):"none");o.querySelector(".ar").textContent=on?(sortD>0?"\u2191":"\u2193"):"\u21C5"});
 renderRows();
})});

/* slide-over */
function closeDetail(){$("detail").classList.add("off");$("scrim").classList.add("hide");current=null;if(lastFocus)lastFocus.focus()}
function paintHead(t){
 $("dtitle").textContent=t.number+": "+t.site_name;
 var bd=$("dbadges");bd.textContent="";bd.appendChild(badge(t.status));bd.appendChild(el("span",t.type,"badge b-closed"));bd.lastChild.style.marginLeft=".3rem";
 if(t.health_flag)bd.appendChild(el("span","\u26A0 Health flag","badge b-health"));
 $("dhealth").classList.toggle("hide",!t.health_flag);
 $("dcre").textContent=when(t.created_at);$("dupd").textContent=when(t.updated_at);
 ["dresl","dres"].forEach(function(i){$(i).classList.toggle("hide",!t.resolved_at)});if(t.resolved_at)$("dres").textContent=when(t.resolved_at);
 ["dclol","dclo"].forEach(function(i){$(i).classList.toggle("hide",!t.closed_at)});if(t.closed_at)$("dclo").textContent=when(t.closed_at);
 $("dstatus").value=t.status;
}
function paintReplyButtons(t){
 var chat=hd.isChat(t);
 $("dmail").classList.toggle("hide",chat||!canWrite());
 $("dchat").classList.toggle("hide",!chat||!canWrite());
}
async function openTicket(t){
 lastFocus=document.activeElement;
 current=t;existingDraft=null;
 if(t&&t.id)delete fresh[t.id];
 paintHead(t);
 var hidden=t.body==null&&t.subject==null;
 $("dreq").textContent=hidden?"(hidden for your role)":([t.requester_name,t.requester_email,t.requester_role?"("+t.requester_role+")":""].filter(Boolean).join(" ")||"-");
 $("dsite").textContent=hidden?"(hidden for your role)":(t.site_text||"-");
 $("dsub").textContent=t.subject||"-";
 $("dbody").textContent=t.body||"(no message to show)";
 $("dflags").textContent=(t.redaction_flags&&t.redaction_flags.length?"Redaction flags: "+t.redaction_flags.join(", ")+". ":"")+(t.page_path?"Page: "+t.page_path:"");
 $("dtext").value="";$("dmsg").textContent="";$("smsg").textContent="";$("amsg").textContent="";
 paintAssignee(t);paintReplyButtons(t);resetHandoffForm(t);loadAssignment(t.id);loadHandoffs(t.id);loadTimeline(t.id);
 $("detail").classList.remove("off");$("scrim").classList.remove("hide");$("detail").focus();
 if(canWrite()){
  var r=await sb.from("reply_drafts").select("id,channel,body,updated_at").eq("ticket_id",t.id).eq("author_id",me.id).maybeSingle();
  if(current!==t)return;
  if(r.data){existingDraft=r.data;$("dtext").value=r.data.body;$("dchan").value=r.data.channel;$("dmsg").textContent="Draft last saved "+when(r.data.updated_at)}
 }
}
$("dclose").addEventListener("click",closeDetail);
$("scrim").addEventListener("click",closeDetail);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&current)closeDetail()});
async function afterStatus(id,msg){
 await loadTickets();
 var nt=tickets.filter(function(x){return x.id===id})[0];
 if(nt&&current&&current.id===id){current=nt;paintHead(nt);paintAssignee(nt)}
 $("smsg").textContent=msg;
}
$("dstatus").addEventListener("change",async function(){
 if(!current||!canWrite())return;
 var want=$("dstatus").value,id=current.id;
 if(want==="closed"&&!confirm("Close this ticket? It will be kept for 24 months from now, then deleted."))return paintHead(current);
 $("dstatus").disabled=true;
 var r=await sb.rpc("staff_set_ticket_status",{p_ticket_id:id,p_status:want});
 $("dstatus").disabled=false;
 if(r.error){$("smsg").textContent="Could not change the status.";paintHead(current);return}
 afterStatus(id,"Status set to "+want+".");
});
$("dreplied").addEventListener("click",async function(){
 if(!current||!canWrite())return;
 var id=current.id;$("dreplied").disabled=true;
 var r=await sb.rpc("staff_mark_replied",{p_ticket_id:id,p_channel:$("dchan").value});
 $("dreplied").disabled=false;
 if(r.error){$("smsg").textContent="Could not mark as replied.";return}
 afterStatus(id,"Marked as replied. Status is now "+(r.data&&r.data.status?r.data.status:"updated")+".");
});
$("dsave").addEventListener("click",async function(){
 if(!current||!canWrite())return;
 var body=$("dtext").value.trim();
 if(!body){$("dmsg").textContent="Write something first.";return}
 $("dsave").disabled=true;
 var r=await sb.rpc("staff_save_reply_draft",{p_ticket_id:current.id,p_body:body,p_channel:$("dchan").value});
 $("dsave").disabled=false;
 if(r.error||!r.data){$("dmsg").textContent="Could not save the draft.";return}
 existingDraft=r.data;$("dtext").value=r.data.body;$("dmsg").textContent="Draft saved "+when(r.data.updated_at)+". Not sent.";
});
$("dcopy").addEventListener("click",async function(){
 var body=$("dtext").value;
 if(!body.trim()){$("dmsg").textContent="Write something first.";return}
 try{await navigator.clipboard.writeText(body);$("dmsg").textContent="Reply copied. Paste it into your own email.";return}catch(x){}
 var ta=$("dtext");ta.focus();ta.select();
 var ok=false;try{ok=document.execCommand("copy")}catch(x){}
 $("dmsg").textContent=ok?"Reply copied. Paste it into your own email.":"Could not copy. Select the text and copy it yourself."
});
$("dmail").addEventListener("click",async function(){
 if(!current||!canWrite())return;
 var check=hd.validateReplyBody($("dtext").value,10000);
 if(!check.ok){$("dmsg").textContent=check.error;return}
 var id=current.id;$("dmail").disabled=true;
 var r=await sb.functions.invoke("staff-send-email-reply",{body:hd.emailReplyArgs(id,check.body)});
 $("dmail").disabled=false;
 if(!current||current.id!==id)return;
 var message=hd.invokeMessage(r);
 $("dmsg").textContent=message||"Email reply sent.";
});
$("dchat").addEventListener("click",async function(){
 if(!current||!canWrite()||!hd.isChat(current))return;
 var check=hd.validateReplyBody($("dtext").value,4000);
 if(!check.ok){$("dmsg").textContent=check.error;return}
 var id=current.id;$("dchat").disabled=true;
 var r=await sb.rpc("staff_send_chat_reply",hd.chatReplyArgs(id,check.body));
 $("dchat").disabled=false;
 if(!current||current.id!==id)return;
 if(r.error){$("dmsg").textContent=(r.error&&r.error.message)||"Could not send the chat reply.";return}
 $("dmsg").textContent="Chat reply sent.";
});
$("ddel").addEventListener("click",async function(){
 if(!current||!existingDraft)return;
 var r=await sb.from("reply_drafts").delete().eq("id",existingDraft.id);
 if(r.error){$("dmsg").textContent="Could not delete the draft.";return}
 existingDraft=null;$("dtext").value="";$("dmsg").textContent="Draft deleted.";
});

function paintAssignee(t){
 fillAssigneeOptions(t);
 $("dassignee").textContent=hd.assigneeLabel(t,staff);
}
function fillBots(ownerBot){
 var sel=$("hbot"),bots=hd.botOptions();sel.textContent="";
 bots.forEach(function(name){var o=el("option",name);o.value=name;sel.appendChild(o)});
 if(ownerBot&&bots.indexOf(ownerBot)>-1)sel.value=ownerBot;
 var warn=hd.ownerBotWarning(ownerBot);
 $("howner").textContent=ownerBot?"Owner bot: "+ownerBot:"Owner bot: none";
 $("hwarn").textContent=warn;
 $("hwarn").classList.toggle("hide",!warn);
}
function resetHandoffForm(t){
 $("hneeds").value="";$("hpriority").checked=false;$("hdestructive").checked=false;
 $("hdestnote").classList.add("hide");$("hmsg").textContent="";
 $("hcount").textContent=hd.charCountLabel(0);
 fillBots(hd.ownerBotFor(t,siteBots));
}
function handoffDirty(){return $("hneeds").value.trim()!==""||$("hpriority").checked||$("hdestructive").checked}
function handoffBadge(status){
 var s=String(status||"").toLowerCase();
 if(s==="proposed")return "b-waiting";
 if(s==="rejected"||s==="cancelled")return "b-closed";
 if(s==="failed")return "b-failed";
 if(s==="queued"||s==="sent"||s==="in_progress"||s==="approved"||s==="done")return "b-open";
 return "b-closed";
}
async function refreshOpen(id){
 var nt=tickets.filter(function(x){return x.id===id})[0];
 if(!nt||!current||current.id!==id)return;
 current=nt;paintHead(nt);paintAssignee(nt);
 var hidden=nt.body==null&&nt.subject==null;
 $("dreq").textContent=hidden?"(hidden for your role)":([nt.requester_name,nt.requester_email,nt.requester_role?"("+nt.requester_role+")":""].filter(Boolean).join(" ")||"-");
 $("dsite").textContent=hidden?"(hidden for your role)":(nt.site_text||"-");
 $("dsub").textContent=nt.subject||"-";
 $("dbody").textContent=nt.body||"(no message to show)";
 $("dflags").textContent=(nt.redaction_flags&&nt.redaction_flags.length?"Redaction flags: "+nt.redaction_flags.join(", ")+". ":"")+(nt.page_path?"Page: "+nt.page_path:"");
 if(!handoffDirty())fillBots(hd.ownerBotFor(nt,siteBots));
 await loadAssignment(id);await loadHandoffs(id);await loadTimeline(id);
}
async function loadAssignment(id){
 var r=await sb.from("ticket_assignments").select("assigned_to,created_at").eq("ticket_id",id).order("created_at",{ascending:false}).limit(1);
 if(!current||current.id!==id||r.error)return;
 var row=(r.data||[])[0];
 if(!row)return;
 current.assigned_to=row.assigned_to||null;
 paintAssignee(current);
}
async function loadHandoffs(id){
 var r=await sb.rpc("staff_list_handoffs",hd.listHandoffsArgs(null));
 if(!current||current.id!==id)return;
 if(r.error){$("handoffs").textContent="Could not load handoffs.";return}
 renderHandoffs($("handoffs"),hd.handoffItems(r.data||[]).filter(function(h){return h.ticketId===id}));
}
function renderHandoffs(box,items){
 box.textContent="";
 if(!items.length){box.appendChild(el("p","No handoffs yet.","note"));return}
 items.forEach(function(h){
  var card=el("article",null,"hand"),top=el("div",null,"handtop");
  card.dataset.id=h.id||"";
  top.appendChild(el("b",h.bot||"Bot"));
  var badges=el("span");
  badges.appendChild(el("span",hd.statusLabel(h.status),"badge "+handoffBadge(h.status)));
  if(h.stale)badges.appendChild(el("span","Stale","badge b-stale"));
  top.appendChild(badges);
  card.appendChild(top);
  if(h.ticketNumber)card.appendChild(el("p",h.ticketNumber,"num"));
  if(h.ask)card.appendChild(el("p",h.ask));
  if(h.priority)card.appendChild(el("p","High priority","note"));
  if(h.ageMinutes!=null)card.appendChild(el("p","Age: "+hd.formatAge(h.ageMinutes),"note"));
  if(h.at)card.appendChild(el("p",when(h.at),"note"));
  var note=el("p",null,"note");note.appendChild(el("b","Bot note: "));note.appendChild(document.createTextNode(h.botNote||"None yet."));
  card.appendChild(note);
  if(h.decidedBy)card.appendChild(el("p","Decided by "+h.decidedBy,"note"));
  if(h.decidedAt)card.appendChild(el("p","Decided "+when(h.decidedAt),"note"));
  if(h.decisionNote){var dn=el("p",null,"note");dn.appendChild(el("b","Decision note: "));dn.appendChild(document.createTextNode(h.decisionNote));card.appendChild(dn)}
  if(h.destructive)card.appendChild(el("p",hd.DESTRUCTIVE_NOTE,"destnote"));
  var errp=el("p","","note");errp.id="herr-"+(h.id||"");errp.setAttribute("role","status");card.appendChild(errp);
  if(me&&hd.canDecideHandoff(me.role)&&hd.isProposed(h.status)){
   var noteBox=document.createElement("textarea");noteBox.id="hnote-"+(h.id||"");noteBox.rows=3;noteBox.placeholder="Required to reject. Optional when approving.";
   card.appendChild(noteBox);
   var acts=el("div",null,"acts");
   var ok=el("button","Approve","btn");ok.type="button";
   var no=el("button","Reject","btn danger");no.type="button";
   ok.addEventListener("click",function(){decideHandoff(h,"approved",ok)});
   no.addEventListener("click",function(){decideHandoff(h,"rejected",no)});
   acts.appendChild(ok);acts.appendChild(no);card.appendChild(acts);
  }
  if(me&&hd.canCancelHandoff(me.role,h.status)){
   var cancel=el("button","Cancel","btn danger");cancel.type="button";
   var cbox=el("div",null,"hide");cbox.id="hcancel-"+(h.id||"");
   var creason=document.createElement("textarea");creason.rows=3;creason.placeholder="Reason for cancelling";
   var cgo=el("button","Confirm cancel","btn danger");cgo.type="button";
   cbox.appendChild(creason);cbox.appendChild(cgo);
   cancel.addEventListener("click",function(){cbox.classList.remove("hide")});
   cgo.addEventListener("click",function(){cancelHandoff(h,creason.value,cgo,errp)});
   card.appendChild(cancel);card.appendChild(cbox);
  }
  if(me&&hd.canRequeueHandoff(me.role,h.status)){
   var rq=el("button","Re-queue","btn sec");rq.type="button";
   var rbox=el("div",null,"hide");rbox.id="hrequeue-"+(h.id||"");
   var rask=document.createElement("textarea");rask.rows=3;rask.value=hd.requeuePrefill(h);
   var rgo=el("button","Queue again","btn");rgo.type="button";
   rbox.appendChild(rask);rbox.appendChild(rgo);
   rq.addEventListener("click",function(){rask.value=hd.requeuePrefill(h);rbox.classList.remove("hide")});
   rgo.addEventListener("click",function(){requeueHandoff(h,rask.value,rgo,errp)});
   card.appendChild(rq);card.appendChild(rbox);
  }
  box.appendChild(card);
 });
}
async function refreshHandoffSurfaces(){
 loadCounts();
 if(queueMode)await showQueue(queueMode);
 if(current)await loadHandoffs(current.id);
}
async function decideHandoff(h,decision,btn){
 if(!me||!hd.canDecideHandoff(me.role)||!hd.isProposed(h.status))return;
 var noteEl=document.getElementById("hnote-"+(h.id||""));
 var raw=noteEl?noteEl.value:"";
 var note=null;
 if(decision==="rejected"){
  var check=hd.validateReason(raw);
  var errEl=document.getElementById("herr-"+(h.id||""));
  if(!check.ok){if(errEl)errEl.textContent=check.error;return}
  note=check.reason;
 }else{
  note=String(raw||"").trim()||null;
  if(note&&note.length>hd.HANDOFF_MAX){var longEl=document.getElementById("herr-"+(h.id||""));if(longEl)longEl.textContent="Note must be 4000 characters or fewer.";return}
  if(h.destructive&&!confirm(hd.DESTRUCTIVE_CONFIRM))return;
 }
 btn.disabled=true;
 var r=await sb.rpc("staff_decide_handoff",hd.decideHandoffArgs(h.id,decision,note));
 btn.disabled=false;
 if(r.error){toast((r.error&&r.error.message)||"Could not update the handoff.");return}
 toast(decision==="approved"?"Handoff approved.":"Handoff rejected.");
 await refreshHandoffSurfaces();
}
async function cancelHandoff(h,reason,btn,errp){
 if(!me||!hd.canCancelHandoff(me.role,h.status))return;
 var check=hd.validateReason(reason);
 if(!check.ok){if(errp)errp.textContent=check.error;return}
 btn.disabled=true;
 var r=await sb.rpc("staff_cancel_handoff",hd.cancelHandoffArgs(h.id,check.reason));
 btn.disabled=false;
 if(r.error){if(errp)errp.textContent=(r.error&&r.error.message)||"Could not cancel the handoff.";return}
 toast("Handoff cancelled.");
 await refreshHandoffSurfaces();
}
async function requeueHandoff(h,ask,btn,errp){
 if(!me||!hd.canRequeueHandoff(me.role,h.status))return;
 var check=hd.validateHandoff({bot:h.bot,ask:ask});
 if(!check.ok){if(errp)errp.textContent=check.errors[0];return}
 btn.disabled=true;
 var r=await sb.rpc("staff_requeue_handoff",hd.requeueHandoffArgs(h.id,check.ask));
 btn.disabled=false;
 if(r.error){if(errp)errp.textContent=(r.error&&r.error.message)||"Could not queue this again.";return}
 toast("Handoff queued again.");
 await refreshHandoffSurfaces();
}
async function loadTimeline(id){
 var r=await sb.rpc("staff_ticket_timeline",hd.timelineArgs(id));
 if(!current||current.id!==id)return;
 var box=$("timeline");box.textContent="";
 if(r.error){box.appendChild(el("li","Could not load the timeline.","note"));return}
 var items=hd.timelineItems(r.data);
 if(!items.length){box.appendChild(el("li","No timeline entries yet.","note"));return}
 items.forEach(function(item){
  var li=el("li");
  li.appendChild(el("b",hd.statusLabel(item.kind)));
  if(item.at)li.appendChild(el("div",when(item.at),"note"));
  if(item.actor)li.appendChild(el("div",item.actor,"note"));
  if(item.summary)li.appendChild(el("div",item.summary));
  box.appendChild(li);
 });
}
$("dassign").addEventListener("change",async function(){
 if(painting||!current||!canWrite())return;
 var id=current.id,staffId=this.value||null;this.disabled=true;
 var r=await sb.rpc("staff_assign_ticket",hd.assignTicketArgs(id,staffId));
 this.disabled=false;
 if(!current||current.id!==id)return;
 if(r.error){$("amsg").textContent="Could not assign this ticket.";paintAssignee(current);return}
 $("amsg").textContent=staffId?"Assignee updated.":"Ticket is unassigned.";
 await loadTickets({silent:true});
 var nt=tickets.filter(function(x){return x.id===id})[0];
 if(nt&&current&&current.id===id){current=nt;paintHead(nt);paintAssignee(nt)}
});
$("hneeds").addEventListener("input",function(){$("hcount").textContent=hd.charCountLabel($("hneeds").value.trim().length);$("hmsg").textContent=""});
$("hbot").addEventListener("change",function(){$("hmsg").textContent=""});
$("hdestructive").addEventListener("change",function(){$("hdestnote").classList.toggle("hide",!this.checked)});
$("hsend").addEventListener("click",async function(){
 if(!current||!canWrite())return;
 var check=hd.validateHandoff({bot:$("hbot").value,ask:$("hneeds").value});
 if(!check.ok){$("hmsg").textContent=check.errors[0];return}
 var ticketId=current.id;$("hsend").disabled=true;
 var r=await sb.rpc("staff_create_handoff",hd.createHandoffArgs({
  ticketId:ticketId,bot:check.bot,ask:check.ask,
  priority:$("hpriority").checked,destructive:$("hdestructive").checked
 }));
 $("hsend").disabled=false;
 if(!current||current.id!==ticketId)return;
 if(r.error){$("hmsg").textContent="Could not send this to the bot.";return}
 $("hneeds").value="";$("hpriority").checked=false;$("hdestructive").checked=false;$("hdestnote").classList.add("hide");
 $("hcount").textContent=hd.charCountLabel(0);
 $("hmsg").textContent="Handoff queued.";
 await loadHandoffs(ticketId);loadCounts();
});

/* staff */
async function loadUsers(){
 var r=await sb.from("staff_users").select("id,email,role,active,created_at").order("email");
 if(r.error){$("umsg").textContent="Could not load staff.";return}
 var b=$("urows");b.textContent="";
 (r.data||[]).forEach(function(u){
  var tr=document.createElement("tr"),self=u.email===me.email;
  var e=el("td",u.email);if(self)e.appendChild(el("span"," (you)","note"));tr.appendChild(e);
  var rt=el("td");var sel=document.createElement("select");sel.setAttribute("aria-label","Role for "+u.email);sel.style.width="auto";
  [["owner","Owner"],["agent","Agent"],["viewer","Viewer"]].forEach(function(x){var o=el("option",x[1]);o.value=x[0];if(x[0]===u.role)o.selected=true;sel.appendChild(o)});
  sel.disabled=self;
  sel.addEventListener("change",async function(){
   var e=await sb.from("staff_users").update({role:sel.value,updated_at:new Date().toISOString()}).eq("id",u.id);
   $("umsg").textContent=e.error?"Could not change role.":"Role updated.";if(e.error)loadUsers();
  });
  rt.appendChild(sel);tr.appendChild(rt);
  var at=el("td");var lab=el("label",null,"sw");lab.style.margin="0";var cb=document.createElement("input");cb.type="checkbox";cb.checked=u.active;cb.disabled=self;
  var tx=el("span",u.active?"Active":"Disabled");
  cb.addEventListener("change",async function(){
   var e=await sb.from("staff_users").update({active:cb.checked,updated_at:new Date().toISOString()}).eq("id",u.id);
   $("umsg").textContent=e.error?"Could not update.":"Updated.";if(e.error)loadUsers();else tx.textContent=cb.checked?"Active":"Disabled";
  });
  lab.appendChild(cb);lab.appendChild(tx);at.appendChild(lab);tr.appendChild(at);
  tr.appendChild(el("td",when(u.created_at),"note"));
  var rm=el("td");
  if(!self){
   var bt=el("button","Remove","btn danger");bt.type="button";
   bt.addEventListener("click",async function(){
    if(!confirm("Remove "+u.email+" from staff?"))return;
    var e=await sb.from("staff_users").delete().eq("id",u.id);
    $("umsg").textContent=e.error?"Could not remove.":"Removed.";loadUsers();
   });
   rm.appendChild(bt);
  }
  tr.appendChild(rm);b.appendChild(tr);
 });
}
$("uadd").addEventListener("click",async function(){
 var email=$("uemail").value.toLowerCase().trim();
 if(!/^[^@\s]+@[^@\s]+$/.test(email)){$("umsg").textContent="Enter a valid email.";return}
 var r=await sb.from("staff_users").insert({email:email,role:$("urole").value,active:true});
 if(r.error){$("umsg").textContent=r.error.code==="23505"?"That email is already a staff member.":"Could not add staff.";return}
 $("uemail").value="";$("umsg").textContent="Added.";loadUsers();
});

sb.auth.onAuthStateChange(function(ev){if(ev==="SIGNED_OUT"&&me){me=null}});
boot().catch(function(){show("login")});
})();
