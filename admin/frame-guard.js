(function () {
  if (window.top !== window.self) {
    try {
      window.top.location = window.self.location;
    } catch (e) {
      return;
    }
  }
  document.documentElement.style.display = "block";
})();
