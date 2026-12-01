/* ==========================================================================
   Website-only glue for the embedded demo.
   Loaded after app.js; never used by the desktop build.
   ========================================================================== */

(() => {
  "use strict";

  const root = document.documentElement;
  root.dataset.embed = "1";

  /* Open auto-farm.lua so the preview shows a real script straight away.
     Focus is switched off while it opens, otherwise the editor would steal
     focus and scroll the page down to the iframe on load. */
  function openEditor(tries) {
    const file = document.querySelector('.file-item[data-script="auto-farm.lua"]');
    const fallback = document.querySelector('.tab[data-tab="untitled-1"]');
    const target = file || (tries > 20 ? fallback : null);
    if (!target) {
      setTimeout(() => openEditor((tries || 0) + 1), 100);
      return;
    }
    const proto = HTMLElement.prototype;
    const originalFocus = proto.focus;
    proto.focus = function noopFocus() {};
    target.click();
    setTimeout(() => { proto.focus = originalFocus; }, 800);
  }

  requestAnimationFrame(() => requestAnimationFrame(() => openEditor(0)));

  /* An embedded app normally traps the wheel: the page behind it never
     scrolls. Hand the wheel back to the page whenever nothing inside the app
     can scroll any further. */
  function scrollableAncestor(node) {
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      const overflow = style.overflowY;
      if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight + 1) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  window.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.metaKey) {
        return;
      }

      /* Inside the code editor the wheel only ever scrolls the code: at the
         top or bottom of the script it stops instead of moving the page. */
      if (event.target.closest && event.target.closest("#view-editor")) {
        return;
      }

      const scroller = scrollableAncestor(event.target);
      if (scroller) {
        const down = event.deltaY > 0;
        const atEnd = down
          ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1
          : scroller.scrollTop <= 0;
        if (!atEnd) {
          return; /* The app still has somewhere to scroll. */
        }
      }

      const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      event.preventDefault();
      try {
        parent.postMessage(
          { type: "lithium-demo-scroll", top: event.deltaY * factor, left: event.deltaX * factor },
          "*"
        );
      } catch (error) {
        /* Not embedded — nothing to forward to. */
      }
    },
    { passive: false }
  );

  /* Let the embedding page know the app is interactive. */
  try {
    parent.postMessage({ type: "lithium-demo-ready" }, "*");
  } catch (error) {
    /* Not embedded — nothing to tell. */
  }
})();
