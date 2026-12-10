// Website demo glue: tells the page it loaded, and hands wheel scrolling
// back to the page when the demo has nothing left to scroll.
(function () {
  "use strict";
  var root = document.documentElement;
  root.dataset.embed = "1";
  new MutationObserver(function () {
    if (root.dataset.mode !== "user") root.dataset.mode = "user";
  }).observe(root, { attributes: true, attributeFilter: ["data-mode"] });

  function scrollable(node) {
    while (node && node !== document.body) {
      var s = getComputedStyle(node);
      if ((s.overflowY === "auto" || s.overflowY === "scroll") && node.scrollHeight > node.clientHeight + 1) return node;
      node = node.parentElement;
    }
    return null;
  }
  window.addEventListener("wheel", function (e) {
    if (e.ctrlKey || e.metaKey) return;
    if (e.target.closest && e.target.closest(".monaco-editor")) return;
    var el = scrollable(e.target);
    if (el) {
      var down = e.deltaY > 0;
      var atEnd = down ? el.scrollTop + el.clientHeight >= el.scrollHeight - 1 : el.scrollTop <= 0;
      if (!atEnd) return;
    }
    var f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
    e.preventDefault();
    try { parent.postMessage({ type: "lithium-demo-scroll", top: e.deltaY * f, left: e.deltaX * f }, "*"); } catch (err) {}
  }, { passive: false });
  try { parent.postMessage({ type: "lithium-demo-ready" }, "*"); } catch (err) {}
})();
