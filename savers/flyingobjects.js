// 3D Flying Objects, ported from the Mac saver (FOScene.c): one small shiny
// object drifts, bounces and tumbles: the waving logo flag, an exploding ball,
// one or two curling ribbons, a splashing pool, a twisting tube, or the
// textured flag. Like the Mac default, it picks a new style every 30 seconds.
(function () {
  const TAU = 6.2831853, CAM = 28, OBJ_R = 1.3, HALF_FOV = 20;
  const PLAIN_HUES = [0.0, 0.33, 0.62, 0.08, 0.15, 0.5, 0.78, 0.92];
  const FLAG = 0, EXPLODE = 1, RIBBON = 2, TWO_RIBBONS = 3, SPLASH = 4, TWIST = 5, TEX_FLAG = 6, MODES = 7;
  const BACK_SAME = 0, BACK_DARKER = 1, BACK_GRAY = 2;

  const hsv = (h, s, v) => { h -= Math.floor(h); return [5, 3, 1].map((k) => { const x = (k + h * 6) % 6; return v - v * s * Math.max(0, Math.min(x, 4 - x, 1)); }); };
  const cross3 = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot3 = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const norm3 = (v) => { const l = Math.sqrt(dot3(v, v)); if (l > 1e-8) { v[0] /= l; v[1] /= l; v[2] /= l; } return l; };
  const rotate3 = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), kv = cross3(k, v), d = dot3(k, v);
    for (let i = 0; i < 3; i++) v[i] = v[i] * c + kv[i] * s + k[i] * d * (1 - c); };
  const fmod = (a, b) => a - b * Math.floor(a / b);

  function Scene(G) {
    const s = { mode: FLAG, t: 0, clock: 0, hue: 0, pos: [0, 0], vel: [0, 0], rot: [0, 0, 0], rotRate: [0, 0, 0], aspect: 16 / 9,
      opts: { colorCycling: false, smooth: true, resolution: 1, size: 1 } };
    let P, N, C, UV, I, textured, back;
    const a0 = Math.random() * TAU; s.vel = [Math.cos(a0) * 1.6, Math.sin(a0) * 1.6];
    s.setMode = (m) => {
      s.mode = m; s.t = 0;
      s.hue = PLAIN_HUES[Math.floor(Math.random() * PLAIN_HUES.length)];
      for (let i = 0; i < 3; i++) { s.rot[i] = Math.random() * 360; s.rotRate[i] = (14 + Math.random() * 22) * (Math.random() < 0.5 ? -1 : 1); }
    };
    const modeScale = () => (s.mode === FLAG || s.mode === TEX_FLAG ? 2.5 : s.mode === SPLASH ? 2.8 : 1);
    const visibleHalf = () => { const hh = Math.tan((HALF_FOV * Math.PI) / 180) * CAM; return [hh * s.aspect, hh]; };
    s.step = (dt, speed) => {
      const d = dt * speed; s.t += d; s.clock += d;
      for (let i = 0; i < 3; i++) s.rot[i] = (s.rot[i] + s.rotRate[i] * d) % 360;
      const [hw, hh] = visibleHalf(), reach = OBJ_R * s.opts.size * modeScale(), lim = [Math.max(0, hw - reach), Math.max(0, hh - reach)];
      for (let i = 0; i < 2; i++) {
        s.pos[i] += s.vel[i] * d;
        if (s.pos[i] > lim[i]) { s.pos[i] = lim[i]; s.vel[i] = -Math.abs(s.vel[i]); }
        if (s.pos[i] < -lim[i]) { s.pos[i] = -lim[i]; s.vel[i] = Math.abs(s.vel[i]); }
      }
    };
    const currentHue = () => {
      const always = s.mode === SPLASH || s.mode === TWIST || s.mode === RIBBON || s.mode === TWO_RIBBONS;
      return s.opts.colorCycling || always ? s.hue + fmod(s.clock / 30, 1) : s.hue;
    };
    const mainColor = () => hsv(currentHue(), 0.9, 1.0);
    const res = (n) => Math.max(3, Math.round(n * s.opts.resolution));

    // ---- mesh building ----
    const reset = () => { P = []; N = []; C = []; UV = []; I = []; textured = false; back = BACK_SAME; };
    const addV = (p, n, c, uv) => { P.push(p[0], p[1], p[2]); N.push(n ? n[0] : 0, n ? n[1] : 0, n ? n[2] : 0); C.push(c[0], c[1], c[2]); UV.push(uv ? uv[0] : 0, uv ? uv[1] : 0); return P.length / 3 - 1; };
    const nv = () => P.length / 3;
    const getP = (i) => [P[i*3], P[i*3+1], P[i*3+2]];
    const setN = (i, n) => { N[i*3] = n[0]; N[i*3+1] = n[1]; N[i*3+2] = n[2]; };
    function grid(first, U, Vn, wrapU, wrapV, computeNormals) {
      if (computeNormals) {
        for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) {
          const il = wrapU ? (i + U - 1) % U : (i > 0 ? i - 1 : i), ir = wrapU ? (i + 1) % U : (i < U - 1 ? i + 1 : i);
          const jd = wrapV ? (j + Vn - 1) % Vn : (j > 0 ? j - 1 : j), ju = wrapV ? (j + 1) % Vn : (j < Vn - 1 ? j + 1 : j);
          const pl = getP(first + j * U + il), pr = getP(first + j * U + ir), pd = getP(first + jd * U + i), pu = getP(first + ju * U + i);
          const n = cross3([pr[0]-pl[0], pr[1]-pl[1], pr[2]-pl[2]], [pu[0]-pd[0], pu[1]-pd[1], pu[2]-pd[2]]);
          if (norm3(n) < 1e-9) { n[0] = 0; n[1] = 0; n[2] = 1; }
          setN(first + j * U + i, n);
        }
      }
      const cols = wrapU ? U : U - 1, rows = wrapV ? Vn : Vn - 1;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const i2 = (i + 1) % U, j2 = (j + 1) % Vn;
        const a = first + j * U + i, b = first + j * U + i2, c = first + j2 * U + i, d = first + j2 * U + i2;
        I.push(a, b, d, c, a, d);
      }
    }
    const waveZ = (x, y, t) => 0.4 * Math.sin(2.4 * x - 3.2 * t);

    function buildFlag() {
      const U = res(16), Vn = res(10), t = s.t, first = nv();
      for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) {
        const u = i / (U - 1), v = j / (Vn - 1), x = -1.2 + 2.4 * u, y = -0.8 + 1.6 * v;
        addV([x, y, waveZ(x, y, t)], null, [1, 1, 1], [u, 1 - v]);
      }
      grid(first, U, Vn, false, false, true);
      textured = true; back = BACK_DARKER;
    }
    function wavePatch(x0, x1, y0, y1, zoff, col, U, Vn) {
      const t = s.t, first = nv();
      for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) {
        const x = x0 + (x1 - x0) * i / (U - 1), y = y0 + (y1 - y0) * j / (Vn - 1);
        addV([x, y, waveZ(x, y, t) + zoff], null, col);
      }
      grid(first, U, Vn, false, false, true);
    }
    function waveBox(x, y, hx, hy, hz, col) {
      const z = waveZ(x, y, s.t);
      const faces = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      for (const n of faces) {
        const a = [n[1] !== 0 || n[2] !== 0 ? 1 : 0, n[0] !== 0 ? 1 : 0, 0];
        if (n[2] !== 0) { a[0] = 1; a[1] = 0; a[2] = 0; }
        const b = cross3(n, a), base = nv(), h = [hx, hy, hz];
        for (let k = 0; k < 4; k++) {
          const su = k === 1 || k === 2 ? 1 : -1, sv = k >= 2 ? 1 : -1, p = [0, 0, 0];
          for (let q = 0; q < 3; q++) p[q] = (n[q] + a[q] * su + b[q] * sv) * h[q];
          p[0] += x; p[1] += y; p[2] += z;
          addV(p, n, col);
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    function buildLogo() {
      const red = [0.88, 0.38, 0.16], green = [0.24, 0.66, 0.29], blue = [0.24, 0.44, 0.82], yellow = [0.88, 0.75, 0.13];
      const tint = hsv(s.hue + fmod(s.clock / 20, 1), 0.93, 0.9), dark = tint.map((v) => v * 0.7);
      const k = 0.72, fx0 = -0.25 * k, fx1 = 1.45 * k, fy0 = -0.85 * k, fy1 = 0.85 * k, th = 0.1 * k;
      const U = res(14), Vn = res(8), t = s.t;
      const paneCol = [red, green, blue, yellow];
      const m = 0.17 * k, gap = 0.13 * k, pw = (fx1 - fx0 - 2 * m - gap) / 2, ph = (fy1 - fy0 - 2 * m - gap) / 2, recess = 0.75 * th;
      const W = fx1 - fx0;
      const BAR = (x0, x1, y0, y1) => wavePatch(x0, x1, y0, y1, th, tint,
        Math.max(2, Math.round(U * (x1 - x0) / W) + 1), Math.max(2, Math.round(Vn * (y1 - y0) / (fy1 - fy0)) + 1));
      const rowLo = [fy0 + m + ph + gap, fy0 + m], rowHi = [fy1 - m, fy0 + m + ph];
      BAR(fx0, fx1, fy1 - m, fy1); BAR(fx0, fx1, fy0, fy0 + m); BAR(fx0, fx1, fy0 + m + ph, fy0 + m + ph + gap);
      for (let r = 0; r < 2; r++) { BAR(fx0, fx0 + m, rowLo[r], rowHi[r]); BAR(fx0 + m + pw, fx0 + m + pw + gap, rowLo[r], rowHi[r]); BAR(fx1 - m, fx1, rowLo[r], rowHi[r]); }
      wavePatch(fx0, fx1, fy0, fy1, -th, tint, U, Vn);
      for (let e = 0; e < 4; e++) {
        const first = nv(), Nn = e < 2 ? U : Vn;
        for (let side = 0; side < 2; side++) for (let i = 0; i < Nn; i++) {
          const f = i / (Nn - 1);
          const x = e < 2 ? fx0 + (fx1 - fx0) * f : (e === 2 ? fx0 : fx1);
          const y = e < 2 ? (e === 0 ? fy0 : fy1) : fy0 + (fy1 - fy0) * f;
          addV([x, y, waveZ(x, y, t) + (side ? th : -th)], null, tint);
        }
        grid(first, Nn, 2, false, false, true);
      }
      for (let q = 0; q < 4; q++) {
        const x0 = fx0 + m + (q % 2) * (pw + gap), x1 = x0 + pw, y1 = fy1 - m - Math.floor(q / 2) * (ph + gap), y0 = y1 - ph;
        wavePatch(x0, x1, y0, y1, th - recess, paneCol[q], 3, 3);
        const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
        for (let e = 0; e < 4; e++) {
          const Nn = 3, first = nv();
          for (let lvl = 0; lvl < 2; lvl++) for (let i = 0; i < Nn; i++) {
            const f = i / (Nn - 1), x = corners[e][0] + (corners[e+1][0] - corners[e][0]) * f, y = corners[e][1] + (corners[e+1][1] - corners[e][1]) * f;
            addV([x, y, waveZ(x, y, t) + (lvl ? th : th - recess)], null, dark);
          }
          grid(first, Nn, 2, false, false, true);
        }
      }
      const rowCol = [tint, red, red, tint, blue, blue, tint], cols = 6, rowH = (fy1 - fy0) / 7;
      for (let c = 0; c < cols; c++) {
        const grow = (c + 1) / cols, x = fx0 - (cols - c) * 0.32 * k + 0.06 * k;
        const hx = (0.04 + 0.08 * grow) * k, hy = rowH * (0.16 + 0.2 * grow), hz = th * (0.6 + 0.6 * grow);
        for (let r = 0; r < 7; r++) {
          if (c === 0 && (r === 0 || r === 3 || r === 6)) continue;
          waveBox(x, fy1 - rowH * (r + 0.5), hx, hy, hz, c === cols - 1 ? tint : rowCol[r]);
        }
      }
      const cx = (fx0 - cols * 0.32 * k + fx1) / 2;
      for (let i = 0; i < P.length; i += 3) P[i] -= cx;
      back = BACK_SAME;
    }
    function buildExplode() {
      const U = res(16), Vn = res(10), t = s.t, period = 5.5, ph = fmod(t, period) / period;
      let e = 0;
      if (ph > 0.06) { const kk = Math.sin(Math.PI * (ph - 0.06) / 0.94); e = kk * kk * 1.3; }
      const burstHues = [0.0, 0.33, 0.83, 0.5, 0.15, 0.62, 0.08];
      const cycle = Math.floor(t / period) + Math.floor(s.hue * 7);
      let col;
      if (s.opts.colorCycling) col = mainColor();
      else { const from = hsv(burstHues[cycle % 7], 0.8, 1), to = hsv(burstHues[(cycle + 1) % 7], 0.8, 1), f = ph * ph * (3 - 2 * ph); col = from.map((v, q) => v + (to[q] - v) * f); }
      let seed = 0x9e3779b9;
      const lcg = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return ((seed >>> 8) & 0xffff) / 65535; };
      for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) {
        const cu = [i, i + 1, i + 1, i], cv = [j, j, j + 1, j + 1], corners = [], cen = [0, 0, 0];
        for (let kk = 0; kk < 4; kk++) {
          const th = TAU * cu[kk] / U, phi = Math.PI * cv[kk] / Vn;
          corners.push([Math.sin(phi) * Math.cos(th), Math.cos(phi), -Math.sin(phi) * Math.sin(th)]);
          for (let q = 0; q < 3; q++) cen[q] += corners[kk][q] / 4;
        }
        const out = cen.slice(); norm3(out);
        const r1 = lcg(), r2 = lcg();
        const axis = [r1 - 0.5, r2 - 0.5, 0.3]; norm3(axis);
        const push = 0.8 + 0.8 * r1, spin = 2 + 4 * r2, p = [];
        for (let kk = 0; kk < 4; kk++) {
          const rel = [corners[kk][0] - cen[0], corners[kk][1] - cen[1], corners[kk][2] - cen[2]];
          rotate3(rel, axis, e * spin);
          p.push([0, 1, 2].map((q) => cen[q] + rel[q] + out[q] * e * push));
        }
        const e1 = [p[2][0]-p[0][0], p[2][1]-p[0][1], p[2][2]-p[0][2]], e2 = [p[3][0]-p[1][0], p[3][1]-p[1][1], p[3][2]-p[1][2]];
        let n = cross3(e1, e2);
        if (norm3(n) < 1e-9) n = out.slice();
        const quadArea = n.slice(), ref = out.slice();
        if (e > 0) rotate3(ref, axis, e * spin);
        if (dot3(n, ref) < 0) n = n.map((v) => -v);
        const flat = Math.min(1, e * 3), base = nv();
        for (let kk = 0; kk < 4; kk++) {
          let vn = [0, 1, 2].map((q) => corners[kk][q] * (1 - flat) + n[q] * flat);
          if (norm3(vn) < 1e-9) vn = out.slice();
          addV(p[kk], vn, col);
        }
        if (dot3(quadArea, n) >= 0) I.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else I.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
      back = BACK_GRAY;
    }
    function buildBand(phase, color, spin, spinAngle) {
      let U = res(44); const Wn = res(8), L = 2.4, halfW = 0.5, t = s.t + phase;
      const curl = 0.55 + 0.55 * Math.sin(0.5 * t), twist = 1.3 * Math.sin(0.31 * t + 1), wobble = 0.4 * t;
      if (U > 199) U = 199;
      let T = [1, 0, 0], Nn = [0, 1, 0], B = [0, 0, 1];
      const pts = [], frames = [], p = [0, 0, 0], ds = L / (U - 1), cen = [0, 0, 0];
      for (let kk = 0; kk < U; kk++) {
        pts.push(p.slice()); frames.push([T.slice(), Nn.slice(), B.slice()]);
        for (let q = 0; q < 3; q++) cen[q] += p[q] / U;
        const sfrac = kk / (U - 1), kappa = curl * TAU / L * (1 + 0.6 * Math.sin(TAU * sfrac + wobble)), dtw = twist * Math.PI / L * ds;
        for (let q = 0; q < 3; q++) p[q] += T[q] * ds;
        rotate3(T, B, kappa * ds); rotate3(Nn, B, kappa * ds);
        rotate3(Nn, T, dtw); rotate3(B, T, dtw);
      }
      const first = nv();
      for (let j = 0; j < Wn; j++) {
        const w = -halfW + 2 * halfW * j / (Wn - 1);
        for (let kk = 0; kk < U; kk++) {
          const v = [0, 1, 2].map((q) => pts[kk][q] - cen[q] + frames[kk][2][q] * w);
          rotate3(v, spin, spinAngle);
          addV(v, null, color);
        }
      }
      grid(first, U, Wn, false, false, true);
      back = BACK_DARKER;
    }
    function buildRibbons(count) {
      const a = mainColor(), b = hsv(currentHue() + 0.4, 0.8, 1);
      buildBand(0, a, [0, 1, 0], 0);
      if (count > 1) buildBand(2.7, b, [1, 0, 0], Math.PI / 2 + 0.6 * Math.sin(0.4 * s.t));
    }
    const octR = (a) => { const seg = Math.PI / 4, kk = fmod(a, seg) - seg / 2; return Math.cos(seg / 2) / Math.cos(kk); };
    function buildSplash() {
      const R = res(14), A = res(8) * 8, depth = 0.32, period = 3.2, impact = 0.55, t = s.t;
      const col = mainColor(), top = col.map((v) => Math.min(1, v * 0.85 + 0.15));
      const tau = fmod(t, period); let since = tau - impact; if (since < 0) since += period;
      const first = nv();
      for (let r = 0; r <= R; r++) for (let i = 0; i < A; i++) {
        const a = TAU * i / A, f = r / R, rad = f * octR(a), front = 1.4 * since + 0.05;
        const h = rad < front ? 0.07 * Math.exp(-1.3 * since) * Math.sin(10 * rad - 8 * since) * (1 - rad / 1.1) : 0;
        addV([rad * Math.cos(a), h, -rad * Math.sin(a)], null, top);
      }
      grid(first, A, R + 1, true, false, true);
      for (let i = first; i < nv(); i++) {
        for (let q = 0; q < 3; q++) N[i*3+q] = -N[i*3+q];
        if (i < first + A) setN(i, [0, 1, 0]);
      }
      for (let i = 0; i < I.length; i += 3) { const tmp = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = tmp; }
      for (let e = 0; e < 8; e++) {
        const a0 = TAU * e / 8, a1 = TAU * (e + 1) / 8;
        const x0 = Math.cos(a0), z0 = -Math.sin(a0), x1 = Math.cos(a1), z1 = -Math.sin(a1);
        const n = [Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)], base = nv();
        for (const q of [[x0, 0, z0], [x1, 0, z1], [x1, -depth, z1], [x0, -depth, z0]]) addV(q, n, col);
        I.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
      const center = addV([0, -depth, 0], [0, -1, 0], col);
      for (let e = 0; e < 8; e++) addV([Math.cos(TAU * e / 8), -depth, -Math.sin(TAU * e / 8)], [0, -1, 0], col);
      for (let e = 0; e < 8; e++) I.push(center, center + 1 + (e + 1) % 8, center + 1 + e);
      let y;
      if (tau < impact) y = 1.6 - 0.5 * (2 * 1.6 / (impact * impact)) * tau * tau;
      else { const b = tau - impact; y = 1.9 * b - 0.5 * 10.6 * b * b; }
      if (y > -0.02) {
        const SU = 12, SV = 8, r = 0.08, dfirst = nv();
        for (let j = 0; j <= SV; j++) for (let i = 0; i < SU; i++) {
          const th = TAU * i / SU, phi = Math.PI * j / SV;
          const n = [Math.sin(phi) * Math.cos(th), Math.cos(phi), -Math.sin(phi) * Math.sin(th)];
          addV([n[0] * r, n[1] * r + y + r, n[2] * r], n, top);
        }
        grid(dfirst, SU, SV + 1, true, false, false);
      }
    }
    function buildTwist() {
      const U = res(90), S = res(14), t = s.t, col = mainColor();
      const kk = 0.5 + 0.5 * Math.sin(0.3 * t), k2 = Math.sin(0.23 * t + 0.5), ra = 0.24, rb = 0.14, first = nv();
      for (let i = 0; i < U; i++) {
        const u = TAU * i / U, du = 0.001, c = [];
        for (let e = 0; e < 2; e++) {
          const uu = u + e * du;
          c.push([Math.cos(uu) * (1 - 0.25 * kk) + 0.25 * kk * Math.cos(3 * uu), Math.sin(uu) * (1 - kk) + kk * 0.75 * Math.sin(2 * uu), 0.6 * k2 * Math.sin(2 * uu + 0.5) + 0.25 * kk * Math.cos(uu)]);
        }
        const T = [c[1][0]-c[0][0], c[1][1]-c[0][1], c[1][2]-c[0][2]]; norm3(T);
        let Nn = cross3(T, [0, 0, 1]);
        if (norm3(Nn) < 1e-4) { Nn = cross3(T, [0, 1, 0]); norm3(Nn); }
        const B = cross3(T, Nn), tw = 2 * u + 0.6 * t;
        rotate3(Nn, T, tw); rotate3(B, T, tw);
        for (let j = 0; j < S; j++) {
          const a = TAU * j / S, ca = Math.cos(a), sa = Math.sin(a);
          const p = [0, 1, 2].map((q) => c[0][q] + Nn[q] * ra * ca + B[q] * rb * sa);
          const n = [0, 1, 2].map((q) => Nn[q] * rb * ca + B[q] * ra * sa); norm3(n);
          addV(p, n, col);
        }
      }
      grid(first, S, U, true, true, false);
      if (I.length >= 3) {
        const a = getP(I[0]), b = getP(I[1]), c2 = getP(I[2]);
        const n = cross3([b[0]-a[0], b[1]-a[1], b[2]-a[2]], [c2[0]-a[0], c2[1]-a[1], c2[2]-a[2]]);
        if (dot3(n, [N[I[0]*3], N[I[0]*3+1], N[I[0]*3+2]]) < 0) for (let i = 0; i < I.length; i += 3) { const tmp = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = tmp; }
      }
    }
    function build() {
      reset();
      switch (s.mode) {
        case FLAG: buildLogo(); break; case TEX_FLAG: buildFlag(); break; case EXPLODE: buildExplode(); break;
        case RIBBON: buildRibbons(1); break; case TWO_RIBBONS: buildRibbons(2); break;
        case SPLASH: buildSplash(); break; case TWIST: buildTwist(); break;
      }
    }
    // textures
    const picTex = G.texture(RS_ASSETS.flagPicture, { nearest: true, repeat: false });
    const designTex = G.texture(null, { nearest: true, repeat: false });
    const designPx = new Uint8Array(96 * 64 * 4);
    function flagDesign() {
      const hue = currentHue(), band = [hsv(hue, 0.8, 1), hsv(hue, 0.15, 1), hsv(hue + 0.5, 0.75, 0.9)], disc = hsv(hue + 0.12, 0.9, 1);
      const w = 96, h = 64;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let c = band[Math.floor(y * 3 / h)];
        const dx = (x + 0.5) / w - 0.22, dy = ((y + 0.5) / h - 0.3) * h / w;
        if (dx * dx + dy * dy < 0.012) c = disc;
        const o = (y * w + x) * 4;
        designPx[o] = c[0] * 255; designPx[o+1] = c[1] * 255; designPx[o+2] = c[2] * 255; designPx[o+3] = 255;
      }
      designTex.update(designPx, w, h);
    }
    const setLight = (dif, amb) => { G.set("globalAmb", [amb, amb, amb]); G.set("lightDif", [dif, dif, dif]); };
    s.render = (W, H) => {
      s.aspect = W / H;
      build();
      G.viewport(W, H); G.clear();
      G.matrixMode("proj"); G.loadIdentity(); G.perspective(2 * HALF_FOV, s.aspect, 1, 100);
      G.matrixMode("mv"); G.loadIdentity();
      G.depthTest(true);
      G.set("light", true); G.set("colorMat", true); G.set("twoSide", true);
      const flag = s.mode === FLAG || s.mode === TEX_FLAG;
      G.set("flat", !(s.opts.smooth && !flag));
      G.set("lightSpec", [0.9, 0.9, 0.9]);
      G.lightPosition(-0.4, 0.6, 1.0, 0);
      const shine = s.mode === TEX_FLAG ? 0 : s.mode === FLAG ? 0.35 : 0.8;
      G.set("matSpec", [shine, shine, shine]); G.set("shine", s.mode === FLAG ? 12 : 60);
      setLight(0.9, 0.22);
      G.translate(s.pos[0], s.pos[1], -CAM);
      const sz = s.opts.size * modeScale(); G.scale(sz, sz, sz);
      const r = s.rot.map((d) => Math.sin((d * Math.PI) / 180));
      if (flag) { G.rotate(8 + 6 * r[0], 1, 0, 0); G.rotate(-12 + 28 * r[1], 0, 1, 0); G.rotate(10 * r[2], 0, 0, 1); }
      else if (s.mode === SPLASH) { G.rotate(28 + 10 * r[0], 1, 0, 0); G.rotate(s.rot[1], 0, 1, 0); G.rotate(8 * r[2], 0, 0, 1); }
      else { G.rotate(s.rot[0], 1, 0, 0); G.rotate(s.rot[1], 0, 1, 0); G.rotate(s.rot[2], 0, 0, 1); }
      if (textured) {
        if (s.mode === TEX_FLAG) G.bindTexture(picTex); else { flagDesign(); G.bindTexture(designTex); }
        G.set("tex", true); G.set("replace", false);
      } else G.set("tex", false);
      const draw = (override) => G.drawElements(P, N, C, textured ? UV : null, I, override);
      if (back === BACK_SAME) { G.cull(null); draw(); }
      else {
        G.cull("back"); draw();
        G.cull("front");
        if (back === BACK_GRAY) draw([0.82, 0.82, 0.85, 1]);
        else { setLight(0.42, 0.12); draw(); setLight(0.9, 0.22); }
        G.cull(null);
      }
      G.set("tex", false);
      G.finish();
    };
    return s;
  }

  RS.register({
    id: "flyingobjects",
    name: "3D Flying Objects",
    file: "FlyingObjects.zip",
    blurb: "A small shiny object tumbles around the screen: the waving flag, a ball that bursts and re-forms, ribbons, a splashing pool or a twisting loop.",
    create(canvas, opts) {
      const G = RS.GL1(canvas);
      const s = Scene(G);
      const pick = () => { let m; do { m = Math.floor(Math.random() * MODES); } while (m === s.mode); s.setMode(m); };
      s.setMode(opts.style != null ? opts.style : Math.floor(Math.random() * MODES));
      let since = 0, W = 1, H = 1;
      return {
        resize(w, h) { W = w; H = h; },
        frame(dt) {
          since += dt;
          if (opts.style == null && since >= 30) { pick(); since = 0; }
          s.step(dt, 1);
          s.render(W, H);
        },
        dispose() { G.dispose(); },
      };
    },
  });
})();
