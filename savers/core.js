// Shared plumbing for the browser screensavers.
// Each saver registers { id, name, file, blurb, create(canvas, opts) }.
// create() returns { resize(w, h, dpr), frame(dt, t), dispose() } and draws
// into a canvas sized in device pixels.
(function () {
  const RS = (window.RS = window.RS || {});
  RS.savers = [];
  RS.register = (s) => RS.savers.push(s);

  RS.rand = (a, b) => a + Math.random() * (b - a);
  RS.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  RS.hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360},${s}%,${l}%)`;

  // Run a saver inside `host`. Returns a handle with stop().
  RS.run = function (saver, host, opts = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "saver-canvas";
    host.appendChild(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    let inst;
    try {
      inst = saver.create(canvas, Object.assign({ dpr }, opts));
    } catch (e) {
      console.error(e);
      canvas.remove();
      host.insertAdjacentHTML("beforeend", '<div class="saver-error">This preview needs WebGL.</div>');
      return { stop() { const el = host.querySelector(".saver-error"); if (el) el.remove(); } };
    }
    let w = 0, h = 0;
    const size = () => {
      const nw = Math.max(1, Math.round(host.clientWidth * dpr));
      const nh = Math.max(1, Math.round(host.clientHeight * dpr));
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      canvas.width = w; canvas.height = h;
      inst.resize(w, h, dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(host);
    let last = performance.now(), t = 0, raf = 0, stopped = false;
    const loop = (now) => {
      if (stopped) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now; t += dt;
      inst.frame(dt, t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return {
      stop() {
        stopped = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        try { inst.dispose && inst.dispose(); } catch (e) {}
        canvas.remove();
      },
    };
  };

  // Visible half-extents of the plane z=0 for a camera at distance d.
  RS.viewHalf = function (camera, d) {
    const hy = Math.tan((camera.fov * Math.PI) / 360) * d;
    return { x: hy * camera.aspect, y: hy };
  };
})();
