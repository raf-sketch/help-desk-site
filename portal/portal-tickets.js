/* Client portal ticketing: list, thread, reply, and new ticket with attachments. */
(function (root) {
  var portal = root.portal;
  if (!portal) return;

  var SB_KEY = "sb_publishable_fql1Vg_wAQEVObE493RkEg_ItB3ToVi";
  var bound = false;
  var sb = null;
  var currentServiceId = "";
  var tickets = [];
  var openId = "";

  function $(id) { return document.getElementById(id); }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function asRows(value) {
    return portal.asRows ? portal.asRows(value) : (Array.isArray(value) ? value : []);
  }

  function ticketRow(row) {
    var src = row && typeof row === "object" ? row : {};
    return {
      id: String(src.id || src.ticket_id || ""),
      number: String(src.number || ""),
      subject: String(src.subject || ""),
      status: String(src.status || ""),
      priority: String(src.priority || "normal"),
      updatedAt: src.updated_at || src.updatedAt || "",
      body: src.body == null ? "" : String(src.body)
    };
  }

  function messageRow(row) {
    var src = row && typeof row === "object" ? row : {};
    return {
      id: String(src.id || ""),
      body: src.body == null ? "" : String(src.body),
      direction: String(src.direction || ""),
      createdAt: src.created_at || "",
      author: String(src.author_name || src.author_email || src.direction || "Message")
    };
  }

  function setMsg(id, text) {
    var node = $(id);
    if (node) node.textContent = text || "";
  }

  function paintList() {
    var host = $("portal-ticket-list");
    if (!host) return;
    host.textContent = "";
    if (!tickets.length) {
      host.appendChild(el("p", "No tickets for this service yet.", "note"));
      return;
    }
    tickets.forEach(function (row) {
      var btn = el("button", null, "ticket-row");
      btn.type = "button";
      btn.appendChild(el("b", (row.number || "Ticket") + " · " + (row.subject || "No subject")));
      btn.appendChild(el("span", (row.status || "open") + " · " + (row.priority || "normal") + " · " + portal.formatBrisbane(row.updatedAt), "note"));
      btn.addEventListener("click", function () { openTicket(row.id); });
      host.appendChild(btn);
    });
  }

  async function loadTickets(serviceId) {
    currentServiceId = serviceId || "";
    var panel = $("portal-tickets");
    if (!panel) return;
    if (!currentServiceId) {
      panel.classList.add("hide");
      return;
    }
    panel.classList.remove("hide");
    setMsg("portal-ticket-msg", "Loading tickets...");
    var r = await sb.rpc("client_list_tickets", { p_service_id: currentServiceId, p_limit: 50 });
    if (r.error) {
      tickets = [];
      paintList();
      setMsg("portal-ticket-msg", "Could not load tickets for this service.");
      return;
    }
    tickets = asRows(r.data).map(ticketRow).filter(function (row) { return row.id; });
    paintList();
    setMsg("portal-ticket-msg", "");
    if (openId) openTicket(openId);
  }

  async function openTicket(ticketId) {
    openId = ticketId || "";
    var thread = $("portal-ticket-thread");
    if (!thread || !openId) return;
    thread.classList.remove("hide");
    thread.textContent = "";
    thread.appendChild(el("p", "Loading ticket...", "note"));
    var r = await sb.rpc("client_ticket_detail", { p_ticket_id: openId });
    thread.textContent = "";
    if (r.error) {
      thread.appendChild(el("p", "Could not open this ticket.", "note"));
      return;
    }
    var data = r.data && typeof r.data === "object" ? r.data : {};
    var ticket = ticketRow(data.ticket || data);
    var messages = asRows(data.messages || data.thread).map(messageRow);
    thread.appendChild(el("h3", (ticket.number || "Ticket") + ": " + (ticket.subject || "")));
    thread.appendChild(el("p", (ticket.status || "") + " · " + (ticket.priority || "normal") + " · updated " + portal.formatBrisbane(ticket.updatedAt), "note"));
    if (ticket.body) thread.appendChild(el("p", ticket.body));
    var list = el("ol", null, "ticket-thread");
    messages.forEach(function (msg) {
      var item = document.createElement("li");
      item.appendChild(el("p", msg.body));
      item.appendChild(el("p", msg.author + " · " + portal.formatBrisbane(msg.createdAt), "note"));
      list.appendChild(item);
    });
    if (!messages.length) thread.appendChild(el("p", "No replies yet.", "note"));
    else thread.appendChild(list);
    var label = el("label", "Reply");
    label.setAttribute("for", "portal-ticket-reply");
    var area = document.createElement("textarea");
    area.id = "portal-ticket-reply";
    area.rows = 4;
    area.maxLength = 4000;
    var send = el("button", "Send reply", "btn");
    send.type = "button";
    send.id = "portal-ticket-reply-send";
    send.addEventListener("click", sendReply);
    thread.appendChild(label);
    thread.appendChild(area);
    thread.appendChild(send);
    var msg = el("p", "", "note");
    msg.id = "portal-ticket-reply-msg";
    msg.setAttribute("role", "status");
    thread.appendChild(msg);
  }

  async function sendReply() {
    var body = $("portal-ticket-reply") ? $("portal-ticket-reply").value.trim() : "";
    if (!openId) return;
    if (!body) { setMsg("portal-ticket-reply-msg", "Write a reply first."); return; }
    setMsg("portal-ticket-reply-msg", "Sending...");
    var r = await sb.rpc("client_reply_ticket", { p_ticket_id: openId, p_body: body });
    if (r.error) { setMsg("portal-ticket-reply-msg", "Could not send the reply."); return; }
    setMsg("portal-ticket-reply-msg", "Reply sent.");
    await openTicket(openId);
    await loadTickets(currentServiceId);
  }

  function openNew() {
    var form = $("portal-new-ticket");
    if (form) form.classList.remove("hide");
    setMsg("portal-new-ticket-msg", "");
  }

  function closeNew() {
    var form = $("portal-new-ticket");
    if (form) form.classList.add("hide");
  }

  async function submitNew(ev) {
    if (ev) ev.preventDefault();
    if (!currentServiceId) { setMsg("portal-new-ticket-msg", "Choose a service first."); return; }
    var subject = $("portal-nt-subject") ? $("portal-nt-subject").value.trim() : "";
    var body = $("portal-nt-body") ? $("portal-nt-body").value.trim() : "";
    if (!subject) { setMsg("portal-new-ticket-msg", "Enter a subject."); return; }
    if (!body) { setMsg("portal-new-ticket-msg", "Enter the ticket details."); return; }
    var sess = await sb.auth.getSession();
    var token = sess && sess.data && sess.data.session && sess.data.session.access_token;
    if (!token) { setMsg("portal-new-ticket-msg", "Sign in again to continue."); return; }
    var form = new FormData();
    form.append("service_id", currentServiceId);
    form.append("subject", subject);
    form.append("body", body);
    var files = $("portal-nt-files") && $("portal-nt-files").files ? $("portal-nt-files").files : [];
    for (var i = 0; i < files.length; i++) form.append("attachments", files[i]);
    setMsg("portal-new-ticket-msg", "Submitting...");
    var res;
    try {
      res = await fetch(portal.SB_URL + "/functions/v1/client-create-ticket", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, apikey: SB_KEY },
        body: form
      });
    } catch (err) {
      setMsg("portal-new-ticket-msg", "Could not submit the ticket.");
      return;
    }
    var json = await res.json().catch(function () { return {}; });
    if (res.status !== 200 || json.ok === false) {
      setMsg("portal-new-ticket-msg", json.message || json.error || "Could not submit the ticket.");
      return;
    }
    setMsg("portal-new-ticket-msg", "Ticket submitted.");
    if ($("portal-nt-subject")) $("portal-nt-subject").value = "";
    if ($("portal-nt-body")) $("portal-nt-body").value = "";
    if ($("portal-nt-files")) $("portal-nt-files").value = "";
    closeNew();
    await loadTickets(currentServiceId);
  }

  function onService(serviceId) {
    openId = "";
    var thread = $("portal-ticket-thread");
    if (thread) {
      thread.textContent = "";
      thread.classList.add("hide");
    }
    loadTickets(serviceId);
  }

  function bind(client) {
    sb = client;
    if (bound) return;
    bound = true;
    if ($("portal-ticket-new")) $("portal-ticket-new").addEventListener("click", openNew);
    if ($("portal-new-ticket")) $("portal-new-ticket").addEventListener("submit", submitNew);
    if ($("portal-nt-cancel")) $("portal-nt-cancel").addEventListener("click", closeNew);
  }

  root.PortalTickets = {
    bind: bind,
    onService: onService,
    loadTickets: loadTickets
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
