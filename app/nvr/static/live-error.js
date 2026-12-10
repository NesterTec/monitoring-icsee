/**
 * Overlay de erro no Live: esconde o dump do go2rtc/ffmpeg e mostra ícone.
 */
(function (global) {
  const BAD = new Set(["lost", "unreachable"]);
  const ERROR_HINTS = [
    "connection refused",
    "error opening",
    "mse: streams",
    "no route to host",
    "timed out",
    "401 unauthorized",
    "404 page not found",
  ];

  function looksLikeDump(text) {
    const t = (text || "").toLowerCase();
    if (!t.trim()) return false;
    return ERROR_HINTS.some((h) => t.includes(h));
  }

  function setError(wrap, on, message) {
    const overlay = wrap.querySelector("[data-live-error]");
    const iframe = wrap.querySelector("iframe.live, iframe#player");
    if (!overlay) return;
    wrap.classList.toggle("has-live-error", !!on);
    overlay.hidden = !on;
    const msg = overlay.querySelector("[data-live-error-msg]");
    if (msg && message) msg.textContent = message;
    if (iframe && on && iframe.getAttribute("src") !== "about:blank") {
      iframe.src = "about:blank";
    }
  }

  function inspectIframe(wrap, iframe) {
    if (!iframe) return false;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      if (!doc || !doc.body) return false;
      if (looksLikeDump(doc.body.innerText || "")) {
        setError(wrap, true, "Sem sinal");
        return true;
      }
    } catch (_) {
      /* cross-origin — ignora */
    }
    return false;
  }

  async function checkStreams(go2rtcPublic, streamKey) {
    const base = (go2rtcPublic || "").replace(/\/$/, "");
    if (!base || !streamKey) return null;
    try {
      const res = await fetch(base + "/api/streams", { credentials: "same-origin" });
      if (!res.ok) return null;
      const data = await res.json();
      const entry = data[streamKey];
      const producers = entry && entry.producers;
      if (!Array.isArray(producers) || !producers.length) return null;
      if (producers.some((p) => p && p.error)) return "Sem sinal";
      return null;
    } catch (_) {
      return null;
    }
  }

  function bind(wrap, opts) {
    if (!wrap) return { destroy() {} };
    const streamKey = opts.streamKey || "";
    const go2rtcPublic = opts.go2rtcPublic || "";
    const iframe = opts.iframe || wrap.querySelector("iframe.live, iframe#player");
    let stopped = false;
    let timer = null;
    let lastDesiredSrc = null;
    let inspectTimer = null;

    function rememberSrc(src) {
      if (src && src !== "about:blank") lastDesiredSrc = src;
    }

    function scheduleInspect() {
      if (inspectTimer) clearTimeout(inspectTimer);
      // go2rtc demora um pouco para estourar o dump no stream.html
      inspectTimer = setTimeout(() => {
        if (stopped) return;
        if (inspectIframe(wrap, iframe)) return;
        inspectTimer = setTimeout(() => inspectIframe(wrap, iframe), 2500);
      }, 1500);
    }

    async function tick() {
      if (stopped) return;
      const status = (wrap.dataset.reachability || opts.initialStatus || "ok").toLowerCase();
      if (BAD.has(status)) {
        setError(wrap, true, status === "lost" ? "Câmera perdida" : "Sem sinal");
        return;
      }
      const apiErr = await checkStreams(go2rtcPublic, streamKey);
      if (stopped) return;
      if (apiErr) {
        setError(wrap, true, apiErr);
        return;
      }
      if (wrap.classList.contains("has-live-error")) {
        setError(wrap, false);
        if (iframe && lastDesiredSrc && iframe.getAttribute("src") === "about:blank") {
          iframe.src = lastDesiredSrc;
          scheduleInspect();
        }
      } else {
        inspectIframe(wrap, iframe);
      }
    }

    if (iframe) {
      iframe.addEventListener("load", () => {
        if (iframe.getAttribute("src") === "about:blank") return;
        rememberSrc(iframe.getAttribute("src"));
        scheduleInspect();
      });
      const mo = new MutationObserver(() => {
        const src = iframe.getAttribute("src");
        rememberSrc(src);
        if (wrap.classList.contains("has-live-error") && src !== "about:blank") {
          iframe.src = "about:blank";
        }
      });
      mo.observe(iframe, { attributes: true, attributeFilter: ["src"] });
      rememberSrc(iframe.getAttribute("src"));
    }

    if (BAD.has(String(opts.initialStatus || "").toLowerCase())) {
      setError(wrap, true, String(opts.initialStatus).toLowerCase() === "lost" ? "Câmera perdida" : "Sem sinal");
    }

    tick();
    timer = setInterval(tick, 8000);

    return {
      destroy() {
        stopped = true;
        if (timer) clearInterval(timer);
        if (inspectTimer) clearTimeout(inspectTimer);
      },
      refresh: tick,
    };
  }

  const OVERLAY_HTML =
    '<div class="live-error" data-live-error hidden>' +
    '<div class="live-error-inner" role="status" aria-live="polite">' +
    '<svg class="live-error-icon" viewBox="0 0 64 64" aria-hidden="true">' +
    '<rect x="8" y="18" width="36" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>' +
    '<path d="M44 26l12-6v24l-12-6z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="26" cy="32" r="3" fill="currentColor"/>' +
    '<path d="M12 12l40 40" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
    "</svg>" +
    '<p class="live-error-title">Sem vídeo</p>' +
    '<p class="live-error-msg" data-live-error-msg>Sem sinal</p>' +
    "</div></div>";

  function ensureOverlay(wrap) {
    if (!wrap.querySelector("[data-live-error]")) {
      wrap.insertAdjacentHTML("beforeend", OVERLAY_HTML);
    }
  }

  global.IcseeLiveError = { bind, setError, ensureOverlay };
})(window);
