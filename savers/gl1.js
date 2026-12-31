// A small subset of fixed-function OpenGL 1.x on top of WebGL, so the Mac
// savers' legacy GL drawing code can be ported line for line: immediate mode
// (begin/vertex/end), matrix stacks, per-vertex lighting with one light and
// color material, two-sided lighting, flat or smooth shading, linear fog,
// one texture (modulate or replace), culling, blending and display lists.
(function () {
  const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aCol; attribute vec2 aUV;
uniform mat4 uProj;
uniform bool uLight, uTwoSide, uColorMat, uLocal;
uniform vec4 uLightPos;            // eye space
uniform vec3 uGlobalAmb, uLightAmb, uLightDif, uLightSpec, uMatSpec, uMatAmb, uMatDif;
uniform float uShine;
varying vec4 vFront; varying vec4 vBack; varying vec3 vSpecF; varying vec3 vSpecB;
varying vec2 vUV; varying float vDist;
void lit(vec3 n, vec3 L, vec3 amb, vec3 dif, out vec3 c, out vec3 s) {
  float nl = dot(n, L);
  c = uGlobalAmb * amb + uLightAmb * amb + max(nl, 0.0) * uLightDif * dif;
  s = vec3(0.0);
  if (nl > 0.0) {
    vec3 h = normalize(L + vec3(0.0, 0.0, 1.0));
    float nh = max(dot(n, h), 0.0);
    s = (uShine > 0.0 ? pow(nh, uShine) : 1.0) * uLightSpec * uMatSpec;
  }
}
void main() {
  gl_Position = uProj * vec4(aPos, 1.0);
  vUV = aUV; vDist = abs(aPos.z);
  if (!uLight) { vFront = aCol; vBack = aCol; vSpecF = vec3(0.0); vSpecB = vec3(0.0); return; }
  vec3 amb = uColorMat ? aCol.rgb : uMatAmb, dif = uColorMat ? aCol.rgb : uMatDif;
  vec3 n = normalize(aNrm);
  vec3 L = uLightPos.w == 0.0 ? normalize(uLightPos.xyz) : normalize(uLightPos.xyz - aPos);
  vec3 c, s;
  lit(n, L, amb, dif, c, s); vFront = vec4(c, aCol.a); vSpecF = s;
  if (uTwoSide) { lit(-n, L, amb, dif, c, s); vBack = vec4(c, aCol.a); vSpecB = s; }
  else { vBack = vFront; vSpecB = vSpecF; }
}`;
  const FS = `
precision mediump float;
varying vec4 vFront; varying vec4 vBack; varying vec3 vSpecF; varying vec3 vSpecB;
varying vec2 vUV; varying float vDist;
uniform bool uTex, uReplace, uFog;
uniform sampler2D uSampler;
uniform float uFogStart, uFogEnd;
void main() {
  vec4 c = gl_FrontFacing ? vFront : vBack;
  vec3 s = gl_FrontFacing ? vSpecF : vSpecB;
  c = clamp(c, 0.0, 1.0);
  if (uTex) { vec4 t = texture2D(uSampler, vUV); c = uReplace ? t : c * t; }
  c.rgb = clamp(c.rgb + s, 0.0, 1.0);
  if (uFog) { float f = clamp((uFogEnd - vDist) / (uFogEnd - uFogStart), 0.0, 1.0); c.rgb *= f; }
  if (c.a < 0.01) discard;
  gl_FragColor = c;
}`;
  const STRIDE = 12; // pos3 nrm3 col4 uv2

  // ---- mat4 helpers (column-major, like GL) ----
  const M = {
    ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
      }
      return o;
    },
    persp(fovy, asp, n, f) {
      const t = 1 / Math.tan((fovy * Math.PI) / 360), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = (2 * f * n) / (n - f);
      return o;
    },
    rot(deg, x, y, z) {
      const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
      return new Float32Array([t*x*x+c, t*x*y+s*z, t*x*z-s*y, 0, t*x*y-s*z, t*y*y+c, t*y*z+s*x, 0, t*x*z+s*y, t*y*z-s*x, t*z*z+c, 0, 0,0,0,1]);
    },
  };

  RS.GL1 = function (canvas) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false, depth: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error("no webgl");
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; ["uProj","uLight","uTwoSide","uColorMat","uLocal","uLightPos","uGlobalAmb","uLightAmb","uLightDif","uLightSpec","uMatSpec","uMatAmb","uMatDif","uShine","uTex","uReplace","uFog","uSampler","uFogStart","uFogEnd"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    const A = { pos: gl.getAttribLocation(prog, "aPos"), nrm: gl.getAttribLocation(prog, "aNrm"), col: gl.getAttribLocation(prog, "aCol"), uv: gl.getAttribLocation(prog, "aUV") };
    const vbo = gl.createBuffer();
    const bindAttribs = (buf) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const B = STRIDE * 4;
      gl.enableVertexAttribArray(A.pos); gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, B, 0);
      gl.enableVertexAttribArray(A.nrm); gl.vertexAttribPointer(A.nrm, 3, gl.FLOAT, false, B, 12);
      gl.enableVertexAttribArray(A.col); gl.vertexAttribPointer(A.col, 4, gl.FLOAT, false, B, 24);
      gl.enableVertexAttribArray(A.uv); gl.vertexAttribPointer(A.uv, 2, gl.FLOAT, false, B, 40);
    };
    gl.uniform1i(U.uSampler, 0);
    const white = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, white);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    // ---- state ----
    let proj = M.ident(), mv = M.ident();
    const mvStack = [];
    let mode = "mv";
    const st = {
      light: false, twoSide: false, colorMat: true, flat: false, fog: false, fogStart: 0, fogEnd: 1,
      tex: false, replace: false, texObj: null,
      lightPos: [0, 0, 1, 0], globalAmb: [0.2, 0.2, 0.2], lightAmb: [0, 0, 0], lightDif: [1, 1, 1], lightSpec: [1, 1, 1],
      matSpec: [0, 0, 0], matAmb: [0.2, 0.2, 0.2], matDif: [0.8, 0.8, 0.8], shine: 0,
    };
    let dirty = true;
    const cur = { c: [1, 1, 1, 1], n: [0, 0, 1], uv: [0, 0] };
    // batch of triangles in eye space
    let data = new Float32Array(STRIDE * 3 * 4096), count = 0; // count in vertices
    let prim = null, pv = []; // current begin() primitive and its vertices
    let recording = null;

    const ensure = (n) => {
      if ((count + n) * STRIDE <= data.length) return;
      let len = data.length; while ((count + n) * STRIDE > len) len *= 2;
      const d = new Float32Array(len); d.set(data.subarray(0, count * STRIDE)); data = d;
    };
    const applyState = () => {
      if (!dirty) return;
      gl.uniformMatrix4fv(U.uProj, false, proj);
      gl.uniform1i(U.uLight, st.light); gl.uniform1i(U.uTwoSide, st.twoSide); gl.uniform1i(U.uColorMat, st.colorMat);
      gl.uniform4fv(U.uLightPos, st.lightPos);
      gl.uniform3fv(U.uGlobalAmb, st.globalAmb); gl.uniform3fv(U.uLightAmb, st.lightAmb);
      gl.uniform3fv(U.uLightDif, st.lightDif); gl.uniform3fv(U.uLightSpec, st.lightSpec);
      gl.uniform3fv(U.uMatSpec, st.matSpec); gl.uniform3fv(U.uMatAmb, st.matAmb); gl.uniform3fv(U.uMatDif, st.matDif);
      gl.uniform1f(U.uShine, st.shine);
      gl.uniform1i(U.uTex, st.tex); gl.uniform1i(U.uReplace, st.replace);
      gl.uniform1i(U.uFog, st.fog); gl.uniform1f(U.uFogStart, st.fogStart); gl.uniform1f(U.uFogEnd, st.fogEnd);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, (st.tex && st.texObj && st.texObj.ready) ? st.texObj.tex : white);
      dirty = false;
    };
    const flush = () => {
      if (!count) return;
      applyState();
      bindAttribs(vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      count = 0;
    };
    const change = () => { flush(); dirty = true; };

    // transform current vertex into eye space
    const xf = (x, y, z) => {
      const m = mv;
      const ex = m[0]*x + m[4]*y + m[8]*z + m[12], ey = m[1]*x + m[5]*y + m[9]*z + m[13], ez = m[2]*x + m[6]*y + m[10]*z + m[14];
      // normal matrix: inverse transpose of the upper 3x3
      const n = cur.n;
      const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
      const A_ = e*i - f*h, B_ = -(d*i - f*g), C_ = d*h - e*g, D_ = -(b*i - c*h), E_ = a*i - c*g, F_ = -(a*h - b*g), G_ = b*f - c*e, H_ = -(a*f - c*d), I_ = a*e - b*d;
      const nx = A_*n[0] + B_*n[1] + C_*n[2], ny = D_*n[0] + E_*n[1] + F_*n[2], nz = G_*n[0] + H_*n[1] + I_*n[2];
      return [ex, ey, ez, nx, ny, nz, cur.c[0], cur.c[1], cur.c[2], cur.c[3], cur.uv[0], cur.uv[1]];
    };
    const emitTri = (a, b, c) => {
      ensure(3);
      let o = count * STRIDE;
      if (st.flat) { // GL's provoking vertex is the last one
        for (const v of [a, b, c]) {
          data[o] = v[0]; data[o+1] = v[1]; data[o+2] = v[2];
          for (let k = 3; k < 10; k++) data[o + k] = c[k];
          data[o+10] = v[10]; data[o+11] = v[11]; o += STRIDE;
        }
      } else {
        for (const v of [a, b, c]) { for (let k = 0; k < STRIDE; k++) data[o + k] = v[k]; o += STRIDE; }
      }
      count += 3;
    };

    const G = {
      gl, M,
      // matrices
      matrixMode(m) { mode = m; },
      loadIdentity() { if (mode === "proj") { proj = M.ident(); change(); } else mv = M.ident(); },
      perspective(fovy, asp, n, f) { proj = M.mul(proj, M.persp(fovy, asp, n, f)); change(); },
      translate(x, y, z) { const t = M.ident(); t[12] = x; t[13] = y; t[14] = z; mv = M.mul(mv, t); },
      rotate(deg, x, y, z) { mv = M.mul(mv, M.rot(deg, x, y, z)); },
      scale(x, y, z) { const t = M.ident(); t[0] = x; t[5] = y; t[10] = z; mv = M.mul(mv, t); },
      lookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz) {
        let fx = cx - ex, fy = cy - ey, fz = cz - ez; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
        let sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux; const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
        const ux2 = sy * fz - sz * fy, uy2 = sz * fx - sx * fz, uz2 = sx * fy - sy * fx;
        const m = new Float32Array([sx, ux2, -fx, 0, sy, uy2, -fy, 0, sz, uz2, -fz, 0, 0, 0, 0, 1]);
        mv = M.mul(mv, m); G.translate(-ex, -ey, -ez);
      },
      push() { mvStack.push(mv); },
      pop() { mv = mvStack.pop(); },
      // state
      viewport(w, h) { flush(); gl.viewport(0, 0, w, h); },
      clear(r = 0, g = 0, b = 0) { flush(); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
      depthTest(on) { flush(); on ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); },
      depthMask(on) { flush(); gl.depthMask(on); },
      cull(face) { flush(); if (!face) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(face === "front" ? gl.FRONT : gl.BACK); } },
      blend(on) { flush(); if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); },
      set(k, v) { if (st[k] === v) return; change(); st[k] = v; },
      lightPosition(x, y, z, w) { // transformed by the current modelview, like GL
        const m = mv; change();
        if (w === 0) st.lightPos = [m[0]*x + m[4]*y + m[8]*z, m[1]*x + m[5]*y + m[9]*z, m[2]*x + m[6]*y + m[10]*z, 0];
        else st.lightPos = [m[0]*x + m[4]*y + m[8]*z + m[12], m[1]*x + m[5]*y + m[9]*z + m[13], m[2]*x + m[6]*y + m[10]*z + m[14], 1];
      },
      bindTexture(t) { if (st.texObj === t) return; change(); st.texObj = t; },
      // immediate mode
      color(r, g, b, a = 1) { cur.c = [r, g, b, a]; },
      normal(x, y, z) { cur.n = [x, y, z]; },
      texCoord(u, v) { cur.uv = [u, v]; },
      begin(p) { prim = p; pv = []; },
      vertex(x, y, z = 0) {
        const v = xf(x, y, z);
        pv.push(v);
        const n = pv.length;
        if (prim === "triangles") { if (n === 3) { emitTri(pv[0], pv[1], pv[2]); pv = []; } }
        else if (prim === "quads") { if (n === 4) { emitTri(pv[0], pv[1], pv[3]); emitTri(pv[1], pv[2], pv[3]); pv = []; } }
        else if (prim === "quadStrip") { if (n >= 4 && n % 2 === 0) { const a = pv[n-4], b = pv[n-3], c = pv[n-2], d = pv[n-1]; emitTri(a, b, d); emitTri(a, d, c); } }
        else if (prim === "triStrip") { if (n >= 3) { if (n % 2) emitTri(pv[n-3], pv[n-2], pv[n-1]); else emitTri(pv[n-2], pv[n-3], pv[n-1]); } }
        else if (prim === "triFan") { if (n >= 3) emitTri(pv[0], pv[n-2], pv[n-1]); }
      },
      end() { prim = null; pv = []; },
      // Indexed triangles from flat arrays (positions, normals, colors rgb, uvs), like glDrawElements.
      drawElements(P, N, C, UV, idx, colorOverride) {
        for (let t = 0; t < idx.length; t += 3) {
          const vs = [];
          for (let k = 0; k < 3; k++) {
            const i = idx[t + k];
            cur.n = [N[i*3], N[i*3+1], N[i*3+2]];
            cur.c = colorOverride || [C[i*3], C[i*3+1], C[i*3+2], 1];
            cur.uv = UV ? [UV[i*2], UV[i*2+1]] : [0, 0];
            vs.push(xf(P[i*3], P[i*3+1], P[i*3+2]));
          }
          emitTri(vs[0], vs[1], vs[2]);
        }
      },
      // gluSphere: stacks along z, slices around it, smooth normals.
      sphere(r, slices, stacks) {
        for (let j = 0; j < stacks; j++) {
          const p0 = Math.PI * j / stacks, p1 = Math.PI * (j + 1) / stacks;
          G.begin("quadStrip");
          for (let i = 0; i <= slices; i++) {
            const th = 2 * Math.PI * i / slices;
            for (const p of [p0, p1]) {
              const x = Math.sin(p) * Math.cos(th), y = Math.sin(p) * Math.sin(th), z = Math.cos(p);
              G.normal(x, y, z); G.vertex(x * r, y * r, z * r);
            }
          }
          G.end();
        }
      },
      // Display lists: record the eye-space triangles once into their own buffer.
      newList() { flush(); recording = true; },
      endList() {
        const list = { buf: gl.createBuffer(), count, state: null };
        gl.bindBuffer(gl.ARRAY_BUFFER, list.buf);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.STATIC_DRAW);
        count = 0; recording = null;
        return list;
      },
      callList(list) { flush(); applyState(); bindAttribs(list.buf); gl.drawArrays(gl.TRIANGLES, 0, list.count); },
      deleteList(list) { if (list) gl.deleteBuffer(list.buf); },
      // textures
      texture(src, { nearest = false, repeat = true, w, h } = {}) {
        const t = { tex: gl.createTexture(), ready: false };
        const setup = () => {
          gl.bindTexture(gl.TEXTURE_2D, t.tex);
          const f = nearest ? gl.NEAREST : gl.LINEAR;
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
          const wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
        };
        t.update = (pixels, pw, ph) => { // RGBA bytes, rows top first
          setup();
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pw, ph, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          t.ready = true; dirty = true;
        };
        if (typeof src === "string") {
          const img = new Image();
          img.onload = () => {
            setup();
            // Rows top first, so v=0 is the image's top row: the same layout the
            // Mac code gets from its RGBA arrays.
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            t.ready = true; dirty = true;
          };
          img.src = src;
        } else if (src) t.update(src, w, h);
        return t;
      },
      finish() { flush(); },
      dispose() {
        gl.deleteBuffer(vbo); gl.deleteProgram(prog);
        const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext();
      },
    };
    return G;
  };
})();
