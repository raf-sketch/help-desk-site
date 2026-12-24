(function () {
  var q = document.getElementById("q");
  var list = document.getElementById("list");
  var none = document.getElementById("none");
  var tabs = document.querySelectorAll("[data-faq-tab]");
  var group = "all";
  if (!q || !list) return;

  function apply() {
    var t = q.value.toLowerCase().trim();
    var any = false;
    list.querySelectorAll("section").forEach(function (s) {
      var sectionGroup = s.getAttribute("data-faq-group") || "clients";
      var groupOk = group === "all" || group === sectionGroup;
      var n = 0;
      s.querySelectorAll("details").forEach(function (d) {
        var m = groupOk && (!t || d.textContent.toLowerCase().indexOf(t) > -1);
        d.hidden = !m;
        if (m) n += 1;
        if (t && m) d.open = true;
        if (!t) d.open = false;
      });
      s.hidden = n === 0;
      if (n) any = true;
    });
    if (none) none.hidden = any;
  }

  q.addEventListener("input", apply);
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      group = btn.getAttribute("data-faq-tab") || "all";
      tabs.forEach(function (peer) {
        peer.setAttribute("aria-pressed", peer === btn ? "true" : "false");
      });
      apply();
    });
  });
})();
