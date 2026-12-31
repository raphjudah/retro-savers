// Starfield, ported from the Mac saver (StarfieldSim.c + StarfieldView.m):
// hard-edged white squares in chunky "original pixels" (the original ran at
// about 1280 wide), about 200 stars per 1280x720 of screen, coming toward the
// viewer at 0.25 depth units a second. Same size bands and density.
RS.register({
  id: "starfield",
  name: "Starfield",
  file: "Starfield.zip",
  blurb: "Fly forward through a field of white stars that rush out from the center of the screen.",
  create(canvas) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const NEAREST = 0.02, SPEED = 0.25, ORIG_W = 1280, ORIG_STARS = 200, ORIG_AREA = 1280 * 720;
    let W = 1, H = 1, unit = 1, stars = [];
    const visible = (s) => s.z > NEAREST && Math.abs(s.x) <= s.z && Math.abs(s.y) <= s.z;
    const respawn = (s, z) => { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = z; };
    const scatter = (s) => { do respawn(s, NEAREST + Math.random() * (1 - NEAREST)); while (!visible(s)); };
    return {
      resize(w, h) {
        W = w; H = h;
        unit = Math.max(1, Math.round(w / ORIG_W)); // device pixels per original pixel
        const count = Math.max(20, Math.round((ORIG_STARS * (w / unit) * (h / unit)) / ORIG_AREA));
        while (stars.length < count) { const s = {}; scatter(s); stars.push(s); }
        stars.length = count;
      },
      frame(dt) {
        const dz = dt * SPEED;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#fff";
        for (const s of stars) {
          s.z -= dz;
          if (!visible(s)) { respawn(s, 1); continue; }
          const x = W * 0.5 * (1 + s.x / s.z), y = H * 0.5 * (1 + s.y / s.z);
          const size = s.z > 0.74 ? 1 : s.z > 0.46 ? 2 : s.z > 0.27 ? 3 : 4;
          const side = size * unit;
          ctx.fillRect(Math.floor((x - side / 2) / unit) * unit, Math.floor((y - side / 2) / unit) * unit, side, side);
        }
      },
    };
  },
});
