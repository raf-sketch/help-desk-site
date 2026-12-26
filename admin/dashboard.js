(function(){
var SB_URL="https://otzizwvltiiaaimjnwzd.supabase.co";
var SB_KEY="sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
var REDIRECT="https://arkehelp.com/admin/";
var sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,detectSessionInUrl:true,flowType:"pkce"}});
var $=function(i){return document.getElementById(i)};
var me=null,tickets=[],staff=[],siteBots={},current=null,existingDraft=null,LIMIT=500,view="mission",sortK="updated_at",sortD=-1,lastFocus=null,tt=null,channel=null,pollTimer=null,refreshTimer=null,painting=false,countKey=null,queueMode=null,fresh={};
var missionModel=null,missionBrain=null,missionFilter="all",missionPoll=null,missionChannel=null,missionLive=false,missionMotionWanted=true,missionSelectedId="",missionSeq=0,missionTimers=[];
var missionView="brain",wallFilter="all",wallQuery="";
var serviceRows=[],allServices=[],currentService=null,serviceTab="tickets",editingService=null,serviceEditorPreviousSlug="",svcFocus=null,workItems=[],editingWork=null,draftChecklist=[],releaseRows=[],editingRelease=null,releaseChecks=[],maintRows=[],editingMaint=null,maintChecks=[];
var serviceHealthRows=[],serviceCheckTemplates=[],siteJourneys=[],siteJourneyState="idle",sitePortalState="idle",sitePortalClients=[],siteDrawerTab="health",siteFlowBusy=false;
var alertRows=[],alertState="idle",clientDirectory=[],clientDirectoryState="idle",editingJourney=null,journeyRuns={},journeyFocus=null;
var siteRestoreView=hd.restoreDrillView([], {unavailable:true});
var ticketOffset=0,ticketTotal=0,workOffset=0,workTotal=0,projectRows=[],editingProject=null,pendingProject=null,failedLoads={};
var adminFilter="", workKpi="", alertKpi="", serviceKpi="", missionKpi="";
function when(v){return hd.formatBrisbane(v)}
function show(id){["loading","login","denied","app"].forEach(function(x){$(x).classList.toggle("hide",x!==id)})}
function el(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function paintAdminBanner(text){
 var banner=$("admin-filter-banner"), label=$("admin-filter-text");
 adminFilter=text||"";
 if(!banner||!label)return;
 banner.classList.toggle("hide", !adminFilter);
 label.textContent=adminFilter;
}
function paintStatButton(host, item, pressed, onClick){
 var card=el("button", null, "stat"+(item.tone?" s-"+item.tone:"")+(item.cls?" "+item.cls:""));
 card.type="button";
 if(item.id)card.id=item.id;
 card.setAttribute("aria-pressed", pressed?"true":"false");
 card.setAttribute("aria-label", item.aria||item.label);
 card.appendChild(el("b", String(item.value)));
 card.appendChild(el("span", item.label));
 card.addEventListener("click", onClick);
 host.appendChild(card);
 return card;
}
function clearAdminFilters(){
 countKey=null; queueMode=null; workKpi=""; alertKpi=""; serviceKpi=""; missionKpi=""; wallFilter="all";
 if($("fstatus"))$("fstatus").value="";
 if($("falertstatus"))$("falertstatus").value="";
 if($("falertunack"))$("falertunack").checked=true;
 if($("wfstatus"))$("wfstatus").value="";
 if($("fsvcstatus"))$("fsvcstatus").value="";
 paintAdminBanner("");
 if($("mc-filter-banner"))$("mc-filter-banner").classList.add("hide");
 document.querySelectorAll("[data-mc-wall]").forEach(function(peer){peer.setAttribute("aria-pressed", peer.getAttribute("data-mc-wall")==="all"?"true":"false")});
 if(view==="tickets"||view==="chats")loadTickets({silent:true});
 if(view==="alerts")loadAlerts();
 if(view==="work")loadWorkItems();
 if(view==="services")paintServices();
 if(view==="mission"){paintWallboard(); if(missionModel)paintMissionKpis(missionModel);}
 loadCounts();
}
function err(m){var b=$("apperr");b.textContent=m;b.classList.remove("hide")}
function toast(m){var t=$("toast");t.textContent=m;t.classList.remove("hide");clearTimeout(tt);tt=setTimeout(function(){t.classList.add("hide")},3500)}
function canWrite(){return me&&(me.role==="owner"||me.role==="agent")}
function canAssign(){return !!(me&&hd.canAssignJobs(me.role))}
function canCatalog(){return !!(me&&hd.canManageCatalog(me.role))}
function isOwner(){return !!(me&&hd.isOwnerRole(me.role))}
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):""}
function badge(status){return el("span",status,"badge b-"+status)}
var googleAutoStarted=false;
function clearLoginError(){var b=$("loginerr");if(!b)return;b.textContent="";b.classList.add("hide")}
function showLoginError(){var b=$("loginerr");if(!b)return;b.textContent=hd.GOOGLE_SIGNIN_ERROR;b.classList.remove("hide")}
function startGoogleOAuth(){
 clearLoginError();
 return sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:REDIRECT}}).then(function(res){
  if(res&&res.error)showLoginError();
  return res;
 },function(){showLoginError()});
}
$("gbtn").addEventListener("click",function(){startGoogleOAuth()});
$("signout").addEventListener("click",function(){
 stopPoll();clearTimeout(refreshTimer);stopMissionPoll();clearMissionTimers();
 if(missionBrain){missionBrain.destroy();missionBrain=null}
 if(channel&&sb.removeChannel)sb.removeChannel(channel);
 if(missionChannel&&sb.removeChannel)sb.removeChannel(missionChannel);
 sb.auth.signOut().then(function(){location.href=REDIRECT});
});

async function boot(){
 var originalSearch=location.search,originalHash=location.hash;
 var plan=hd.googleSignInIntent({search:originalSearch,hash:originalHash,hasSession:false,alreadyStarted:googleAutoStarted});
 if(plan.strip)history.replaceState(null,"",hd.googleSignInHref(location.pathname,originalSearch,originalHash));
 var r=await sb.auth.getSession();
 var s=r.data&&r.data.session;
 if(!s){
  show("login");
  var start=hd.googleSignInIntent({search:originalSearch,hash:originalHash,hasSession:false,alreadyStarted:googleAutoStarted});
  if(start.startOAuth){googleAutoStarted=true;await startGoogleOAuth()}
  return;
 }
 var email=(s.user.email||"").toLowerCase().trim();
 var q=await sb.from("staff_users").select("id,email,role,active").eq("email",email).eq("active",true).maybeSingle();
 if(q.error||!q.data){show("denied");await sb.auth.signOut();setTimeout(function(){location.replace(REDIRECT)},4000);return}
 me={id:s.user.id,email:email,role:q.data.role,staffId:q.data.id};
 $("whotxt").textContent=email+" ("+me.role+")";
 $("hwake").textContent=hd.WAKE_NOTE;
 $("hdestnote").textContent=hd.DESTRUCTIVE_NOTE;
 show("app");
 $("livestate").textContent=hd.liveLabel(me.role);
 applyRoleChrome();
 if(!isOwner())setView("jobs");
 if(isOwner()){loadUsers();loadOps()}
 if(window.Batch2Reports)Batch2Reports.bind();
 if(window.Batch2Checks)Batch2Checks.bind();
 if(window.Batch2Ticketing)Batch2Ticketing.bind();
 if(window.Batch3Incidents)Batch3Incidents.bind();
 if(window.Batch3Visual)Batch3Visual.bind();
 if(window.Batch3Backups)Batch3Backups.bind();
 if(window.Batch3Plans)Batch3Plans.bind();
 if(!canWrite()){
  $("draftbox").classList.add("hide");$("statusbox").classList.add("hide");$("assignbox").classList.add("hide");$("hform").classList.add("hide");
  document.querySelectorAll("[data-write]").forEach(function(node){node.classList.add("hide")});
  ["svcpause","svcslug","svccode","svcname","svctype","svcbot","svcsave","svcnew","svceditopen","svcmaintpkg","svcmaintnotes","svcmaintsave","svclive","svcstaging","svcrepo","svcdns","svcsupabase","svctier","svcinterval","svcdegraded","svcdown","svcnotes","svcactive","svchealthcare","svcattach"].forEach(function(id){
   var node=$(id); if(node)node.disabled=true;
  });
  if($("svcmaintread"))$("svcmaintread").classList.remove("hide");
 }
 loadOverview();loadCounts();loadStaff();loadSites();loadServiceChoices();loadServiceView();loadTickets().then(function(ok){if(ok)openLinkedTicket()});subscribeLive();refreshJobsBadge();
 var startTab=hd.resolveDashboardTab(me.role, mg.viewFromSearch(location.search));
 missionView=mg.missionViewFromSearch(location.search);
 if(startTab&&startTab!=="mission")setView(startTab);
 if(isOwner()){loadMission();subscribeMission()}
}

/* navigation */
function markNav(v){
 document.querySelectorAll("nav button").forEach(function(b){if(b.dataset.view===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 $("side").classList.remove("open");$("menu").setAttribute("aria-expanded","false");
}
function reveal(id){
 ["v-mission","v-services","v-alerts","v-clients","v-tickets","v-queues","v-work","v-releases","v-workload","v-staff","v-projects","v-jobs","v-reports","v-checks","v-sites-tenants","v-incidents","v-visual","v-backups","v-plans"].forEach(function(sec){
  if(!$(sec))return;
  $(sec).classList.toggle("hide",sec!==id);
 });
 if(id!=="v-services")closeSiteDrawer(true);
}
function applyRoleChrome(){
 var owner=isOwner();
 document.querySelectorAll("nav button.owner-only").forEach(function(btn){
  if(btn.id==="nav-staff"){
   btn.classList.toggle("hide", !owner);
   return;
  }
  btn.classList.toggle("hide", !owner);
 });
 document.querySelectorAll('nav button[data-view="alerts"]').forEach(function(btn){
  btn.classList.toggle("hide", !(me && (me.role==="owner" || me.role==="agent")));
 });
 document.querySelectorAll("[data-owner]").forEach(function(node){node.classList.toggle("hide", !owner)});
 if($("jobssub"))$("jobssub").textContent=hd.myJobsSubtitle(me.role);
 if($("jobsperson"))$("jobsperson").disabled=!owner;
 if(!owner){
  if($("assignbox"))$("assignbox").classList.add("hide");
  if($("weditor")&&canWrite())$("weditor").classList.add("hide");
 }
}
function setView(v){
 if(v!=="service"&&v!=="stale"&&!hd.tabAllowed(me&&me.role, v))v=hd.defaultDashboardTab(me&&me.role);
 view=v;
 if(v==="approvals"||v==="with_bot"||v==="stale"){showQueue(v);return}
 queueMode=null;
 if(v==="tickets"||v==="chats")countKey=null;
 markNav(v);
 if(missionBrain)missionBrain.setRunning(v==="mission"&&missionView==="brain"&&missionMotionWanted);
 if(v==="mission"){reveal("v-mission");if(isOwner())loadMission();return}
 if(v==="services"){closeSiteDrawer(true);reveal("v-services");loadServiceView();return}
 if(v==="reports"){reveal("v-reports");if(window.Batch2Reports)Batch2Reports.onShow();return}
 if(v==="checks"){reveal("v-checks");if(window.Batch2Checks)Batch2Checks.onChecksShow();return}
 if(v==="sites_tenants"){reveal("v-sites-tenants");if(window.Batch2Checks)Batch2Checks.onSitesShow();return}
 if(v==="incidents"){reveal("v-incidents");if(window.Batch3Incidents)Batch3Incidents.onShow();return}
 if(v==="visual"){reveal("v-visual");if(window.Batch3Visual)Batch3Visual.onShow();return}
 if(v==="backups"){reveal("v-backups");if(window.Batch3Backups)Batch3Backups.onShow();return}
 if(v==="plans"){reveal("v-plans");if(window.Batch3Plans)Batch3Plans.onShow();return}
 if(v==="alerts"){reveal("v-alerts");loadAlerts();return}
 if(v==="clients"){reveal("v-clients");loadClientDirectory();return}
 if(v==="projects"){reveal("v-projects");loadProjects();return}
 if(v==="work"){reveal("v-work");loadWorkItems();loadProjects();return}
 if(v==="releases"){reveal("v-releases");loadReleases();loadMaintenance();return}
 if(v==="workload"){reveal("v-workload");loadWorkload();return}
 if(v==="jobs"){reveal("v-jobs");loadMyJobs();return}
 if(v==="staff"){reveal("v-staff");return}
 reveal("v-tickets");
 $("vtitle").textContent=v==="chats"?"Chats":"Tickets";
 $("vsub").textContent=v==="chats"?"Live chat conversations.":"All requests from the contact form.";
 renderRows();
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
 [["Total","total","","total"],["New","new_count","s-new","new"],["Open","open_count","s-open","open"],["Waiting","waiting_count","s-waiting","waiting"],["Resolved","resolved_count","s-resolved","resolved"],["Closed","closed_count","s-closed","closed"],["Health flagged","health_flagged","s-health","health"]].forEach(function(p){
  paintStatButton(t, {label:p[0], value:sum[p[1]], cls:p[2], aria:"Filter by "+p[0]}, $("fstatus")&&$("fstatus").value===p[3], function(){
   countKey=null;queueMode=null;setView("tickets");
   if(p[3]==="total"){$("fstatus").value=""; paintAdminBanner("");}
   else if(p[3]==="health"){$("fstatus").value=""; paintAdminBanner("Showing health flagged tickets.");}
   else {$("fstatus").value=p[3]; paintAdminBanner("Showing "+p[0].toLowerCase()+" tickets.");}
   loadTickets();
  });
 });
}

function skeleton(){var b=$("rows");b.textContent="";for(var i=0;i<6;i++){var tr=el("tr",null,"skel");for(var j=0;j<7;j++){var td=el("td");td.appendChild(el("div"));tr.appendChild(td)}b.appendChild(tr)}$("empty").classList.add("hide")}

function markLoad(key, ok){
 if(ok)delete failedLoads[key]; else failedLoads[key]=true;
 var banner=$("stalebanner");
 if(banner)banner.classList.toggle("hide", Object.keys(failedLoads).length===0);
}
function showActionError(node, error, fallback, retry){
 if(!node)return;
 node.textContent="";
 node.appendChild(document.createTextNode(hd.rpcErrorMessage(error)||fallback));
 if(!retry)return;
 node.appendChild(document.createTextNode(" "));
 var btn=el("button","Retry","btn sec");
 btn.type="button";
 btn.addEventListener("click", retry);
 node.appendChild(btn);
}
async function loadCounts(){
 var r=await sb.rpc("staff_dashboard_counts");
 if(r.error){markLoad("counts", false); return}
 markLoad("counts", true);
 var t=$("livecounts");t.textContent="";
 hd.countModel(r.data).forEach(function(c){
  var pressed=countKey===c.key||(c.key==="awaiting_approval"&&queueMode==="approvals")||(c.key==="with_bot"&&queueMode==="with_bot")||(c.key==="stale_handoffs"&&queueMode==="stale");
  paintStatButton(t, {id:c.id, label:c.label, value:c.value, aria:c.label}, pressed, function(){openCount(c.key)});
 });
}
function openCount(key){
 if(key==="with_bot"){if(!isOwner()){setView("jobs");return}showQueue("with_bot");return}
 if(key==="awaiting_approval"){if(!isOwner()){setView("jobs");return}showQueue("approvals");return}
 if(key==="stale_handoffs"){if(!isOwner()){setView("jobs");return}showQueue("stale");return}
 queueMode=null;
 countKey=countKey===key?null:key;
 view="tickets";
 $("fstatus").value=countKey==="new"?"new":"";
 markNav("tickets");
 reveal("v-tickets");
 $("vtitle").textContent="Tickets";
 $("vsub").textContent=countKey==="overdue"?"Open tickets older than 24 hours.":(countKey==="assigned"?"Tickets with an assignee.":"All requests from the contact form.");
 paintAdminBanner(countKey?("Showing "+countKey.replace("_"," ")+" tickets."):"");
 ticketOffset=0;
 loadTickets({silent:true});
 loadCounts();
}
async function showQueue(mode){
 if(!isOwner()){setView(hd.defaultDashboardTab(me&&me.role));return}
 queueMode=mode;view=mode;countKey=null;
 markNav(mode==="with_bot"?"with_bot":mode);
 reveal("v-queues");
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
 fillPeopleSelects();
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
 if($("livestate"))$("livestate").textContent=hd.liveLabel(me&&me.role);
}
function refreshLive(){
 var openId=current&&current.id;
 loadCounts();
 if(queueMode)showQueue(queueMode);
 loadTickets({silent:true}).then(function(){if(openId&&current&&current.id===openId)return refreshOpen(openId)});
 if(view==="jobs")loadMyJobs();
 if(view==="mission"&&!missionLive&&isOwner())loadMission();
 refreshJobsBadge();
}

function ticketSiteId(value){
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value||""))?value:null;
}
function ticketSearchAssign(){
 var onList=view==="tickets"||view==="chats";
 var choice=onList&&$("fassignee")?$("fassignee").value:"";
 if(choice)return hd.assigneeQuery(choice, me);
 if($("fme").checked&&me)return {assignedTo:me.staffId, unassignedOnly:false};
 return {assignedTo:null, unassignedOnly:false};
}
async function loadTickets(opts){
 if(!opts||!opts.silent)skeleton();
 var assignQ=ticketSearchAssign();
 var args=hd.searchTicketsArgs({
  query:$("fq").value,
  status:$("fstatus").value,
  siteId:ticketSiteId($("fsite").value),
  assignedTo:assignQ.assignedTo,
  overdueOnly:countKey==="overdue",
  limit:assignQ.unassignedOnly?100:($("tpagesize")?$("tpagesize").value:50),
  offset:assignQ.unassignedOnly?0:ticketOffset
 });
 var r=await sb.rpc("staff_search_tickets", args);
 if(r.error){$("rows").textContent="";markLoad("tickets", false);err("Could not load tickets. Please refresh and try again.");return false}
 markLoad("tickets", true);
 var rows=r.data||[];
 ticketTotal=rows.length?Number(rows[0].total_count)||rows.length:0;
 tickets=rows;
 if(assignQ.unassignedOnly&&(view==="tickets"||view==="chats")){
  tickets=tickets.filter(function(t){return !t.assigned_to});
  ticketTotal=tickets.length;
 }
 $("n-chats").textContent=String(tickets.filter(hd.isChat).length);
 $("n-tickets").textContent=String(tickets.filter(function(t){return !hd.isChat(t)}).length);
 renderRows();
 fillTicketSelect();
 $("limitnote").textContent="";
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
  if(t.routing_failed===true||t.routing_failed==="true")st.appendChild(el("span","Routing failed","badge b-failed"));
  tr.appendChild(st);
  tr.appendChild(el("td",t.subject||"(hidden for your role)","sub2"));
  tr.appendChild(ticketAssigneeCell(t));
  c=el("td",when(t.updated_at));c.dataset.l="Updated";c.className="note";tr.appendChild(c);
  var go=function(){openTicket(t)};
  tr.addEventListener("click",go);
  tr.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}});
  b.appendChild(tr);
 });
 var any=list.length>0;
 $("empty").classList.toggle("hide",any);
 if(!any){
  var filt=$("fq").value||$("fsite").value||$("ftype").value||$("fstatus").value||$("fage").value||$("fme").checked||($("fassignee")&&$("fassignee").value)||countKey;
  $("empty-t").textContent=filt?"No tickets match":(view==="chats"?"No chats yet":"No tickets yet");
  $("empty-s").textContent=filt?"Try clearing the filters or searching for something else.":"New requests will appear here.";
 }
 var win=hd.pageWindow(ticketTotal, $("tpagesize")?$("tpagesize").value:50, ticketOffset);
 $("count").textContent=win.label;
 if($("tprev"))$("tprev").disabled=!win.hasPrev;
 if($("tnext"))$("tnext").disabled=!win.hasNext;
}
["fsite","ftype","fstatus"].forEach(function(i){$(i).addEventListener("change",function(){ticketOffset=0;loadTickets()})});
$("fage").addEventListener("change",renderRows);
$("fme").addEventListener("change",function(){ticketOffset=0;loadTickets()});
$("fq").addEventListener("input",function(){ticketOffset=0;loadTickets({silent:true})});
$("fclear").addEventListener("click",function(){countKey=null;ticketOffset=0;$("fq").value="";$("fsite").value="";$("ftype").value="";$("fstatus").value="";$("fage").value="";$("fme").checked=false;if($("fassignee"))$("fassignee").value="";loadTickets();loadCounts()});
$("tprev").addEventListener("click",function(){var win=hd.pageWindow(ticketTotal,$("tpagesize").value,ticketOffset); if(!win.hasPrev)return; ticketOffset=Math.max(0,ticketOffset-win.limit); loadTickets({silent:true})});
$("tnext").addEventListener("click",function(){var win=hd.pageWindow(ticketTotal,$("tpagesize").value,ticketOffset); if(!win.hasNext)return; ticketOffset=ticketOffset+win.limit; loadTickets({silent:true})});
$("tpagesize").addEventListener("change",function(){ticketOffset=0;loadTickets()});
document.querySelectorAll("th[data-k]").forEach(function(th){th.querySelector("button").addEventListener("click",function(){
 var k=th.dataset.k;if(sortK===k)sortD=-sortD;else{sortK=k;sortD=1}
 document.querySelectorAll("th[data-k]").forEach(function(o){var on=o.dataset.k===sortK;o.setAttribute("aria-sort",on?(sortD>0?"ascending":"descending"):"none");o.querySelector(".ar").textContent=on?(sortD>0?"\u2191":"\u2193"):"\u21C5"});
 renderRows();
})});

/* slide-over */
function closeDetail(){$("detail").classList.add("off");$("scrim").classList.add("hide");current=null;if(window.Batch2Ticketing)Batch2Ticketing.onTicketClose();if(lastFocus)lastFocus.focus()}
function paintHead(t){
 $("dtitle").textContent=t.number+": "+t.site_name;
 var bd=$("dbadges");bd.textContent="";bd.appendChild(badge(t.status));bd.appendChild(el("span",t.type,"badge b-closed"));bd.lastChild.style.marginLeft=".3rem";
 if(t.health_flag)bd.appendChild(el("span","\u26A0 Health flag","badge b-health"));
 $("dhealth").classList.toggle("hide",!t.health_flag);
 $("dcre").textContent=when(t.created_at);$("dupd").textContent=when(t.updated_at);
 ["dresl","dres"].forEach(function(i){$(i).classList.toggle("hide",!t.resolved_at)});if(t.resolved_at)$("dres").textContent=when(t.resolved_at);
 ["dclol","dclo"].forEach(function(i){$(i).classList.toggle("hide",!t.closed_at)});if(t.closed_at)$("dclo").textContent=when(t.closed_at);
 $("dstatus").value=t.status;
 if($("drouted"))$("drouted").textContent=t.routed_to||"-";
 if($("droutedat"))$("droutedat").textContent=t.routed_at?when(t.routed_at):"-";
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
 paintAssignee(t);paintReplyButtons(t);resetHandoffForm(t);loadAssignment(t.id);loadHandoffs(t.id);loadTimeline(t.id);loadHandoffEvents({ticketId:t.id},$("hevents")); loadTicketAttachments(t.id);loadAttachments({ticketId:t.id},$("tfiles"),$("tmsg"));
 if($("dprioritylabel"))$("dprioritylabel").textContent=t.priority?String(t.priority):"Normal";
 if(window.Batch2Ticketing)Batch2Ticketing.onTicketOpen(t);
 $("detail").classList.remove("off");$("scrim").classList.remove("hide");$("detail").focus();
 if(canWrite()){
  var r=await sb.from("reply_drafts").select("id,channel,body,updated_at").eq("ticket_id",t.id).eq("author_id",me.id).maybeSingle();
  if(current!==t)return;
  if(r.data){existingDraft=r.data;$("dtext").value=r.data.body;$("dchan").value=r.data.channel;$("dmsg").textContent="Draft last saved "+when(r.data.updated_at)}
 }
}
$("dclose").addEventListener("click",closeDetail);
$("scrim").addEventListener("click",function(){
 if($("shotview")&&!$("shotview").classList.contains("off")){closeShotView();return}
 if($("journeyedit")&&!$("journeyedit").classList.contains("off")){closeJourneyEditor();return}
 if($("svcedit")&&!$("svcedit").classList.contains("off")){closeServiceEditor();return}
 if(siteDrawerOpen()){closeSiteDrawer(); paintServices(); return}
 closeDetail();
});
document.addEventListener("keydown",function(e){
 if(e.key!=="Escape")return;
 if($("shotview")&&!$("shotview").classList.contains("off")){closeShotView();return}
 if($("journeyedit")&&!$("journeyedit").classList.contains("off")){closeJourneyEditor();return}
 if($("svcedit")&&!$("svcedit").classList.contains("off")){closeServiceEditor();return}
 if(siteDrawerOpen()){closeSiteDrawer(); paintServices(); return}
 if(current)closeDetail();
});
async function afterStatus(id,msg){
 await loadTickets();
 var nt=tickets.filter(function(x){return x.id===id})[0];
 if(nt&&current&&current.id===id){current=nt;paintHead(nt);paintAssignee(nt)}
 $("smsg").textContent=msg;
}
$("dstatus").addEventListener("change",async function(){
 if(!current||!canWrite())return;
 var want=$("dstatus").value,id=current.id;
 if(hd.needsCloseWarning("ticket", want, current.open_handoffs)&&!confirm(hd.HANDOFF_CLOSE_TICKET))return paintHead(current);
 if(want==="closed"&&!confirm("Close this ticket? It will be kept for 24 months from now, then deleted."))return paintHead(current);
 $("dstatus").disabled=true;
 var r=await sb.rpc("staff_set_ticket_status",{p_ticket_id:id,p_status:want});
 $("dstatus").disabled=false;
 if(r.error){showActionError($("smsg"), r.error, "Could not change the status.");paintHead(current);return}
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
 var replyBody=hd.emailReplyArgs(id,check.body);
 if(window.Batch2Ticketing&&Batch2Ticketing.emailReplyExtras){var extra=Batch2Ticketing.emailReplyExtras();if(extra&&extra.attachment_ids)replyBody.attachment_ids=extra.attachment_ids}
 var r=await sb.functions.invoke("staff-send-email-reply",{body:replyBody});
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
 if(box&&box.id==="handoffs"&&$("dpending"))$("dpending").textContent="";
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
  var targetLabel=hd.handoffTargetLabel(h);
  if(targetLabel)card.appendChild(el("p",targetLabel,"note"));
  if(h.serviceName)card.appendChild(el("p",h.serviceName,"note"));
  if(h.stepOrder&&(h.stepOrder>1||h.parentHandoffId))card.appendChild(el("p","Step "+h.stepOrder,"note"));
  if(h.ask)card.appendChild(el("p",h.ask));
  if(h.priority)card.appendChild(el("p","High priority","note"));
  if(h.ageMinutes!=null)card.appendChild(el("p","Age: "+hd.formatAge(h.ageMinutes),"note"));
  if(h.at)card.appendChild(el("p",when(h.at),"note"));
  if(me&&hd.canSeeInternalNotes(me.role)){
   var note=el("p",null,"note");note.appendChild(el("b","Bot note: "));note.appendChild(document.createTextNode(h.botNote||"None yet."));
   card.appendChild(note);
   if(h.decisionNote){var dn=el("p",null,"note");dn.appendChild(el("b","Decision note: "));dn.appendChild(document.createTextNode(h.decisionNote));card.appendChild(dn)}
   if(h.progressNote){var pn=el("p",null,"note");pn.appendChild(el("b","Progress: "));pn.appendChild(document.createTextNode(h.progressNote));card.appendChild(pn)}
  }
  if(h.decidedBy)card.appendChild(el("p","Decided by "+h.decidedBy,"note"));
  if(h.decidedAt)card.appendChild(el("p","Decided "+when(h.decidedAt),"note"));
  hd.resultLinkItems(h.resultLinks).forEach(function(link){
   var p=el("p");
   var a=document.createElement("a");
   a.href=link.href;a.textContent=link.label;a.target="_blank";a.rel="noopener noreferrer";
   p.appendChild(a);card.appendChild(p);
  });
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
  if(hd.isProposed(h.status))card.classList.add("is-proposed");
  var narrow=window.matchMedia&&window.matchMedia("(max-width: 640px)").matches;
  if(narrow&&box&&box.id==="handoffs"&&hd.isProposed(h.status)&&$("dpending"))$("dpending").appendChild(card);
  else box.appendChild(card);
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
 if(r.error){toast(hd.rpcErrorMessage(r.error)||(r.error&&r.error.message)||"Could not update the handoff.");return}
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
 if(r.error){showActionError(errp, r.error, (r.error&&r.error.message)||"Could not cancel the handoff.");return}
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
 if(r.error){showActionError(errp, r.error, (r.error&&r.error.message)||"Could not queue this again.");return}
 toast("Handoff queued again.");
 await refreshHandoffSurfaces();
}
async function loadTimeline(id){
 var r=await sb.rpc("staff_ticket_timeline",hd.timelineArgs(id));
 var messages=[];
 if(canWrite()){
  var msg=await sb.from("messages").select("id,ticket_id,direction,channel,body,created_at,is_internal").eq("ticket_id",id).order("created_at",{ascending:true});
  if(!msg.error)messages=msg.data||[];
 }
 if(!current||current.id!==id)return;
 var box=$("timeline");box.textContent="";
 if(r.error){box.appendChild(el("li","Could not load the timeline.","note"));return}
 var items=hd.timelineItems(r.data, messages);
 if(!items.length){box.appendChild(el("li","No timeline entries yet.","note"));return}
 items.forEach(function(item){
  var li=el("li");
  li.appendChild(el("b",hd.statusLabel(item.kind)));
  if(item.source)li.appendChild(el("span",item.source,"badge"));
  if(item.at)li.appendChild(el("div",when(item.at),"note"));
  if(item.actor)li.appendChild(el("div",item.actor,"note"));
  if(item.summary)li.appendChild(el("div",item.summary));
  box.appendChild(li);
 });
}
async function loadHandoffEvents(target, box){
 if(!box)return;
 var r=await sb.rpc("staff_list_handoff_events", hd.listHandoffEventsArgs(target));
 box.textContent="";
 if(r.error){box.appendChild(el("li","Could not load handoff events.","note"));return}
 var items=hd.handoffEventItems(r.data, me&&me.role);
 if(!items.length){box.appendChild(el("li","No handoff events yet.","note"));return}
 items.forEach(function(item){
  var li=el("li");
  li.appendChild(el("b", hd.statusLabel(item.eventType||"Update")));
  if(item.bot)li.appendChild(el("div", item.bot, "note"));
  if(item.actorLabel)li.appendChild(el("div", item.actorLabel, "note"));
  if(item.at)li.appendChild(el("div", when(item.at), "note"));
  if(item.note)li.appendChild(el("div", item.note));
  box.appendChild(li);
 });
}
$("dassign").addEventListener("change",async function(){
 if(painting||!current||!canAssign())return;
 var id=current.id,staffId=this.value||null;this.disabled=true;
 var r=await sb.rpc("staff_assign_ticket",hd.assignTicketArgs(id,staffId));
 this.disabled=false;
 if(!current||current.id!==id)return;
 if(r.error){showActionError($("amsg"), r.error, "Could not assign this ticket.");paintAssignee(current);return}
 $("amsg").textContent=staffId?"Assignee updated.":"Ticket is unassigned.";
 await loadTickets({silent:true});
 var nt=tickets.filter(function(x){return x.id===id})[0];
 if(nt&&current&&current.id===id){current=nt;paintHead(nt);paintAssignee(nt)}
 if(view==="jobs")loadMyJobs();
 refreshJobsBadge();
});
$("hneeds").addEventListener("input",function(){$("hcount").textContent=hd.charCountLabel($("hneeds").value.trim().length);$("hmsg").textContent=""});
$("hbot").addEventListener("change",function(){$("hmsg").textContent=""});
$("hdestructive").addEventListener("change",function(){$("hdestnote").classList.toggle("hide",!this.checked)});
async function sendTicketHandoff(payload){
 if(!current||!canWrite()||!payload)return;
 var ticketId=payload.p_ticket_id;
 $("hsend").disabled=true;
 var r=await sb.rpc("staff_create_handoff",payload);
 $("hsend").disabled=false;
 if(!current||current.id!==ticketId)return;
 if(r.error){showActionError($("hmsg"), r.error, "Could not send this to the bot.", function(){sendTicketHandoff(payload)});return}
 $("hneeds").value="";$("hpriority").checked=false;$("hdestructive").checked=false;$("hdestnote").classList.add("hide");
 $("hcount").textContent=hd.charCountLabel(0);
 $("hmsg").textContent="Handoff queued.";
 await loadHandoffs(ticketId);loadCounts();
}
$("hsend").addEventListener("click",function(){
 if(!current||!canWrite())return;
 var check=hd.validateHandoff({bot:$("hbot").value,ask:$("hneeds").value});
 if(!check.ok){$("hmsg").textContent=check.errors[0];return}
 sendTicketHandoff(hd.createHandoffArgs({
  ticketId:current.id,bot:check.bot,ask:check.ask,
  priority:$("hpriority").checked,destructive:$("hdestructive").checked
 }));
});

/* staff */
async function saveStaffMember(staffId, patch, fallback){
 if(!me||me.role!=="owner")return {error:{message:"forbidden"}};
 var r=await sb.rpc("staff_update_staff_member", hd.updateStaffArgs(Object.assign({staffId:staffId}, patch)));
 if(r.error)showActionError($("umsg"), r.error, fallback||"Could not update staff.", function(){loadUsers()});
 return r;
}
async function loadUsers(){
 if(!me||me.role!=="owner")return;
 var r=await sb.rpc("staff_list_staff");
 if(r.error){showActionError($("umsg"), r.error, "Could not load staff.", function(){loadUsers()});return}
 var b=$("urows");b.textContent="";
 (r.data||[]).forEach(function(u){
  var tr=document.createElement("tr"),self=u.email===me.email,active=u.active!==false&&!u.deleted_at;
  var e=el("td",u.email);if(self)e.appendChild(el("span"," (you)","note"));tr.appendChild(e);
  var rt=el("td");var sel=document.createElement("select");sel.setAttribute("aria-label","Role for "+u.email);sel.style.width="auto";
  [["owner","Owner"],["agent","Agent"],["viewer","Viewer"]].forEach(function(x){var o=el("option",x[1]);o.value=x[0];if(x[0]===u.role)o.selected=true;sel.appendChild(o)});
  sel.disabled=self;
  sel.addEventListener("change",async function(){
   var saved=await saveStaffMember(u.id,{role:sel.value},"Could not change role.");
   $("umsg").textContent=saved.error?$("umsg").textContent:"Role updated.";if(saved.error)loadUsers();
  });
  rt.appendChild(sel);tr.appendChild(rt);
  var at=el("td");var lab=el("label",null,"sw");lab.style.margin="0";var cb=document.createElement("input");cb.type="checkbox";cb.checked=active;cb.disabled=self;
  var tx=el("span",active?"Active":"Disabled");
  cb.addEventListener("change",async function(){
   var saved=await saveStaffMember(u.id,{active:cb.checked},"Could not update access.");
   if(saved.error){loadUsers();return}
   tx.textContent=cb.checked?"Active":"Disabled";
   $("umsg").textContent="Updated.";
   loadUsers();
  });
  lab.appendChild(cb);lab.appendChild(tx);at.appendChild(lab);tr.appendChild(at);
  var nt=el("td");var nlab=el("label",null,"sw");nlab.style.margin="0";var notify=document.createElement("input");notify.type="checkbox";notify.checked=u.notify_on_new_ticket===true;
  notify.setAttribute("aria-label","Notify "+u.email+" about new tickets");
  notify.addEventListener("change",async function(){
   var saved=await saveStaffMember(u.id,{notifyOnNewTicket:notify.checked},"Could not update alerts.");
   if(!saved.error)$("umsg").textContent=notify.checked?"New ticket alerts on.":"New ticket alerts off.";
  });
  nt.dataset.l="New ticket alerts";
  nlab.appendChild(notify);nlab.appendChild(el("span","Notify"));nt.appendChild(nlab);tr.appendChild(nt);
  var job=el("td"); job.dataset.l="Job assignment alerts";
  var jlab=el("label",null,"sw"); jlab.style.margin="0";
  var assignNotify=document.createElement("input"); assignNotify.type="checkbox";
  assignNotify.checked=u.notify_on_assignment!==false;
  assignNotify.setAttribute("aria-label","Email "+u.email+" on job assignment");
  assignNotify.addEventListener("change",async function(){
   var saved=await saveStaffMember(u.id,{notifyOnAssignment:assignNotify.checked},"Could not update assignment alerts.");
   if(!saved.error)$("umsg").textContent=assignNotify.checked?"Job assignment alerts on.":"Job assignment alerts off.";
  });
  jlab.appendChild(assignNotify); jlab.appendChild(el("span","Email on job assignment")); job.appendChild(jlab); tr.appendChild(job);
  tr.appendChild(el("td",when(u.created_at),"note"));
  var rm=el("td");
  if(!self){
   var bt=el("button",active?"Disable":"Re-enable",active?"btn danger":"btn sec");bt.type="button";
   bt.setAttribute("aria-label",(active?"Disable ":"Re-enable ")+u.email);
   bt.addEventListener("click",async function(){
    var saved=await saveStaffMember(u.id,{active:!active},active?"Could not disable this staff member.":"Could not re-enable this staff member.");
    if(!saved.error){$("umsg").textContent=active?"Staff member disabled.":"Staff member re-enabled.";loadUsers()}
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

function fillSelect(id, rows, blank, valueOf, labelOf){
 var sel=$(id); if(!sel)return;
 var keep=sel.value;
 sel.textContent="";
 if(blank){var o=el("option", blank); o.value=""; sel.appendChild(o)}
 (rows||[]).forEach(function(row){var o=el("option", labelOf(row)); o.value=valueOf(row); sel.appendChild(o)});
 if(keep)sel.value=keep;
}
function fillServiceSelects(){
 ["wfservice","wservice","rfservice","rservice","mservice","pservice"].forEach(function(id){
  var sel=$(id); if(!sel)return;
  fillSelect(id, allServices, sel.getAttribute("data-blank")||"", function(s){return s.id}, function(s){return (s.name||"Service")+" ("+(s.code||"")+")"});
 });
 [["mbot"],["whbot"]].forEach(function(pair){
  var sel=$(pair[0]); if(!sel||sel.options.length)return;
  hd.botOptions().forEach(function(name){var o=el("option", name); o.value=name; sel.appendChild(o)});
 });
}
function fillPeopleSelects(){
 [["wassign","Unassigned"],["massign","No default assignee"],["powner","No owner"]].forEach(function(pair){
  fillSelect(pair[0], staff, pair[1], function(u){return u.id}, function(u){return u.email||"Staff"});
 });
 fillAssigneeFilter("wfassign");
 fillAssigneeFilter("fassignee");
 fillJobsPerson();
}
function fillTicketSelect(){
 fillSelect("wticket", (tickets||[]).filter(function(t){return !hd.isChat(t)}), "No linked ticket", function(t){return t.id}, function(t){return t.number+(t.subject?" "+t.subject:"")});
 fillSelect("rwork", workItems, "None", function(w){return w.id}, function(w){return w.title||"Work item"});
}
async function loadServiceChoices(){
 var r=await sb.rpc("staff_list_services", hd.listServicesArgs(null, false));
 if(r.error)return;
 allServices=r.data||[];
 fillServiceSelects();
}
function siteFilterOpts(){
 var healthcare=$("fhealthcare")&&$("fhealthcare").checked?true:null;
 return {
  serviceType:$("fsvctype")?$("fsvctype").value:"",
  needsAttention:$("fneed")&&$("fneed").checked,
  status:$("fsvcstatus")?$("fsvcstatus").value:"",
  tier:$("fsvctier")?$("fsvctier").value:"",
  provider:$("fsvcprovider")?$("fsvcprovider").value:"",
  healthcare:healthcare,
  q:$("fsvcq")?$("fsvcq").value:"",
  now:Date.now()
 };
}
function visibleSiteRows(){
 return hd.filterSiteFlows(serviceRows, siteFilterOpts());
}
async function loadSiteJourneys(){
 var r=await sb.rpc("staff_list_customer_journeys", hd.staffListJourneysArgs(null));
 if(r.error){
  siteJourneys=[];
  siteJourneyState=hd.rpcMissing(r.error)?"missing":"error";
  return;
 }
 siteJourneyState="ready";
 siteJourneys=r.data||[];
}
async function loadServiceView(){
 var r=await sb.rpc("staff_list_services", hd.listServicesArgs($("fsvctype").value, $("fneed").checked));
 if(r.error){$("svcgroups").textContent=""; markLoad("services", false); err("Could not load services."); return}
 markLoad("services", true);
 serviceRows=r.data||[];
 await loadSiteJourneys();
 paintServices();
}
function paintAttentionQueue(){
 var box=$("attention-list"), empty=$("attention-empty"), count=$("attention-count");
 var items=hd.attentionQueue(serviceRows, {journeys:siteJourneys}, Date.now());
 if(!box)return;
 box.textContent="";
 if(count)count.textContent=items.length?(String(items.length)+(items.length===1?" item needs attention.":" items need attention.")):"No sites need attention.";
 if(empty)empty.classList.toggle("hide", items.length>0);
 items.forEach(function(item){
  var btn=el("button", null, "attention-card tone-"+item.tone);
  var row=(serviceRows||[]).filter(function(svc){return svc.id===item.serviceId})[0];
  btn.type="button";
  btn.setAttribute("aria-label", item.title+". Open site.");
  btn.appendChild(el("b", item.title));
  btn.appendChild(el("span", item.detail));
  btn.addEventListener("click", function(){if(row)openService(row)});
  box.appendChild(btn);
 });
}
function paintServices(){
 var box=$("svcgroups"); box.textContent="";
 serviceKpi=$("fsvcstatus")?$("fsvcstatus").value:"";
 var visible=visibleSiteRows();
 var groups=hd.groupServices(visible);
 $("n-services").textContent=String(serviceRows.filter(function(row){return hd.serviceNeedsAttention(row)}).length);
 $("svcempty").classList.toggle("hide", groups.length>0);
 paintAttentionQueue();
 paintServiceKpis();
 groups.forEach(function(group){
  var wrap=el("section", null, "group"), grid=el("div", null, "tiles");
  wrap.appendChild(el("h2", group.label));
  group.services.forEach(function(row){grid.appendChild(serviceTile(row))});
  wrap.appendChild(grid); box.appendChild(wrap);
 });
}
function paintServiceKpis(){
 var host=$("service-kpis");
 if(!host)return;
 host.textContent="";
 var rows=serviceRows||[];
 function countHealth(key){return rows.filter(function(row){return String(row.health_status||"")==key && !row.monitoring_paused}).length}
 [
  {id:"svc-all", label:"All services", value:rows.length, key:""},
  {id:"svc-healthy", label:"Healthy services", value:countHealth("healthy"), key:"healthy"},
  {id:"svc-degraded", label:"Degraded services", value:countHealth("degraded"), key:"degraded"},
  {id:"svc-down", label:"Down services", value:countHealth("down"), key:"down"}
 ].forEach(function(item){
  paintStatButton(host, item, serviceKpi===item.key, function(){
   serviceKpi=serviceKpi===item.key?"":item.key;
   if($("fsvcstatus"))$("fsvcstatus").value=serviceKpi;
   paintAdminBanner(serviceKpi?("Showing "+item.label.toLowerCase()+"."):"");
   paintServices();
  });
 });
}
function serviceTile(row){
 var card=el("article", null, "tile");
 var btn=el("button", row.name||row.code||"Service", "tilebtn");
 var score=hd.siteHealthScore(row, {journeys:siteJourneys, latencyMs:row.last_latency_ms}, Date.now());
 btn.type="button";
 btn.addEventListener("click", function(){openService(row)});
 card.appendChild(btn);
 var top=el("div", null, "handtop");
 top.appendChild(el("span", row.code||"", "note"));
 top.appendChild(el("span", hd.statusLabel(row.health_status||"unknown"), "badge "+hd.healthClass(row.health_status)));
 card.appendChild(top);
 card.appendChild(el("span", hd.healthScoreBadgeText(score)+" · "+score.bandLabel, "scorebadge band-"+score.band));
 card.appendChild(el("span", hd.maintenancePackageLabel(row.maintenance_package), "badge "+hd.maintenancePackageClass(row.maintenance_package)));
 card.appendChild(el("span", hd.uptimeCadenceLabel(row), "badge "+hd.uptimeCadenceClass(row)));
 paintAccountBadges(card, row);
 card.appendChild(el("div", "Owner bot: "+(row.owner_bot||"-"), "note"));
 var dl=document.createElement("dl"); dl.className="metrics";
 [["Open tickets", hd.asCount(row.open_tickets)],["Open work items", hd.asCount(row.open_work_items)],["Active bot handoffs", hd.asCount(row.active_handoffs)],["Pending approvals", hd.asCount(row.pending_approvals)],["Overdue maintenance", hd.asCount(row.overdue_maintenance)],["Last release", hd.lastReleaseLabel(row)]].forEach(function(pair){
  dl.appendChild(el("dt", pair[0])); dl.appendChild(el("dd", String(pair[1])));
 });
 card.appendChild(dl);
 var monitors=el("div",null,"tilebadges");
 paintMonitorBadges(monitors, row);
 if(monitors.childNodes.length)card.appendChild(monitors);
 if(canCatalog()){
  var acts=el("div",null,"tileacts");
  var edit=el("button","Edit service","btn sec");
  edit.type="button";
  edit.addEventListener("click",function(){openServiceEditor(row)});
  acts.appendChild(edit);
  card.appendChild(acts);
 }
 return card;
}
function addMeta(dl, label, value, asLink){
 var href=asLink?hd.httpsUrl(value):"";
 dl.appendChild(el("dt", label));
 var dd=el("dd");
 if(href){var a=document.createElement("a"); a.href=href; a.textContent=href; a.target="_blank"; a.rel="noopener noreferrer"; dd.appendChild(a)}
 else dd.textContent=value==null||value===""?"-":String(value);
 dl.appendChild(dd);
}
function siteDrawerOpen(){
 return !!( $("v-service") && !$("v-service").classList.contains("off") );
}
function closeSiteDrawer(silent){
 var drawer=$("v-service");
 if(!drawer)return;
 drawer.classList.add("off");
 if((!$("detail")||$("detail").classList.contains("off"))&&(!$("svcedit")||$("svcedit").classList.contains("off")))$("scrim").classList.add("hide");
 currentService=null;
 if(!silent&&svcFocus&&typeof svcFocus.focus==="function")svcFocus.focus();
 if(!silent)svcFocus=null;
 if(view==="service")view="services";
}
function setSiteDrawerTab(tab){
 var name=tab||"health";
 siteDrawerTab=name;
 ["health","flows","backups","tickets","portal"].forEach(function(key){
  var panel=$("dpanel-"+key);
  var btn=$("dtab-"+key);
  if(panel)panel.classList.toggle("hide", key!==name);
  if(btn)btn.setAttribute("aria-selected", key===name?"true":"false");
 });
}
async function loadDrawerRestore(row){
 var res;
 if(!row)return;
 siteRestoreView=hd.restoreDrillView([], {unavailable:true});
 paintDrawerBackups(row);
 paintRestoreDrillBadge(row);
 try{
  res=await sb.from("backup_restore_drills").select("id,service_id,status,checksum_matched,drilled_at,created_at,verification_mode,isolated_db_restored,pitr_verified,pitr_earliest_recoverable_at").eq("service_id", row.id).order("drilled_at", {ascending:false}).limit(20);
 }catch(e){
  res={data:null, error:{message:"backup_restore_drills unavailable"}};
 }
 if(currentService!==row)return;
 if(!res||res.error){
  siteRestoreView=hd.restoreDrillView([], {unavailable:true});
 }else{
  siteRestoreView=hd.restoreDrillView(res.data||[], {unavailable:false});
 }
 paintDrawerBackups(row);
 paintRestoreDrillBadge(row);
}
async function openService(row){
 currentService=row; serviceTab="tickets"; view="service";
 serviceHealthRows=[]; serviceCheckTemplates=[];
 siteRestoreView=hd.restoreDrillView([], {unavailable:true});
 siteDrawerTab="health";
 markNav("services");
 reveal("v-services");
 svcFocus=document.activeElement;
 paintService(row);
 setSiteDrawerTab("health");
 $("v-service").classList.remove("off");
 $("scrim").classList.remove("hide");
 $("v-service").focus();
 ticketOffset=0;
 await refreshServiceDetail(row);
 if(currentService!==row)return;
 await loadTickets({silent:true});
 loadHealthHistory(row);
 loadServiceCheckTemplates(row);
 loadDrawerJourneys(row);
 loadDrawerPortal(row);
 loadDrawerRestore(row);
 if(currentService!==row)return;
 loadServicePanels();
 loadServiceBilling(row);
}
function paintServiceBilling(row, payload, live){
 var host=$("svcbillingbody");
 var view, status, dl, products, addons;
 if(!host)return;
 host.textContent="";
 if(typeof billing==="undefined"||!billing.entitlementsView){
  host.appendChild(el("p","Billing managed by invoice / Stripe portal not yet enabled","note"));
  return;
 }
 view=billing.entitlementsView(payload, row&&(row.plan_key||row.bundle_key||row.subscription_tier), {live:live===true});
 status=el("p", view.billingStatus, "note");
 status.setAttribute("role","status");
 host.appendChild(status);
 dl=document.createElement("dl"); dl.className="kv";
 addMeta(dl, "Plan", view.planLabel);
 addMeta(dl, "Price", view.priceLabel);
 addMeta(dl, "Bundle", view.bundleLabel);
 addMeta(dl, "Engineering", view.engineeringLabel);
 addMeta(dl, "Rollover cap", view.rolloverCapMinutes? (String(view.rolloverCapMinutes)+" minutes") : (view.rolloverLabel||"No rollover"));
 addMeta(dl, "Invoice", view.invoiceLabel);
 if(view.savingsLabel)addMeta(dl, "Bundle saving", view.savingsLabel);
 host.appendChild(dl);
 products=el("ul", null, "billing-list");
 (view.products||[]).forEach(function(item){
  products.appendChild(el("li", item.label+": "+item.stateLabel));
 });
 host.appendChild(products);
 addons=el("ul", null, "billing-list");
 (view.addons||[]).forEach(function(item){
  addons.appendChild(el("li", item.label+": "+item.stateLabel+" ("+item.priceLabel+")"));
 });
 host.appendChild(addons);
 if(view.enterpriseNote)host.appendChild(el("p", view.enterpriseNote, "note"));
 host.appendChild(el("p", view.readOnlyNote, "note"));
}
async function loadServiceBilling(row){
 var payload=null, live=false, sess, token, res;
 if(!row||typeof billing==="undefined")return;
 sess=await sb.auth.getSession();
 token=sess&&sess.data&&sess.data.session&&sess.data.session.access_token;
 if(token&&row.id){
  try{
   res=await fetch(billing.entitlementsUrl(SB_URL, row.id), {
    method:"GET",
    headers:{ Authorization:"Bearer "+token, apikey: SB_KEY }
   });
   if(res.status===200)payload=await res.json().catch(function(){return null});
  }catch(e){
   payload=null;
  }
 }
 if(currentService!==row)return;
 if(billing.hasEntitlementPayload(payload))live=true;
 else payload=null;
 paintServiceBilling(row, payload, live);
}
async function refreshServiceDetail(row){
 var detail=await sb.rpc("staff_service_detail", hd.serviceDetailArgs(row&&row.id));
 if(currentService!==row||!detail||detail.error||detail.data==null)return;
 var next=detail.data;
 if(Array.isArray(next))next=next[0];
 if(!next||typeof next!=="object")return;
 Object.keys(next).forEach(function(key){row[key]=next[key]});
 paintService(row);
}
function latestLatency(row){
 var latest=hd.latestHealthCheck(serviceHealthRows);
 if(latest&&latest.response_ms!=null&&latest.response_ms!=="")return latest.response_ms;
 if(row&&row.last_latency_ms!=null&&row.last_latency_ms!=="")return row.last_latency_ms;
 return null;
}
function paintScoreHero(row){
 var box=$("svcscore");
 var score;
 if(!box||!row)return;
 box.textContent="";
 score=hd.siteHealthScore(row, {journeys:siteJourneys, latencyMs:latestLatency(row)}, Date.now());
 box.appendChild(el("span", hd.healthScoreBadgeText(score), "scorebadge band-"+score.band));
 box.appendChild(el("span", score.bandLabel, "note"));
 box.appendChild(el("span", score.coverageLabel, "note"));
 if(score.capped)box.appendChild(el("span", "Critical override: score capped at 25. "+score.reasons.join(". "), "badge b-down"));
}
function setFlowMessage(text){
 if($("svcflowmsg"))$("svcflowmsg").textContent=text||"";
}
function paintFlowControls(row){
 var box=$("svcflowacts");
 var paused, pauseBtn, checkBtn, ticketBtn, workBtn, refreshBtn;
 if(!box||!row)return;
 box.textContent="";
 var control=hd.siteMonitoringControl(row, me&&me.role);
 paused=control.paused;
 if(canWrite()){
  pauseBtn=el("button", control.label, "btn sec");
  pauseBtn.type="button";
  pauseBtn.disabled=siteFlowBusy||control.actionable!==true;
  if(control.actionable===true)pauseBtn.addEventListener("click", function(){toggleSiteMonitoring(row)});
  box.appendChild(pauseBtn);
  if(control.note)box.appendChild(el("p", control.note, "note"));
  checkBtn=el("button", "Log manual check", "btn");
  checkBtn.type="button";
  checkBtn.addEventListener("click", function(){runSiteCheck(row)});
  box.appendChild(checkBtn);
 }
 ticketBtn=el("button", "Open tickets", "btn sec");
 ticketBtn.type="button";
 ticketBtn.addEventListener("click", function(){jumpSiteTickets(row)});
 box.appendChild(ticketBtn);
 workBtn=el("button", "Open work items", "btn sec");
 workBtn.type="button";
 workBtn.addEventListener("click", function(){jumpSiteWork(row)});
 box.appendChild(workBtn);
 refreshBtn=el("button", "Refresh details", "btn sec");
 refreshBtn.type="button";
 refreshBtn.disabled=siteFlowBusy;
 refreshBtn.addEventListener("click", function(){refreshSiteDrawer(row)});
 box.appendChild(refreshBtn);
}
function addMini(dl, label, value){
 dl.appendChild(el("dt", label));
 dl.appendChild(el("dd", value==null||value===""?"-":String(value)));
}
function paintDrawerHealth(row){
 var box=$("dpanel-health"), dl, latest;
 if(!box||!row)return;
 box.textContent="";
 box.appendChild(el("h3", "Uptime and latency"));
 box.appendChild(el("span", hd.uptimeCadenceLabel(row), "badge "+hd.uptimeCadenceClass(row)));
 dl=document.createElement("dl"); dl.className="kv-mini";
 latest=hd.latestHealthCheck(serviceHealthRows);
 addMini(dl, "Health", hd.statusLabel(row.health_status||"unknown"));
 addMini(dl, "Last check", hd.formatBrisbane(row.last_health_check_at));
 addMini(dl, "HTTP status", latest&&latest.http_status!=null?latest.http_status:(row.last_http_status==null?"-":row.last_http_status));
 addMini(dl, "Latency", latestLatency(row)==null?"-":String(latestLatency(row))+" ms");
 addMini(dl, "Threshold", hd.formatMsThreshold(row.degraded_ms_threshold)||"-");
 box.appendChild(dl);
 box.appendChild(el("h3", "SSL and DNS"));
 dl=document.createElement("dl"); dl.className="kv-mini";
 addMini(dl, "SSL expiry", hd.expiryPhrase(row.ssl_expires_at, 14));
 addMini(dl, "Domain expiry", hd.expiryPhrase(row.domain_expires_at, 30));
 addMini(dl, "DNS host", row.dns_host);
 addMini(dl, "Provider", hd.siteProviderLabel(hd.siteProvider(row)));
 box.appendChild(dl);
}
function restoreBadgeClass(view){
 return "badge restore-badge "+hd.restoreDrillBadgeClass(view);
}
function paintRestoreDrillBadge(row){
 var badges=$("svcbadges"), pill, pitr;
 if(!badges||!row)return;
 pill=$("restore-drill-pill");
 if(pill&&pill.parentNode)pill.parentNode.removeChild(pill);
 pitr=$("restore-pitr-pill");
 if(pitr&&pitr.parentNode)pitr.parentNode.removeChild(pitr);
 badges.appendChild(document.createTextNode(" "));
 pill=el("span", siteRestoreView.pill, restoreBadgeClass(siteRestoreView));
 pill.id="restore-drill-pill";
 badges.appendChild(pill);
 if(siteRestoreView.pitrActive===true && siteRestoreView.pitrLabel){
  badges.appendChild(document.createTextNode(" "));
  pitr=el("span", "PITR Active", "badge restore-badge b-verified restore-pitr");
  pitr.id="restore-pitr-pill";
  badges.appendChild(pitr);
 }
}
function paintDrawerBackups(row){
 var box=$("dpanel-backups"), dl, badge;
 if(!box||!row)return;
 box.textContent="";
 box.appendChild(el("h3", "Backups"));
 dl=document.createElement("dl"); dl.className="kv-mini";
 addMini(dl, "Last backup", hd.backupAgeLabel(row, Date.now()));
 addMini(dl, "Backup status", hd.backupStatusLabel(row.last_backup_status)||"Not recorded");
 addMini(dl, "Plan tier", hd.subscriptionTierLabel(row.subscription_tier)||"-");
 addMini(dl, "Healthcare", row.is_healthcare===true?"Yes":"No");
 box.appendChild(dl);
 badge=el("p", siteRestoreView.label, restoreBadgeClass(siteRestoreView));
 badge.id="restore-drill";
 badge.setAttribute("role", "status");
 box.appendChild(badge);
 if(siteRestoreView.pitrActive===true && siteRestoreView.pitrLabel){
  badge=el("p", siteRestoreView.pitrLabel, "badge restore-badge b-verified restore-pitr");
  badge.id="restore-pitr";
  badge.setAttribute("role", "status");
  box.appendChild(badge);
 }
 box.appendChild(el("h3", "Security"));
 dl=document.createElement("dl"); dl.className="kv-mini";
 addMini(dl, "Sentry", hd.sentryPillText(row)||"Not linked");
 addMini(dl, "Maintenance", hd.maintenancePackageLabel(row.maintenance_package));
 addMini(dl, "Monitoring", hd.monitoringPaused(row)?"Paused":"Active");
 box.appendChild(dl);
}
function paintDrawerFlows(row){
 var box=$("dpanel-flows"), list, rows, createBtn;
 if(!box||!row)return;
 box.textContent="";
 box.appendChild(el("h3", "Customer journeys"));
 if(canCatalog()){
  createBtn=el("button", "Create journey", "btn");
  createBtn.type="button";
  createBtn.addEventListener("click", function(){openJourneyEditor(null, row)});
  box.appendChild(createBtn);
 }
 if(siteJourneyState==="missing"){
  box.appendChild(el("p", "Customer journeys are not available on this backend yet.", "note"));
 }else if(siteJourneyState==="error"){
  box.appendChild(el("p", "Could not load customer journeys.", "note"));
 }else{
  rows=hd.journeysForService(siteJourneys, row.id);
  if(!rows.length)box.appendChild(el("p", "No customer journeys are configured for this site.", "note"));
  list=el("div", null, "journey-list");
  rows.forEach(function(journey){
   var card=el("article", null, "journey-card");
   var toggle, editBtn, deleteBtn, runBtn, hist, runs;
   card.appendChild(el("b", journey.name||journey.journey_key||"Journey"));
   card.appendChild(el("div", "Last status: "+(journey.last_status||"untested"), "note"));
   card.appendChild(el("div", journey.enabled===false?"Disabled":"Enabled", "note"));
   if(journey.target_url)card.appendChild(el("div", journey.target_url, "note"));
   if(canCatalog()&&journey.id){
    toggle=el("button", journey.enabled===false?"Enable journey":"Pause journey", "btn sec");
    toggle.type="button";
    toggle.addEventListener("click", function(){toggleJourney(journey)});
    card.appendChild(toggle);
    editBtn=el("button", "Edit journey", "btn sec");
    editBtn.type="button";
    editBtn.addEventListener("click", function(){openJourneyEditor(journey, row)});
    card.appendChild(editBtn);
    deleteBtn=el("button", "Delete journey", "btn danger");
    deleteBtn.type="button";
    deleteBtn.addEventListener("click", function(){deleteJourney(journey, row)});
    card.appendChild(deleteBtn);
   }
   if(journey.id){
    runBtn=el("button", "Run now", "btn sec");
    runBtn.type="button";
    runBtn.addEventListener("click", function(){runJourneyNow(journey)});
    card.appendChild(runBtn);
    hist=el("button", "Show run history", "btn sec");
    hist.type="button";
    hist.addEventListener("click", function(){loadJourneyRuns(journey, card)});
    card.appendChild(hist);
    runs=el("div", null, "journey-runs");
    runs.id="journey-runs-"+journey.id;
    card.appendChild(runs);
    if(journeyRuns[journey.id])paintJourneyRuns(runs, journeyRuns[journey.id], journey);
   }
   list.appendChild(card);
  });
  if(rows.length)box.appendChild(list);
 }
 box.appendChild(el("h3", "Scheduled checks"));
 box.appendChild(el("p", "Uptime, SSL, backups and maintenance checks stay on the Active Checks table below.", "note"));
}
function paintDrawerTickets(row){
 var box=$("dpanel-tickets");
 if(!box||!row)return;
 box.textContent="";
 box.appendChild(el("h3", "Open tickets and work items"));
 box.appendChild(el("p", hd.serviceRollup(row), "note"));
 box.appendChild(el("p", "Use the Tickets and Work items tabs below, or jump with the flow controls.", "note"));
}
function paintDrawerPortal(row){
 var box=$("dpanel-portal"), form, email, name, invite, list;
 if(!box||!row)return;
 box.textContent="";
 box.appendChild(el("h3", "Client portal access"));
 box.appendChild(el("p", "Clients sign in at /portal/ with a magic link. Staff sessions stay on /admin/.", "note"));
 if(sitePortalState==="missing"){
  box.appendChild(el("p", "Client portal access RPCs are not available on this backend yet.", "note"));
  return;
 }
 if(sitePortalState==="error"){
  box.appendChild(el("p", "Could not load client portal access.", "note"));
  return;
 }
 list=el("div", null, "portal-list");
 (sitePortalClients||[]).forEach(function(client){
  var card=el("article", null, "portal-card");
  var revoke;
  card.appendChild(el("b", client.email||"Client"));
  card.appendChild(el("div", (client.display_name||client.status||"invited"), "note"));
  if(canCatalog()&&client.id){
   revoke=el("button", "Revoke access", "btn sec");
   revoke.type="button";
   revoke.addEventListener("click", function(){revokePortalAccess(client, row)});
   card.appendChild(revoke);
  }
  list.appendChild(card);
 });
 if((sitePortalClients||[]).length)box.appendChild(list);
 else if(sitePortalState==="ready")box.appendChild(el("p", "No client portal users are listed for this site.", "note"));
 if(!canCatalog())return;
 form=el("div", null, "hform");
 form.appendChild(el("h3", "Invite a client"));
 email=document.createElement("input"); email.id="portalemail"; email.type="email"; email.autocomplete="off";
 name=document.createElement("input"); name.id="portalname"; name.maxLength=120; name.autocomplete="off";
 form.appendChild(el("label", "Client email")).setAttribute("for","portalemail");
 form.appendChild(email);
 form.appendChild(el("label", "Display name")).setAttribute("for","portalname");
 form.appendChild(name);
 invite=el("button", "Create portal invite", "btn");
 invite.type="button";
 invite.addEventListener("click", function(){invitePortalClient(row)});
 form.appendChild(invite);
 box.appendChild(form);
}
function paintDrawerPanels(row){
 paintDrawerHealth(row);
 paintDrawerFlows(row);
 paintDrawerBackups(row);
 paintDrawerTickets(row);
 paintDrawerPortal(row);
 setSiteDrawerTab(siteDrawerTab);
}
function paintService(row){
 $("svctitle").textContent=row.name||"Service";
 $("svcsub").textContent=hd.serviceRollup(row);
 var badges=$("svcbadges"); badges.textContent="";
 badges.appendChild(el("span", hd.statusLabel(row.health_status||"unknown"), "badge "+hd.healthClass(row.health_status)));
 badges.appendChild(document.createTextNode(" "));
 badges.appendChild(el("span", hd.serviceTypeLabel(row.service_type), "badge b-closed"));
 badges.appendChild(document.createTextNode(" "));
 badges.appendChild(el("span", hd.maintenancePackageLabel(row.maintenance_package), "badge "+hd.maintenancePackageClass(row.maintenance_package)));
 paintAccountBadges(badges, row);
 paintMonitorBadges(badges, row);
 paintServiceMaintenance(row);
 paintServiceBilling(row, null, false);
 paintExpiry(badges, "SSL", row.ssl_expires_at);
 paintExpiry(badges, "Domain", row.domain_expires_at);
 paintRestoreDrillBadge(row);
 paintScoreHero(row);
 paintFlowControls(row);
 paintDrawerPanels(row);
 if(window.Batch2Checks)Batch2Checks.onServiceOpen(row);
 var dl=$("svcmeta"); dl.textContent="";
 addMeta(dl, "Code", row.code);
 addMeta(dl, "Owner bot", row.owner_bot);
 addMeta(dl, "Live URL", row.live_url, true);
 addMeta(dl, "Staging URL", row.staging_url, true);
 addMeta(dl, "Repository", row.repo_url, true);
 addMeta(dl, "Supabase ref", row.supabase_project_ref);
 addMeta(dl, "DNS host", row.dns_host);
 addMeta(dl, "SSL expiry", hd.expiryPhrase(row.ssl_expires_at, 14));
 addMeta(dl, "Domain expiry", hd.expiryPhrase(row.domain_expires_at, 30));
 addMeta(dl, "Last health check", hd.formatBrisbane(row.last_health_check_at));
 addMeta(dl, "Notes", row.notes);
 if(row.health_status)$("hvstatus").value=row.health_status;
 document.querySelectorAll("#v-service .tabs button[data-stab]").forEach(function(b){b.setAttribute("aria-selected", b.dataset.stab===serviceTab?"true":"false")});
}
async function saveHealth(){
 if(!currentService||!canWrite())return;
 var check=hd.validateHealth({healthStatus:$("hvstatus").value, httpStatus:$("hvhttp").value, responseMs:$("hvms").value, sslExpiresAt:$("hvssl").value, domainExpiresAt:$("hvdomain").value, notes:$("hvnotes").value});
 if(!check.ok){$("hvmsg").textContent=check.errors[0]; return}
 $("hvsave").disabled=true;
 var r=await sb.rpc("staff_record_service_health", hd.recordHealthArgs(currentService.id, check));
 $("hvsave").disabled=false;
 if(!currentService)return;
 if(r.error){$("hvmsg").textContent="Could not save the health check."; return}
 currentService.health_status=check.healthStatus;
 if(check.sslExpiresAt)currentService.ssl_expires_at=check.sslExpiresAt;
 if(check.domainExpiresAt)currentService.domain_expires_at=check.domainExpiresAt;
 currentService.last_health_check_at=new Date().toISOString();
 paintService(currentService);
 paintServices();
 loadHealthHistory(currentService);
 $("hvmsg").textContent="Health check saved.";
}
async function refreshSiteDrawer(row){
 if(!row)return;
 siteFlowBusy=true;
 setFlowMessage("Refreshing...");
 paintFlowControls(row);
 await refreshServiceDetail(row);
 await loadHealthHistory(row);
 await loadDrawerJourneys(row);
 await loadDrawerPortal(row);
 await loadDrawerRestore(row);
 siteFlowBusy=false;
 if(currentService===row){
  paintService(row);
  setFlowMessage("Details refreshed.");
 }
}
async function runSiteCheck(row){
 if(!row||!canWrite())return;
 setSiteDrawerTab("health");
 if($("healthform"))$("healthform").scrollIntoView({block:"nearest"});
 if($("hvnotes"))$("hvnotes").focus();
 setFlowMessage("Record the health check below, then save.");
}
function jumpSiteTickets(row){
 if(!row)return;
 closeSiteDrawer(true);
 setView("tickets");
 if($("fq"))$("fq").value=row.code||row.name||"";
 if($("fsite")){
  var i, found=false;
  for(i=0;i<$("fsite").options.length;i++){
   if($("fsite").options[i].value===row.code||$("fsite").options[i].textContent===row.name){
    $("fsite").value=$("fsite").options[i].value;
    found=true;
   }
  }
  if(!found)$("fsite").value="";
 }
 ticketOffset=0;
 loadTickets();
}
function jumpSiteWork(row){
 if(!row)return;
 closeSiteDrawer(true);
 setView("work");
 if($("wfservice"))$("wfservice").value=row.id;
 workOffset=0;
 loadWorkItems();
}
async function toggleSiteMonitoring(row){
 var control, paused, ok, r, nextPaused, pkg, plan;
 if(!row||!canWrite()||siteFlowBusy)return;
 control=hd.siteMonitoringControl(row, me&&me.role);
 if(control.actionable!==true){
  setFlowMessage(control.note||"Monitoring cannot be changed from this toggle.");
  paintFlowControls(row);
  return;
 }
 paused=control.paused;
 ok=confirm(paused?hd.resumeMonitoringConfirm(row.name||row.code):hd.pauseMonitoringConfirm(row.name||row.code));
 if(!ok){setFlowMessage("Monitoring was not changed."); return}
 siteFlowBusy=true;
 setFlowMessage(paused?"Resuming monitoring...":"Pausing monitoring...");
 paintFlowControls(row);
 nextPaused=!paused;
 plan=paused?hd.resumeMonitoringPlan(row):{monitoringPaused:true, restorePackage:null};
 if(canCatalog()){
  r=await sb.rpc("staff_upsert_service", hd.upsertServiceArgs({
   id:row.id,
   monitoringPaused:plan.monitoringPaused,
   sentryProjectSlug:row.sentry_project_slug||null,
   previousSentrySlug:row.sentry_project_slug||""
  }));
  if(!r.error&&paused&&plan.restorePackage){
   r=await sb.rpc("staff_update_service_maintenance", {
    p_service_id:row.id,
    p_maintenance_package:plan.restorePackage,
    p_maintenance_notes:row.maintenance_notes||null
   });
  }
 }else{
  pkg=nextPaused?"paused":(row.maintenance_package==="paused"?"full_monitoring":hd.maintenancePackage(row.maintenance_package));
  r=await sb.rpc("staff_update_service_maintenance", {
   p_service_id:row.id,
   p_maintenance_package:pkg,
   p_maintenance_notes:row.maintenance_notes||null
  });
 }
 siteFlowBusy=false;
 if(r.error){
  setFlowMessage(hd.rpcErrorMessage(r.error)||"Could not update monitoring.");
  paintFlowControls(row);
  return;
 }
 row.monitoring_paused=nextPaused;
 if(paused&&plan.restorePackage)row.maintenance_package=plan.restorePackage;
 if(!canCatalog())row.maintenance_package=nextPaused?"paused":(row.maintenance_package==="paused"?"full_monitoring":row.maintenance_package);
 if(currentService&&currentService.id===row.id)paintService(row);
 await loadServiceView();
 setFlowMessage(nextPaused?"Monitoring paused.":"Monitoring resumed.");
}
async function loadDrawerJourneys(row){
 var r;
 if(!row)return;
 r=await sb.rpc("staff_list_customer_journeys", hd.staffListJourneysArgs(row.id));
 if(currentService!==row)return;
 if(r.error){
  siteJourneyState=hd.rpcMissing(r.error)?"missing":"error";
  paintDrawerFlows(row);
  return;
 }
 siteJourneyState="ready";
 siteJourneys=(siteJourneys||[]).filter(function(item){return item.service_id!==row.id}).concat(r.data||[]);
 paintDrawerFlows(row);
 paintAttentionQueue();
 paintScoreHero(row);
}
async function toggleJourney(journey){
 var enable, r;
 if(!journey||!canCatalog()||siteFlowBusy)return;
 enable=journey.enabled===false;
 if(!confirm((enable?"Enable":"Pause")+" journey "+(journey.name||journey.journey_key||"this journey")+"?"))return;
 siteFlowBusy=true;
 setFlowMessage(enable?"Enabling journey...":"Pausing journey...");
 r=await sb.rpc("staff_upsert_customer_journey", hd.staffUpsertJourneyArgs(journey, enable));
 siteFlowBusy=false;
 if(r.error){
  setFlowMessage(hd.rpcMissing(r.error)?"Journey controls are not available on this backend yet.":(hd.rpcErrorMessage(r.error)||"Could not update the journey."));
  return;
 }
 journey.enabled=enable;
 if(currentService)paintDrawerFlows(currentService);
 setFlowMessage(enable?"Journey enabled.":"Journey paused.");
}
async function loadDrawerPortal(row){
 var listed, access;
 if(!row)return;
 sitePortalClients=[];
 listed=await sb.from("client_users").select("id,email,display_name,status");
 if(currentService!==row)return;
 if(listed.error){
  sitePortalState=hd.rpcMissing(listed.error)||String(listed.error.message||listed.error.code||"").toLowerCase().indexOf("client_users")>=0||listed.error.code==="42P01"||listed.error.code==="42501"?"missing":"error";
  if(listed.error.code==="PGRST205"||listed.error.code==="42P01")sitePortalState="missing";
  paintDrawerPortal(row);
  return;
 }
 access=await sb.from("client_service_access").select("client_user_id,service_id,revoked_at").eq("service_id", row.id);
 if(currentService!==row)return;
 if(access.error){
  sitePortalClients=[];
  sitePortalState=hd.rpcMissing(access.error)||access.error.code==="42P01"||access.error.code==="PGRST205"?"missing":"error";
  paintDrawerPortal(row);
  return;
 }
 sitePortalState="ready";
 sitePortalClients=(listed.data||[]).filter(function(client){
  return (access.data||[]).some(function(item){return item.client_user_id===client.id&&!item.revoked_at});
 });
 paintDrawerPortal(row);
}
async function invitePortalClient(row){
 var check, r;
 if(!row||!canCatalog())return;
 check=hd.validateClientInvite({email:$("portalemail")&&$("portalemail").value, displayName:$("portalname")&&$("portalname").value, serviceId:row.id});
 if(!check.ok){setFlowMessage(check.errors[0]); return}
 if(!confirm("Invite "+check.email+" to the client portal for "+(row.name||row.code)+"?"))return;
 siteFlowBusy=true;
 setFlowMessage("Sending portal invite...");
 r=await postStaffFunction(hd.staffInviteClientUrl(SB_URL), hd.staffInviteClientBody(check));
 siteFlowBusy=false;
 if(r.error){
  setFlowMessage(r.missing?"Client portal invite email is not available on this backend yet.":(r.error||"Could not invite that client."));
  return;
 }
 setFlowMessage(hd.inviteEmailResultMessage(r.data));
 loadDrawerPortal(row);
}
async function revokePortalAccess(client, row){
 var r;
 if(!client||!row||!canCatalog())return;
 if(!confirm("Revoke portal access for "+(client.email||"this client")+" on "+(row.name||row.code)+"?"))return;
 siteFlowBusy=true;
 setFlowMessage("Revoking portal access...");
 r=await sb.rpc("staff_set_client_access", hd.staffSetClientAccessArgs(client.id, row.id, true));
 siteFlowBusy=false;
 if(r.error){
  setFlowMessage(hd.rpcMissing(r.error)?"Client portal access RPCs are not available on this backend yet.":(hd.rpcErrorMessage(r.error)||"Could not revoke portal access."));
  return;
 }
 setFlowMessage("Portal access revoked.");
 loadDrawerPortal(row);
}
function paintMonitorBadges(parent, row){
 if(!parent||!row)return;
 if(hd.monitoringPaused(row))parent.appendChild(el("span","Monitoring paused","badge b-paused"));
 var sentry=hd.sentryPillText(row);
 if(sentry)parent.appendChild(el("span",sentry,"pill sentry"));
}
function paintAccountBadges(parent, row){
 var status, tier;
 if(!parent||!row)return;
 status=hd.accountStatusLabel(row.account_status);
 tier=hd.subscriptionTierLabel(row.subscription_tier);
 if(status){
  parent.appendChild(document.createTextNode(" "));
  parent.appendChild(el("span", status, "badge "+hd.accountStatusClass(row.account_status)));
 }
 if(tier){
  parent.appendChild(document.createTextNode(" "));
  parent.appendChild(el("span", tier, "badge "+hd.subscriptionTierClass(row.subscription_tier)));
 }
}
function paintServiceMaintenance(row){
 var pkg, notes, badgeBox, readBox;
 if(!row)return;
 pkg=hd.maintenancePackage(row.maintenance_package);
 notes=row.maintenance_notes==null?"":String(row.maintenance_notes);
 badgeBox=$("svcmaintbadge");
 if(badgeBox){
  badgeBox.textContent="";
  badgeBox.appendChild(el("span", hd.maintenancePackageLabel(pkg), "badge "+hd.maintenancePackageClass(pkg)));
 }
 if(canWrite()){
  if($("svcmaintpkg"))$("svcmaintpkg").value=pkg;
  if($("svcmaintnotes"))$("svcmaintnotes").value=notes;
 }else{
  readBox=$("svcmaintnotesread");
  if($("svcmaintread"))$("svcmaintread").classList.remove("hide");
  if(readBox)readBox.textContent=notes.trim()?notes:"No maintenance notes.";
 }
 paintServiceChecks(row);
}
function paintServiceChecks(row){
 var body=$("svcchecks");
 var checks, i, item, tr, state;
 if(!body||!row)return;
 body.textContent="";
 checks=hd.buildServiceChecks(row, serviceHealthRows, serviceCheckTemplates, Date.now());
 for(i=0;i<checks.length;i++){
  item=checks[i];
  tr=document.createElement("tr");
  tr.appendChild(el("td", item.name));
  tr.appendChild(el("td", item.schedule));
  state=el("td");
  state.appendChild(el("span", item.stateLabel, "pill check-"+item.state));
  tr.appendChild(state);
  tr.appendChild(el("td", item.whenLabel, "note"));
  tr.appendChild(el("td", item.status||"-"));
  body.appendChild(tr);
 }
}
async function loadServiceCheckTemplates(service){
 var r;
 if(!service)return;
 r=await sb.rpc("staff_list_maintenance_templates", {p_service_id:service.id});
 if(currentService!==service)return;
 serviceCheckTemplates=r.error?[]:(r.data||[]);
 paintServiceChecks(service);
}
async function saveServiceMaintenance(){
 var check, r, saved, i, targetId, pkg, notes;
 if(!currentService||!canWrite())return;
 targetId=currentService.id;
 check=hd.updateServiceMaintenanceArgs(targetId, $("svcmaintpkg").value, $("svcmaintnotes").value);
 if(!check.ok){$("svcmaintmsg").textContent=check.errors[0]; return}
 $("svcmaintsave").disabled=true;
 $("svcmaintmsg").textContent="Saving...";
 r=await sb.rpc("staff_update_service_maintenance", {
  p_service_id:check.p_service_id,
  p_maintenance_package:check.p_maintenance_package,
  p_maintenance_notes:check.p_maintenance_notes
 });
 $("svcmaintsave").disabled=false;
 if(r.error){
  if(currentService&&currentService.id===targetId)$("svcmaintmsg").textContent=hd.rpcErrorMessage(r.error)||"Could not save maintenance.";
  return;
 }
 saved=r.data;
 if(Array.isArray(saved))saved=saved[0];
 pkg=(saved&&saved.maintenance_package)||check.p_maintenance_package;
 notes=saved&&Object.prototype.hasOwnProperty.call(saved,"maintenance_notes")?saved.maintenance_notes:check.p_maintenance_notes;
 for(i=0;i<serviceRows.length;i++){
  if(serviceRows[i].id===targetId){
   serviceRows[i].maintenance_package=pkg;
   serviceRows[i].maintenance_notes=notes;
  }
 }
 for(i=0;i<(allServices||[]).length;i++){
  if(allServices[i].id===targetId){
   allServices[i].maintenance_package=pkg;
   allServices[i].maintenance_notes=notes;
  }
 }
 if(currentService&&currentService.id===targetId){
  currentService.maintenance_package=pkg;
  currentService.maintenance_notes=notes;
  paintService(currentService);
  paintServices();
  $("svcmaintmsg").textContent="Maintenance saved.";
 }
}
function clearServiceFormError(){
 var banner=$("svcformerr");
 if(!banner)return;
 banner.textContent="";
 banner.classList.add("hide");
}
function showServiceFormError(message){
 var banner=$("svcformerr");
 if(!banner)return;
 banner.textContent=message||"Could not save this service.";
 banner.classList.remove("hide");
}
function fillServiceBot(){
 var sel=$("svcbot"); if(!sel||sel.options.length)return;
 var blank=el("option","Choose a bot"); blank.value=""; sel.appendChild(blank);
 hd.botOptions().forEach(function(name){var o=el("option", name); o.value=name; sel.appendChild(o)});
}
function ensureSelectValue(id, value){
 var sel=$(id); if(!sel)return;
 var i, found=false, wanted=value==null?"":String(value);
 if(!wanted){sel.value="";return}
 for(i=0;i<sel.options.length;i++)if(sel.options[i].value===wanted)found=true;
 if(!found){var o=el("option", wanted); o.value=wanted; sel.appendChild(o)}
 sel.value=wanted;
}
function closeServiceEditor(){
 if(!$("svcedit"))return;
 $("svcedit").classList.add("off");
 if((!$("detail")||$("detail").classList.contains("off"))&&!siteDrawerOpen())$("scrim").classList.add("hide");
 if(svcFocus&&typeof svcFocus.focus==="function")svcFocus.focus();
 svcFocus=null;
}
function openServiceEditor(row){
 if(!canCatalog())return;
 fillServiceBot();
 editingService=row||null;
 serviceEditorPreviousSlug=row&&row.sentry_project_slug?String(row.sentry_project_slug):"";
 $("svcedittitle").textContent=row?"Edit service":"New service";
 var badges=$("svceditbadges"); badges.textContent="";
 if(row)paintMonitorBadges(badges, row);
 $("svccode").value=row?(row.code||""):"";
 $("svcname").value=row?(row.name||""):"";
 ensureSelectValue("svctype", row?(row.service_type||""):"");
 ensureSelectValue("svcbot", row?(row.owner_bot||""):"");
 $("svcpause").checked=!!(row&&row.monitoring_paused===true);
 $("svcslug").value=row&&row.sentry_project_slug!=null?String(row.sentry_project_slug):"";
 if($("svclive"))$("svclive").value=row&&row.live_url?String(row.live_url):"";
 if($("svcstaging"))$("svcstaging").value=row&&row.staging_url?String(row.staging_url):"";
 if($("svcrepo"))$("svcrepo").value=row&&row.repo_url?String(row.repo_url):"";
 if($("svcdns"))$("svcdns").value=row&&row.dns_host?String(row.dns_host):"";
 if($("svcsupabase"))$("svcsupabase").value=row&&row.supabase_project_ref?String(row.supabase_project_ref):"";
 if($("svcnotes"))$("svcnotes").value=row&&row.notes!=null?String(row.notes):"";
 ensureSelectValue("svctier", row?(row.subscription_tier||""):"");
 if($("svcinterval"))$("svcinterval").value=String(row&&Number(row.uptime_interval_seconds)===60?60:300);
 if($("svcdegraded"))$("svcdegraded").value=row&&row.degraded_ms_threshold!=null?String(row.degraded_ms_threshold):"";
 if($("svcdown"))$("svcdown").value=row&&row.down_ms_threshold!=null?String(row.down_ms_threshold):"";
 if($("svcactive"))$("svcactive").checked=!row||row.active!==false;
 if($("svchealthcare"))$("svchealthcare").checked=!!(row&&row.is_healthcare===true);
 if($("svcattach"))$("svcattach").checked=!row||row.attachments_enabled!==false;
 clearServiceFormError();
 $("svcformmsg").textContent="";
 svcFocus=document.activeElement;
 $("svcedit").classList.remove("off");
 $("scrim").classList.remove("hide");
 $("svcedit").focus();
}
async function saveService(){
 var editing, creating, check, r, savedId;
 if(!canCatalog())return;
 editing=editingService;
 creating=!editing;
 check=hd.validateServiceEditor({
  id:editing&&editing.id,
  code:$("svccode").value,
  name:$("svcname").value,
  serviceType:$("svctype").value,
  ownerBot:$("svcbot").value,
  monitoringPaused:$("svcpause").checked,
  sentryProjectSlug:$("svcslug").value,
  previousSentrySlug:serviceEditorPreviousSlug,
  active:$("svcactive")?$("svcactive").checked:true,
  liveUrl:$("svclive")?$("svclive").value:"",
  stagingUrl:$("svcstaging")?$("svcstaging").value:"",
  repoUrl:$("svcrepo")?$("svcrepo").value:"",
  dnsHost:$("svcdns")?$("svcdns").value:"",
  supabaseProjectRef:$("svcsupabase")?$("svcsupabase").value:"",
  notes:$("svcnotes")?$("svcnotes").value:"",
  subscriptionTier:$("svctier")?$("svctier").value:"",
  uptimeIntervalSeconds:$("svcinterval")?$("svcinterval").value:"",
  isHealthcare:$("svchealthcare")&&$("svchealthcare").checked,
  attachmentsEnabled:!$("svcattach")||$("svcattach").checked,
  degradedMsThreshold:$("svcdegraded")?$("svcdegraded").value:"",
  downMsThreshold:$("svcdown")?$("svcdown").value:""
 });
 if(!check.ok){showServiceFormError(check.errors[0]); $("svcformmsg").textContent=""; return}
 clearServiceFormError();
 $("svcsave").disabled=true;
 r=await sb.rpc("staff_upsert_service", hd.upsertServiceArgs(check));
 $("svcsave").disabled=false;
 if(!$("svcedit")||$("svcedit").classList.contains("off"))return;
 if(r.error){showServiceFormError(hd.serviceSaveError(r.error)||"Could not save this service."); $("svcformmsg").textContent=""; return}
 serviceEditorPreviousSlug=check.sentryProjectSlug||"";
 savedId=r.data||(editing&&editing.id);
 if(editing){
  editing.monitoring_paused=check.monitoringPaused;
  editing.sentry_project_slug=check.sentryProjectSlug;
  editing.code=check.code;
  editing.name=check.name;
  editing.service_type=check.serviceType;
  editing.owner_bot=check.ownerBot;
  editing.live_url=check.liveUrl;
  editing.staging_url=check.stagingUrl;
  editing.repo_url=check.repoUrl;
  editing.dns_host=check.dnsHost;
  editing.supabase_project_ref=check.supabaseProjectRef;
  editing.notes=check.notes;
  editing.subscription_tier=check.subscriptionTier;
  editing.uptime_interval_seconds=check.uptimeIntervalSeconds;
  editing.is_healthcare=check.isHealthcare;
  editing.attachments_enabled=check.attachmentsEnabled;
  editing.degraded_ms_threshold=check.degradedMsThreshold;
  editing.down_ms_threshold=check.downMsThreshold;
  editing.active=check.active;
  if(currentService&&currentService.id===editing.id)paintService(currentService);
 }
 $("svcformmsg").textContent=creating?"Service created.":"Service saved.";
 if(creating)$("svcedittitle").textContent="Edit service";
 await loadServiceChoices();
 await loadServiceView();
 if(creating&&savedId){
  editingService=(allServices||[]).filter(function(row){return String(row.id)===String(savedId)})[0]||editingService;
 }
 var fresh=editingService;
 var badges=$("svceditbadges");
 if(badges){badges.textContent=""; if(fresh)paintMonitorBadges(badges, fresh)}
 if(view==="service"&&currentService)paintService(currentService);
}
function paintExpiry(parent, label, value){
 var info=hd.expiryBadge(value);
 if(!info||info.tone==="ok")return;
 var node=el("span", label+": "+info.label, info.tone==="red"?"badge b-expiry-red":"badge b-amber");
 node.style.marginLeft=".35rem";
 parent.appendChild(node);
}
async function loadHealthHistory(service){
 var box=$("healthhistory");
 if(!box||!service)return;
 box.textContent="";
 box.appendChild(el("h3","Health history","sh"));
 var r=await sb.rpc("staff_list_service_health_checks", hd.listHealthChecksArgs(service.id, 20));
 if(currentService!==service)return;
 if(r.error){box.appendChild(el("p","Could not load health history.","note")); serviceHealthRows=[]; paintServiceChecks(service); paintDrawerHealth(service); paintScoreHero(service); return}
 var rows=r.data||[];
 serviceHealthRows=rows;
 paintServiceChecks(service);
 paintDrawerHealth(service);
 paintScoreHero(service);
 if(!rows.length){box.appendChild(el("p","No health checks yet.","note")); return}
 var table=document.createElement("table"); table.className="fit";
 var body=document.createElement("tbody");
 rows.forEach(function(row){
  var tr=document.createElement("tr");
  var st=el("td"); st.appendChild(el("span", hd.statusLabel(row.health_status), "badge "+hd.healthClass(row.health_status))); tr.appendChild(st);
  tr.appendChild(el("td", row.http_status==null?"-":String(row.http_status)));
  tr.appendChild(el("td", row.response_ms==null?"-":String(row.response_ms)+" ms"));
  tr.appendChild(el("td", hd.formatBrisbane(row.checked_at), "note"));
  tr.appendChild(el("td", row.notes||"-"));
  body.appendChild(tr);
 });
 table.appendChild(body); box.appendChild(table);
}
function serviceTickets(row){
 var code=String((row&&row.code)||"").toUpperCase();
 return (tickets||[]).filter(function(t){return String(t.site_tag||"").toUpperCase()===code});
}
async function loadServicePanels(){
 var tab=serviceTab, service=currentService;
 if(tab==="projects")await loadProjects(currentService.id);
 if(tab==="work")await loadWorkItems();
 if(tab==="releases")await loadReleases();
 if(tab==="maint")await loadMaintenance();
 if(currentService!==service||serviceTab!==tab)return;
 paintServiceTab();
}
function paintServiceTab(){
 var box=$("spanel"); if(!box||!currentService)return;
 box.textContent="";
 document.querySelectorAll("#v-service .tabs button").forEach(function(b){b.setAttribute("aria-selected", b.dataset.stab===serviceTab?"true":"false")});
 if(serviceTab==="tickets")return renderServiceTickets(box);
 if(serviceTab==="projects")return renderServiceProjects(box);
 if(serviceTab==="work")return renderMiniTable(box, workItems.filter(function(w){return w.service_id===currentService.id}), ["title","status","priority"], "No work items for this service.");
 if(serviceTab==="releases")return renderMiniTable(box, releaseRows.filter(function(row){return row.service_id===currentService.id}), ["environment","status","commit_sha"], "No releases for this service.");
 if(serviceTab==="maint")return renderMiniTable(box, maintRows.filter(function(row){return row.service_id===currentService.id}), ["title","cadence","owner_bot"], "No maintenance templates for this service.");
 if(serviceTab==="handoffs")renderServiceHandoffs(box);
}
function renderServiceTickets(box){
 var list=serviceTickets(currentService);
 if(!list.length){box.appendChild(el("p","No tickets for this service.","note")); return}
 var table=document.createElement("table"), body=document.createElement("tbody");
 list.forEach(function(t){
  var tr=document.createElement("tr"); tr.className="row"; tr.tabIndex=0;
  tr.appendChild(el("td", t.number, "num"));
  var st=el("td"); st.appendChild(el("span", t.status, "badge b-"+(t.status||"closed"))); tr.appendChild(st);
  tr.appendChild(el("td", t.subject||"(hidden for your role)"));
  var go=function(){openTicket(t)};
  tr.addEventListener("click", go);
  tr.addEventListener("keydown", function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault(); go()}});
  body.appendChild(tr);
 });
 table.appendChild(body); box.appendChild(table);
}
function renderMiniTable(box, rows, keys, emptyText){
 if(!rows.length){box.appendChild(el("p", emptyText, "note")); return}
 var table=document.createElement("table"), body=document.createElement("tbody");
 rows.forEach(function(row){
  var tr=document.createElement("tr");
  keys.forEach(function(key){
   var raw=row[key];
   var text=(key==="status"||key==="priority"||key==="environment"||key==="cadence")?hd.statusLabel(raw):(raw||"-");
   tr.appendChild(el("td", text));
  });
  body.appendChild(tr);
 });
 table.appendChild(body); box.appendChild(table);
}
async function renderServiceHandoffs(box){
 var service=currentService;
 var r=await sb.rpc("staff_list_handoffs", hd.listHandoffsArgs(null));
 if(currentService!==service||serviceTab!=="handoffs")return;
 if(r.error){box.textContent="Could not load handoffs."; return}
 var code=String(service.code||"").toUpperCase();
 var items=hd.handoffItems(r.data||[]).filter(function(h){
  if(h.serviceId&&h.serviceId===service.id)return true;
  var ticket=null, i;
  for(i=0;i<tickets.length;i++)if(tickets[i].id===h.ticketId)ticket=tickets[i];
  return !!(ticket&&String(ticket.site_tag||"").toUpperCase()===code);
 });
 renderHandoffs(box, items);
}
function workSearchFilters(){
 if(view==="service"&&currentService)return {serviceId:currentService.id, limit:100, offset:0, unassignedOnly:false};
 var assignQ=hd.assigneeQuery($("wfassign")?$("wfassign").value:"", me);
 return {
  query:$("wq")?$("wq").value:"",
  serviceId:$("wfservice").value,
  status:$("wfstatus").value,
  kind:$("wfkind").value,
  assignedTo:assignQ.assignedTo,
  unassignedOnly:assignQ.unassignedOnly,
  limit:assignQ.unassignedOnly?100:($("wpagesize")?$("wpagesize").value:50),
  offset:assignQ.unassignedOnly?0:workOffset
 };
}
async function loadWorkItems(){
 var filters=workSearchFilters();
 var r=await sb.rpc("staff_search_work_items", hd.searchWorkItemsArgs(filters));
 if(r.error){markLoad("work", false); if($("wrows"))$("wrows").textContent=""; return}
 markLoad("work", true);
 var rows=r.data||[];
 workTotal=rows.length?Number(rows[0].total_count)||rows.length:0;
 workItems=rows;
 if(filters.unassignedOnly&&view==="work"){
  workItems=workItems.filter(function(row){return !row.assigned_to});
  workTotal=workItems.length;
 }
 if(workKpi==="overdue"&&view==="work"){
  var now=Date.now();
  workItems=workItems.filter(function(row){
   if(!row||row.status==="done"||row.status==="cancelled"||!row.due_at)return false;
   var due=new Date(row.due_at).getTime();
   return !isNaN(due)&&due<now;
  });
  workTotal=workItems.length;
 }
 fillTicketSelect();
 fillProjectSelect();
 if(view!=="service")paintWorkItems();
}
function paintWorkItems(){
 var body=$("wrows"); if(!body)return;
 body.textContent="";
 $("wempty").classList.toggle("hide", workItems.length>0);
 workItems.forEach(function(row){
  var tr=document.createElement("tr"); tr.className="row"; tr.tabIndex=0;
  [row.title, row.service_name||row.service_code||"-", hd.statusLabel(row.kind), hd.statusLabel(row.status), hd.statusLabel(row.priority)].forEach(function(text){tr.appendChild(el("td", text==null?"-":String(text)))});
  tr.appendChild(workAssigneeCell(row));
  tr.appendChild(el("td", hd.formatBrisbane(row.due_at)));
  var go=function(){editWorkItem(row)};
  tr.addEventListener("click", go);
  tr.addEventListener("keydown", function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault(); go()}});
  body.appendChild(tr);
 });
 var win=hd.pageWindow(workTotal, $("wpagesize")?$("wpagesize").value:50, workOffset);
 if($("wcount"))$("wcount").textContent=win.label;
 if($("wprev"))$("wprev").disabled=!win.hasPrev;
 if($("wnext"))$("wnext").disabled=!win.hasNext;
 paintWorkKpis();
}
function paintWorkKpis(){
 var host=$("work-kpis");
 if(!host)return;
 host.textContent="";
 var rows=workItems||[];
 var backlog=rows.filter(function(row){return row.status==="backlog"}).length;
 var overdue=rows.filter(function(row){
  if(!row||row.status==="done"||row.status==="cancelled"||!row.due_at)return false;
  var due=new Date(row.due_at).getTime();
  return !isNaN(due)&&due<Date.now();
 }).length;
 [
  {id:"work-all", label:"All work items", value:rows.length, key:""},
  {id:"work-backlog", label:"Backlog work items", value:backlog, key:"backlog"},
  {id:"work-overdue", label:"Overdue work items", value:overdue, key:"overdue"}
 ].forEach(function(item){
  paintStatButton(host, item, workKpi===item.key || (!workKpi && item.key==="" && $("wfstatus") && !$("wfstatus").value), function(){
   workKpi=item.key;
   if($("wfstatus"))$("wfstatus").value=item.key==="backlog"?"backlog":"";
   paintAdminBanner(item.key?("Showing "+item.label.toLowerCase()+"."):"");
   workOffset=0;
   loadWorkItems();
  });
 });
}
function renderChecklist(box, items, onToggle){
 if(!box)return;
 box.textContent="";
 (items||[]).forEach(function(item){
  var row=el("label", null, "chkrow");
  var cb=document.createElement("input");
  cb.type="checkbox"; cb.checked=item.done===true; cb.setAttribute("aria-label", item.text||"Checklist step");
  cb.addEventListener("change", function(){onToggle(item.id)});
  row.appendChild(cb); row.appendChild(el("span", item.text||""));
  box.appendChild(row);
 });
}
function resetWorkForm(){
 editingWork=null; draftChecklist=[];
 $("wformtitle").textContent="New work item";
 $("wsave").textContent="Create work item";
 if($("weditor")&&me&&!canCatalog())$("weditor").classList.add("hide");
 $("wstatuswrap").classList.add("hide");
 $("wkind").value="feature"; $("wpriority").value="normal"; $("wtitle").value=""; $("wdesc").value="";
 $("wassign").value=""; $("wdue").value=""; $("wticket").value=""; $("wservice").value="";
 if($("wproject"))$("wproject").value="";
 pendingProject=null;
 $("wmsg").textContent="";
 renderChecklist($("wchecks"), draftChecklist, toggleWorkCheck);
 $("wextra").classList.add("hide");
}
function toBrisbaneInput(value){
 var d=new Date(value); if(isNaN(d.getTime()))return "";
 var bag={}; new Intl.DateTimeFormat("en-AU", {timeZone:"Australia/Brisbane", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).formatToParts(d).forEach(function(part){bag[part.type]=part.value});
 if(!bag.year||!bag.hour)return "";
 return bag.year+"-"+bag.month+"-"+bag.day+"T"+bag.hour+":"+bag.minute;
}
function editWorkItem(row){
 editingWork=row;
 if($("weditor")&&canWrite())$("weditor").classList.remove("hide");
 draftChecklist=Array.isArray(row.checklist)?row.checklist.map(function(item){return {id:item.id, text:item.text, done:item.done===true}}):[];
 $("wformtitle").textContent="Edit work item";
 $("wsave").textContent="Save work item";
 $("wstatuswrap").classList.remove("hide");
 $("wservice").value=row.service_id||"";
 $("wkind").value=row.kind||"feature";
 $("wstatus").value=row.status||"backlog";
 $("wpriority").value=row.priority||"normal";
 $("wtitle").value=row.title||"";
 $("wdesc").value=row.description||"";
 $("wassign").value=row.assigned_to||"";
 $("wdue").value=row.due_at?toBrisbaneInput(row.due_at):"";
 $("wticket").value=row.ticket_id||"";
 ensureProjectOption(row.project_id?{id:row.project_id, name:row.project_name||"Project"}:null);
 if($("wproject"))$("wproject").value=row.project_id||"";
 renderChecklist($("wchecks"), draftChecklist, toggleWorkCheck);
 $("wextra").classList.remove("hide");
 $("wextratitle").textContent=row.title||"Work item";
 $("whwake").textContent=hd.WAKE_NOTE;
 loadComments(row.id);
 loadAttachments({workItemId:row.id}, $("wfiles"), $("wfmsg"));
 loadWorkHandoffs(row.id);
 loadHandoffEvents({workItemId:row.id}, $("wevents"));
}
function toggleWorkCheck(id){
 draftChecklist=hd.toggleChecklistItem(draftChecklist, id);
 renderChecklist($("wchecks"), draftChecklist, toggleWorkCheck);
 if(editingWork&&editingWork.id)saveWorkChecklist();
}
async function saveWorkChecklist(){
 if(!editingWork||!canWrite())return;
 var r=await sb.rpc("staff_update_work_item", hd.updateWorkItemArgs({id:editingWork.id, checklist:draftChecklist}));
 if(r.error){$("wmsg").textContent="Could not update the checklist."; return}
 editingWork.checklist=draftChecklist.map(function(item){return {id:item.id, text:item.text, done:item.done===true}});
 $("wmsg").textContent="Checklist updated.";
}
async function saveWorkItem(){
 if(!canWrite())return;
 var editing=editingWork;
 if(!editing&&!canCatalog())return;
 var projectId=$("wproject")?$("wproject").value:"";
 var item=hd.validateWorkItem({
  serviceId:$("wservice").value, kind:$("wkind").value, title:$("wtitle").value, description:$("wdesc").value,
  priority:$("wpriority").value, status:editing?$("wstatus").value:null, assignedTo:$("wassign").value,
  clearAssignee:!!(editing&&editing.assigned_to&&!$("wassign").value), dueAt:$("wdue").value,
  clearDueAt:!!(editing&&editing.due_at&&!$("wdue").value), ticketId:$("wticket").value, checklist:draftChecklist,
  projectId:projectId
 });
 if(!item.ok){$("wmsg").textContent=item.errors[0]; return}
 if(editing&&hd.needsCloseWarning("work", item.status, editing.open_handoffs)&&!confirm(hd.HANDOFF_CLOSE_WORK)){$("wmsg").textContent="Status was not changed."; return}
 $("wsave").disabled=true;
 var r=editing&&editing.id
  ?await sb.rpc("staff_update_work_item", hd.updateWorkItemArgs({id:editing.id, status:item.status, priority:item.priority, assignedTo:canAssign()?item.assignedTo:null, clearAssignee:canAssign()?item.clearAssignee:false, dueAt:item.dueAt, clearDueAt:item.clearDueAt, title:item.title, description:item.description, checklist:item.checklist, projectId:item.projectId, clearProject:!!(editing.project_id&&!item.projectId)}))
  :await sb.rpc("staff_create_work_item", hd.createWorkItemArgs(item));
 $("wsave").disabled=false;
 if(r.error){showActionError($("wmsg"), r.error, editing?"Could not save the work item.":"Could not create the work item."); return}
 var id=editing&&editing.id?editing.id:r.data;
 var created=!editing;
 await loadWorkItems();
 var found=workItems.filter(function(row){return row.id===id})[0];
 if(found)editWorkItem(found);
 $("wmsg").textContent=created?"Work item created.":"Work item saved.";
 refreshJobsBadge();
}
async function loadComments(id){
 var r=await sb.rpc("staff_list_work_item_comments", {p_work_item_id:id});
 var box=$("wcomments"); if(!box)return;
 box.textContent="";
 if(!editingWork||editingWork.id!==id)return;
 if(r.error){box.appendChild(el("p","Could not load comments.","note")); return}
 var rows=r.data||[];
 if(!rows.length){box.appendChild(el("p","No comments yet.","note")); return}
 rows.forEach(function(row){
  var card=el("article", null, "hand");
  card.appendChild(el("b", row.author_email||"Staff"));
  card.appendChild(el("div", hd.formatBrisbane(row.created_at), "note"));
  card.appendChild(el("p", row.body||""));
  box.appendChild(card);
 });
}
async function addWorkComment(){
 if(!editingWork||!canWrite())return;
 var check=hd.validateComment($("wcomment").value);
 if(!check.ok){$("wcmsg").textContent=check.error; return}
 var id=editingWork.id;
 var r=await sb.rpc("staff_add_work_item_comment", hd.addCommentArgs(id, check.body));
 if(r.error){$("wcmsg").textContent="Could not add the comment."; return}
 $("wcomment").value="";
 $("wcmsg").textContent="Comment added.";
 loadComments(id);
}
async function loadWorkHandoffs(id){
 var r=await sb.rpc("staff_list_handoffs", hd.listHandoffsArgs(null));
 if(!editingWork||editingWork.id!==id)return;
 if(r.error){$("whlist").textContent="Could not load handoffs."; return}
 var items=hd.handoffItems(r.data||[]).filter(function(h){return h.workItemId===id});
 renderHandoffs($("whlist"), items);
 fillSelect("whparent", items, "None", function(h){return h.id}, function(h){return (h.bot||"Bot")+" step "+(h.stepOrder||1)});
}
async function sendWorkHandoff(){
 if(!editingWork||!canWrite())return;
 var check=hd.validateHandoff({bot:$("whbot").value, ask:$("whask").value});
 var step=hd.validateStep($("whstep").value);
 if(!check.ok){$("whmsg").textContent=check.errors[0]; return}
 if(!step.ok){$("whmsg").textContent=step.error; return}
 var id=editingWork.id;
 $("whsend").disabled=true;
 var r=await sb.rpc("staff_create_work_item_handoff", hd.createWorkItemHandoffArgs({
  workItemId:id, bot:check.bot, ask:check.ask, priority:$("whpriority").checked, destructive:$("whdestructive").checked,
  parentHandoffId:$("whparent").value, stepOrder:step.value
 }));
 $("whsend").disabled=false;
 if(!editingWork||editingWork.id!==id)return;
 if(r.error){$("whmsg").textContent="Could not send this to the bot."; return}
 $("whask").value=""; $("whpriority").checked=false; $("whdestructive").checked=false; $("whdest").classList.add("hide");
 $("whstep").value="1"; $("whparent").value="";
 $("whmsg").textContent="Handoff queued.";
 loadWorkHandoffs(id); loadCounts();
}
async function loadTicketAttachments(ticketId){
 var box=$("tattach");
 if(!box)return;
 box.textContent="";
 try{
  var r=await sb.from("ticket_attachments").select(hd.TICKET_ATTACHMENT_SELECT).eq("ticket_id", ticketId).order("created_at", { ascending: true });
  if(!current||current.id!==ticketId)return;
  if(r.error){box.appendChild(el("p","Could not load ticket attachments.","note")); return}
  var rows=hd.ticketAttachmentRows(r.data);
  if(!rows.length){box.appendChild(el("p","No ticket attachments.","note")); return}
  rows.forEach(function(row){
   var line=el("div", null, "tattach-row");
   line.appendChild(el("span", row.name, "tattach-name"));
   line.appendChild(el("span", row.badge, "badge"));
   line.appendChild(el("span", row.sizeLabel, "tattach-size"));
   var btn=el("button", "Download", "btn sec");
   btn.type="button";
   btn.setAttribute("aria-label", "Download "+row.name);
   var status=el("span", "", "tattach-err");
   status.hidden=true;
   btn.addEventListener("click", function(){downloadTicketAttachment(row, btn, status)});
   line.appendChild(btn);
   line.appendChild(status);
   box.appendChild(line);
  });
 }catch(e){
  if(!current||current.id!==ticketId)return;
  box.textContent="";
  box.appendChild(el("p","Could not load ticket attachments.","note"));
 }
}
async function downloadTicketAttachment(row, btn, status){
 if(!row||!row.id)return;
 var original=btn.textContent;
 btn.disabled=true;btn.textContent="Downloading...";
 if(status){status.hidden=true;status.textContent="";}
 try{
  var sess=await sb.auth.getSession();
  var token=sess&&sess.data&&sess.data.session&&sess.data.session.access_token;
  if(!token){throw new Error("missing session")}
  var res=await fetch(hd.staffAttachmentUrl(SB_URL),{
   method:"POST",
   headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
   body:JSON.stringify({attachment_id:row.id})
  });
  var json=await res.json().catch(function(){return {};});
  var url=json&&hd.staffSignedDownloadUrl(SB_URL, json.url);
  if(res.status!==200||!json||json.ok!==true||!url){throw new Error("download failed")}
  var a=document.createElement("a");
  a.href=url;
  a.download=row.name||json.filename||"attachment";
  a.rel="noopener noreferrer";
  a.style.display="none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  btn.textContent="Download";
 }catch(e){
  btn.textContent=original;
  if(status){status.hidden=false;status.textContent="Could not download this file.";}
 }
 btn.disabled=false;
}
async function loadAttachments(target, box, msg){
 if(!box)return;
 var r=await sb.rpc("staff_list_attachments", hd.listAttachmentsArgs(target));
 box.textContent="";
 if(r.error){box.appendChild(el("p","Could not load attachments.","note")); return}
 var rows=r.data||[];
 if(!rows.length){box.appendChild(el("p","No attachments yet.","note")); return}
 rows.forEach(function(row){
  var line=el("div", null, "acts");
  line.appendChild(el("span", row.file_name||"File"));
  var btn=el("button", "Download "+(row.file_name||"file"), "btn sec");
  btn.type="button";
  btn.addEventListener("click", function(){downloadAttachment(row, line, msg)});
  line.appendChild(btn);
  box.appendChild(line);
 });
}
async function downloadAttachment(row, line, msg){
 var path=row&&(row.storage_path||row);
 var named=row&&row.file_name?row.file_name:true;
 var r=await sb.storage.from("work-attachments").createSignedUrl(path, 120, {download:named});
 var url=r&&r.data&&hd.httpsUrl(r.data.signedUrl);
 if(!url){if(msg)msg.textContent="Could not prepare the download."; return}
 var old=line.querySelector("a");
 if(old)old.remove();
 var a=document.createElement("a");
 a.href=url; a.target="_blank"; a.rel="noopener noreferrer"; a.textContent="Open download";
 line.appendChild(a);
 if(msg)msg.textContent="Download ready.";
}
async function uploadPrivateFile(input, target, msg){
 if(!canWrite())return;
 var file=input.files&&input.files[0];
 if(!file){msg.textContent="Choose a file."; return}
 var check=hd.validateAttachment({name:file.name, type:file.type, size:file.size}, target);
 if(!check.ok){msg.textContent=check.error; return}
 var storagePath=hd.uniqueAttachmentPath(check);
 if(!storagePath){msg.textContent="File path is not valid."; return}
 var up=await sb.storage.from("work-attachments").upload(storagePath, file, {contentType:check.mime, upsert:false});
 if(up.error){msg.textContent="Could not upload the file."; return}
 var reg=await sb.rpc("staff_register_attachment", hd.registerAttachmentArgs({path:storagePath, fileName:check.fileName, mime:check.mime, size:check.size, ticketId:check.ticketId, workItemId:check.workItemId}));
 if(reg.error){msg.textContent="Could not register the file."; return}
 input.value="";
 msg.textContent="File uploaded.";
 loadAttachments(target, target.workItemId?$("wfiles"):$("tfiles"), msg);
}
function releaseFilterArgs(){
 if(view==="service"&&currentService)return {serviceId:currentService.id, environment:$("rfenv").value};
 return {serviceId:$("rfservice").value, environment:$("rfenv").value};
}
async function loadReleases(){
 var r=await sb.rpc("staff_list_releases", hd.listReleasesArgs(releaseFilterArgs()));
 if(r.error){if($("rrows"))$("rrows").textContent=""; return}
 releaseRows=r.data||[];
 paintReleases();
}
function paintReleases(){
 var body=$("rrows"); if(!body)return;
 body.textContent="";
 $("rempty").classList.toggle("hide", releaseRows.length>0);
 releaseRows.forEach(function(row){
  var tr=document.createElement("tr"); tr.className="row"; tr.tabIndex=0;
  tr.appendChild(el("td", row.service_name||row.service_code||"-"));
  tr.appendChild(el("td", hd.statusLabel(row.environment)));
  tr.appendChild(el("td", hd.statusLabel(row.status)));
  tr.appendChild(el("td", row.commit_sha||"-", "num"));
  tr.appendChild(el("td", hd.formatBrisbane(row.deployed_at||row.created_at), "note"));
  var go=function(){editRelease(row)};
  tr.addEventListener("click", go);
  tr.addEventListener("keydown", function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault(); go()}});
  body.appendChild(tr);
 });
}
function toggleReleaseCheck(id){
 releaseChecks=hd.toggleChecklistItem(releaseChecks, id);
 renderChecklist($("rchecks"), releaseChecks, toggleReleaseCheck);
}
function resetReleaseForm(){
 editingRelease=null; releaseChecks=[];
 $("rformtitle").textContent="Add release";
 $("renv").value="staging"; $("rstatus").value="planned"; $("rpr").value=""; $("rsha").value=""; $("rdeploy").value="";
 $("rnotes").value=""; $("rrollback").value=""; $("rwhen").value=""; $("rwork").value=""; $("rservice").value=""; $("rmsg").textContent="";
 renderChecklist($("rchecks"), releaseChecks, toggleReleaseCheck);
}
function editRelease(row){
 editingRelease=row;
 releaseChecks=Array.isArray(row.verification_checklist)?row.verification_checklist.map(function(item){return {id:item.id, text:item.text, done:item.done===true}}):[];
 $("rformtitle").textContent="Update release";
 $("rservice").value=row.service_id||"";
 $("renv").value=row.environment||"staging";
 $("rstatus").value=row.status||"planned";
 $("rpr").value=row.pr_url||"";
 $("rsha").value=row.commit_sha||"";
 $("rdeploy").value=row.deploy_url||"";
 $("rnotes").value=row.release_notes||"";
 $("rrollback").value=row.rollback_note||"";
 $("rwhen").value=row.deployed_at?toBrisbaneInput(row.deployed_at):"";
 $("rwork").value=row.work_item_id||"";
 renderChecklist($("rchecks"), releaseChecks, toggleReleaseCheck);
}
async function saveRelease(){
 if(!canCatalog())return;
 var editing=editingRelease;
 var item=hd.validateRelease({
  serviceId:$("rservice").value, environment:$("renv").value, status:$("rstatus").value, workItemId:$("rwork").value,
  prUrl:$("rpr").value, commitSha:$("rsha").value, deployUrl:$("rdeploy").value, releaseNotes:$("rnotes").value,
  rollbackNote:$("rrollback").value, verificationChecklist:releaseChecks, deployedAt:$("rwhen").value
 });
 if(!item.ok){$("rmsg").textContent=item.errors[0]; return}
 $("rsave").disabled=true;
 var r=editing&&editing.id?await sb.rpc("staff_update_release", hd.updateReleaseArgs({
  id:editing.id, status:item.status, prUrl:item.prUrl, commitSha:item.commitSha, deployUrl:item.deployUrl,
  releaseNotes:item.releaseNotes, verificationChecklist:item.verificationChecklist, rollbackNote:item.rollbackNote, deployedAt:item.deployedAt
 })):await sb.rpc("staff_create_release", hd.createReleaseArgs(item));
 $("rsave").disabled=false;
 if(r.error){$("rmsg").textContent="Could not save the release."; return}
 var id=editing&&editing.id?editing.id:r.data;
 await loadReleases();
 var found=releaseRows.filter(function(row){return row.id===id})[0];
 if(found)editRelease(found);
 $("rmsg").textContent="Release saved.";
}
async function loadMaintenance(){
 var serviceId=view==="service"&&currentService?currentService.id:null;
 var r=await sb.rpc("staff_list_maintenance_templates", {p_service_id:serviceId});
 if(r.error){if($("mrows"))$("mrows").textContent=""; return}
 maintRows=r.data||[];
 if(view!=="service")paintMaintenance();
}
function paintMaintenance(){
 var body=$("mrows"); if(!body)return;
 body.textContent="";
 $("mempty").classList.toggle("hide", maintRows.length>0);
 maintRows.forEach(function(row){
  var tr=document.createElement("tr"); tr.className="row"; tr.tabIndex=0;
  [row.title, row.service_name||"-", hd.statusLabel(row.cadence), row.owner_bot||"-", hd.formatBrisbane(row.next_due_at), row.enabled===false?"No":"Yes"].forEach(function(text){tr.appendChild(el("td", text==null?"-":String(text)))});
  tr.addEventListener("click", function(){editMaintenance(row)});
  tr.addEventListener("keydown", function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault(); editMaintenance(row)}});
  body.appendChild(tr);
 });
}
function toggleMaintCheck(id){
 maintChecks=hd.toggleChecklistItem(maintChecks, id);
 renderChecklist($("mchecks"), maintChecks, toggleMaintCheck);
}
function resetMaintenanceForm(){
 editingMaint=null; maintChecks=[];
 $("mformtitle").textContent="Add template";
 $("mtitle").value=""; $("mcadence").value="weekly"; $("mdue").value=""; $("menabled").checked=true; $("massign").value=""; $("mservice").value=""; $("mmsg").textContent="";
 renderChecklist($("mchecks"), maintChecks, toggleMaintCheck);
}
function editMaintenance(row){
 editingMaint=row;
 maintChecks=Array.isArray(row.checklist)?row.checklist.map(function(item){return {id:item.id, text:item.text, done:item.done===true}}):[];
 $("mformtitle").textContent="Edit template";
 $("mservice").value=row.service_id||"";
 $("mtitle").value=row.title||"";
 $("mcadence").value=row.cadence||"weekly";
 $("mbot").value=row.owner_bot||hd.botOptions()[0];
 $("massign").value=row.default_assignee||"";
 $("mdue").value=row.next_due_at?toBrisbaneInput(row.next_due_at):"";
 $("menabled").checked=row.enabled!==false;
 renderChecklist($("mchecks"), maintChecks, toggleMaintCheck);
}
async function saveMaintenance(){
 if(!canCatalog())return;
 var item=hd.validateMaintenance({
  id:editingMaint&&editingMaint.id, serviceId:$("mservice").value, title:$("mtitle").value, cadence:$("mcadence").value,
  ownerBot:$("mbot").value, defaultAssignee:$("massign").value, nextDueAt:$("mdue").value, checklist:maintChecks, enabled:$("menabled").checked
 });
 if(!item.ok){$("mmsg").textContent=item.errors[0]; return}
 var r=await sb.rpc("staff_upsert_maintenance_template", hd.upsertMaintenanceArgs(item));
 if(r.error){$("mmsg").textContent="Could not save the template."; return}
 var id=item.id||r.data;
 await loadMaintenance();
 var found=maintRows.filter(function(row){return row.id===id})[0];
 if(found)editMaintenance(found);
 $("mmsg").textContent="Template saved.";
}
async function generateMaintenance(){
 if(!canCatalog())return;
 $("mgenerate").disabled=true;
 var r=await sb.rpc("staff_generate_due_maintenance");
 $("mgenerate").disabled=false;
 if(r.error){$("mgenmsg").textContent="Could not generate maintenance."; return}
 $("mgenmsg").textContent=hd.maintenanceResultLabel(r.data);
}
async function loadWorkload(){
 var r=await sb.rpc("staff_workload_summary");
 var body=$("loadrows"); body.textContent="";
 if(r.error){$("loadempty").classList.remove("hide"); return}
 var rows=hd.workloadRows(r.data||[]);
 $("loadempty").classList.toggle("hide", rows.length>0);
 rows.forEach(function(row){
  var tr=document.createElement("tr"); tr.className="row"; tr.tabIndex=0;
  tr.setAttribute("aria-label", "View jobs for "+(row.email||"staff"));
  [row.email, hd.statusLabel(row.role), row.openTickets, row.overdueTickets, row.openWorkItems, row.overdueWorkItems].forEach(function(value){tr.appendChild(el("td", String(value)))});
  var open=function(){openJobsFor(row.staffId, row.email)};
  tr.addEventListener("click", open);
  tr.addEventListener("keydown", function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault(); open()}});
  body.appendChild(tr);
 });
}
function fillProjectSelect(){
 var sel=$("wproject"); if(!sel)return;
 var keep=pendingProject&&pendingProject.id?pendingProject.id:sel.value;
 var seen={};
 sel.textContent="";
 var blank=el("option","No project"); blank.value=""; sel.appendChild(blank);
 (projectRows||[]).forEach(function(row){
  if(!row||!row.id||seen[row.id])return;
  seen[row.id]=true;
  var opt=el("option", row.name||"Project"); opt.value=row.id; sel.appendChild(opt);
 });
 if(pendingProject&&pendingProject.id&&!seen[pendingProject.id]){
  var extra=el("option", pendingProject.name||"Project"); extra.value=pendingProject.id; sel.appendChild(extra);
 }
 if(keep)sel.value=keep;
}
function ensureProjectOption(row){
 if(!row||!row.id){pendingProject=null; fillProjectSelect(); return}
 pendingProject=row;
 fillProjectSelect();
}
function projectRow(row){
 var tr=document.createElement("tr");
 var name=el("td");
 name.appendChild(el("b", row.name||"Project"));
 if(row.summary)name.appendChild(el("div", row.summary, "note"));
 tr.appendChild(name);
 tr.appendChild(el("td", row.service_name||"Cross service"));
 var st=el("td"); st.appendChild(el("span", hd.statusLabel(row.status), "badge")); tr.appendChild(st);
 var prog=el("td");
 var pct=hd.asCount(row.percent_complete); if(pct<0)pct=0; if(pct>100)pct=100;
 var bar=el("div", null, "pbar");
 bar.setAttribute("role","progressbar");
 bar.setAttribute("aria-valuenow", String(pct));
 bar.setAttribute("aria-valuemin","0");
 bar.setAttribute("aria-valuemax","100");
 bar.setAttribute("aria-label", hd.formatProjectProgress(row));
 var fill=el("div", null, "pfill"); fill.style.width=pct+"%"; bar.appendChild(fill);
 prog.appendChild(bar);
 prog.appendChild(el("div", hd.formatProjectProgress(row), "note"));
 tr.appendChild(prog);
 tr.appendChild(projectOwnerCell(row));
 tr.appendChild(el("td", row.target_date||"-"));
 tr.appendChild(el("td", hd.formatProjectCounts(row)));
 var acts=el("td");
 if(canCatalog()){
  var edit=el("button","Edit","btn sec"); edit.type="button";
  edit.addEventListener("click", function(ev){ev.stopPropagation(); editProject(row)});
  var add=el("button","Add work item to project","btn"); add.type="button"; add.setAttribute("data-write","true");
  add.addEventListener("click", function(ev){ev.stopPropagation(); addWorkToProject(row)});
  acts.appendChild(edit); acts.appendChild(document.createTextNode(" ")); acts.appendChild(add);
 }
 tr.appendChild(acts);
 return tr;
}
function paintProjects(rows){
 var body=$("prows"); if(!body)return;
 body.textContent="";
 if($("pempty"))$("pempty").classList.toggle("hide", rows.length>0);
 rows.forEach(function(row){body.appendChild(projectRow(row))});
}
function renderServiceProjects(box){
 if(!projectRows.length){box.appendChild(el("p","No projects for this service.","note")); return}
 var table=document.createElement("table"); table.className="fit";
 var body=document.createElement("tbody");
 projectRows.forEach(function(row){body.appendChild(projectRow(row))});
 table.appendChild(body); box.appendChild(table);
}
async function loadProjects(serviceId){
 var scoped=serviceId||null;
 var status=!scoped&&view==="projects"&&$("pfstatus")?$("pfstatus").value||null:null;
 var r=await sb.rpc("staff_list_projects", hd.listProjectsArgs(scoped, status));
 if(r.error){markLoad("projects", false); if(view==="projects"&&$("prows"))$("prows").textContent=""; return []}
 markLoad("projects", true);
 projectRows=r.data||[];
 fillProjectSelect();
 if(view==="projects")paintProjects(projectRows);
 return projectRows;
}
function resetProjectForm(){
 editingProject=null;
 if(!$("pformtitle"))return;
 $("pformtitle").textContent="New project";
 $("pname").value=""; $("psummary").value=""; $("pstatus").value="planned";
 $("pservice").value=""; $("powner").value=""; $("ptarget").value=""; $("pmsg").textContent="";
}
function editProject(row){
 if(view!=="projects")setView("projects");
 editingProject=row;
 $("pformtitle").textContent="Edit project";
 $("pname").value=row.name||"";
 $("pservice").value=row.service_id||"";
 $("pstatus").value=row.status||"planned";
 $("powner").value=row.owner_id||"";
 $("ptarget").value=row.target_date||"";
 $("psummary").value=row.summary||"";
 $("pmsg").textContent="";
}
async function saveProject(){
 if(!canCatalog())return;
 var editing=editingProject;
 var item=hd.validateProject({
  id:editing&&editing.id, name:$("pname").value, serviceId:$("pservice").value,
  clearService:!!(editing&&editing.service_id&&!$("pservice").value), summary:$("psummary").value,
  status:$("pstatus").value, ownerId:$("powner").value, clearOwner:!!(editing&&editing.owner_id&&!$("powner").value),
  targetDate:$("ptarget").value, clearTargetDate:!!(editing&&editing.target_date&&!$("ptarget").value)
 });
 if(!item.ok){$("pmsg").textContent=item.errors[0]; return}
 $("psave").disabled=true;
 var r=editing&&editing.id?await sb.rpc("staff_update_project", hd.updateProjectArgs(item)):await sb.rpc("staff_create_project", hd.createProjectArgs(item));
 $("psave").disabled=false;
 if(r.error){showActionError($("pmsg"), r.error, "Could not save the project."); return}
 $("pmsg").textContent=editing?"Project saved.":"Project created.";
 editingProject=null;
 $("pformtitle").textContent="New project";
 await loadProjects();
 refreshJobsBadge();
}
function addWorkToProject(row){
 setView("work");
 resetWorkForm();
 pendingProject=row||null;
 if(row&&row.service_id)$("wservice").value=row.service_id;
 ensureProjectOption(row);
 $("wmsg").textContent="This work item will be added to "+((row&&row.name)||"the project")+".";
}
async function loadOps(){
 var card=$("ops-card"); if(!card)return;
 if(!me||me.role!=="owner"){card.classList.add("hide"); return}
 var r=await sb.rpc("staff_ops_status");
 if(!me||me.role!=="owner"){card.classList.add("hide"); return}
 if(r.error){card.classList.add("hide"); return}
 card.classList.remove("hide");
 var src=r.data||{};
 var box=$("opsflags"); box.textContent="";
 [["Alerts timer", src.alerts_timer_enabled],["Health check timer", src.health_check_timer_enabled],["Handoff webhook", src.handoff_webhook_enabled]].forEach(function(pair){
  var on=pair[1]===true;
  box.appendChild(el("span", pair[0]+": "+(on?"On":"Off"), "badge "+(on?"b-expiry-red":"b-open")));
 });
 $("opscounts").textContent=[
  hd.countPhrase(src.due_maintenance_count, "due maintenance item", "due maintenance items"),
  hd.countPhrase(src.open_handoffs_count, "open handoff", "open handoffs"),
  hd.countPhrase(src.pending_approvals_count, "pending approval", "pending approvals")
 ].join(", ");
 $("opswhen").textContent=src.last_checked_at?"Last checked "+hd.formatBrisbane(src.last_checked_at):"";
}
async function generateOpsMaintenance(){
 if(!me||me.role!=="owner")return;
 $("ops-generate").disabled=true;
 var r=await sb.rpc("staff_generate_due_maintenance");
 $("ops-generate").disabled=false;
 if(r.error){$("ops-msg").textContent=hd.rpcErrorMessage(r.error)||"Could not generate maintenance."; return}
 $("ops-msg").textContent=hd.maintenanceResultLabel(r.data);
}
function gateWrite(node){
 node.setAttribute("data-write", "");
 if(!canWrite())node.classList.add("hide");
 return node;
}
function gateAssign(node){
 node.setAttribute("data-owner", "");
 if(!canAssign())node.classList.add("hide");
 return node;
}
function stopRowClick(node){
 node.addEventListener("click", function(ev){ev.stopPropagation()});
 node.addEventListener("keydown", function(ev){ev.stopPropagation()});
 return node;
}
function fillPeopleMenu(select, currentId, currentEmail, blankLabel){
 var ticket=currentId?{assigned_to:currentId, assigned_to_email:currentEmail||""}:null;
 select.textContent="";
 var blank=el("option", blankLabel||"Unassigned"); blank.value=""; select.appendChild(blank);
 hd.assigneeChoices(staff, ticket).forEach(function(u){
  var o=el("option", u.email||"Staff"); o.value=u.id; select.appendChild(o);
 });
 select.value=currentId||"";
 if(select.value!==(currentId||""))select.value="";
}
function fillAssigneeFilter(id){
 var sel=$(id); if(!sel)return;
 var keep=sel.value;
 sel.textContent="";
 var choices=isOwner()?[["","All people"],["me","Assigned to me"],["unassigned","Unassigned"]]:[["","All people"],["me","Assigned to me"]];
 choices.forEach(function(pair){
  var o=el("option", pair[1]); o.value=pair[0]; sel.appendChild(o);
 });
 if(isOwner()){
  (staff||[]).forEach(function(u){
   if(!u||!u.id)return;
   var o=el("option", u.email||"Staff"); o.value=u.id; sel.appendChild(o);
  });
 }
 if(keep)sel.value=keep;
}
function fillJobsPerson(){
 var sel=$("jobsperson"); if(!sel||!me)return;
 var keep=sel.value;
 sel.textContent="";
 var mine=el("option", "Me ("+me.email+")"); mine.value=me.staffId; sel.appendChild(mine);
 if(isOwner()){
  (staff||[]).forEach(function(u){
   if(!u||!u.id||u.id===me.staffId)return;
   var o=el("option", u.email||"Staff"); o.value=u.id; sel.appendChild(o);
  });
  var un=el("option", "Unassigned"); un.value="unassigned"; sel.appendChild(un);
 }
 sel.disabled=!isOwner();
 if(isOwner()&&keep&&Array.prototype.some.call(sel.options, function(o){return o.value===keep}))sel.value=keep;
 else sel.value=me.staffId;
}
function ensureJobOption(staffId, email){
 var sel=$("jobsperson"); if(!sel||!staffId)return;
 var exists=Array.prototype.some.call(sel.options, function(o){return o.value===staffId});
 if(exists)return;
 var o=el("option", email||"Staff"); o.value=staffId;
 var un=sel.querySelector('option[value="unassigned"]');
 if(un)sel.insertBefore(o, un); else sel.appendChild(o);
}
function openJobsFor(staffId, email){
 fillJobsPerson();
 ensureJobOption(staffId, email);
 if($("jobsperson"))$("jobsperson").value=staffId||"unassigned";
 setView("jobs");
}
function assigneePill(row){
 var text=hd.assignedPillText(row, staff);
 return el("span", text, row&&row.assigned_to?"pill":"pill is-empty");
}
function inlineAssign(row, kind){
 var box=gateAssign(el("div", null, "assignline"));
 stopRowClick(box);
 var cap=el("span", kind==="project"?"Owner":"Assign to", "assigncap");
 cap.setAttribute("aria-hidden", "true");
 var select=document.createElement("select");
 var title=jobTitle(row, kind);
 select.setAttribute("aria-label", (kind==="project"?"Owner for ":"Assign to ")+title);
 if(kind==="project")fillPeopleMenu(select, row.owner_id, row.owner_name, "No owner");
 else fillPeopleMenu(select, row.assigned_to, row.assigned_to_email, "Unassigned");
 select.addEventListener("change", function(){
  var id=select.value||null;
  if(kind==="ticket")assignTicketRow(row, id);
  else if(kind==="project")setProjectOwner(row, id);
  else assignWorkItem(row, id);
 });
 box.appendChild(cap);
 box.appendChild(select);
 if(kind!=="project"){
  var meBtn=el("button", "Assign to me", "btn sec"); meBtn.type="button";
  meBtn.addEventListener("click", function(){
   if(!me)return;
   if(kind==="ticket")assignTicketRow(row, me.staffId);
   else assignWorkItem(row, me.staffId);
  });
  box.appendChild(meBtn);
 }
 return box;
}
function ticketAssigneeCell(ticket){
 var cell=el("td");
 cell.appendChild(assigneePill(ticket));
 cell.appendChild(inlineAssign(ticket, "ticket"));
 return cell;
}
function workAssigneeCell(row){
 var cell=el("td");
 cell.appendChild(assigneePill(row));
 cell.appendChild(inlineAssign(row, "work"));
 return cell;
}
function projectOwnerCell(row){
 var cell=el("td");
 cell.appendChild(el("span", hd.ownerPillText(row), row&&row.owner_id?"pill":"pill is-empty"));
 cell.appendChild(inlineAssign(row, "project"));
 return cell;
}
function jobTitle(row, kind){
 if(!row)return "Item";
 if(kind==="ticket")return (row.number||"Ticket")+(row.subject?": "+row.subject:"");
 if(kind==="project")return row.name||"Project";
 return row.title||"Work item";
}
function jobStatusValues(kind){
 if(kind==="ticket")return ["new","open","waiting","resolved","closed","cancelled"];
 if(kind==="project")return hd.PROJECT_STATUSES.slice();
 return hd.WORK_STATUSES.slice();
}
async function refreshJobsBadge(){
 if(!me||!me.staffId||!$("n-jobs"))return;
 var work=await sb.rpc("staff_search_work_items", hd.searchWorkItemsArgs({assignedTo:me.staffId, limit:100, offset:0}));
 var ticks=await sb.rpc("staff_search_tickets", hd.searchTicketsArgs({assignedTo:me.staffId, limit:100, offset:0}));
 if(!me||!$("n-jobs"))return;
 $("n-jobs").textContent=String(hd.myJobsOpenCount({
  staffId:me.staffId,
  workItems:(work&&work.data)||[],
  tickets:(ticks&&ticks.data)||[]
 }));
}
async function refreshAfterAssign(){
 if(view==="tickets"||view==="chats")await loadTickets({silent:true});
 if(view==="work"||view==="service")await loadWorkItems();
 if(view==="projects")await loadProjects();
 if(view==="service"&&currentService)await loadProjects(currentService.id);
 if(view==="jobs")await loadMyJobs();
 refreshJobsBadge();
}
async function assignWorkItem(row, staffId){
 if(!canAssign()||!row)return;
 var r=await sb.rpc("staff_update_work_item", hd.updateWorkItemArgs({id:row.id, assignedTo:staffId||null, clearAssignee:!staffId}));
 if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not assign this work item."); await refreshAfterAssign(); return}
 if(editingWork&&editingWork.id===row.id){
  editingWork.assigned_to=staffId||null;
  editingWork.assigned_to_email=staffId&&me&&staffId===me.staffId?me.email:(editingWork.assigned_to_email||"");
  if($("wassign"))$("wassign").value=staffId||"";
 }
 toast(staffId?"Assignee updated.":"Work item is unassigned.");
 await refreshAfterAssign();
}
async function assignTicketRow(row, staffId){
 if(!canAssign()||!row)return;
 var r=await sb.rpc("staff_assign_ticket", hd.assignTicketArgs(row.id, staffId||null));
 if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not assign this ticket."); return}
 toast(staffId?"Assignee updated.":"Ticket is unassigned.");
 await loadTickets({silent:true});
 if(current&&current.id===row.id){
  var nt=tickets.filter(function(x){return x.id===row.id})[0];
  if(nt){current=nt; paintHead(nt); paintAssignee(nt)}
 }
 if(view==="jobs")await loadMyJobs();
 refreshJobsBadge();
}
async function setProjectOwner(row, ownerId){
 if(!canAssign()||!row)return;
 var item=hd.validateProject({
  id:row.id, name:row.name, serviceId:row.service_id, summary:row.summary,
  status:row.status||"planned", ownerId:ownerId||null, clearOwner:!ownerId&&!!row.owner_id, targetDate:row.target_date
 });
 if(!item.ok){toast(item.errors[0]); return}
 var r=await sb.rpc("staff_update_project", hd.updateProjectArgs(item));
 if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not change the owner."); return}
 toast(ownerId?"Owner updated.":"Project has no owner.");
 await refreshAfterAssign();
}
async function setJobStatus(kind, row, status){
 var item, r;
 if(!canWrite()||!row)return false;
 if(kind==="work"){
  if(hd.needsCloseWarning("work", status, row.open_handoffs)&&!confirm(hd.HANDOFF_CLOSE_WORK))return false;
  r=await sb.rpc("staff_update_work_item", hd.updateWorkItemArgs({id:row.id, status:status}));
  if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not change the status."); return false}
 }else if(kind==="ticket"){
  if(hd.needsCloseWarning("ticket", status, row.open_handoffs)&&!confirm(hd.HANDOFF_CLOSE_TICKET))return false;
  if(status==="closed"&&!confirm("Close this ticket? It will be kept for 24 months from now, then deleted."))return false;
  r=await sb.rpc("staff_set_ticket_status", {p_ticket_id:row.id, p_status:status});
  if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not change the status."); return false}
 }else if(kind==="project"){
  item=hd.validateProject({
   id:row.id, name:row.name, serviceId:row.service_id, summary:row.summary,
   status:status, ownerId:row.owner_id, targetDate:row.target_date
  });
  if(!item.ok){toast(item.errors[0]); return false}
  r=await sb.rpc("staff_update_project", hd.updateProjectArgs(item));
  if(r.error){toast(hd.rpcErrorMessage(r.error)||"Could not change the status."); return false}
 }else return false;
 toast("Status updated.");
 await refreshAfterAssign();
 return true;
}
function jobStatusControl(row, kind, title){
 var status=document.createElement("select");
 var previous=row.status||"";
 status.setAttribute("aria-label", "Status for "+title);
 jobStatusValues(kind).forEach(function(value){
  var o=el("option", hd.statusLabel(value)); o.value=value; status.appendChild(o);
 });
 if(previous)status.value=previous;
 status.addEventListener("change", async function(){
  var next=status.value;
  var ok=await setJobStatus(kind, row, next);
  if(!ok)status.value=previous; else previous=next;
 });
 return gateWrite(status);
}
function jobCard(row, kind){
 var card=el("article", null, "jobcard");
 var title=jobTitle(row, kind);
 var meta=el("div", null, "jobmeta");
 var where, whenText, open;
 card.appendChild(el("h3", title));
 if(kind==="project")meta.appendChild(el("span", hd.ownerPillText(row), row.owner_id?"pill":"pill is-empty"));
 else meta.appendChild(assigneePill(row));
 meta.appendChild(el("span", hd.statusLabel(row.status), "badge b-"+(row.status||"closed")));
 if(kind==="work"&&row.priority)meta.appendChild(el("span", hd.statusLabel(row.priority), "badge b-"+row.priority));
 if(hd.jobIsOverdue(row, kind, Date.now()))meta.appendChild(el("span", "Overdue", "badge b-health"));
 where=kind==="ticket"?(row.site_name||""):(row.service_name||(kind==="project"?(row.service_name||"Cross service"):""));
 if(where)meta.appendChild(el("span", where, "note"));
 whenText=kind==="project"?(row.target_date||""):(row.due_at?hd.formatBrisbane(row.due_at):"");
 if(whenText)meta.appendChild(el("span", whenText, "note"));
 card.appendChild(meta);
 var acts=el("div", null, "acts");
 open=el("button", "Open", "btn sec"); open.type="button";
 open.setAttribute("aria-label", "Open "+title);
 open.addEventListener("click", function(){openJob(kind, row)});
 acts.appendChild(open);
 acts.appendChild(jobStatusControl(row, kind, title));
 acts.appendChild(inlineAssign(row, kind));
 card.appendChild(acts);
 return card;
}
function paintJobList(boxId, emptyId, rows, kind, unassigned, emptyText){
 var box=$(boxId), empty=$(emptyId), sub=$(emptyId+"-s");
 if(!box||!empty)return;
 box.textContent="";
 empty.classList.toggle("hide", rows.length>0);
 if(sub)sub.textContent=unassigned?"Nothing is unassigned.":emptyText;
 rows.forEach(function(row){box.appendChild(jobCard(row, kind))});
}
var jobSeq=0;
async function loadMyJobs(){
 var seq=++jobSeq;
 var choice=$("jobsperson")&&$("jobsperson").value;
 if(!choice&&me)choice=me.staffId;
 var plan=hd.myJobsQuery(choice, me);
 var workReq=sb.rpc("staff_search_work_items", hd.searchWorkItemsArgs({assignedTo:plan.unassigned?null:plan.personId, limit:100, offset:0}));
 var ticketReq=sb.rpc("staff_search_tickets", hd.searchTicketsArgs({assignedTo:plan.unassigned?null:plan.personId, limit:100, offset:0}));
 var projectReq=sb.rpc("staff_list_projects", hd.listProjectsArgs(null, null));
 var work=await workReq, ticks=await ticketReq, projects=await projectReq;
 if(seq!==jobSeq||view!=="jobs")return;
 if(work.error||ticks.error||projects.error){err("Could not load jobs."); return}
 var grouped=hd.filterMyJobs({
  workItems:work.data||[],
  tickets:ticks.data||[],
  projects:projects.data||[],
  personId:plan.personId,
  unassigned:plan.unassigned,
  now:Date.now()
 });
 paintJobList("job-work", "job-work-empty", grouped.workItems, "work", plan.unassigned, "Nothing is assigned to this person.");
 paintJobList("job-tickets", "job-tickets-empty", grouped.tickets, "ticket", plan.unassigned, "Nothing is assigned to this person.");
 paintJobList("job-projects", "job-projects-empty", grouped.projects, "project", plan.unassigned, "This person does not own a project.");
 if(me&&!plan.unassigned&&plan.personId===me.staffId){
  $("n-jobs").textContent=String(hd.myJobsOpenCount({staffId:me.staffId, workItems:grouped.workItems, tickets:grouped.tickets}));
 }
}
function openJob(kind, row){
 if(kind==="ticket"){openTicket(row); return}
 if(kind==="work"){setView("work"); editWorkItem(row); return}
 if(kind==="project"){editProject(row); return}
}
async function retryLoads(){
 await loadCounts();
 await loadTickets({silent:true});
 if(view==="services")await loadServiceView();
 if(view==="mission"&&isOwner())await loadMission();
 if(view==="projects")await loadProjects();
 if(view==="work")await loadWorkItems();
 if(view==="jobs")await loadMyJobs();
 if(view==="service"&&currentService)await loadHealthHistory(currentService);
}
function clearMissionTimers(){
 missionTimers.forEach(function(timer){clearTimeout(timer)});
 missionTimers=[];
}
function paintMissionLive(){
 var label=$("mc-livelabel"), dot=$("mc-dot");
 if(!label||!dot)return;
 if(missionLive){label.textContent="Live"; dot.className="mc-dot is-live"}
 else {label.textContent="Polling 20s"; dot.className="mc-dot is-poll"}
}
function startMissionPoll(){
 if(missionPoll)return;
 missionLive=false;
 paintMissionLive();
 missionPoll=setInterval(function(){if(view==="mission")loadMission()}, mg.POLL_MS);
}
function stopMissionPoll(){
 if(missionPoll){clearInterval(missionPoll); missionPoll=null}
}
function missionNode(id){
 if(!missionModel||!id)return null;
 var nodes=missionModel.nodes||[];
 for(var i=0;i<nodes.length;i++)if(nodes[i].id===id)return nodes[i];
 return null;
}
function missionSelection(id){
 if(!id)return null;
 return missionNode(id)||mg.describeSelection(missionModel, id);
}
function selectMission(id){
 missionSelectedId=id||"";
 paintInspector(missionSelection(id));
}
function setWallFilter(next){
 wallFilter=next||"all";
 document.querySelectorAll("[data-mc-wall]").forEach(function(peer){
  peer.setAttribute("aria-pressed", peer.getAttribute("data-mc-wall")===wallFilter?"true":"false");
 });
 paintWallboard();
}
function drillMissionKpi(item){
 missionKpi=missionKpi===item.id?"":item.id;
 if($("mc-filter-banner")&&$("mc-filter-text")){
  $("mc-filter-banner").classList.toggle("hide", !missionKpi);
  $("mc-filter-text").textContent=missionKpi?("Showing "+item.label.toLowerCase()+"."):"";
 }
 if(!missionKpi){setWallFilter("all"); if(missionModel)paintMissionKpis(missionModel); return;}
 if(item.id==="mc-healthy"||item.id==="mc-degraded"||item.id==="mc-down"||item.id==="mc-paused"){
  applyMissionView("wallboard", true);
  setWallFilter(item.id.replace("mc-",""));
 }else if(item.id==="mc-bots"){
  applyMissionView("brain", true);
  setMissionFilter("bots");
 }else if(item.id==="mc-moves"){
  applyMissionView("brain", true);
  setMissionFilter("active24h");
 }else if(item.id==="mc-tickets"){
  setView("tickets");
  paintAdminBanner("Showing open tickets.");
 }else if(item.id==="mc-overdue"){
  workKpi="overdue";
  setView("work");
  paintAdminBanner("Showing overdue work items.");
 }
 if(missionModel)paintMissionKpis(missionModel);
}
function paintMissionKpis(model){
 var box=$("mc-kpis");
 if(!box)return;
 box.textContent="";
 (model.kpis||[]).forEach(function(item){
  paintStatButton(box, item, missionKpi===item.id, function(){drillMissionKpi(item)});
 });
}
function paintMissionFeed(model){
 var list=$("mc-feed-list"), empty=$("mc-feed-empty");
 if(!list)return;
 list.textContent="";
 var rows=model.feed||[];
 if(empty)empty.classList.toggle("hide", rows.length>0);
 rows.forEach(function(row){
  var li=document.createElement("li");
  var btn=el("button", "", "mc-feedbtn");
  btn.type="button";
  btn.appendChild(el("span", row.time||"", "note"));
  btn.appendChild(el("span", row.route, "route"));
  if(row.label)btn.appendChild(el("span", row.label, "mc-label"));
  btn.appendChild(el("span", row.statusLabel, "badge b-"+row.status));
  btn.addEventListener("click", function(){pulseMission(row.id)});
  li.appendChild(btn);
  list.appendChild(li);
 });
}
function paintInspector(node){
 var body=$("mc-inspector-body"), empty=$("mc-inspector-empty");
 if(!body)return;
 body.textContent="";
 if(!node){if(empty)empty.classList.remove("hide"); return}
 if(empty)empty.classList.add("hide");
 body.appendChild(el("h3", node.label, "pt"));
 if(node.kind==="route"){
  body.appendChild(el("p", "Movements "+String(node.count||0), "mc-meta"));
  body.appendChild(el("p", "Errors "+String(node.errorCount||0), "mc-meta"));
  if(node.movementType)body.appendChild(el("p", "Type "+node.movementType, "mc-meta"));
  return;
 }
 if(node.kind==="trigger"){
  body.appendChild(el("p", "Fleet trigger", "mc-meta"));
  body.appendChild(el("p", "Movements that start here show as ribbons when the route is active.", "mc-meta"));
  return;
 }
 if(node.kind==="group"){
  var counts=node.counts||{};
  body.appendChild(el("p", "Healthy "+String(counts.healthy||0)+" · Degraded "+String(counts.degraded||0)+" · Down "+String(counts.down||0)+" · Paused "+String(counts.paused||0), "mc-meta"));
  body.appendChild(el("p", "Open tickets "+String(node.openTickets||0), "mc-meta"));
  body.appendChild(el("p", "Open work items "+String(node.openWorkItems||0), "mc-meta"));
  var members=(missionModel&&missionModel.services||[]).filter(function(service){return service.groupId===node.groupId});
  if(!members.length)body.appendChild(el("p", "No services in this group.", "note"));
  var groupPills=el("div", null, "mc-pills-row");
  members.forEach(function(service){
   var pill=el("button", service.name, "badge "+(service.paused?"b-paused":hd.healthClass(service.health)));
   pill.type="button";
   pill.addEventListener("click", function(){selectMission("svc:"+service.id)});
   groupPills.appendChild(pill);
  });
  if(members.length)body.appendChild(groupPills);
  return;
 }
 if(node.kind==="bot"){
  body.appendChild(el("p", node.active?"Active in the last 24h":"Quiet for 24h", "mc-meta"));
  body.appendChild(el("p", "Movements (24h): "+String(node.movementCount), "mc-meta"));
  body.appendChild(el("h3", "Owned services", "sh"));
  var owned=(missionModel&&missionModel.nodes||[]).filter(function(item){return item.kind==="service"&&item.ownerBot===node.label});
  if(!owned.length)body.appendChild(el("p", "No owned services.", "note"));
  var pills=el("div", null, "mc-pills-row");
  owned.forEach(function(service){
   var pill=el("button", service.label+" "+mg.statusLabel(service.paused?"paused":service.health), "badge "+hd.healthClass(service.health));
   pill.type="button";
   pill.addEventListener("click", function(){missionSelectedId=service.id; paintInspector(service); if(missionBrain)missionBrain.setGraph(mg.applyFilter(missionModel, missionFilter, Date.now()), missionFilter)});
   pills.appendChild(pill);
  });
  if(owned.length)body.appendChild(pills);
  body.appendChild(el("h3", "Recent handoffs", "sh"));
  var hands=(missionModel.movements||[]).filter(function(item){return item.sourceType==="handoff"&&(item.fromBot===node.label||item.toBot===node.label)}).slice(0, 5);
  if(!hands.length)body.appendChild(el("p", "No recent handoffs.", "note"));
  hands.forEach(function(item){
   body.appendChild(el("p", (mg.formatClock(item.occurredAt)||"")+" "+item.fromBot+" -> "+(item.toBot||item.serviceCode||"Fleet")+" "+item.label, "mc-meta"));
  });
 }else{
  var badges=el("div", null, "mc-pills-row");
  badges.appendChild(el("span", mg.statusLabel(node.paused?"paused":node.health), "badge "+hd.healthClass(node.health)));
  if(node.paused)badges.appendChild(el("span", "Monitoring paused", "badge b-paused"));
  if(node.sentry)badges.appendChild(el("span", "Sentry: "+node.sentry, "pill sentry"));
  body.appendChild(badges);
  body.appendChild(el("p", "HTTP "+(node.httpStatus==null?"-":String(node.httpStatus)), "mc-meta"));
  body.appendChild(el("p", "Latency "+(node.latencyMs==null?"-":String(node.latencyMs)+" ms"), "mc-meta"));
  body.appendChild(el("p", "SSL expiry "+node.sslExpiry, "mc-meta"));
  body.appendChild(el("p", "Domain expiry "+node.domainExpiry, "mc-meta"));
  body.appendChild(el("p", "Monitoring "+(node.paused?"paused":"on"), "mc-meta"));
  body.appendChild(el("p", "Owner bot "+(node.ownerBot||"-"), "mc-meta"));
  body.appendChild(el("p", "Open tickets "+String(node.openTickets), "mc-meta"));
  body.appendChild(el("p", "Open work items "+String(node.openWorkItems), "mc-meta"));
  if(node.checkedAt)body.appendChild(el("p", "Checked "+hd.formatBrisbane(node.checkedAt), "mc-meta"));
 }
 var acts=el("div", null, "mc-inspector-actions");
 var work=el("button", "Work item queue", "btn sec");
 work.type="button";
 work.addEventListener("click", function(){openMissionWork(node)});
 var ticketsBtn=el("button", "Ticket queue", "btn sec");
 ticketsBtn.type="button";
 ticketsBtn.addEventListener("click", function(){setView("tickets")});
 acts.appendChild(work);
 acts.appendChild(ticketsBtn);
 if(node.kind==="service"){
  var open=el("button", "Open this service", "btn");
  open.type="button";
  open.addEventListener("click", function(){openMissionService(node)});
  acts.appendChild(open);
 }
 body.appendChild(acts);
}
function syncBrain(){
 var canvas=$("mc-canvas");
 if(!canvas||!missionModel||!window.mc)return;
 if(!missionBrain){
  var reduced=false;
  try{reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches===true}catch(e){reduced=false}
  missionMotionWanted=mg.initialMotion(reduced);
  var motion=$("mc-motion");
  if(motion){
   motion.textContent=missionMotionWanted?"Pause motion":"Resume motion";
   motion.setAttribute("aria-pressed", missionMotionWanted?"true":"false");
  }
  missionBrain=window.mc.createBrain(canvas, {
   onSelect:function(node){missionSelectedId=node?node.id:""; paintInspector(node)},
   onAmbient:function(){
    if(!missionModel||!missionMotionWanted||view!=="mission"||missionView!=="brain")return null;
    var packets=mg.replayPackets(missionModel, Date.now());
    if(!packets.length)return null;
    return packets[Math.floor(Date.now()/4000)%packets.length];
   },
   onPulse:function(packet){
    var line=$("mc-pulse");
    if(!line||!packet)return;
    line.textContent="Pulse "+packet.fromLabel+" -> "+packet.toLabel;
   }
  });
 }
 var graph=mg.applyFilter(missionModel, missionFilter, Date.now());
 missionBrain.setGraph(graph, missionFilter);
 missionBrain.setRunning(view==="mission"&&missionView==="brain"&&missionMotionWanted);
}
function paintMonitorStale(summary){
 var banner=$("mc-monitor-stale");
 if(!banner)return;
 var state=hd.monitorStaleState(summary);
 banner.textContent="";
 if(!state.stale){
  banner.classList.add("hide");
  return;
 }
 banner.appendChild(el("strong", "Automated uptime checks are stale"));
 banner.appendChild(el("p", state.message));
 banner.classList.remove("hide");
}
function paintMission(model){
 missionModel=model;
 paintMonitorStale(model&&model.summary);
 paintMissionKpis(model);
 paintMissionFeed(model);
 var stamp=mg.formatClock(model.summary&&model.summary.generated_at);
 if($("mc-refreshed"))$("mc-refreshed").textContent=stamp?"Updated "+stamp:"";
 if(missionSelectedId)paintInspector(missionSelection(missionSelectedId));
 syncBrain();
 paintWallboard();
 applyMissionView(missionView, false);
}
function paintWallboard(){
 if(!window.mw||!$("mc-wall-groups")||!missionModel)return;
 window.mw.render($("mc-wall-groups"), {
  model:missionModel,
  filter:wallFilter,
  query:wallQuery,
  now:Date.now(),
  onSelect:function(id){selectMission(id)}
 });
}
function paintFlow(){
 if(!window.mf||!$("mc-panel-flow")||!missionModel)return;
 window.mf.render($("mc-panel-flow"), {
  model:missionModel,
  motion:missionMotionWanted,
  onSelect:function(id){selectMission(id)}
 });
}
function applyMissionView(name, writeUrl){
 missionView=mg.normaliseMissionView(name);
 document.querySelectorAll("[data-mc-view]").forEach(function(btn){
  var on=btn.getAttribute("data-mc-view")===missionView;
  btn.setAttribute("aria-selected", on?"true":"false");
 });
 var brain=$("mc-panel-brain"), wall=$("mc-panel-wallboard"), flow=$("mc-panel-flow");
 if(brain)brain.classList.toggle("hide", missionView!=="brain");
 if(wall)wall.classList.toggle("hide", missionView!=="wallboard");
 if(flow)flow.classList.toggle("hide", missionView!=="flow");
 if(missionView==="wallboard")paintWallboard();
 if(missionView==="flow")paintFlow();
 if(missionBrain)missionBrain.setRunning(view==="mission"&&missionView==="brain"&&missionMotionWanted);
 if(!writeUrl)return;
 var href=mg.missionViewHref(location.search, missionView);
 if(location.search!==href)history.replaceState(null, "", location.pathname+href+location.hash);
}
async function loadMission(){
 var seq=++missionSeq;
 var note=$("mc-error");
 var r=await sb.rpc("staff_get_mission_control", {p_hours:72});
 if(seq!==missionSeq)return;
 if(r.error){
  if(note){note.textContent="Could not load Mission Control."; note.classList.remove("hide")}
  return;
 }
 if(note)note.classList.add("hide");
 paintMission(mg.buildMissionModel(r.data, Date.now()));
}
function launchMissionPacket(packet){
 if(!packet||!missionBrain)return;
 missionBrain.launch(packet);
}
function pulseMission(movementId){
 if(!missionModel)return;
 var movement=null;
 (missionModel.movements||[]).forEach(function(item){if(item.id===movementId)movement=item});
 var packet=mg.movementPacket(movement, missionModel);
 if(!packet)return;
 launchMissionPacket(packet);
}
function replayMission(){
 if(!missionModel)return;
 clearMissionTimers();
 var packets=mg.replayPackets(missionModel, Date.now());
 var line=$("mc-pulse");
 if(line)line.textContent=packets.length?"Replaying 24h":"No movements in the last 24h";
 packets.forEach(function(packet, index){
  missionTimers.push(setTimeout(function(){launchMissionPacket(packet)}, index*180));
 });
}
function toggleMissionMotion(){
 missionMotionWanted=!missionMotionWanted;
 var motion=$("mc-motion");
 if(motion){
  motion.textContent=missionMotionWanted?"Pause motion":"Resume motion";
  motion.setAttribute("aria-pressed", missionMotionWanted?"true":"false");
 }
 if(missionBrain)missionBrain.setRunning(view==="mission"&&missionView==="brain"&&missionMotionWanted);
 if(missionView==="flow")paintFlow();
}
function setMissionFilter(filter){
 missionFilter=filter;
 document.querySelectorAll("[data-mc-filter]").forEach(function(btn){
  btn.setAttribute("aria-pressed", btn.getAttribute("data-mc-filter")===filter?"true":"false");
 });
 syncBrain();
}
function openMissionWork(node){
 setView("work");
 if(!node||!node.serviceId||!$("wfservice"))return;
 var sel=$("wfservice"), exists=false, i;
 for(i=0;i<sel.options.length;i++)if(sel.options[i].value===node.serviceId)exists=true;
 if(!exists)return;
 sel.value=node.serviceId;
 workOffset=0;
 loadWorkItems();
}
function openMissionService(node){
 if(!node)return;
 var row={
  id:node.serviceId,
  code:node.code,
  name:node.label,
  health_status:node.health||"unknown",
  owner_bot:node.ownerBot||null,
  monitoring_paused:node.paused===true,
  sentry_project_slug:node.sentry||null,
  open_tickets:node.openTickets||0,
  open_work_items:node.openWorkItems||0
 };
 (allServices||[]).forEach(function(service){
  if(service.id!==node.serviceId)return;
  Object.keys(service).forEach(function(key){if(row[key]==null||row[key]==="")row[key]=service[key]});
 });
 openService(row);
}
function onMissionMovement(payload){
 var row=payload&&(payload.new||payload.record);
 if(!row||!missionModel)return;
 missionModel=mg.mergeMovement(missionModel, row, Date.now());
 paintMission(missionModel);
 var movement=mg.normaliseMovement(row);
 var packet=mg.movementPacket(movement, missionModel);
 if(packet)launchMissionPacket(packet);
}
function onMissionService(payload){
 var row=payload&&(payload.new||payload.record);
 if(!row||!missionModel)return;
 paintMission(mg.patchService(missionModel, row, Date.now()));
}
function subscribeMission(){
 try{
  var ch=sb.channel("mission-control");
  ch=ch.on("postgres_changes", {event:"INSERT", schema:"public", table:"bot_movements"}, onMissionMovement);
  ch=ch.on("postgres_changes", {event:"UPDATE", schema:"public", table:"bot_movements"}, onMissionMovement);
  ch=ch.on("postgres_changes", {event:"UPDATE", schema:"public", table:"services"}, onMissionService);
  missionChannel=ch.subscribe(function(status){
   if(!me)return;
   if(status==="SUBSCRIBED"){missionLive=true; stopMissionPoll(); paintMissionLive()}
   else if(hd.channelNeedsPoll(status))startMissionPoll();
  });
 }catch(e){startMissionPoll()}
}
function bindMission(){
 document.querySelectorAll("[data-mc-view]").forEach(function(btn){
  btn.addEventListener("click", function(){applyMissionView(btn.getAttribute("data-mc-view"), true)});
 });
 document.querySelectorAll("[data-mc-wall]").forEach(function(btn){
  btn.addEventListener("click", function(){
   wallFilter=btn.getAttribute("data-mc-wall")||"all";
   document.querySelectorAll("[data-mc-wall]").forEach(function(peer){
    peer.setAttribute("aria-pressed", peer===btn?"true":"false");
   });
   paintWallboard();
  });
 });
 if($("mc-wall-q"))$("mc-wall-q").addEventListener("input", function(){wallQuery=$("mc-wall-q").value; paintWallboard()});
 document.querySelectorAll("[data-mc-filter]").forEach(function(btn){
  btn.addEventListener("click", function(){setMissionFilter(btn.getAttribute("data-mc-filter"))});
 });
 if($("mc-replay"))$("mc-replay").addEventListener("click", replayMission);
 if($("mc-motion"))$("mc-motion").addEventListener("click", toggleMissionMotion);
 if($("mc-zoom-in"))$("mc-zoom-in").addEventListener("click", function(){if(missionBrain)missionBrain.zoomBy(1.15)});
 if($("mc-zoom-out"))$("mc-zoom-out").addEventListener("click", function(){if(missionBrain)missionBrain.zoomBy(1/1.15)});
 if($("mc-fit"))$("mc-fit").addEventListener("click", function(){if(missionBrain)missionBrain.fit()});
}
function bindAdminChrome(){
 document.querySelectorAll("[data-jump]").forEach(function(btn){
  btn.addEventListener("click", function(){setView(btn.getAttribute("data-jump"))});
 });
 if($("admin-filter-clear"))$("admin-filter-clear").addEventListener("click", clearAdminFilters);
 if($("mc-filter-clear"))$("mc-filter-clear").addEventListener("click", function(){
  missionKpi="";
  setWallFilter("all");
  setMissionFilter("all");
  if($("mc-filter-banner"))$("mc-filter-banner").classList.add("hide");
  if(missionModel)paintMissionKpis(missionModel);
 });
}
function bindPhase1(){
 fillServiceBot();
 $("svcnew").addEventListener("click", function(){openServiceEditor(null)});
 $("svceditopen").addEventListener("click", function(){if(currentService)openServiceEditor(currentService)});
 $("svcsave").addEventListener("click", saveService);
 $("svceditclose").addEventListener("click", closeServiceEditor);
 ["svcpause","svcslug","svccode","svcname","svctype","svcbot","svclive","svcstaging","svcrepo","svcdns","svcsupabase","svctier","svcinterval","svcdegraded","svcdown","svcnotes","svcactive","svchealthcare","svcattach"].forEach(function(id){
  var node=$(id); if(!node)return;
  node.addEventListener("input", function(){clearServiceFormError(); $("svcformmsg").textContent=""});
  node.addEventListener("change", function(){clearServiceFormError(); $("svcformmsg").textContent=""});
 });
 $("fsvctype").addEventListener("change", loadServiceView);
 $("fneed").addEventListener("change", loadServiceView);
 ["fsvcstatus","fsvctier","fsvcprovider"].forEach(function(id){
  if($(id))$(id).addEventListener("change", paintServices);
 });
 if($("fhealthcare"))$("fhealthcare").addEventListener("change", paintServices);
 if($("fsvcq"))$("fsvcq").addEventListener("input", paintServices);
 $("svcclear").addEventListener("click", function(){
  $("fsvctype").value="";
  $("fneed").checked=false;
  if($("fsvcstatus"))$("fsvcstatus").value="";
  if($("fsvctier"))$("fsvctier").value="";
  if($("fsvcprovider"))$("fsvcprovider").value="";
  if($("fhealthcare"))$("fhealthcare").checked=false;
  if($("fsvcq"))$("fsvcq").value="";
  loadServiceView();
 });
 $("svcback").addEventListener("click", function(){closeSiteDrawer(); paintServices();});
 document.querySelectorAll("#v-service .tabs button[data-dtab]").forEach(function(b){
  b.addEventListener("click", function(){setSiteDrawerTab(b.dataset.dtab)});
 });
 $("hvsave").addEventListener("click", saveHealth);
 if($("svcmaintsave"))$("svcmaintsave").addEventListener("click", saveServiceMaintenance);
 if($("svcmaintpkg"))$("svcmaintpkg").addEventListener("change", function(){if($("svcmaintmsg"))$("svcmaintmsg").textContent=""});
 if($("svcmaintnotes"))$("svcmaintnotes").addEventListener("input", function(){if($("svcmaintmsg"))$("svcmaintmsg").textContent=""});
 document.querySelectorAll("#v-service .tabs button[data-stab]").forEach(function(b){b.addEventListener("click", function(){serviceTab=b.dataset.stab; loadServicePanels()})});
 ["wfservice","wfstatus","wfkind","wfassign"].forEach(function(id){$(id).addEventListener("change", function(){if(view==="work"){workOffset=0;loadWorkItems()}})});
 $("wclear").addEventListener("click", function(){workOffset=0;$("wfservice").value=""; $("wfstatus").value=""; $("wfkind").value=""; $("wfassign").value=""; if($("wq"))$("wq").value=""; loadWorkItems()});
 $("wq").addEventListener("input", function(){if(view!=="work")return; workOffset=0; loadWorkItems()});
 $("wprev").addEventListener("click", function(){var win=hd.pageWindow(workTotal,$("wpagesize").value,workOffset); if(!win.hasPrev)return; workOffset=Math.max(0,workOffset-win.limit); loadWorkItems()});
 $("wnext").addEventListener("click", function(){var win=hd.pageWindow(workTotal,$("wpagesize").value,workOffset); if(!win.hasNext)return; workOffset=workOffset+win.limit; loadWorkItems()});
 $("wpagesize").addEventListener("change", function(){workOffset=0; if(view==="work")loadWorkItems()});
 $("pfstatus").addEventListener("change", function(){if(view==="projects")loadProjects()});
 $("pclear").addEventListener("click", function(){$("pfstatus").value=""; loadProjects()});
 $("psave").addEventListener("click", saveProject);
 $("pnew").addEventListener("click", resetProjectForm);
 $("ops-generate").addEventListener("click", generateOpsMaintenance);
 $("staleretry").addEventListener("click", retryLoads);
 $("wcheckadd").addEventListener("click", function(){
  var added=hd.addChecklistItem(draftChecklist, $("wchecktext").value);
  if(!added.ok){$("wmsg").textContent=added.error; return}
  draftChecklist=added.items; $("wchecktext").value="";
  renderChecklist($("wchecks"), draftChecklist, toggleWorkCheck);
  if(editingWork&&editingWork.id)saveWorkChecklist();
 });
 $("wsave").addEventListener("click", saveWorkItem);
 $("wnew").addEventListener("click", resetWorkForm);
 $("wcommentadd").addEventListener("click", addWorkComment);
 $("wup").addEventListener("click", function(){if(!editingWork){$("wfmsg").textContent="Save the work item first."; return} uploadPrivateFile($("wfile"), {workItemId:editingWork.id}, $("wfmsg"))});
 $("whsend").addEventListener("click", sendWorkHandoff);
 $("whdestructive").addEventListener("change", function(){$("whdest").classList.toggle("hide", !this.checked)});
 ["rfservice","rfenv"].forEach(function(id){$(id).addEventListener("change", function(){if(view==="releases")loadReleases()})});
 $("rclear").addEventListener("click", function(){$("rfservice").value=""; $("rfenv").value=""; loadReleases()});
 $("rcheckadd").addEventListener("click", function(){
  var added=hd.addChecklistItem(releaseChecks, $("rchecktext").value);
  if(!added.ok){$("rmsg").textContent=added.error; return}
  releaseChecks=added.items; $("rchecktext").value="";
  renderChecklist($("rchecks"), releaseChecks, toggleReleaseCheck);
 });
 $("rsave").addEventListener("click", saveRelease);
 $("rnew").addEventListener("click", resetReleaseForm);
 $("mcheckadd").addEventListener("click", function(){
  var added=hd.addChecklistItem(maintChecks, $("mchecktext").value);
  if(!added.ok){$("mmsg").textContent=added.error; return}
  maintChecks=added.items; $("mchecktext").value="";
  renderChecklist($("mchecks"), maintChecks, toggleMaintCheck);
 });
 $("msave").addEventListener("click", saveMaintenance);
 $("mnew").addEventListener("click", resetMaintenanceForm);
 $("mgenerate").addEventListener("click", generateMaintenance);
 $("tup").addEventListener("click", function(){if(!current)return; uploadPrivateFile($("tfile"), {ticketId:current.id}, $("tmsg"))});
 if($("fassignee"))$("fassignee").addEventListener("change", function(){ticketOffset=0; loadTickets()});
 if($("jobsperson"))$("jobsperson").addEventListener("change", function(){if(view==="jobs")loadMyJobs()});
 if($("wassignme"))$("wassignme").addEventListener("click", function(){
  if(!canAssign()||!me)return;
  $("wassign").value=me.staffId;
  if(editingWork&&editingWork.id)assignWorkItem(editingWork, me.staffId);
 });
 if($("dassignme"))$("dassignme").addEventListener("click", function(){
  if(!canAssign()||!me||!current)return;
  $("dassign").value=me.staffId;
  $("dassign").dispatchEvent(new Event("change"));
 });
 resetWorkForm(); resetReleaseForm(); resetMaintenanceForm(); resetProjectForm();
}
async function staffAuthHeaders(){
 var sess=await sb.auth.getSession();
 var token=sess&&sess.data&&sess.data.session&&sess.data.session.access_token;
 if(!token)return null;
 return { Authorization:"Bearer "+token, apikey:SB_KEY, "Content-Type":"application/json" };
}
async function postStaffFunction(url, body){
 var headers, res, json;
 headers=await staffAuthHeaders();
 if(!headers)return { error:"Sign in again to continue.", missing:false, data:null };
 try{
  res=await fetch(url, { method:"POST", headers:headers, body:JSON.stringify(body||{}) });
 }catch(e){
  return { error:"Could not reach that staff endpoint.", missing:false, data:null };
 }
 json=await res.json().catch(function(){return {};});
 if(res.status===404)return { error:"not found", missing:true, data:null, status:404 };
 if(res.status<200||res.status>=300)return { error:(json&& (json.error||json.message))||"Request failed.", missing:false, data:json, status:res.status };
 return { error:null, missing:false, data:json, status:res.status };
}
function closeJourneyEditor(){
 if(!$("journeyedit"))return;
 $("journeyedit").classList.add("off");
 if((!$("detail")||$("detail").classList.contains("off"))&&(!($("svcedit")&&!$("svcedit").classList.contains("off")))&&!siteDrawerOpen()&&(!($("shotview")&&!$("shotview").classList.contains("off"))))$("scrim").classList.add("hide");
 if(journeyFocus&&typeof journeyFocus.focus==="function")journeyFocus.focus();
 journeyFocus=null;
 editingJourney=null;
}
function openJourneyEditor(journey, row){
 if(!canCatalog()||!row)return;
 editingJourney=journey||{ service_id: row.id };
 $("journeyedittitle").textContent=journey?"Edit journey":"Create journey";
 $("journeyname").value=journey?(journey.name||""):"";
 $("journeykey").value=journey?(journey.journey_key||""):"";
 $("journeytemplate").value=journey&&journey.template?journey.template:"tpl01_contact_form";
 $("journeytarget").value=journey?(journey.target_url||row.live_url||""):(row.live_url||"");
 $("journeyinterval").value=journey&&journey.interval_minutes!=null?String(journey.interval_minutes):"360";
 $("journeyenabled").checked=!!(journey&&journey.enabled===true);
 $("journeyformerr").textContent="";
 $("journeyformerr").classList.add("hide");
 $("journeyformmsg").textContent="";
 journeyFocus=document.activeElement;
 $("journeyedit").classList.remove("off");
 $("scrim").classList.remove("hide");
 $("journeyedit").focus();
}
async function saveJourney(){
 var check, r, row;
 if(!canCatalog()||!currentService)return;
 check=hd.validateJourneyEditor({
  id:editingJourney&&editingJourney.id,
  serviceId:currentService.id,
  name:$("journeyname").value,
  journeyKey:$("journeykey").value,
  template:$("journeytemplate").value,
  targetUrl:$("journeytarget").value,
  intervalMinutes:$("journeyinterval").value,
  enabled:$("journeyenabled").checked
 });
 if(!check.ok){$("journeyformerr").textContent=check.errors[0]; $("journeyformerr").classList.remove("hide"); return}
 $("journeyformerr").classList.add("hide");
 $("journeysave").disabled=true;
 r=await sb.rpc("staff_upsert_customer_journey", hd.staffUpsertJourneyArgs(check));
 $("journeysave").disabled=false;
 if(r.error){
  $("journeyformerr").textContent=hd.rpcMissing(r.error)?"Journey controls are not available on this backend yet.":(hd.rpcErrorMessage(r.error)||"Could not save the journey.");
  $("journeyformerr").classList.remove("hide");
  return;
 }
 $("journeyformmsg").textContent=check.id?"Journey saved.":"Journey created.";
 row=currentService;
 closeJourneyEditor();
 if(row)await loadDrawerJourneys(row);
}
async function deleteJourney(journey, row){
 var r;
 if(!journey||!journey.id||!canCatalog())return;
 if(!confirm("Delete journey "+(journey.name||journey.journey_key||"this journey")+"? This cannot be undone."))return;
 r=await sb.rpc("staff_delete_customer_journey", hd.staffDeleteJourneyArgs(journey.id));
 if(r.error){
  setFlowMessage(hd.rpcMissing(r.error)?"Journey delete is not available on this backend yet.":(hd.rpcErrorMessage(r.error)||"Could not delete the journey."));
  return;
 }
 setFlowMessage("Journey deleted.");
 if(row)await loadDrawerJourneys(row);
}
async function runJourneyNow(journey){
 var r, status;
 if(!journey||!journey.id)return;
 setFlowMessage("Requesting a journey run...");
 r=await postStaffFunction(hd.staffRunJourneyNowUrl(SB_URL), { journey_id: journey.id });
 if(r.error){
  setFlowMessage(r.missing?"Run now is not available on this backend yet.":(r.error||"Could not start the journey."));
  return;
 }
 status=hd.journeyRunStatusLabel(r.data&& (r.data.mode||r.data.status||r.data.state));
 if(status!=="queued"&&status!=="triggered"){
  setFlowMessage("Journey run returned status: "+(status||"unknown")+".");
  return;
 }
 setFlowMessage("Journey run "+status+".");
}
function paintJourneyRuns(box, rows, journey){
 if(!box)return;
 box.textContent="";
 if(!rows||!rows.length){box.appendChild(el("p","No journey runs recorded yet.","note")); return;}
 rows.forEach(function(run){
  var line=el("div", null, "journey-run");
  var shot;
  line.appendChild(el("div", (run.status||"unknown")+" · "+(run.duration_ms!=null?String(run.duration_ms)+" ms":"duration unknown"), "note"));
  if(run.failed_step)line.appendChild(el("div", "Failed step: "+run.failed_step, "note"));
  line.appendChild(el("div", hd.formatBrisbane(run.finished_at||run.started_at), "note"));
  if(run.screenshot_path){
   shot=el("button", "View screenshot", "btn sec");
   shot.type="button";
   shot.addEventListener("click", function(){openJourneyScreenshot(run, journey)});
   line.appendChild(shot);
  }
  box.appendChild(line);
 });
}
async function loadJourneyRuns(journey, card){
 var r, box;
 if(!journey||!journey.id)return;
 r=await sb.rpc("staff_list_journey_runs", hd.staffListJourneyRunsArgs(journey.id, 20));
 box=$("journey-runs-"+journey.id)|| (card&&card.querySelector(".journey-runs"));
 if(r.error){
  if(box){box.textContent=""; box.appendChild(el("p", hd.rpcMissing(r.error)?"Journey run history is not available on this backend yet.":"Could not load journey runs.", "note"));}
  return;
 }
 journeyRuns[journey.id]=r.data||[];
 paintJourneyRuns(box, journeyRuns[journey.id], journey);
}
function closeShotView(){
 if(!$("shotview"))return;
 $("shotview").classList.add("off");
 if($("shotimage")){$("shotimage").hidden=true; $("shotimage").removeAttribute("src");}
 if((!$("detail")||$("detail").classList.contains("off"))&&(!($("svcedit")&&!$("svcedit").classList.contains("off")))&&(!($("journeyedit")&&!$("journeyedit").classList.contains("off")))&&!siteDrawerOpen())$("scrim").classList.add("hide");
}
async function openJourneyScreenshot(run, journey){
 var r, url;
 if(!run||!run.id)return;
 r=await postStaffFunction(hd.staffJourneyEvidenceUrl(SB_URL), { run_id: run.id });
 url=r.data&&hd.staffSignedDownloadUrl(SB_URL, r.data.url);
 if(r.error||!url){
  setFlowMessage(r.missing?"Journey screenshots are not available on this backend yet.":"Could not open that screenshot.");
  return;
 }
 $("shotimage").src=url;
 $("shotimage").hidden=false;
 $("shotimage").alt="Journey screenshot for "+((journey&&journey.name)||"journey");
 $("shotview").classList.remove("off");
 $("scrim").classList.remove("hide");
 $("shotview").focus();
}
function selectedAlertIds(){
 var ids=[];
 document.querySelectorAll("#alertrows input[type=checkbox]:checked").forEach(function(node){
  if(node.value)ids.push(node.value);
 });
 return ids;
}
function paintAlerts(){
 var body=$("alertrows"), empty=$("alertempty"), count=$("n-alerts");
 if(!body)return;
 body.textContent="";
 if(count)count.textContent=String(hd.unacknowledgedAlertCount(alertRows));
 if(alertState==="missing"){
  if($("alertmsg"))$("alertmsg").textContent="Alert listing is not available on this backend yet.";
  if(empty)empty.classList.add("hide");
  return;
 }
 if(alertState==="error"){
  if($("alertmsg"))$("alertmsg").textContent="Could not load alerts.";
  return;
 }
 (alertRows||[]).forEach(function(row){
  var tr=document.createElement("tr");
  var check=document.createElement("input");
  var ack;
  check.type="checkbox";
  check.value=row.id||"";
  check.setAttribute("aria-label", "Select alert "+(row.kind||row.id||""));
  tr.appendChild(el("td")).appendChild(check);
  tr.appendChild(el("td", row.kind||"-"));
  tr.appendChild(el("td", row.status||"-"));
  tr.appendChild(el("td", hd.formatBrisbane(row.created_at)));
  tr.appendChild(el("td", row.acknowledged_at?hd.formatBrisbane(row.acknowledged_at):"Unacknowledged"));
  ack=el("button", "Acknowledge", "btn sec");
  ack.type="button";
  ack.disabled=!!row.acknowledged_at;
  ack.addEventListener("click", function(){acknowledgeAlert(row)});
  tr.appendChild(el("td")).appendChild(ack);
  body.appendChild(tr);
 });
 if(empty)empty.classList.toggle("hide", (alertRows||[]).length>0);
 paintAlertKpis();
}
function paintAlertKpis(){
 var host=$("alert-kpis");
 if(!host)return;
 host.textContent="";
 var rows=alertRows||[];
 var unack=rows.filter(function(row){return !row.acknowledged_at}).length;
 var failed=rows.filter(function(row){return row.status==="failed"}).length;
 [
  {id:"alert-all", label:"All alerts", value:rows.length, key:"all"},
  {id:"alert-unack", label:"Unacknowledged alerts", value:unack, key:"unack"},
  {id:"alert-failed", label:"Failed alerts", value:failed, key:"failed"}
 ].forEach(function(item){
  paintStatButton(host, item, alertKpi===item.key, function(){
   alertKpi=alertKpi===item.key?"":item.key;
   if($("falertunack"))$("falertunack").checked=alertKpi==="unack"||!alertKpi;
   if($("falertstatus"))$("falertstatus").value=alertKpi==="failed"?"failed":"";
   paintAdminBanner(alertKpi?("Showing "+item.label.toLowerCase()+"."):"");
   loadAlerts();
  });
 });
}
async function loadAlerts(){
 var r;
 if(!me||!(me.role==="owner"||me.role==="agent"))return;
 r=await sb.rpc("staff_list_alerts", hd.staffListAlertsArgs($("falertstatus")&&$("falertstatus").value, $("falertunack")&&$("falertunack").checked, 100));
 if(r.error){
  alertRows=[];
  alertState=hd.rpcMissing(r.error)?"missing":"error";
  paintAlerts();
  return;
 }
 alertState="ready";
 alertRows=r.data||[];
 if($("alertmsg"))$("alertmsg").textContent="";
 paintAlerts();
}
async function acknowledgeAlert(row){
 var r;
 if(!row||!row.id)return;
 r=await sb.rpc("staff_acknowledge_alert", hd.staffAcknowledgeAlertArgs(row.id));
 if(r.error){$("alertmsg").textContent=hd.rpcErrorMessage(r.error)||"Could not acknowledge that alert."; return;}
 row.acknowledged_at=row.acknowledged_at||new Date().toISOString();
 $("alertmsg").textContent="Alert acknowledged.";
 paintAlerts();
}
async function bulkAlertAction(dismiss){
 var ids=selectedAlertIds(), r;
 if(!ids.length){$("alertmsg").textContent="Select at least one alert."; return;}
 r=await sb.rpc("staff_bulk_acknowledge_alerts", hd.staffBulkAcknowledgeAlertsArgs(ids, dismiss===true));
 if(r.error){$("alertmsg").textContent=hd.rpcMissing(r.error)?"Bulk alert actions are not available on this backend yet.":(hd.rpcErrorMessage(r.error)||"Could not update those alerts."); return;}
 alertRows=(alertRows||[]).map(function(row){
  if(ids.indexOf(row.id)<0)return row;
  return Object.assign({}, row, { acknowledged_at: row.acknowledged_at||new Date().toISOString(), dismissed: dismiss===true });
 });
 if(dismiss===true)alertRows=alertRows.filter(function(row){return ids.indexOf(row.id)<0;});
 $("alertmsg").textContent=dismiss===true?"Selected alerts dismissed.":"Selected alerts acknowledged.";
 paintAlerts();
}
function fillClientInviteServices(){
 var sel=$("clientinviteservice");
 if(!sel)return;
 sel.textContent="";
 var blank=el("option","Choose a service"); blank.value=""; sel.appendChild(blank);
 (allServices||serviceRows||[]).forEach(function(row){
  var o=el("option", row.name||row.code||"Service");
  o.value=row.id;
  sel.appendChild(o);
 });
}
function paintClientDirectory(){
 var body=$("clientrows"), empty=$("clientempty");
 if(!body)return;
 body.textContent="";
 if(clientDirectoryState==="missing"){
  if($("clientdirmsg"))$("clientdirmsg").textContent="Client directory listing is not available on this backend yet.";
  if(empty)empty.classList.add("hide");
  return;
 }
 if(clientDirectoryState==="error"){
  if($("clientdirmsg"))$("clientdirmsg").textContent="Could not load the client directory.";
  return;
 }
 (clientDirectory||[]).forEach(function(client){
  var tr=document.createElement("tr");
  var actions=el("div", null, "client-row-actions");
  var resend, suspend, reactivate, revoke, accessBtn;
  var labels=hd.assignedServiceLabels(client, client.access||[], allServices||serviceRows);
  var assigned=hd.assignedClientServices(client);
  tr.appendChild(el("td", client.email||"-"));
  tr.appendChild(el("td", client.display_name||"-"));
  tr.appendChild(el("td", client.status||"-"));
  tr.appendChild(el("td", labels.length?labels.join(", "):"-"));
  tr.appendChild(el("td", hd.formatBrisbane(client.invited_at)));
  tr.appendChild(el("td", hd.formatBrisbane(client.activated_at)));
  tr.appendChild(el("td", hd.formatBrisbane(client.last_seen_at)));
  if(canCatalog()&&client.id){
   resend=el("button", "Resend invite", "btn sec");
   resend.type="button";
   resend.addEventListener("click", function(){resendClientInvite(client)});
   actions.appendChild(resend);
   if(client.status==="suspended"){
    reactivate=el("button", "Reactivate", "btn sec");
    reactivate.type="button";
    reactivate.addEventListener("click", function(){setClientStatus(client, "active")});
    actions.appendChild(reactivate);
   }else{
    suspend=el("button", "Suspend", "btn sec");
    suspend.type="button";
    suspend.addEventListener("click", function(){setClientStatus(client, "suspended")});
    actions.appendChild(suspend);
    revoke=el("button", "Revoke", "btn danger");
    revoke.type="button";
    revoke.addEventListener("click", function(){setClientStatus(client, "suspended")});
    actions.appendChild(revoke);
   }
   assigned.forEach(function(item){
    var serviceId=item&&item.service_id;
    if(!serviceId)return;
    accessBtn=el("button", "Toggle access", "btn sec");
    accessBtn.type="button";
    accessBtn.addEventListener("click", function(){toggleClientAccess(client, serviceId)});
    actions.appendChild(accessBtn);
   });
  }
  tr.appendChild(el("td")).appendChild(actions);
  body.appendChild(tr);
 });
 if(empty)empty.classList.toggle("hide", (clientDirectory||[]).length>0);
}
async function loadClientDirectory(){
 var r;
 if(!canCatalog())return;
 if(!(allServices||[]).length)await loadServiceChoices();
 fillClientInviteServices();
 r=await sb.rpc("staff_list_client_users", {});
 if(r.error){
  clientDirectory=[];
  clientDirectoryState=hd.rpcMissing(r.error)?"missing":"error";
  paintClientDirectory();
  return;
 }
 clientDirectoryState="ready";
 clientDirectory=r.data||[];
 paintClientDirectory();
}
async function inviteDirectoryClient(){
 var check, r, serviceId;
 if(!canCatalog())return;
 serviceId=$("clientinviteservice")&&$("clientinviteservice").value;
 check=hd.validateClientInvite({
  email:$("clientinviteemail")&&$("clientinviteemail").value,
  displayName:$("clientinvitename")&&$("clientinvitename").value,
  serviceId:serviceId
 });
 if(!check.ok){$("clientinvitemsg").textContent=check.errors[0]; return;}
 r=await postStaffFunction(hd.staffInviteClientUrl(SB_URL), hd.staffInviteClientBody(check));
 if(r.error){
  $("clientinvitemsg").textContent=r.missing?"Client invite email is not available on this backend yet.":(r.error||"Could not invite that client.");
  return;
 }
 $("clientinvitemsg").textContent=hd.inviteEmailResultMessage(r.data);
 loadClientDirectory();
}
async function resendClientInvite(client){
 var r;
 if(!client||!client.email||!canCatalog())return;
 r=await postStaffFunction(hd.staffInviteClientUrl(SB_URL), hd.staffInviteClientBody({ email: client.email, resendOnly: true }));
 if(r.error){
  $("clientdirmsg").textContent=r.missing?"Client invite email is not available on this backend yet.":(r.error||"Could not resend that invite.");
  return;
 }
 $("clientdirmsg").textContent=hd.inviteEmailResultMessage(r.data);
}
async function setClientStatus(client, status){
 var r;
 if(!client||!client.id||!canCatalog())return;
 if(!confirm((status==="suspended"?"Suspend":"Reactivate")+" portal access for "+(client.email||"this client")+"?"))return;
 r=await sb.rpc("staff_set_client_status", hd.staffSetClientStatusArgs(client.id, status));
 if(r.error){$("clientdirmsg").textContent=hd.rpcErrorMessage(r.error)||"Could not update that client."; return;}
 $("clientdirmsg").textContent="Client status updated.";
 loadClientDirectory();
}
async function toggleClientAccess(client, serviceId){
 var r, revoked;
 if(!client||!client.id||!serviceId||!canCatalog())return;
 revoked=hd.assignedClientServices(client).some(function(item){return item&&item.service_id===serviceId;});
 r=await sb.rpc("staff_set_client_access", hd.staffSetClientAccessArgs(client.id, serviceId, revoked));
 if(r.error){$("clientdirmsg").textContent=hd.rpcErrorMessage(r.error)||"Could not update service access."; return;}
 $("clientdirmsg").textContent=revoked?"Service access revoked.":"Service access restored.";
 loadClientDirectory();
}
function bindBatch1(){
 if($("journeysave"))$("journeysave").addEventListener("click", saveJourney);
 if($("journeyeditclose"))$("journeyeditclose").addEventListener("click", closeJourneyEditor);
 if($("shotclose"))$("shotclose").addEventListener("click", closeShotView);
 if($("alertreload"))$("alertreload").addEventListener("click", loadAlerts);
 if($("falertstatus"))$("falertstatus").addEventListener("change", loadAlerts);
 if($("falertunack"))$("falertunack").addEventListener("change", loadAlerts);
 if($("alertbulkack"))$("alertbulkack").addEventListener("click", function(){bulkAlertAction(false)});
 if($("alertbulkdismiss"))$("alertbulkdismiss").addEventListener("click", function(){bulkAlertAction(true)});
 if($("clientinvitebtn"))$("clientinvitebtn").addEventListener("click", inviteDirectoryClient);
}
bindPhase1();
bindBatch1();
bindMission();
bindAdminChrome();
window.hdStaffBridge={
 sb:function(){return sb},
 me:function(){return me},
 canWrite:canWrite,
 isOwner:isOwner,
 services:function(){return allServices},
 staff:function(){return staff},
 tickets:function(){return tickets},
 currentTicket:function(){return current},
 currentService:function(){return currentService},
 reloadTickets:loadTickets
};
sb.auth.onAuthStateChange(function(ev){if(ev==="SIGNED_OUT"&&me){me=null}});
boot().catch(function(){show("login")});
})();
