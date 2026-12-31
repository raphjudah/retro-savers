// 3D Maze, ported from the Mac saver (MazeGenerator, MazeWalker, MazeRenderer,
// MazeScreenSaverView): a 16x16 maze whose walls grow up out of the floor, then
// a right-hand-rule walk past smiley faces (which flip the view upside down),
// a scurrying mouse and a wallpaper panel, until it reaches the spinning rock
// in the far corner or has seen 80% of the maze. Same textures and lighting.
(function () {
  const CELL = 3, WALL_H = 2, EYE = 0.9, MOVE = 1.5, TURN = 180;
  const N_ = 1, S_ = 2, E_ = 4, W_ = 8, ALL = 15;

  function Maze(rows, cols) {
    const cells = new Uint8Array(rows * cols).fill(ALL);
    const dR = [-1, 1, 0, 0], dC = [0, 0, 1, -1], from = [N_, S_, E_, W_], to = [S_, N_, W_, E_];
    const visited = new Uint8Array(rows * cols);
    const act = [[0, 0]]; visited[0] = 1;
    while (act.length) {
      const i = Math.random() * 10 < 7 ? act.length - 1 : Math.floor(Math.random() * act.length);
      const [r, c] = act[i], opts = [];
      for (let d = 0; d < 4; d++) { const nr = r + dR[d], nc = c + dC[d]; if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr * cols + nc]) opts.push(d); }
      if (!opts.length) { act[i] = act[act.length - 1]; act.pop(); continue; }
      const d = opts[Math.floor(Math.random() * opts.length)], nr = r + dR[d], nc = c + dC[d];
      cells[r * cols + c] &= ~from[d]; cells[nr * cols + nc] &= ~to[d]; visited[nr * cols + nc] = 1;
      act.push([nr, nc]);
    }
    const walls = (r, c) => (r < 0 || r >= rows || c < 0 || c >= cols ? ALL : cells[r * cols + c]);
    const farthest = (sr, sc) => {
      const seen = new Uint8Array(rows * cols), q = [sr * cols + sc]; seen[q[0]] = 1; let last = q[0];
      for (let f = 0; f < q.length; f++) {
        last = q[f]; const r = Math.floor(last / cols), c = last % cols, w = walls(r, c);
        const nb = [[!(w & N_) && r > 0, last - cols], [!(w & S_) && r < rows - 1, last + cols], [!(w & E_) && c < cols - 1, last + 1], [!(w & W_) && c > 0, last - 1]];
        for (const [ok, ni] of nb) if (ok && !seen[ni]) { seen[ni] = 1; q.push(ni); }
      }
      return [Math.floor(last / cols), last % cols];
    };
    return { rows, cols, walls, has: (r, c, d) => (walls(r, c) & d) !== 0, farthest };
  }

  function Walker(maze, row, col, dir, continuous) {
    const w = { row, col, facing: dir, x: col * CELL + CELL / 2, z: row * CELL + CELL / 2, angle: dir * 90, state: 0, visitedCount: 1, total: maze.rows * maze.cols };
    const vis = new Uint8Array(w.total); vis[row * maze.cols + col] = 1;
    const wallFor = [N_, E_, S_, W_], dr = [-1, 0, 1, 0], dc = [0, 1, 0, -1];
    let tAngle = 0, tx = 0, tz = 0, tr = 0, tc = 0;
    const can = (d) => !maze.has(w.row, w.col, wallFor[d]);
    const startMoving = () => { tr = w.row + dr[w.facing]; tc = w.col + dc[w.facing]; tx = tc * CELL + CELL / 2; tz = tr * CELL + CELL / 2; w.state = 2; };
    w.update = (dt) => {
      if (w.state === 0) {
        const right = (w.facing + 1) % 4, ahead = w.facing, left = (w.facing + 3) % 4, back = (w.facing + 2) % 4;
        const ch = can(right) ? right : can(ahead) ? ahead : can(left) ? left : back;
        if (ch !== w.facing) {
          w.facing = ch;
          if (continuous) { w.angle = ch * 90; startMoving(); }
          else { tAngle = ch * 90; const diff = tAngle - w.angle; if (diff > 180) tAngle -= 360; if (diff < -180) tAngle += 360; w.state = 1; }
        } else startMoving();
      } else if (w.state === 1) {
        const step = TURN * dt, diff = tAngle - w.angle;
        if (Math.abs(diff) <= step) { w.angle = ((tAngle % 360) + 360) % 360; startMoving(); }
        else w.angle += diff > 0 ? step : -step;
      } else {
        const step = CELL * MOVE * dt, dx = tx - w.x, dz = tz - w.z, dist = Math.hypot(dx, dz);
        if (dist <= step) {
          w.x = tx; w.z = tz; w.row = tr; w.col = tc;
          const i = w.row * maze.cols + w.col; if (!vis[i]) { vis[i] = 1; w.visitedCount++; }
          w.state = 0;
        } else { w.x += (dx / dist) * step; w.z += (dz / dist) * step; }
      }
    };
    return w;
  }

  const EQ = [[1.00,0.02,0.12],[0.58,0.10,0.85],[-0.10,-0.08,0.95],[-0.88,0.12,0.50],[-1.05,-0.06,-0.08],[-0.55,0.09,-0.80],[0.15,-0.11,-0.78],[0.82,0.07,-0.52]];
  const TOP = [0.12, 1.05, -0.10], BOT = [-0.10, -0.68, 0.12];

  RS.register({
    id: "maze",
    name: "3D Maze",
    file: "ssmaze.zip",
    blurb: "Wander a brick-walled maze in first person, past smiley faces and a scurrying mouse, until you find the spinning rock.",
    create(canvas) {
      const G = RS.GL1(canvas);
      const A = window.RS_ASSETS;
      const tex = {
        wall: G.texture(A.wall), floor: G.texture(A.floor), ceil: G.texture(A.ceiling), wallpaper: G.texture(A.wallpaper),
        icon: G.texture(A.startIcon, { nearest: true, repeat: false }), smile: G.texture(A.smile, { repeat: false }), mouse: G.texture(A.mouse, { repeat: false }),
      };
      let maze, walker, mouse, smileys, icon, wp, goal, rock = 0, roll = 0, rollTarget = 0, rolling = false, growth = 0, growing = true;
      function newMaze() {
        maze = Maze(16, 16);
        icon = !maze.has(0, 0, S_) ? [1, 0] : [0, 1];
        walker = Walker(maze, 0, 0, 2, false);
        smileys = [];
        for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
          if (r <= 1 && c === 0) continue;
          if (Math.floor(Math.random() * 100) < 3 && !smileys.some(([pr, pc]) => Math.abs(r - pr) + Math.abs(c - pc) < 4)) smileys.push([r, c]);
        }
        const segs = [];
        for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
          const w = maze.walls(r, c);
          if (w & N_ && r > 0) segs.push([r, c, N_]); if (w & S_ && r < 15) segs.push([r, c, S_]);
          if (w & E_ && c < 15) segs.push([r, c, E_]); if (w & W_ && c > 0) segs.push([r, c, W_]);
        }
        wp = segs[Math.floor(Math.random() * segs.length)];
        goal = maze.farthest(0, 0);
        const far = [];
        for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) if (r + c >= 12) far.push([r, c]);
        const ms = far[Math.floor(Math.random() * far.length)];
        mouse = Walker(maze, ms[0], ms[1], 0, true);
        rock = 0; roll = 0; rollTarget = 0; rolling = false; growth = 0; growing = true;
      }
      newMaze();
      const quad = (pts) => { G.begin("quads"); for (const [u, v, x, y, z] of pts) { G.texCoord(u, v); G.vertex(x, y, z); } G.end(); };
      function drawScene() {
        const R = maze.rows, Cn = maze.cols, s = CELL, h = WALL_H * growth;
        G.cull(null);
        G.bindTexture(tex.floor); G.normal(0, 1, 0);
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const x = c * s, z = r * s; quad([[0,0,x,0,z],[1,0,x+s,0,z],[1,1,x+s,0,z+s],[0,1,x,0,z+s]]); }
        G.bindTexture(tex.ceil); G.normal(0, -1, 0);
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const x = c * s, z = r * s; quad([[0,0,x,WALL_H,z],[0,1,x,WALL_H,z+s],[1,1,x+s,WALL_H,z+s],[1,0,x+s,WALL_H,z]]); }
        G.cull("back");
        for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
          const x = c * s, z = r * s, w = maze.walls(r, c);
          const side = (bit, n, pts) => {
            if (!(w & bit)) return;
            G.bindTexture(wp && r === wp[0] && c === wp[1] && wp[2] === bit ? tex.wallpaper : tex.wall);
            G.normal(n[0], n[1], n[2]); quad(pts);
          };
          side(N_, [0,0,1], [[0,0,x,0,z],[1,0,x+s,0,z],[1,1,x+s,h,z],[0,1,x,h,z]]);
          side(S_, [0,0,-1], [[0,0,x+s,0,z+s],[1,0,x,0,z+s],[1,1,x,h,z+s],[0,1,x+s,h,z+s]]);
          side(E_, [-1,0,0], [[0,0,x+s,0,z],[1,0,x+s,0,z+s],[1,1,x+s,h,z+s],[0,1,x+s,h,z]]);
          side(W_, [1,0,0], [[0,0,x,0,z+s],[1,0,x,0,z],[1,1,x,h,z],[0,1,x,h,z+s]]);
        }
      }
      function billboard(t, cx, cy, cz, halfW, halfH, a) {
        const rad = (a * Math.PI) / 180, rx = Math.cos(rad), rz = Math.sin(rad);
        G.bindTexture(t);
        quad([[0,1,cx-rx*halfW,cy-halfH,cz-rz*halfW],[1,1,cx+rx*halfW,cy-halfH,cz+rz*halfW],[1,0,cx+rx*halfW,cy+halfH,cz+rz*halfW],[0,0,cx-rx*halfW,cy+halfH,cz-rz*halfW]]);
      }
      let W = 1, H = 1;
      return {
        resize(w, h) { W = w; H = h; },
        frame(dt) {
          if (growing) { growth += dt * 0.8; if (growth >= 1) { growth = 1; growing = false; } }
          else if (rolling) {
            const diff = rollTarget - roll, step = 120 * dt;
            if (Math.abs(diff) <= step) { roll = rollTarget; rolling = false; } else roll += diff > 0 ? step : -step;
          } else {
            walker.update(dt);
            if (walker.row === goal[0] && walker.col === goal[1]) { newMaze(); return; }
            const si = smileys.findIndex(([r, c]) => r === walker.row && c === walker.col);
            if (si >= 0) { smileys.splice(si, 1); rollTarget = roll + 180; rolling = true; }
          }
          rock += dt * 15;
          if (!growing) mouse.update(dt);
          if (walker.visitedCount >= walker.total * 0.8) newMaze();

          const a = walker.angle, cx = walker.x, cy = EYE, cz = walker.z;
          G.viewport(W, H);
          G.matrixMode("proj"); G.loadIdentity(); G.perspective(80, W / H, 0.1, 200);
          G.matrixMode("mv"); G.loadIdentity();
          G.depthTest(true); G.depthMask(true); G.blend(false);
          G.set("tex", true); G.set("replace", false); G.set("light", true); G.set("colorMat", true); G.set("twoSide", false); G.set("flat", false);
          G.set("lightAmb", [0.3, 0.3, 0.3]); G.set("lightDif", [0.7, 0.7, 0.7]); G.set("globalAmb", [0.2, 0.2, 0.2]);
          G.set("lightSpec", [1, 1, 1]); G.set("matSpec", [0, 0, 0]); G.set("shine", 0);
          if (Math.abs(roll % 360) > 0.01) G.rotate(roll, 0, 0, -1);
          const rad = (a * Math.PI) / 180;
          G.lookAt(cx, cy, cz, cx + Math.sin(rad), cy, cz - Math.cos(rad), 0, 1, 0);
          G.lightPosition(cx, WALL_H * 0.8, cz, 1);
          G.clear();
          G.color(1, 1, 1);
          drawScene();
          // billboards: start icon, smileys, (rock), mouse
          const bbOn = () => { G.set("light", false); G.cull(null); G.blend(true); G.depthMask(false); G.color(1, 1, 1, 1); };
          const bbOff = () => { G.depthMask(true); G.blend(false); G.cull("back"); G.set("light", true); };
          bbOn();
          billboard(tex.icon, icon[1] * CELL + CELL / 2, WALL_H * 0.45 * growth, icon[0] * CELL + CELL / 2, CELL * 0.4, CELL * 0.4, a);
          if (smileys.length && growth >= 1)
            for (const [r, c] of smileys) billboard(tex.smile, c * CELL + CELL / 2, WALL_H * 0.45 * growth, r * CELL + CELL / 2, CELL * 0.35, CELL * 0.35, a);
          bbOff();
          if (growth >= 1) {
            G.set("tex", false); G.cull(null); G.set("colorMat", false);
            G.set("matAmb", [0.06, 0.06, 0.07]); G.set("matDif", [0.40, 0.40, 0.43]);
            G.push();
            G.translate(goal[1] * CELL + CELL / 2, WALL_H * 0.4, goal[0] * CELL + CELL / 2);
            G.rotate(rock, 0, 1, 0);
            const sc = CELL * 0.28; G.scale(sc, sc * 0.5, sc);
            G.begin("triangles");
            const face = (p0, p1, p2) => {
              const e1 = [p1[0]-p0[0], p1[1]-p0[1], p1[2]-p0[2]], e2 = [p2[0]-p0[0], p2[1]-p0[1], p2[2]-p0[2]];
              let n = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]];
              const l = Math.hypot(n[0], n[1], n[2]); if (l > 0) n = n.map((v) => v / l);
              G.normal(n[0], n[1], n[2]); G.vertex(...p0); G.vertex(...p1); G.vertex(...p2);
            };
            for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; face(TOP, EQ[j], EQ[i]); face(BOT, EQ[i], EQ[j]); }
            G.end();
            G.pop();
            G.set("colorMat", true); G.set("tex", true); G.cull("back"); G.color(1, 1, 1);
          }
          if (!growing) {
            bbOn();
            billboard(tex.mouse, mouse.x, WALL_H * 0.22, mouse.z, CELL * 0.3, CELL * 0.15, a);
            bbOff();
          }
          G.finish();
        },
        dispose() { G.dispose(); },
      };
    },
  });
})();
