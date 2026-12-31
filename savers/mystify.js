// Mystify, ported from the Mac saver (MystifyView.m): two four-cornered
// polygons, each drawn as 5 echoes 2 frames apart in thin one-pixel lines,
// fading slowly between soft dusky colors. Same speeds, palette and bounce.
RS.register({
  id: "mystify",
  name: "Mystify",
  file: "Mystify.zip",
  blurb: "Two shapes of thin lines bounce around the screen, leaving ribbons of echoes as their colors slowly change.",
  create(canvas) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const SHAPES = 2, ECHOES = 5, SPACING = 2, HISTORY = 12 * SPACING, TICK = 1 / 60;
    const PASTELS = [[0.74,0.74,0.78],[0.47,0.47,0.82],[0.78,0.42,0.66],[0.58,0.38,0.74],[0.36,0.62,0.56],[0.68,0.58,0.82]];
    const rnd = (a, b) => a + Math.random() * (b - a), sgn = () => (Math.random() < 0.5 ? 1 : -1), cs = () => rnd(0.07, 0.17);
    let W = 1, H = 1, dpr = 1, shapes = [], acc = 0;
    const pick = () => PASTELS[Math.floor(Math.random() * PASTELS.length)].slice();
    function reset() {
      shapes = Array.from({ length: SHAPES }, () => {
        const sh = { pos: [], vel: [], hist: [], color: pick(), target: pick() };
        for (let c = 0; c < 4; c++) { sh.pos.push([rnd(0, W), rnd(0, H)]); sh.vel.push([cs() * sgn(), cs() * sgn()]); }
        return sh;
      });
    }
    function move(sh, dt) {
      const unit = Math.max(W, H);
      for (let c = 0; c < 4; c++) {
        const p = sh.pos[c], v = sh.vel[c];
        p[0] += v[0] * unit * dt; p[1] += v[1] * unit * dt;
        if (p[0] < 0) { p[0] = 0; v[0] = cs(); } if (p[0] > W) { p[0] = W; v[0] = -cs(); }
        if (p[1] < 0) { p[1] = 0; v[1] = cs(); } if (p[1] > H) { p[1] = H; v[1] = -cs(); }
      }
      const step = 0.06 * dt; let maxDiff = 0;
      for (let k = 0; k < 3; k++) { const d = sh.target[k] - sh.color[k]; sh.color[k] += Math.sign(d) * Math.min(Math.abs(d), step); maxDiff = Math.max(maxDiff, Math.abs(d)); }
      if (maxDiff < 0.005) sh.target = pick();
    }
    return {
      resize(w, h, d) { W = w; H = h; dpr = d; reset(); },
      frame(dt) {
        // The Mac version records one history entry per 60 fps frame; keep that rate here.
        acc += dt;
        let guard = 0;
        while (acc >= TICK && guard++ < 10) {
          acc -= TICK;
          for (const sh of shapes) {
            move(sh, TICK);
            sh.hist.unshift({ pts: sh.pos.map((p) => p.slice()), col: sh.color.slice() });
            if (sh.hist.length > HISTORY) sh.hist.length = HISTORY;
          }
        }
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        ctx.lineWidth = 1;
        for (const sh of shapes) for (let e = 0; e < ECHOES; e++) {
          const hEntry = sh.hist[e * SPACING]; if (!hEntry) break;
          const c = hEntry.col;
          ctx.strokeStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
          ctx.beginPath();
          // +0.5 keeps one-device-pixel lines on the pixel grid, crisp like the original
          ctx.moveTo(Math.round(hEntry.pts[0][0]) + 0.5, Math.round(hEntry.pts[0][1]) + 0.5);
          for (let i = 1; i < 4; i++) ctx.lineTo(Math.round(hEntry.pts[i][0]) + 0.5, Math.round(hEntry.pts[i][1]) + 0.5);
          ctx.closePath(); ctx.stroke();
        }
      },
    };
  },
});
