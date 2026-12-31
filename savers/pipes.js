// 3D Pipes, ported from the Mac saver (PipesScene.c): five pipes at a time grow
// through a 20x14x16 grid at 20 cells a second, turning at elbows or balls,
// with the same palette, lighting and fog. A round lasts up to 14 seconds,
// then it clears and picks a new camera angle.
(function () {
  const GX = 20, GY = 14, GZ = 16, MAX_PIPES = 40;
  const PIPE_R = 0.17, BALL_R = 0.25, BEND_R = 0.32, CELLS_PER_SEC = 20, STRAIGHT = 0.72, HOLD = 2.5, CAM = 18;
  const DIRS = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const PALETTE = [[0.45,0.80,0.86],[0.20,0.55,0.62],[0.82,0.22,0.12],[0.62,0.62,0.62],[0.38,0.66,0.32],[0.96,0.80,0.30],[0.92,0.46,0.14],[0.92,0.92,0.92],[0.62,0.90,0.62],[0.32,0.42,0.90],[0.72,0.36,0.82]];
  const SIDES = 16;
  const V = {
    add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
    scale: (a, k) => [a[0]*k, a[1]*k, a[2]*k], cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]), norm(a) { const l = V.len(a); return l > 1e-6 ? V.scale(a, 1 / l) : a; },
  };
  const cellPos = (c) => [c[0] - (GX - 1) * 0.5, c[1] - (GY - 1) * 0.5, c[2] - (GZ - 1) * 0.5];
  const dirVec = (d) => DIRS[d].slice();

  RS.register({
    id: "pipes",
    name: "3D Pipes",
    file: "Pipes.zip",
    blurb: "Shiny colored pipes grow and turn through space, five at a time, until the screen fills up and it starts over.",
    create(canvas) {
      const G = RS.GL1(canvas);
      const concurrent = 5, roundSeconds = 14, speed = 1; // Mac defaults, joints: mixed
      const s = { used: new Uint8Array(GX * GY * GZ), pipes: [], roundTime: 0, spawnTimer: 0, holdTimer: 0, gridFull: false, yaw: 0, pitch: 0, lastColor: -1 };
      const idx = (x, y, z) => x + GX * (y + GY * z);
      const inGrid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < GX && y < GY && z < GZ;
      const free = (x, y, z) => inGrid(x, y, z) && !s.used[idx(x, y, z)];
      const irand = (n) => Math.floor(Math.random() * n) % n;
      function reset() {
        for (const p of s.pipes) G.deleteList(p.list);
        s.used.fill(0); s.pipes = []; s.roundTime = 0; s.spawnTimer = 0; s.holdTimer = 0; s.gridFull = false;
        s.yaw = (Math.random() * 2 - 1) * 28; s.pitch = (Math.random() * 2 - 1) * 16;
      }
      function chooseDir(p) {
        const c = p.cells[p.cells.length - 1], opts = [];
        for (let d = 0; d < 6; d++) {
          if (p.dir >= 0 && d === (p.dir ^ 1)) continue;
          if (free(c[0] + DIRS[d][0], c[1] + DIRS[d][1], c[2] + DIRS[d][2])) opts.push(d);
        }
        if (!opts.length) return -1;
        let d = opts[irand(opts.length)];
        if (p.dir >= 0 && Math.random() < STRAIGHT && opts.includes(p.dir)) d = p.dir;
        s.used[idx(c[0] + DIRS[d][0], c[1] + DIRS[d][1], c[2] + DIRS[d][2])] = 1;
        return d;
      }
      function spawn() {
        if (s.pipes.length >= MAX_PIPES) return;
        for (let tries = 0; tries < 300; tries++) {
          const x = irand(GX), y = irand(GY), z = irand(GZ);
          if (s.used[idx(x, y, z)]) continue;
          s.used[idx(x, y, z)] = 1;
          let ci = irand(PALETTE.length);
          for (let a = 0; a < 20; a++) {
            const clash = ci === s.lastColor || s.pipes.some((q) => q.alive && q.colorIndex === ci);
            if (!clash) break;
            ci = irand(PALETTE.length);
          }
          s.lastColor = ci;
          const p = { cells: [[x, y, z]], ball: [0], dir: -1, progress: 0, colorIndex: ci, color: PALETTE[ci], list: null };
          s.pipes.push(p);
          p.nextDir = chooseDir(p);
          p.alive = p.nextDir >= 0;
          return;
        }
        s.gridFull = true;
      }
      function grow(p, cells) {
        p.progress += cells;
        while (p.alive && p.progress >= 1) {
          const c = p.cells[p.cells.length - 1], d = DIRS[p.nextDir];
          p.cells.push([c[0] + d[0], c[1] + d[1], c[2] + d[2]]); p.ball.push(0);
          p.dir = p.nextDir; p.progress -= 1;
          p.nextDir = chooseDir(p);
          if (p.nextDir < 0) { p.alive = false; p.progress = 0; }
          else if (p.nextDir !== p.dir) p.ball[p.cells.length - 1] = Math.random() < 0.25 ? 1 : 0;
        }
      }
      function step(dt) {
        if (s.holdTimer > 0) { s.holdTimer -= dt; if (s.holdTimer <= 0) reset(); return; }
        s.roundTime += dt;
        let alive = 0;
        for (const p of s.pipes) { if (!p.alive) continue; grow(p, dt * CELLS_PER_SEC * speed); alive += p.alive ? 1 : 0; }
        s.spawnTimer -= dt;
        if (alive < concurrent && s.spawnTimer <= 0 && !s.gridFull && s.pipes.length < MAX_PIPES) {
          spawn(); s.spawnTimer = 0.12 / speed;
          alive = s.pipes.filter((p) => p.alive).length;
        }
        const exhausted = (s.gridFull || s.pipes.length >= MAX_PIPES) && alive === 0;
        if (exhausted || s.roundTime >= roundSeconds) s.holdTimer = exhausted ? HOLD : 0.001;
      }
      // ---- drawing (same geometry as the Mac version) ----
      function basis(u) {
        const t = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        const a = V.norm(V.cross(u, t)); return [a, V.cross(u, a)];
      }
      function tube(from, to) {
        const axis = V.sub(to, from);
        if (V.len(axis) < 1e-4) return;
        const u = V.norm(axis), [a, b] = basis(u);
        G.begin("quadStrip");
        for (let i = 0; i <= SIDES; i++) {
          const t = (i / SIDES) * 2 * Math.PI;
          const n = V.add(V.scale(a, Math.cos(t)), V.scale(b, Math.sin(t)));
          G.normal(n[0], n[1], n[2]);
          const p0 = V.add(from, V.scale(n, PIPE_R)), p1 = V.add(to, V.scale(n, PIPE_R));
          G.vertex(p0[0], p0[1], p0[2]); G.vertex(p1[0], p1[1], p1[2]);
        }
        G.end();
      }
      function bend(c, a, b) {
        const steps = 6, center = V.add(c, V.scale(V.sub(b, a), BEND_R)), side = V.cross(a, b);
        for (let i = 0; i < steps; i++) {
          G.begin("quadStrip");
          for (let j = 0; j <= SIDES; j++) {
            const phi = (j / SIDES) * 2 * Math.PI;
            for (let k = 0; k < 2; k++) {
              const th = ((i + k) / steps) * Math.PI / 2;
              const out = V.add(V.scale(b, -Math.cos(th)), V.scale(a, Math.sin(th)));
              const ring = V.add(center, V.scale(out, BEND_R));
              const n = V.add(V.scale(out, Math.cos(phi)), V.scale(side, Math.sin(phi)));
              const p = V.add(ring, V.scale(n, PIPE_R));
              G.normal(n[0], n[1], n[2]); G.vertex(p[0], p[1], p[2]);
            }
          }
          G.end();
        }
      }
      function ball(c) { G.push(); G.translate(c[0], c[1], c[2]); G.sphere(BALL_R, 18, 12); G.pop(); }
      function drawPipe(p) {
        G.color(p.color[0], p.color[1], p.color[2]);
        const count = p.cells.length;
        let head = cellPos(p.cells[count - 1]);
        const hasHead = p.alive && p.nextDir >= 0 && p.progress > 0;
        if (hasHead) head = V.add(head, V.scale(dirVec(p.nextDir), p.progress));
        ball(cellPos(p.cells[0]));
        if (!p.alive) ball(cellPos(p.cells[count - 1]));
        let runStart = cellPos(p.cells[0]), prevDir = -1;
        for (let i = 1; i <= count; i++) {
          const isHead = i === count;
          if (isHead && !hasHead) break;
          const pt = isHead ? head : cellPos(p.cells[i]);
          const prev = cellPos(p.cells[i - 1]);
          const stepv = V.norm(V.sub(pt, prev));
          let d = isHead ? p.nextDir : -1;
          if (!isHead) for (let k = 0; k < 6; k++)
            if (DIRS[k][0] === p.cells[i][0] - p.cells[i-1][0] && DIRS[k][1] === p.cells[i][1] - p.cells[i-1][1] && DIRS[k][2] === p.cells[i][2] - p.cells[i-1][2]) d = k;
          if (prevDir >= 0 && d !== prevDir) {
            const inDir = dirVec(prevDir), headLen = isHead ? p.progress : 1;
            const isBend = !p.ball[i - 1] && headLen >= BEND_R;
            if (isBend) {
              tube(runStart, V.sub(prev, V.scale(inDir, BEND_R)));
              bend(prev, inDir, stepv);
              runStart = V.add(prev, V.scale(stepv, BEND_R));
            } else {
              tube(runStart, prev);
              if (p.ball[i - 1]) ball(prev);
              runStart = prev;
            }
          }
          prevDir = d;
          if (isHead || (i === count - 1 && !hasHead)) tube(runStart, pt);
        }
      }
      reset();
      let W = 1, H = 1;
      return {
        resize(w, h) { W = w; H = h; for (const p of s.pipes) { G.deleteList(p.list); p.list = null; } },
        frame(dt) {
          step(dt);
          G.viewport(W, H); G.clear();
          G.matrixMode("proj"); G.loadIdentity(); G.perspective(55, W / H, 0.3, 100);
          G.matrixMode("mv"); G.loadIdentity();
          G.depthTest(true); G.cull(null);
          G.set("light", true); G.set("colorMat", true); G.set("twoSide", false); G.set("flat", false);
          G.set("globalAmb", [0.22, 0.22, 0.22]); G.set("lightDif", [0.9, 0.9, 0.9]); G.set("lightSpec", [0.7, 0.7, 0.7]);
          G.lightPosition(-0.5, 0.7, 1.0, 0);
          G.set("matSpec", [0.6, 0.6, 0.6]); G.set("shine", 48);
          G.set("fog", true); G.set("fogStart", CAM - 2); G.set("fogEnd", CAM + GZ * 2.2);
          G.translate(0, 0, -CAM); G.rotate(s.pitch, 1, 0, 0); G.rotate(s.yaw, 0, 1, 0);
          for (const p of s.pipes) {
            if (p.alive) { drawPipe(p); continue; }
            if (!p.list) { G.newList(); drawPipe(p); p.list = G.endList(); }
            G.callList(p.list);
          }
          G.finish();
        },
        dispose() { G.dispose(); },
      };
    },
  });
})();
