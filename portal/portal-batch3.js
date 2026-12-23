/* Client portal restore requests and white-label branding. */
(function (root) {
  var SB_URL = "https://otzizwvltiiaaimjnwzd.supabase.co";
  var COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  var TARGET_TYPES = ["database", "storage", "full_site", "config"];
  var POINT_MAX = 120;
  var REASON_MAX = 2000;

  var bound = false;
  var client = null;
  var currentServiceId = "";
  var requests = [];

  function $(id) { return document.getElementById(id); }

  function el(tag, text, cls) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function asRows(value) {
    if (Array.isArray(value)) return value.filter(function (row) { return row && typeof row === "object"; });
    if (value && typeof value === "object" && Array.isArray(value.requests)) return asRows(value.requests);
    if (value && typeof value === "object" && Array.isArray(value.rows)) return asRows(value.rows);
    return [];
  }

  function asString(value) {
    return value == null ? "" : String(value).trim();
  }

  function httpsUrl(value) {
    var raw = asString(value);
    if (!raw) return "";
    try {
      var parsed = new URL(raw);
      if (parsed.protocol !== "https:") return "";
      return parsed.toString();
    } catch (err) {
      return "";
    }
  }

  function allowedLogoUrl(value) {
    var url = httpsUrl(value);
    if (!url) return "";
    try {
      var parsed = new URL(url);
      if (parsed.origin === SB_URL || parsed.origin === location.origin) return url;
    } catch (err) {
      return "";
    }
    return "";
  }

  function hexColor(value) {
    var raw = asString(value);
    return raw && COLOR_RE.test(raw) ? raw : "";
  }

  function restoreRequestList(value) {
    return asRows(value).map(function (row) {
      var src = asObject(row);
      return {
        id: asString(src.id),
        serviceId: asString(src.service_id),
        targetType: asString(src.target_type),
        pointInTimeLabel: asString(src.point_in_time_label),
        reason: src.reason == null ? "" : String(src.reason),
        status: asString(src.status) || "pending"
      };
    });
  }

  function clientRestoreArgs(input) {
    var src = asObject(input);
    var type = asString(src.targetType);
    var point = asString(src.pointInTimeLabel);
    var reason = src.reason == null ? "" : String(src.reason).trim();
    if (!asString(src.serviceId)) return { ok: false, error: "Choose a service." };
    if (TARGET_TYPES.indexOf(type) < 0) return { ok: false, error: "Choose a valid restore target type." };
    if (!point) return { ok: false, error: "Enter a point-in-time label." };
    if (point.length > POINT_MAX) return { ok: false, error: "Point-in-time label must be 120 characters or fewer." };
    if (!reason) return { ok: false, error: "Enter a reason for the restore request." };
    if (reason.length > REASON_MAX) return { ok: false, error: "Reason must be 2000 characters or fewer." };
    return {
      ok: true,
      args: {
        p_service_id: asString(src.serviceId),
        p_target_type: type,
        p_point_in_time_label: point,
        p_reason: reason
      }
    };
  }

  function portalBrandingView(payload) {
    var src = asObject(payload);
    var nested = asObject(src.data);
    var body = Object.keys(nested).length ? nested : src;
    return {
      brandName: asString(body.brand_name),
      logoUrl: allowedLogoUrl(body.logo_url),
      supportDomain: asString(body.support_domain),
      primaryColor: hexColor(body.primary_color),
      showPoweredByArke: body.show_powered_by_arke === true
    };
  }

  function honestError(error, fallback) {
    if (error && error.message) return String(error.message);
    return fallback || "Something went wrong.";
  }

  function setMsg(id, text) {
    var node = $(id);
    if (node) node.textContent = text || "";
  }

  function applyBranding(view) {
    var brand = view || {};
    if (brand.primaryColor) {
      document.documentElement.style.setProperty("--brand-primary", brand.primaryColor);
      document.documentElement.style.setProperty("--coral", brand.primaryColor);
    }
    if (brand.brandName) {
      document.querySelectorAll(".brand span").forEach(function (node) {
        node.textContent = brand.brandName;
      });
      document.title = brand.brandName + " | Client portal";
    }
    if (brand.logoUrl) {
      document.querySelectorAll(".brand").forEach(function (node) {
        var existing = node.querySelector("img.brand-logo");
        if (!existing) {
          existing = document.createElement("img");
          existing.className = "brand-logo";
          existing.alt = "";
          node.insertBefore(existing, node.firstChild);
        }
        existing.src = brand.logoUrl;
        var mark = node.querySelector(".mark");
        if (mark) mark.setAttribute("hidden", "hidden");
      });
    }
    var support = $("portal-support-domain");
    if (support) {
      support.textContent = brand.supportDomain ? ("Support: " + brand.supportDomain) : "";
      support.classList.toggle("hide", !brand.supportDomain);
    }
    var powered = $("portal-powered-by");
    if (powered) {
      powered.textContent = brand.showPoweredByArke ? "Powered by Arke" : "";
      powered.classList.toggle("hide", !brand.showPoweredByArke);
    }
  }

  function paintRequests() {
    var host = $("portal-restore-list");
    if (!host) return;
    host.textContent = "";
    if (!requests.length) {
      host.appendChild(el("p", "No restore requests for this organisation yet.", "note"));
      return;
    }
    requests.forEach(function (row) {
      var card = el("article", null, "restore-card");
      card.appendChild(el("b", row.status || "pending"));
      card.appendChild(el("p", (row.targetType || "target") + " · " + (row.pointInTimeLabel || "No point-in-time label"), "note"));
      if (row.reason) card.appendChild(el("p", row.reason));
      host.appendChild(card);
    });
  }

  async function loadBranding() {
    if (!client) return;
    var r = await client.rpc("client_get_portal_branding");
    if (r.error) return;
    applyBranding(portalBrandingView(r.data));
  }

  async function loadRequests() {
    if (!client) return;
    var r = await client.rpc("client_list_restore_requests", { p_service_id: currentServiceId || null, p_limit: 50 });
    if (r.error) {
      requests = [];
      paintRequests();
      setMsg("portal-restore-msg", honestError(r.error, "Could not load restore requests."));
      return;
    }
    requests = restoreRequestList(r.data);
    paintRequests();
    setMsg("portal-restore-msg", "");
  }

  async function submitRequest(ev) {
    if (ev) ev.preventDefault();
    if (!client) return;
    var check = clientRestoreArgs({
      serviceId: currentServiceId,
      targetType: $("portal-restore-type") && $("portal-restore-type").value,
      pointInTimeLabel: $("portal-restore-point") && $("portal-restore-point").value,
      reason: $("portal-restore-reason") && $("portal-restore-reason").value
    });
    if (!check.ok) { setMsg("portal-restore-msg", check.error); return; }
    setMsg("portal-restore-msg", "Submitting restore request...");
    var r = await client.rpc("client_submit_restore_request", check.args);
    if (r.error) { setMsg("portal-restore-msg", honestError(r.error, "Could not submit the restore request.")); return; }
    if ($("portal-restore-point")) $("portal-restore-point").value = "";
    if ($("portal-restore-reason")) $("portal-restore-reason").value = "";
    await loadRequests();
    setMsg("portal-restore-msg", "Restore request submitted.");
  }

  function bind(sb) {
    client = sb || client;
    if (bound) return;
    bound = true;
    if ($("portal-restore-form")) $("portal-restore-form").addEventListener("submit", submitRequest);
  }

  async function afterSignIn(sb) {
    client = sb || client;
    await loadBranding();
    await loadRequests();
  }

  function onService(serviceId) {
    currentServiceId = serviceId || "";
    loadRequests();
  }

  root.PortalBatch3 = {
    bind: bind,
    afterSignIn: afterSignIn,
    onService: onService,
    SB_URL: SB_URL
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
