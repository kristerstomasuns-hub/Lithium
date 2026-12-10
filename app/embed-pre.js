// Website demo: always User mode, whatever this browser stored before.
(function () {
  try {
    Object.keys(localStorage).forEach(function (k) { if (/mode/i.test(k)) localStorage.removeItem(k); });
    localStorage.setItem("lithium.mode.v1", "user");
  } catch (e) {}
  document.documentElement.dataset.mode = "user";
})();
