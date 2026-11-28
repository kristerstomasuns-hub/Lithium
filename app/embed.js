/* ==========================================================================
   Website-only glue for the embedded demo.
   Loaded after app.js; never used by the desktop build.
   ========================================================================== */

(() => {
  "use strict";

  const root = document.documentElement;
  root.dataset.embed = "1";

  /* Mark the title bar so it is obvious this is the web preview. */
  const brand = document.querySelector(".titlebar__brand");
  if (brand && !brand.querySelector(".embed-badge")) {
    const badge = document.createElement("span");
    badge.className = "embed-badge";
    badge.textContent = "live demo";
    brand.append(badge);
  }

  /* Open the starter script instead of the "Getting started" tab, so the
     preview shows the executor straight away. The click is done with focus
     disabled — otherwise the editor would steal focus and scroll the page
     down to the iframe on load. */
  function openEditor() {
    const tab = document.querySelector('.tab[data-tab="untitled-1"]');
    if (!tab) {
      return;
    }

    const proto = HTMLElement.prototype;
    const originalFocus = proto.focus;
    proto.focus = function noopFocus() {};
    try {
      tab.click();
    } finally {
      proto.focus = originalFocus;
    }
  }

  requestAnimationFrame(() => requestAnimationFrame(openEditor));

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
