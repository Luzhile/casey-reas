(function (global) {
  'use strict';

  /**
   * Act I WebGL Engine — Compressed Cinema (Chapters 01 & 02)
   * INNOVATION: Typography is NOT static HTML pasted on top — it is rasterized
   * into a live GPU texture and physically warped, refracted, chromatically split,
   * and optically slit-scanned THROUGH TIME inside the GLSL fragment shader itself!
   */
  class CompressedCinemaEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.ctx2d = null;
      this.program = null;
      this.uniforms = {};
      this.isWebGL = false;
      this.time = 0;

      this.mode = 0; // 0 = Prologue, 1 = Compressed Cinema Slit-Scan
      this.slitX = 0.44;
      this.targetSlitX = 0.44;
      this.mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, down: 0, energy: 0, speed: 0 };
      this.params = {
        speed: 1.0,
        warp: 1.25,
        grain: 0.068,
        chroma: 0.011,
        seed: 2.17
      };

      // Offscreen high-res typography textures for GPU displacement & slit-scanning
      this.texHero = null;
      this.texSlit = null;
      this.textCanvas = document.createElement('canvas');
      this.textCtx = this.textCanvas.getContext('2d');

      this._init();
    }

    _init() {
      const gl = this.canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      }) || this.canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });

      if (!gl) {
        this.isWebGL = false;
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      this.gl = gl;
      this.isWebGL = true;

      const vsSource = `
        attribute vec2 a_pos;
        varying vec2 v_uv;
        void main() {
          v_uv = a_pos * 0.5 + 0.5;
          gl_Position = vec4(a_pos, 0.0, 1.0);
        }
      `;

      const fsSource = `
        precision highp float;

        varying vec2 v_uv;

        uniform vec2 u_res;
        uniform float u_time;
        uniform vec2 u_mouse;
        uniform float u_energy;
        uniform float u_mode;
        uniform float u_slit;
        uniform float u_warp;
        uniform float u_grain;
        uniform float u_chroma;
        uniform float u_seed;
        uniform sampler2D u_textTex;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21) + u_seed * 19.31);
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.03 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        // Returns vec4(rgb cinema latent color, displacement scalar)
        vec4 latentField(vec2 p, float t, vec2 mNorm) {
          vec2 q = vec2(
            fbm(p * 1.15 + vec2(0.0, t * 0.10) + mNorm * 0.35),
            fbm(p * 1.15 + vec2(5.2, 1.3 - t * 0.08) - mNorm * 0.28)
          );

          vec2 r = vec2(
            fbm(p * 1.55 + u_warp * 2.15 * q + vec2(1.7, 9.2) + t * 0.12),
            fbm(p * 1.55 + u_warp * 2.15 * q + vec2(8.3, 2.8) - t * 0.09)
          );

          float f = fbm(p * 1.35 + u_warp * 1.9 * r + vec2(t * 0.045, -t * 0.03));

          // Deep 35mm cinema / GAN latent palette (zero generic purple neon!)
          vec3 cVoid   = vec3(0.028, 0.029, 0.035);
          vec3 cSteel  = vec3(0.110, 0.190, 0.255);
          vec3 cOxide  = vec3(0.540, 0.145, 0.115);
          vec3 cAmber  = vec3(0.710, 0.440, 0.235);
          vec3 cHalide = vec3(0.910, 0.880, 0.820);

          vec3 col = mix(cVoid, cSteel, smoothstep(0.16, 0.60, f));
          col = mix(col, cOxide, smoothstep(0.30, 0.78, q.x) * 0.82);
          col = mix(col, cAmber, smoothstep(0.36, 0.80, r.y) * 0.80);
          col = mix(col, cHalide, smoothstep(0.66, 0.93, f * 0.70 + r.x * 0.42) * 0.88);

          // Luminous celluloid caustics / emulsion ridges
          float ridge = pow(max(0.0, 1.0 - abs(q.x - r.y) * 4.8), 3.2);
          col += cHalide * ridge * 0.24;

          return vec4(col, (q.x - r.y));
        }

        float sampleText(vec2 uv) {
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
          // WebGL texture Y is flipped relative to 2D canvas
          return texture2D(u_textTex, vec2(uv.x, 1.0 - uv.y)).a;
        }

        void main() {
          vec2 uv = v_uv;
          float aspect = u_res.x / max(1.0, u_res.y);
          vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.65;
          vec2 mNorm = (u_mouse - 0.5) * vec2(aspect, 1.0);
          float distM = length((uv - u_mouse) * vec2(aspect, 1.0));

          float t = u_time;
          vec3 col = vec3(0.0);

          if (u_mode < 0.5) {
            // =================================================================
            // CHAPTER 01: CASEY REAS — Typography Literally Refracted in Cinema
            // =================================================================
            // Cursor acts as an optical cinema focus lens!
            // Far from cursor: letters melt & breathe gently in fluid domain warp
            // Near cursor: letters crystallize into razor-sharp silver halide + lens halo
            float focusMask = exp(-distM * 3.1);
            vec2 lensRipple = (uv - u_mouse) * exp(-distM * 3.8) * (0.045 + u_energy * 0.09);

            vec4 lf = latentField(p - lensRipple * 2.2, t, mNorm);
            vec3 bg = lf.rgb;

            // Compute fluid displacement vector for the monument typography
            vec2 flow = vec2(
              fbm(uv * 3.8 + vec2(t * 0.18, -t * 0.12)) - 0.5,
              fbm(uv * 3.8 + vec2(9.1 - t * 0.14, t * 0.16)) - 0.5
            );
            float warpAmt = mix(0.036 * u_warp, 0.003, focusMask) + u_energy * 0.035;
            vec2 tuv = uv + flow * warpAmt - lensRipple * 0.45;

            // Chromatic optical separation of the monumental letterforms
            float ca = mix(u_chroma * 0.78, 0.0012, focusMask) + u_energy * 0.012;
            float tR = sampleText(tuv + vec2(ca, ca * 0.25));
            float tG = sampleText(tuv);
            float tB = sampleText(tuv - vec2(ca, -ca * 0.25));

            // Liquid glass refraction behind letter silhouette
            vec3 refractedBg = latentField(p + flow * 0.55, t + 0.15, mNorm).rgb * 1.35 + vec3(0.10, 0.09, 0.08);
            vec3 letterCol = vec3(
              mix(refractedBg.r, 0.96, 0.72) * tR,
              mix(refractedBg.g, 0.94, 0.72) * tG,
              mix(refractedBg.b, 0.89, 0.72) * tB
            );

            // Subtle emulsion glow around letters
            float tSoft = (
              sampleText(tuv + vec2(0.006, 0.0)) +
              sampleText(tuv - vec2(0.006, 0.0)) +
              sampleText(tuv + vec2(0.0, 0.010)) +
              sampleText(tuv - vec2(0.0, 0.010))
            ) * 0.25;

            col = bg * (1.0 - max(tR, max(tG, tB)) * 0.65) + letterCol * 0.95;
            col += vec3(0.85, 0.58, 0.36) * tSoft * (0.14 + focusMask * 0.18);
          } else {
            // =================================================================
            // CHAPTER 02: COMPRESSED CINEMA — Live Slit-Scan Slicing Text + Film!
            // =================================================================
            float slit = clamp(u_slit, 0.08, 0.92);

            if (uv.x < slit) {
              // Left of scanner blade: Live moving cinema + breathing typography
              vec2 flow = vec2(
                fbm(uv * 4.2 + vec2(t * 0.22, 0.0)) - 0.5,
                fbm(uv * 4.2 + vec2(4.3, -t * 0.18)) - 0.5
              );
              vec4 lf = latentField(p, t, mNorm * 0.5);
              vec2 tuv = uv + flow * 0.010 * u_warp;
              float tR = sampleText(tuv + vec2(0.0016, 0.0));
              float tG = sampleText(tuv);
              float tB = sampleText(tuv - vec2(0.0016, 0.0));
              vec3 txt = vec3(tR * 0.95, tG * 0.93, tB * 0.88);
              col = mix(lf.rgb, txt, max(tR, max(tG, tB)) * 0.90);
            } else {
              // Right of scanner blade: TEMPORAL SLIT-SCAN COMPRESSION!
              // BOTH the cinema fluid AND the letterforms at x == slit get
              // stretched across horizontal space as past time unfolds!
              float dx = uv.x - slit;
              float timeLag = dx * (5.6 + u_warp * 1.9);
              float slitP_x = (slit - 0.5) * aspect * 1.65;

              // Subtle micro-band horizontal pixel-sorting shimmer
              float rowHash = hash(vec2(floor(uv.y * 260.0), floor(t * 3.0)));
              float tPast = t - timeLag + (rowHash - 0.5) * 0.10;

              vec4 lfPast = latentField(vec2(slitP_x, p.y), tPast, mNorm * 0.25);

              // Sample the typography AT THE SLIT COORDINATE modulated by past flow!
              float waveY = (fbm(vec2(slit * 4.0, uv.y * 4.0 + tPast * 0.55)) - 0.5) * 0.075 * (0.4 + dx * 2.2);
              float waveX = sin(tPast * 1.7 + uv.y * 9.0) * 0.018 * dx;
              vec2 slitTextUV = vec2(slit + waveX, uv.y + waveY);

              float stR = sampleText(slitTextUV + vec2(0.0022, 0.001));
              float stG = sampleText(slitTextUV);
              float stB = sampleText(slitTextUV - vec2(0.0022, 0.001));

              // Stretched luminous typography ribbons bleeding into celluloid color
              vec3 ribbon = vec3(
                mix(0.95, lfPast.r + 0.35, dx * 0.65) * stR,
                mix(0.86, lfPast.g + 0.25, dx * 0.72) * stG,
                mix(0.76, lfPast.b + 0.30, dx * 0.78) * stB
              );

              // Subtle 24fps film gate cadence pulses
              float frameTick = smoothstep(0.94, 1.0, abs(sin(timeLag * 6.4)));
              col = lfPast.rgb + ribbon * 0.90 + vec3(0.08, 0.06, 0.05) * frameTick;
            }

            // Razor-thin luminous optical scanner slit (fades softly near bottom timeline)
            float dSlit = abs(uv.x - slit) * u_res.x;
            float navFade = smoothstep(42.0 / max(1.0, u_res.y), 92.0 / max(1.0, u_res.y), uv.y);
            float beam = exp(-dSlit * 0.80) * navFade;
            float halo = exp(-dSlit * 0.042) * 0.18 * navFade;
            col += vec3(0.98, 0.95, 0.90) * (beam * 0.92 + halo);
          }

          // Fine 35mm silver halide film grain
          float g = (hash(uv * u_res * 0.5 + fract(t * 17.3)) - 0.5) * u_grain;
          col += g;

          // Subtle edge framing & bottom breathability
          float vig = 1.0 - smoothstep(0.45, 1.25, length((uv - 0.5) * vec2(1.12, 1.0)));
          col *= mix(0.68, 1.06, vig);

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `;

      const vs = this._compile(gl.VERTEX_SHADER, vsSource);
      const fs = this._compile(gl.FRAGMENT_SHADER, fsSource);
      if (!vs || !fs) {
        this.isWebGL = false;
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('WebGL link failed:', gl.getProgramInfoLog(prog));
        this.isWebGL = false;
        this.ctx2d = this.canvas.getContext('2d');
        return;
      }

      this.program = prog;
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1,  1, -1, -1,  1,
        -1,  1,  1, -1,  1,  1
      ]), gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      ['u_res', 'u_time', 'u_mouse', 'u_energy', 'u_mode', 'u_slit', 'u_warp', 'u_grain', 'u_chroma', 'u_seed', 'u_textTex'].forEach(n => {
        this.uniforms[n] = gl.getUniformLocation(prog, n);
      });

      this.texHero = this._createTex();
      this.texSlit = this._createTex();
    }

    _createTex() {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }

    _uploadTextTexture(tex, mode, w, h) {
      if (!this.isWebGL || !this.gl || !tex) return;
      const gl = this.gl;
      const tw = Math.min(2048, Math.max(800, Math.floor(w * 1.25)));
      const th = Math.min(1200, Math.max(500, Math.floor(h * 1.25)));
      this.textCanvas.width = tw;
      this.textCanvas.height = th;
      const ctx = this.textCtx;
      ctx.clearRect(0, 0, tw, th);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (mode === 0) {
        // Spread 01: Pure monumental full-width cinema title: CASEY REAS (no noisy doubled micro-subline)
        const fs = Math.floor(Math.min(tw * 0.148, th * 0.30));
        ctx.font = `300 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
        this._drawSpacedText(ctx, 'CASEY REAS', tw * 0.5, th * 0.44, fs * 0.085);
      } else {
        // Act 07: Clean vertical buffer below Top-Left Beat 0 and above Bottom-Right Beat 1 even at 750px height
        const fs = Math.floor(Math.min(tw * 0.086, th * 0.152));
        ctx.font = `300 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
        this._drawSpacedText(ctx, 'COMPRESSED', tw * 0.5, th * 0.49, fs * 0.05);
        this._drawSpacedText(ctx, 'CINEMA', tw * 0.5, th * 0.49 + fs * 1.04, fs * 0.12);
      }

      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.textCanvas);
    }

    _drawSpacedText(ctx, text, cx, cy, tracking) {
      const chars = text.split('');
      let totalW = 0;
      const widths = chars.map(ch => {
        const w = ctx.measureText(ch).width;
        totalW += w;
        return w;
      });
      totalW += tracking * Math.max(0, chars.length - 1);
      let x = cx - totalW * 0.5;
      ctx.textAlign = 'left';
      for (let i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], x, cy);
        x += widths[i] + tracking;
      }
      ctx.textAlign = 'center';
    }

    _compile(type, source) {
      const gl = this.gl;
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn('Shader compile error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    resize(w, h, dpr) {
      const scale = Math.min(dpr || 1, 1.5);
      this.canvas.width = Math.max(1, Math.floor(w * scale));
      this.canvas.height = Math.max(1, Math.floor(h * scale));
      if (this.isWebGL && this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        this._uploadTextTexture(this.texHero, 0, w, h);
        this._uploadTextTexture(this.texSlit, 1, w, h);
      }
    }

    setMode(mode) {
      this.mode = mode;
    }

    setSlit(nx, immediate) {
      const clamped = Math.max(0.08, Math.min(0.92, nx));
      this.targetSlitX = clamped;
      if (immediate) this.slitX = clamped;
    }

    setPointer(nx, ny, isDown) {
      this.mouse.tx = nx;
      this.mouse.ty = 1.0 - ny;
      if (isDown !== undefined) this.mouse.down = isDown ? 1 : 0;
    }

    reseed(seedVal) {
      this.params.seed = (seedVal % 100) * 0.19 + 0.7;
    }

    render(dt, paused) {
      if (!paused) {
        this.time += dt * this.params.speed;
      }
      this.mouse.x += (this.mouse.tx - this.mouse.x) * 0.08;
      this.mouse.y += (this.mouse.ty - this.mouse.y) * 0.08;
      this.slitX += (this.targetSlitX - this.slitX) * 0.10;
      const targetEnergy = this.mouse.down ? 1.0 : 0.0;
      this.mouse.energy += (targetEnergy - this.mouse.energy) * 0.09;

      if (!this.isWebGL) return;

      const gl = this.gl;
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.mode === 0 ? this.texHero : this.texSlit);
      gl.uniform1i(this.uniforms.u_textTex, 0);

      gl.uniform2f(this.uniforms.u_res, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uniforms.u_time, this.time);
      gl.uniform2f(this.uniforms.u_mouse, this.mouse.x, this.mouse.y);
      gl.uniform1f(this.uniforms.u_energy, this.mouse.energy);
      gl.uniform1f(this.uniforms.u_mode, this.mode);
      gl.uniform1f(this.uniforms.u_slit, this.slitX);
      gl.uniform1f(this.uniforms.u_warp, this.params.warp);
      gl.uniform1f(this.uniforms.u_grain, this.params.grain);
      gl.uniform1f(this.uniforms.u_chroma, this.params.chroma);
      gl.uniform1f(this.uniforms.u_seed, this.params.seed);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  }

  global.ReasApp = global.ReasApp || {};
  global.ReasApp.CompressedCinemaEngine = CompressedCinemaEngine;
})(window);
