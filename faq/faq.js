(function () {
  var q = document.getElementById("q");
  var secs = document.querySelectorAll("#list section");
  var none = document.getElementById("none");
  if (!q) return;
  q.addEventListener("input", function () {
    var t = q.value.toLowerCase().trim();
    var any = false;
    secs.forEach(function (s) {
      var n = 0;
      s.querySelectorAll("details").forEach(function (d) {
        var m = !t || d.textContent.toLowerCase().indexOf(t) > -1;
        d.hidden = !m;
        if (m) n += 1;
        if (t && m) d.open = true;
        if (!t) d.open = false;
      });
      s.hidden = n === 0;
      if (n) any = true;
    });
    if (none) none.hidden = any;
  });
})();
