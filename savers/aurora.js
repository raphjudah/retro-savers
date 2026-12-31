// Aurora, ported from the Mac saver (AuroraRenderer.c): the same fragment
// shader, uniforms and defaults (amplitude 1, brightness 1, five layers, a
// random sky seed), drawn at full pixel resolution.
RS.register({
  id: "aurora",
  name: "Aurora",
  file: "Aurora.zip",
  blurb: "Slow curtains of northern light sway across a dark sky in teal, cyan and deep blue.",
  create(canvas) {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) throw new Error("no webgl");
    const FS = "precision highp float;\nuniform float uTime;\nuniform vec2 uRes;\nuniform float uAmp;\nuniform float uBright;\nuniform int uLayers;\nuniform float uSeed;\nfloat hash(float n) { return fract(sin(n) * 43758.5453); }\nfloat vnoise(float x) {\n    float i = floor(x), f = fract(x);\n    f = f * f * (3.0 - 2.0 * f);\n    return mix(hash(i), hash(i + 1.0), f);\n}\nfloat vnoise2(vec2 p) {\n    vec2 i = floor(p), f = fract(p);\n    f = f * f * (3.0 - 2.0 * f);\n    float n = i.x + i.y * 57.0;\n    return mix(mix(hash(n), hash(n + 1.0), f.x), mix(hash(n + 57.0), hash(n + 58.0), f.x), f.y);\n}\nvoid main() {\n    vec2 uv = gl_FragCoord.xy / uRes;\n    float down = 1.0 - uv.y;                  // 0 at the top of the screen\n    float aspect = uRes.x / uRes.y;\n    // Vertical profile: gentle rise from the top, steep fall to black below the band.\n    float above = 0.7 + 0.3 * smoothstep(0.0, 0.45, down);\n    float d = (down - 0.46) / 0.19;\n    float profile = down < 0.46 ? above : exp(-d * d);\n    vec3 teal = vec3(0.17, 0.60, 0.42), cyan = vec3(0.16, 0.56, 0.58), deep = vec3(0.10, 0.24, 0.62);\n    vec3 col = vec3(0.0);\n    for (int i = 0; i < 8; i++) {\n        if (i >= uLayers) break;\n        float fi = float(i);\n        float x = uv.x * aspect + uSeed + fi * 11.3;\n        // Each layer sways on its own slow wave and leans a little.\n        float sway = uAmp * 0.12 * (vnoise(uTime * 0.045 + fi * 7.3 + uSeed + down * 0.9) - 0.5)\n                   + (hash(fi * 3.1) - 0.5) * 0.12 * down;\n        float xs = x + sway + fi * 1.7;\n        // Soft curtain folds.\n        float streak = 0.5 + 0.35 * vnoise(xs * 16.0 + fi * 13.0) + 0.15 * vnoise(xs * 48.0 + fi * 5.0);\n        // Fine filaments, a few pixels wide: sharp across, unchanging along their length, and\n        // sliding a little faster than the glow so the layers show parallax.\n        // (Kept truly vertical: even a slight lean makes fine lines cross into hatching.)\n        float xf = x + uAmp * 0.12 * (vnoise(uTime * 0.045 + fi * 7.3 + uSeed) - 0.5) + fi * 1.7 + uTime * 0.003 * (1.0 + fi * 0.6);\n        float fil = pow(vnoise(xf * 420.0 + fi * 31.0), 5.0) * 0.9 + pow(vnoise(xf * 170.0 + fi * 7.0), 3.0) * 0.6;\n        float top = vnoise(xf * 60.0 + fi * 3.0) * 0.45;   // filaments start at different heights\n        fil *= smoothstep(top, top + 0.35, down);\n        // Broad bright patches that drift slowly sideways; they carry most of the variation.\n        vec2 gp = vec2(xs * 0.7 + uTime * 0.02 * (1.0 + fi * 0.3), fi * 4.0 + uSeed * 0.37 + uTime * 0.015);\n        float glow = pow(smoothstep(0.2, 0.9, 0.65 * vnoise2(gp) + 0.35 * vnoise2(gp * 2.3 + 11.0)), 1.5);\n        // Big dark blotches in the upper part of the curtains.\n        // Two skewed octaves, so the noise grid never shows as straight edges.\n        float g = 0.6 * vnoise2(vec2(xs * 1.3 + down * 0.8 + fi, down * 1.6 - uTime * 0.02))\n                + 0.4 * vnoise2(vec2(xs * 2.9 - down * 0.5 + 7.0, down * 3.1 + fi * 3.0 + uTime * 0.01));\n        float gaps = 0.65 + 0.35 * smoothstep(0.1, 0.85, g);\n        float gapMix = mix(1.0, gaps, 1.0 - smoothstep(0.2, 0.62, down));\n        // Teal-green and cyan-teal, going deep blue at the band's lower edge and in the gaps.\n        float hue = vnoise2(vec2(xs * 0.5 + fi * 2.0, uTime * 0.01 + fi + uSeed * 0.21));\n        vec3 tint = mix(teal, cyan, hue);\n        tint = mix(tint, deep, max(smoothstep(0.55, 0.85, down) * 0.4, (1.0 - gapMix) * 0.6));\n        col += tint * glow * gapMix * (streak * 0.85 + fil * 0.35);\n    }\n    // Broad bright columns and dark navy gaps shared by all layers, drifting slowly.\n    float cx = uv.x * aspect + uSeed * 0.73;\n    float cg = 0.6 * vnoise(cx * 1.6 + uTime * 0.012) + 0.4 * vnoise(cx * 3.7 - uTime * 0.008 + 9.0);\n    col *= 0.3 + 0.95 * smoothstep(0.15, 0.8, cg);\n    // A few very thin, sharp bright threads running most of the height.\n    float xt = uv.x * aspect + uSeed * 1.9 + uAmp * 0.12 * (vnoise(uTime * 0.045 + uSeed + down * 0.9) - 0.5) + uTime * 0.006;\n    float cell = xt * 90.0, id = floor(cell), r = hash(id * 1.37 + 5.0);\n    if (r > 0.93) {\n        float c = 0.2 + 0.6 * hash(id * 2.1);\n        float dpx = (fract(cell) - c) / 90.0 * uRes.y;   // distance in screen pixels\n        float start = hash(id * 3.3) * 0.4;\n        float thread = exp(-dpx * dpx / 2.0) * (r - 0.93) / 0.07 * smoothstep(start, start + 0.2, down);\n        col += vec3(0.30, 0.85, 0.72) * thread * 0.55 * (0.6 + 0.4 * sin(uTime * 0.3 + id));\n    }\n    col *= profile * uBright * 3.1 / max(1.0, float(uLayers) * 0.55);\n    // A touch of dither so the soft gradients don't band.\n    col += (hash(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) - 0.5) / 255.0;\n    gl_FragColor = vec4(col, 1.0);\n}\n";
    const VS = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    gl.uniform1f(u("uAmp"), 1.0); gl.uniform1f(u("uBright"), 1.0); gl.uniform1i(u("uLayers"), 5);
    gl.uniform1f(u("uSeed"), Math.random() * 500);
    const uT = u("uTime"), uRes = u("uRes");
    let time = Math.random() * 600;
    return {
      resize(w, h) { gl.viewport(0, 0, w, h); gl.uniform2f(uRes, w, h); },
      frame(dt) {
        time += dt;
        gl.uniform1f(uT, time - 3600 * Math.floor(time / 3600));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose() {
        gl.deleteBuffer(buf); gl.deleteProgram(prog);
        const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext();
      },
    };
  },
});
