// Flowerbox, ported from the Mac saver (FlowerboxGeometry.c + FlowerboxView.m):
// a cube with one solid color per face whose faces bloom out through a sphere
// into petals with corner blades and fold back, every 12 seconds, while it
// spins and bounces around the screen. Same geometry, lighting and timing.
(function () {
  const v3 = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.sqrt(dot(a, a)); return l > 1e-12 ? scale(a, 1 / l) : a; };
  const rotate = (p, axis, ang) => { const c = Math.cos(ang), s = Math.sin(ang);
    return add(add(scale(p, c), scale(cross(axis, p), s)), scale(axis, dot(axis, p) * (1 - c))); };
  const centroid = (f) => { let c = [0, 0, 0]; for (const p of f) c = add(c, p); return scale(c, 1 / f.length); };

  // Shapes 0..4: tetrahedron, cube, octahedron, dodecahedron, icosahedron
  const ICO_V = [[-1,1.618034,0],[1,1.618034,0],[-1,-1.618034,0],[1,-1.618034,0],[0,-1,1.618034],[0,1,1.618034],[0,-1,-1.618034],[0,1,-1.618034],[1.618034,0,-1],[1.618034,0,1],[-1.618034,0,-1],[-1.618034,0,1]];
  const ICO_F = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  function buildFaces(shape) {
    const faces = [];
    if (shape === 0) {
      const t = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]], f = [[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
      for (const ff of f) faces.push(ff.map((i) => t[i].slice()));
    } else if (shape === 1) {
      const sq = [[-1,-1],[1,-1],[1,1],[-1,1]];
      for (let axis = 0; axis < 3; axis++) for (let sgn = -1; sgn <= 1; sgn += 2) {
        const u = (axis + 1) % 3, w = (axis + 2) % 3;
        faces.push(sq.map(([a, b]) => { const p = [0, 0, 0]; p[axis] = sgn; p[u] = a; p[w] = b; return p; }));
      }
    } else if (shape === 2) {
      for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) for (let sz = -1; sz <= 1; sz += 2)
        faces.push([[sx, 0, 0], [0, sy, 0], [0, 0, sz]]);
    } else if (shape === 4) {
      for (const f of ICO_F) faces.push(f.map((i) => ICO_V[i].slice()));
    } else {
      const centers = ICO_F.map((f) => scale(add(add(ICO_V[f[0]], ICO_V[f[1]]), ICO_V[f[2]]), 1 / 3));
      for (let vi = 0; vi < 12; vi++) {
        const axis = norm(ICO_V[vi]);
        const ref = norm(cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), ref2 = cross(axis, ref);
        const pts = [];
        ICO_F.forEach((f, fi) => { if (f.includes(vi)) pts.push({ p: centers[fi], a: Math.atan2(dot(centers[fi], ref2), dot(centers[fi], ref)) }); });
        pts.sort((a, b) => a.a - b.a);
        faces.push(pts.map((x) => x.p));
      }
    }
    // unit circumradius, counter-clockwise from outside
    let r = 0;
    for (const f of faces) for (const p of f) r = Math.max(r, Math.sqrt(dot(p, p)));
    for (let i = 0; i < faces.length; i++) {
      let f = faces[i].map((p) => scale(p, 1 / r));
      const n = cross(sub(f[1], f[0]), sub(f[2], f[0]));
      if (dot(n, centroid(f)) < 0) f = f.reverse();
      faces[i] = f;
    }
    return faces;
  }
  const inradius = (shape) => { const c = centroid(buildFaces(shape)[0]); return Math.sqrt(dot(c, c)); };
  const maxBloom = (shape) => { const c = 1 / inradius(shape); return (c + 2) / (c - 1); };

  function morphPoint(C, A, B, n, wc, wa, bloom, twist, ri) {
    const wb = 1 - wc - wa;
    let p = add(add(scale(C, wc), scale(A, wa)), scale(B, wb));
    p = add(C, rotate(sub(p, C), n, twist * wc));
    const r = Math.sqrt(dot(p, p));
    return scale(norm(p), r + bloom * (ri - r));
  }
  const vkey = (e, i, j, nE, N) => { if (i === N) return 0; if (j === 0) { e = (e + 1) % nE; j = N - i; } return 1 + (e * (N + 1) + i) * (N + 1) + j; };

  // Returns flat arrays of triangles: positions, normals, face index, color index.
  function buildMesh(faces, N, bloom, twist, smooth) {
    const P = [], Nr = [], F = [], K = [];
    faces.forEach((f, fi) => {
      const C = centroid(f), n = norm(C), ri = Math.sqrt(dot(C, C));
      const start = P.length, acc = new Map(), keys = [];
      for (let e = 0; e < f.length; e++) {
        const A = f[e], B = f[(e + 1) % f.length];
        for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) for (let pass = 0; pass < 2; pass++) {
          let g;
          if (pass === 0) g = [[i, j], [i + 1, j], [i, j + 1]];
          else { if (j >= N - i - 1) break; g = [[i + 1, j], [i + 1, j + 1], [i, j + 1]]; }
          const p = g.map(([a, b]) => morphPoint(C, A, B, n, a / N, b / N, bloom, twist, ri));
          const fn = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
          for (let k = 0; k < 3; k++) {
            P.push(p[k]); Nr.push(fn); F.push(fi); K.push((e + i) & 1);
            if (smooth) { const key = vkey(e, g[k][0], g[k][1], f.length, N); keys.push(key); const a = acc.get(key); acc.set(key, a ? add(a, fn) : fn); }
          }
        }
      }
      if (smooth) for (let v = start; v < P.length; v++) Nr[v] = norm(acc.get(keys[v - start]));
    });
    return { P, N: Nr, F, K };
  }

  const FACE_COLORS = [[1,0,0],[0,1,0],[1,1,0],[0,1,1],[1,0,1],[0,0,1]];
  const CAM = 7, FOV = 40;

  RS.register({
    id: "flowerbox",
    name: "Flowerbox",
    file: "Flowerbox.zip",
    blurb: "A spinning cube, one bright color per face, that blooms out into a star of petals and blades and folds back again.",
    create(canvas) {
      const G = RS.GL1(canvas);
      // Mac defaults: cube, subdivision 8, size 1, speed 1, smooth, two-sided, classic colors
      const shape = 1, subdiv = 8, size = 1, speed = 1, smooth = true, twoSided = true;
      const faces = buildFaces(shape), mb = maxBloom(shape);
      const rot = [0, 1, 2].map(() => RS.rand(0, 360));
      const rotSpeed = [0, 1, 2].map(() => RS.rand(12, 40) * (Math.random() < 0.5 ? 1 : -1));
      const pos = [0, 0];
      const a = RS.rand(0, 2 * Math.PI), vel = [Math.cos(a) * 1.2, Math.sin(a) * 1.2];
      let phase = 0, W = 1, H = 1;
      return {
        resize(w, h) { W = w; H = h; },
        frame(dt) {
          phase += dt * speed * (2 * Math.PI / 12);
          for (let i = 0; i < 3; i++) rot[i] = (rot[i] + rotSpeed[i] * dt * speed) % 360;
          const hh = Math.tan((FOV * 0.5 * Math.PI) / 180) * CAM, hw = hh * (W / H);
          const r = size * 1.4, lim = [Math.max(0, hw - r), Math.max(0, hh - r)];
          for (let i = 0; i < 2; i++) {
            pos[i] += vel[i] * dt * speed;
            if (pos[i] > lim[i]) { pos[i] = lim[i]; vel[i] = -Math.abs(vel[i]); }
            if (pos[i] < -lim[i]) { pos[i] = -lim[i]; vel[i] = Math.abs(vel[i]); }
          }
          // render
          G.viewport(W, H);
          G.matrixMode("proj"); G.loadIdentity(); G.perspective(FOV, W / H, 0.5, 50);
          G.matrixMode("mv"); G.loadIdentity();
          G.clear();
          G.depthTest(true);
          G.set("light", true); G.set("colorMat", true); G.set("flat", false);
          G.set("globalAmb", [0.18, 0.18, 0.18]); G.set("lightDif", [0.95, 0.95, 0.95]); G.set("lightSpec", [0.6, 0.6, 0.6]);
          G.lightPosition(-0.4, 0.6, 1.0, 0);
          G.set("matSpec", [0.5, 0.5, 0.5]); G.set("shine", 40);
          if (twoSided) { G.cull(null); G.set("twoSide", true); } else { G.cull("back"); G.set("twoSide", false); }
          G.translate(pos[0], pos[1], -CAM);
          G.rotate(rot[0], 1, 0, 0); G.rotate(rot[1], 0, 1, 0); G.rotate(rot[2], 0, 0, 1);
          G.scale(size, size, size);
          const m = 0.48 - 0.52 * Math.cos(phase);
          const mesh = buildMesh(faces, subdiv, m * mb, 0, smooth);
          G.begin("triangles");
          for (let i = 0; i < mesh.P.length; i++) {
            const c = FACE_COLORS[mesh.F[i] % 6];
            G.color(c[0], c[1], c[2]);
            G.normal(mesh.N[i][0], mesh.N[i][1], mesh.N[i][2]);
            G.vertex(mesh.P[i][0], mesh.P[i][1], mesh.P[i][2]);
          }
          G.end();
          G.finish();
        },
        dispose() { G.dispose(); },
      };
    },
  });
})();
