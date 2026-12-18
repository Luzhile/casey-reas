(function (global) {
  'use strict';

  function createRNG(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function drawSpacedText(ctx, text, cx, cy, tracking, strokeOnly) {
    const chars = text.split('');
    let totalW = 0;
    const widths = chars.map(ch => {
      const w = ctx.measureText(ch).width;
      totalW += w;
      return w;
    });
    totalW += tracking * Math.max(0, chars.length - 1);
    let x = cx - totalW * 0.5;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      if (strokeOnly) ctx.strokeText(chars[i], x, cy);
      else ctx.fillText(chars[i], x, cy);
      x += widths[i] + tracking;
    }
    ctx.textAlign = prevAlign;
  }

  /* ==========================================================================
   * CHAPTER 03: Process — Typographic Collision & Living Silk Engraving
   * The monumental word "PROCESS" is NEVER flatly printed: 135 autonomous
   * Reas Elements physically collide with its hidden silhouette field, weaving
   * dense silk filaments along the letter contours until the word grows alive.
   * ========================================================================== */
  class ProcessTissueScene {
    constructor() {
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.accum = document.createElement('canvas');
      this.actx = this.accum.getContext('2d');

      // Offscreen typographic collision field (low-res grid for O(1) lookup)
      this.maskW = 320;
      this.maskH = 180;
      this.maskData = null;

      this.elements = [];
      this.seed = 200414;
      this.frameCount = 0;
      this.params = { density: 128, speed: 1.0, redRatio: 0.11 };
      this.mouse = { x: -9999, y: -9999, active: false, down: false };
      this.pulses = [];
    }

    _buildTypoField() {
      const mc = document.createElement('canvas');
      mc.width = this.maskW;
      mc.height = this.maskH;
      const mctx = mc.getContext('2d');
      mctx.clearRect(0, 0, this.maskW, this.maskH);

      const fs = Math.floor(Math.min(this.maskW * 0.175, this.maskH * 0.44));
      mctx.fillStyle = '#000';
      mctx.font = `700 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      mctx.textBaseline = 'middle';
      drawSpacedText(mctx, 'PROCESS', this.maskW * 0.5, this.maskH * 0.43, fs * 0.08, false);

      this.maskData = mctx.getImageData(0, 0, this.maskW, this.maskH).data;
    }

    _sampleMask(x, y) {
      if (!this.maskData) return 0;
      const mx = Math.floor((x / this.w) * this.maskW);
      const my = Math.floor((y / this.h) * this.maskH);
      if (mx < 0 || mx >= this.maskW || my < 0 || my >= this.maskH) return 0;
      return this.maskData[(my * this.maskW + mx) * 4 + 3] > 90 ? 1 : 0;
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = Math.min(dpr || 1, 2);
      this.accum.width = Math.max(1, Math.floor(w * this.dpr));
      this.accum.height = Math.max(1, Math.floor(h * this.dpr));
      this.actx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._buildTypoField();
      this.reset(this.seed);
    }

    reset(seed) {
      if (seed !== undefined) this.seed = seed;
      const rand = createRNG(this.seed);
      this.frameCount = 0;

      // Warm archival museum cotton surface
      this.actx.fillStyle = '#F2F0E8';
      this.actx.fillRect(0, 0, this.w, this.h);

      // Crisp subtle blind-emboss contour + mask interior so "PROCESS" is unmistakably legible
      const fs = Math.floor(Math.min(this.w * 0.175, this.h * 0.44));
      this.actx.save();
      this.actx.strokeStyle = 'rgba(17, 17, 17, 0.15)';
      this.actx.lineWidth = 1.25;
      this.actx.font = `700 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      this.actx.textBaseline = 'middle';
      drawSpacedText(this.actx, 'PROCESS', this.w * 0.5, this.h * 0.43, fs * 0.08, true);
      this.actx.restore();

      const count = Math.round(this.params.density);
      this.elements = [];

      // Collect actual occupied glyph mask coordinates so ALL 7 letters (P-R-O-C-E-S-S) seed evenly!
      const glyphPixels = [];
      for (let my = 0; my < this.maskH; my += 2) {
        for (let mx = 0; mx < this.maskW; mx += 2) {
          if (this.maskData && this.maskData[(my * this.maskW + mx) * 4 + 3] > 90) {
            glyphPixels.push([(mx / this.maskW) * this.w, (my / this.maskH) * this.h]);
          }
        }
      }

      const insideCount = Math.floor(count * 0.78);
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        const speed = 0.52 + rand() * 0.58;
        let x = rand() * this.w;
        let y = rand() * this.h;
        const wantInside = i < insideCount && glyphPixels.length > 0;
        if (wantInside) {
          const idx = Math.floor(((i + rand() * 0.85) / insideCount) * glyphPixels.length) % glyphPixels.length;
          x = glyphPixels[idx][0];
          y = glyphPixels[idx][1];
        }
        const r = wantInside ? (15 + rand() * 28) : (28 + rand() * 48);
        this.elements.push({
          x, y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          r,
          insideBias: wantInside,
          isRed: rand() < this.params.redRatio,
          inLetter: this._sampleMask(x, y)
        });
      }

      for (let k = 0; k < 185; k++) {
        this._step(1, true);
      }
    }

    injectPulse(x, y) {
      // Clicking/sweeping injects live vermilion bio-agents directly into the typography
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
        this.elements.push({
          x: x + Math.cos(ang) * 8,
          y: y + Math.sin(ang) * 8,
          vx: Math.cos(ang) * 1.1,
          vy: Math.sin(ang) * 1.1,
          r: 22 + Math.random() * 26,
          insideBias: true,
          isRed: true,
          inLetter: this._sampleMask(x, y)
        });
      }
      if (this.elements.length > 175) {
        this.elements.splice(0, this.elements.length - 175);
      }
    }

    _step(speedMul, isPrewarm) {
      const els = this.elements;
      const n = els.length;
      const actx = this.actx;
      const w = this.w;
      const h = this.h;
      const spd = speedMul * this.params.speed;

      this.frameCount++;
      if (!isPrewarm && this.frameCount % 480 === 0) {
        actx.fillStyle = 'rgba(242, 240, 232, 0.03)';
        actx.fillRect(0, 0, w, h);
      }

      for (let i = 0; i < n; i++) {
        const a = els[i];
        const prevIn = a.inLetter;
        const nx = a.x + a.vx * spd;
        const ny = a.y + a.vy * spd;
        const nextIn = this._sampleMask(nx, ny);

        // Typographic Boundary Physics!
        // Agents that belong to the letter ecology hug/reflect cleanly along letter contours,
        // engraving crisp silk silhouettes around "PROCESS"
        if (a.insideBias && prevIn === 1 && nextIn === 0) {
          // Deflect back along glyph edge with organic tangent curl
          const rot = 2.1 + (i % 5) * 0.18;
          const nvx = a.vx * Math.cos(rot) - a.vy * Math.sin(rot);
          const nvy = a.vx * Math.sin(rot) + a.vy * Math.cos(rot);
          a.vx = nvx;
          a.vy = nvy;
          a.x += a.vx * spd * 0.6;
          a.y += a.vy * spd * 0.6;
        } else {
          a.x = nx;
          a.y = ny;
        }
        a.inLetter = this._sampleMask(a.x, a.y);

        // Full-bleed wrap/reflect slightly past edges
        const pad = -28;
        if (a.x < pad) { a.x = pad; a.vx = Math.abs(a.vx); }
        else if (a.x > w - pad) { a.x = w - pad; a.vx = -Math.abs(a.vx); }
        if (a.y < pad) { a.y = pad; a.vy = Math.abs(a.vy); }
        else if (a.y > h - pad) { a.y = h - pad; a.vy = -Math.abs(a.vy); }

        // Pointer vascular disturbance
        if (!isPrewarm && this.mouse.active) {
          const mdx = a.x - this.mouse.x;
          const mdy = a.y - this.mouse.y;
          const md2 = mdx * mdx + mdy * mdy;
          if (md2 > 1 && md2 < 140 * 140) {
            const md = Math.sqrt(md2);
            const push = (1 - md / 140) * 0.18;
            a.vx += (-mdy / md) * push * 0.6 + (mdx / md) * push * 0.7;
            a.vy += (mdx / md) * push * 0.6 + (mdy / md) * push * 0.7;
          }
        }

        const mag = Math.hypot(a.vx, a.vy) || 0.001;
        const target = a.inLetter ? 0.78 : 0.66;
        const blend = mag + (target - mag) * 0.09;
        a.vx = (a.vx / mag) * blend;
        a.vy = (a.vy / mag) * blend;
      }

      actx.lineWidth = 0.55;
      for (let i = 0; i < n; i++) {
        const a = els[i];
        for (let j = i + 1; j < n; j++) {
          const b = els[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const maxD = a.r + b.r;
          const d2 = dx * dx + dy * dy;

          if (d2 < maxD * maxD && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const ratio = d / maxD;
            const nx = dx / d;
            const ny = dy / d;
            const force = (1 - ratio) * 0.055 * spd;
            a.vx -= nx * force; a.vy -= ny * force;
            b.vx += nx * force; b.vy += ny * force;

            const bothIn = a.inLetter && b.inLetter;
            const edgeCross = a.inLetter !== b.inLetter;

            if ((a.isRed || b.isRed) && bothIn && ratio > 0.25) {
              actx.strokeStyle = `rgba(217, 43, 29, ${(0.08 + (1 - ratio) * 0.16).toFixed(3)})`;
            } else if (bothIn) {
              // High-contrast rich graphite carving out "PROCESS" unmistakably
              const tone = Math.round(10 + ratio * 48);
              const alpha = (0.075 + (1 - ratio) * 0.155).toFixed(3);
              actx.strokeStyle = `rgba(${tone}, ${tone}, ${tone}, ${alpha})`;
            } else if (edgeCross) {
              // Delicate halo filaments radiating off letter edges
              const tone = Math.round(50 + ratio * 125);
              const alpha = (0.018 + (1 - ratio) * 0.042).toFixed(3);
              actx.strokeStyle = `rgba(${tone}, ${tone}, ${tone}, ${alpha})`;
            } else {
              // Very quiet outer gallery veil so figure-ground legibility stays crisp
              const tone = Math.round(80 + ratio * 135);
              const alpha = (0.009 + (1 - ratio) * 0.022).toFixed(3);
              actx.strokeStyle = `rgba(${tone}, ${tone}, ${tone}, ${alpha})`;
            }

            actx.beginPath();
            actx.moveTo(a.x, a.y);
            actx.lineTo(b.x, b.y);
            actx.stroke();
          }
        }
      }
    }

    render(ctx, dt, paused, xray) {
      if (!paused) {
        this._step(1, false);
      }
      ctx.drawImage(this.accum, 0, 0, this.w, this.h);

      if (xray) {
        ctx.save();
        ctx.lineWidth = 0.7;
        for (let i = 0; i < this.elements.length; i++) {
          const a = this.elements[i];
          ctx.strokeStyle = a.isRed ? 'rgba(217, 43, 29, 0.65)' : (a.inLetter ? 'rgba(17,17,17,0.35)' : 'rgba(17,17,17,0.14)');
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    captureSlice() {
      const out = document.createElement('canvas');
      out.width = 720;
      out.height = 540;
      const octx = out.getContext('2d');
      octx.fillStyle = '#F2F0E8';
      octx.fillRect(0, 0, out.width, out.height);
      const sw = this.accum.width;
      const sh = this.accum.height;
      const aspect = out.width / out.height;
      let cw = sw * 0.88;
      let ch = cw / aspect;
      if (ch > sh * 0.86) {
        ch = sh * 0.86;
        cw = ch * aspect;
      }
      octx.drawImage(this.accum, (sw - cw) * 0.5, (sh - ch) * 0.42, cw, ch, 0, 0, out.width, out.height);
      return out.toDataURL('image/png');
    }
  }

  /* ==========================================================================
   * CHAPTER 04: Process Grammar — Kinetic Particle Typography
   * The monumental words "FORM × BEHAVIOR" are LITERALLY MADE OF ~380 live
   * geometric primitives that snap into letters, burst apart in repulsion, or
   * dissolve into planetary vortices when the user flips Behavior / Form!
   * ========================================================================== */
  class ProcessGrammarScene {
    constructor() {
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.accum = document.createElement('canvas');
      this.actx = this.accum.getContext('2d');
      this.agents = [];
      this.seed = 200618;
      this.time = 0;

      this.config = {
        form: 'circle',      // 'circle' | 'line'
        behavior: 'reform',  // 'reform' | 'avoid' | 'orbit'
        trace: 'accumulate'  // 'accumulate' | 'live'
      };
      this.params = { density: 1.0, speed: 1.0 };
      this.mouse = { x: -9999, y: -9999, active: false };
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = Math.min(dpr || 1, 2);
      this.accum.width = Math.max(1, Math.floor(w * this.dpr));
      this.accum.height = Math.max(1, Math.floor(h * this.dpr));
      this.actx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._buildAgents(this.seed);
    }

    setOption(key, val) {
      if (this.config[key] === val) return;
      this.config[key] = val;

      // Dramatic physical kick when switching behaviors so the typography visibly reacts!
      if (key === 'behavior') {
        if (val === 'avoid') {
          this.agents.forEach(a => {
            const ang = Math.atan2(a.y - this.h * 0.44, a.x - this.w * 0.5) + (Math.random() - 0.5) * 1.4;
            a.vx += Math.cos(ang) * 4.5;
            a.vy += Math.sin(ang) * 4.5;
          });
        } else if (val === 'orbit') {
          this.agents.forEach(a => {
            const ang = Math.atan2(a.y - this.h * 0.44, a.x - this.w * 0.5) + Math.PI * 0.5;
            a.vx += Math.cos(ang) * 4.0;
            a.vy += Math.sin(ang) * 4.0;
          });
        }
      }
      this.clearSurface();
    }

    clearSurface() {
      this.actx.fillStyle = '#F2F0E8';
      this.actx.fillRect(0, 0, this.w, this.h);
    }

    reset(seed) {
      if (seed !== undefined) this.seed = seed;
      this._buildAgents(this.seed);
    }

    _buildAgents(seed) {
      const rand = createRNG(seed);
      this.clearSurface();

      // Draw a sculptural silhouette painting of Casey Reas standing at a lecture podium
      // facing seated students in an amphitheater — then sample particles across the scene!
      const off = document.createElement('canvas');
      off.width = this.w;
      off.height = this.h;
      const octx = off.getContext('2d');
      const cx = this.w * 0.50;
      const baseY = this.h * 0.85;
      const sc = Math.min(this.w / 1320, this.h / 790);

      octx.save();
      octx.fillStyle = '#000';
      octx.strokeStyle = '#000';
      octx.lineCap = 'round';
      octx.lineJoin = 'round';

      // 1. Minimalist architectural projection screen / blackboard frame behind the podium
      const scrX = cx - 410 * sc;
      const scrY = baseY - 332 * sc;
      octx.lineWidth = 10 * sc;
      octx.strokeRect(scrX, scrY, 270 * sc, 165 * sc);
      // Tiny generative circle diagram on the lecture screen
      octx.lineWidth = 6 * sc;
      octx.beginPath();
      octx.arc(scrX + 105 * sc, scrY + 82 * sc, 42 * sc, 0, Math.PI * 2);
      octx.stroke();
      octx.beginPath();
      octx.arc(scrX + 165 * sc, scrY + 90 * sc, 34 * sc, 0, Math.PI * 2);
      octx.stroke();

      // 2. Elevated stage floor line
      octx.fillRect(cx - 430 * sc, baseY - 12 * sc, 360 * sc, 14 * sc);

      // 3. Casey Reas standing behind the podium, gesturing toward the students
      const tx = cx - 225 * sc;
      const ty = baseY - 12 * sc;
      // Head
      octx.beginPath();
      octx.arc(tx, ty - 222 * sc, 24 * sc, 0, Math.PI * 2);
      octx.fill();
      // Torso & shoulders
      octx.beginPath();
      octx.moveTo(tx - 34 * sc, ty - 188 * sc);
      octx.lineTo(tx + 34 * sc, ty - 188 * sc);
      octx.lineTo(tx + 26 * sc, ty - 92 * sc);
      octx.lineTo(tx - 28 * sc, ty - 92 * sc);
      octx.closePath();
      octx.fill();
      // Legs behind podium
      octx.fillRect(tx - 22 * sc, ty - 95 * sc, 17 * sc, 95 * sc);
      octx.fillRect(tx + 5 * sc, ty - 95 * sc, 17 * sc, 95 * sc);
      // Expressive outstretched teaching arm pointing toward students
      octx.lineWidth = 18 * sc;
      octx.beginPath();
      octx.moveTo(tx + 24 * sc, ty - 174 * sc);
      octx.lineTo(tx + 82 * sc, ty - 152 * sc);
      octx.lineTo(tx + 122 * sc, ty - 168 * sc);
      octx.stroke();
      // Left arm resting on lectern
      octx.beginPath();
      octx.moveTo(tx - 26 * sc, ty - 174 * sc);
      octx.lineTo(tx - 10 * sc, ty - 125 * sc);
      octx.stroke();

      // 4. Minimalist angled lecture podium / lectern
      const px = tx + 42 * sc;
      octx.beginPath();
      octx.moveTo(px - 22 * sc, ty - 134 * sc);
      octx.lineTo(px + 38 * sc, ty - 120 * sc);
      octx.lineTo(px + 34 * sc, ty - 106 * sc);
      octx.lineTo(px - 24 * sc, ty - 118 * sc);
      octx.closePath();
      octx.fill();
      octx.fillRect(px - 6 * sc, ty - 114 * sc, 22 * sc, 114 * sc);
      octx.fillRect(px - 28 * sc, ty - 12 * sc, 64 * sc, 12 * sc);

      // 5. Seated students in 2 tiered lecture hall rows facing the podium!
      const students = [
        // Front row (facing left toward teacher)
        { x: cx + 70 * sc,  y: baseY,          s: 1.00 },
        { x: cx + 165 * sc, y: baseY,          s: 0.96 },
        { x: cx + 260 * sc, y: baseY,          s: 0.98 },
        // Second elevated amphitheater row
        { x: cx + 125 * sc, y: baseY - 64 * sc, s: 0.90 },
        { x: cx + 225 * sc, y: baseY - 64 * sc, s: 0.92 },
        { x: cx + 330 * sc, y: baseY - 64 * sc, s: 0.88 },
        { x: cx + 395 * sc, y: baseY - 12 * sc, s: 0.94 }
      ];

      students.forEach(st => {
        const sx = st.x;
        const sy = st.y;
        const k = st.s * sc;
        // Student head (leaning slightly toward podium on left)
        octx.beginPath();
        octx.arc(sx - 6 * k, sy - 148 * k, 20 * k, 0, Math.PI * 2);
        octx.fill();
        // Seated torso
        octx.beginPath();
        octx.moveTo(sx - 24 * k, sy - 120 * k);
        octx.lineTo(sx + 20 * k, sy - 118 * k);
        octx.lineTo(sx + 26 * k, sy - 48 * k);
        octx.lineTo(sx - 22 * k, sy - 48 * k);
        octx.closePath();
        octx.fill();
        // Desk & open sketchbook/laptop in front of student
        octx.fillRect(sx - 56 * k, sy - 76 * k, 46 * k, 10 * k);
        octx.fillRect(sx - 46 * k, sy - 66 * k, 10 * k, 66 * k);
        // Chair / seated legs
        octx.fillRect(sx - 18 * k, sy - 48 * k, 42 * k, 14 * k);
        octx.fillRect(sx + 10 * k, sy - 36 * k, 12 * k, 36 * k);
      });
      octx.restore();

      const img = octx.getImageData(0, 0, this.w, this.h).data;
      const step = Math.max(8, Math.round(Math.min(this.w, this.h) / 68));
      const pts = [];

      for (let y = 0; y < this.h; y += step) {
        for (let x = 0; x < this.w; x += step) {
          if (img[(y * this.w + x) * 4 + 3] > 100) {
            pts.push({ x, y });
          }
        }
      }

      for (let i = pts.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = pts[i]; pts[i] = pts[j]; pts[j] = tmp;
      }
      const maxAgents = Math.min(480, Math.round(450 * this.params.density));
      pts.length = Math.min(pts.length, maxAgents);

      this.agents = pts.map(p => ({
        tx: p.x,
        ty: p.y,
        x: p.x + (rand() - 0.5) * 140,
        y: p.y + (rand() - 0.5) * 140,
        vx: (rand() - 0.5) * 2,
        vy: (rand() - 0.5) * 2,
        r: 8 + rand() * 12,
        angle: rand() * Math.PI * 2,
        accent: rand() < 0.09
      }));

      for (let k = 0; k < 32; k++) this._step(0.016, true);
    }

    _step(dt, isPrewarm) {
      const els = this.agents;
      const n = els.length;
      const actx = this.actx;
      const w = this.w;
      const h = this.h;
      const cx = w * 0.5;
      const cy = h * 0.56;
      const spd = this.params.speed;
      this.time += dt * spd;

      if (this.config.trace === 'live') {
        actx.fillStyle = 'rgba(242, 240, 232, 0.22)';
        actx.fillRect(0, 0, w, h);
      } else if (!isPrewarm) {
        actx.fillStyle = 'rgba(242, 240, 232, 0.012)';
        actx.fillRect(0, 0, w, h);
      }

      for (let i = 0; i < n; i++) {
        const a = els[i];

        if (this.config.behavior === 'reform') {
          // Elastic attraction back into architectural typography + subtle organic breathing
          const breatheX = a.tx + Math.sin(this.time * 1.4 + i * 0.2) * 3.5;
          const breatheY = a.ty + Math.cos(this.time * 1.2 + i * 0.3) * 3.5;
          a.vx += (breatheX - a.x) * 0.048 * spd;
          a.vy += (breatheY - a.y) * 0.048 * spd;
          a.vx *= 0.84;
          a.vy *= 0.84;
        } else if (this.config.behavior === 'avoid') {
          // Pressurized roaming cellular avoidance across the whole screen
          a.vx += (a.tx - a.x) * 0.0012 * spd;
          a.vy += (a.ty - a.y) * 0.0012 * spd;
          a.vx *= 0.965;
          a.vy *= 0.965;
        } else if (this.config.behavior === 'orbit') {
          // Swirling orbital galaxy around viewport heart
          const dx = a.x - cx;
          const dy = a.y - cy;
          const d = Math.hypot(dx, dy) || 1;
          const targetR = clamp(Math.hypot(a.tx - cx, a.ty - cy) * 0.92, 60, Math.min(w, h) * 0.44);
          // Tangential spin + radial tether
          a.vx += (-dy / d) * 0.22 * spd + (dx / d) * (targetR - d) * 0.0028 * spd;
          a.vy += (dx / d) * 0.22 * spd + (dy / d) * (targetR - d) * 0.0028 * spd;
          a.vx *= 0.94;
          a.vy *= 0.94;
        }

        // Pointer wake cuts cleanly through the living typography
        if (!isPrewarm && this.mouse.active) {
          const mdx = a.x - this.mouse.x;
          const mdy = a.y - this.mouse.y;
          const md2 = mdx * mdx + mdy * mdy;
          if (md2 > 1 && md2 < 145 * 145) {
            const md = Math.sqrt(md2);
            const f = (1 - md / 145) * 2.1;
            a.vx += (mdx / md) * f;
            a.vy += (mdy / md) * f;
          }
        }

        a.x += a.vx * spd;
        a.y += a.vy * spd;
        a.angle = Math.atan2(a.vy, a.vx);

        // Soft bounce keeping particles strictly clear of Top editorial band & Bottom timeline bar
        const topFloor = this.config.behavior === 'reform' ? 16 : 155;
        const botCeil = h - 78;
        if (a.x < 18) { a.x = 18; a.vx = Math.abs(a.vx); }
        else if (a.x > w - 18) { a.x = w - 18; a.vx = -Math.abs(a.vx); }
        if (a.y < topFloor) { a.y = topFloor; a.vy = Math.abs(a.vy); }
        else if (a.y > botCeil) { a.y = botCeil; a.vy = -Math.abs(a.vy); }
      }

      // Pairwise chords + mutual repulsion
      const linkDist = this.config.behavior === 'reform' ? 38 : 66;
      const linkDist2 = linkDist * linkDist;

      actx.lineWidth = this.config.trace === 'live' ? 0.95 : 0.55;
      for (let i = 0; i < n; i++) {
        const a = els[i];
        for (let j = i + 1; j < n; j++) {
          const b = els[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;

          if (d2 < linkDist2 && d2 > 0.5) {
            const d = Math.sqrt(d2);
            const ratio = d / linkDist;

            if (this.config.behavior === 'avoid' && d < 58) {
              const f = (1 - d / 58) * 0.24 * spd;
              a.vx -= (dx / d) * f; a.vy -= (dy / d) * f;
              b.vx += (dx / d) * f; b.vy += (dy / d) * f;
            }

            const alpha = this.config.trace === 'live'
              ? (1 - ratio) * 0.42
              : (1 - ratio) * 0.14;

            actx.strokeStyle = (a.accent || b.accent)
              ? `rgba(217, 43, 29, ${(alpha * 1.35).toFixed(3)})`
              : `rgba(17, 17, 17, ${alpha.toFixed(3)})`;

            actx.beginPath();
            actx.moveTo(a.x, a.y);
            actx.lineTo(b.x, b.y);
            actx.stroke();
          }
        }
      }
    }

    render(ctx, dt, paused, xray) {
      if (!paused) this._step(dt, false);
      ctx.drawImage(this.accum, 0, 0, this.w, this.h);

      // Draw crisp live geometric primitives right over the silk trails so Form (Circle vs Line) is tactile
      ctx.save();
      for (let i = 0; i < this.agents.length; i++) {
        const a = this.agents[i];
        if (this.config.form === 'circle') {
          ctx.strokeStyle = a.accent ? 'rgba(217, 43, 29, 0.72)' : 'rgba(17, 17, 17, 0.48)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(a.x, a.y, xray ? a.r : a.r * 0.42, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = a.accent ? '#D92B1D' : '#111111';
          ctx.fillRect(a.x - 1, a.y - 1, 2, 2);
        } else {
          const len = xray ? a.r * 1.5 : a.r * 0.95;
          const ca = Math.cos(a.angle) * len;
          const sa = Math.sin(a.angle) * len;
          ctx.strokeStyle = a.accent ? '#D92B1D' : 'rgba(17, 17, 17, 0.78)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(a.x - ca, a.y - sa);
          ctx.lineTo(a.x + ca, a.y + sa);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  /* ==========================================================================
   * CHAPTER 05: {Software} Structures — THE X-RAY SPLIT SHOWSTOPPER
   * Left of vertical curtain: Bright Museum Paper + Pure Silk Ink + Solid Title
   * Right of vertical curtain: Stark OBSIDIAN RADIOLOGY X-RAY + Luminous Circles
   *   + Blazing Vermilion Chords + Wireframe Vector Title Vertices!
   * ========================================================================== */
  class SoftwareStructuresScene {
    constructor() {
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.accum = document.createElement('canvas');
      this.actx = this.accum.getContext('2d');
      this.circles = [];
      this.overlaps = [];
      this.seed = 200403;

      this.splitX = 0.50; // Slices straight through the monumental center title!
      this.targetSplitX = 0.50;
      this.rules = { r1: true, r2: true, r3: true, r4: true };
      this.params = { density: 94, speed: 1.0 };
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = Math.min(dpr || 1, 2);
      this.accum.width = Math.max(1, Math.floor(w * this.dpr));
      this.accum.height = Math.max(1, Math.floor(h * this.dpr));
      this.actx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.reset(this.seed);
    }

    setSplit(nx, immediate) {
      const clamped = clamp(nx, 0.06, 0.94);
      this.targetSplitX = clamped;
      if (immediate) this.splitX = clamped;
    }

    toggleRule(key) {
      this.rules[key] = !this.rules[key];
      return this.rules[key];
    }

    setAllRules(on, clearPaper) {
      this.rules.r1 = !!on;
      this.rules.r2 = !!on;
      this.rules.r3 = !!on;
      this.rules.r4 = !!on;
      if (clearPaper) {
        this.actx.fillStyle = '#F2F0E8';
        this.actx.fillRect(0, 0, this.w, this.h);
      }
    }

    reset(seed) {
      if (seed !== undefined) this.seed = seed;
      const rand = createRNG(this.seed);

      this.actx.fillStyle = '#F2F0E8';
      this.actx.fillRect(0, 0, this.w, this.h);

      const count = Math.round(this.params.density);
      this.circles = [];
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        const r = 20 + rand() * 56;
        this.circles.push({
          x: r + rand() * Math.max(10, this.w - r * 2),
          y: r + rand() * Math.max(10, this.h - r * 2),
          vx: Math.cos(ang) * 0.78,
          vy: Math.sin(ang) * 0.78,
          r
        });
      }

      for (let k = 0; k < 150; k++) this._step(true);
    }

    _step(isPrewarm) {
      const els = this.circles;
      const n = els.length;
      const actx = this.actx;
      const w = this.w;
      const h = this.h;
      const spd = this.params.speed;

      this.overlaps.length = 0;

      if (this.rules.r1 || isPrewarm) {
        for (let i = 0; i < n; i++) {
          const c = els[i];
          c.x += c.vx * spd;
          c.y += c.vy * spd;

          if (this.rules.r2 || isPrewarm) {
            const pad = c.r * 0.22;
            if (c.x < pad) { c.x = pad; c.vx = Math.abs(c.vx); }
            else if (c.x > w - pad) { c.x = w - pad; c.vx = -Math.abs(c.vx); }
            if (c.y < pad) { c.y = pad; c.vy = Math.abs(c.vy); }
            else if (c.y > h - pad) { c.y = h - pad; c.vy = -Math.abs(c.vy); }
          } else {
            if (c.x < -c.r * 2) c.x = w + c.r;
            else if (c.x > w + c.r * 2) c.x = -c.r;
            if (c.y < -c.r * 2) c.y = h + c.r;
            else if (c.y > h + c.r * 2) c.y = -c.r;
          }

          const mag = Math.hypot(c.vx, c.vy) || 0.001;
          const target = 0.78;
          c.vx = (c.vx / mag) * (mag + (target - mag) * 0.12);
          c.vy = (c.vy / mag) * (mag + (target - mag) * 0.12);
        }
      }

      actx.lineWidth = 0.55;
      for (let i = 0; i < n; i++) {
        const a = els[i];
        for (let j = i + 1; j < n; j++) {
          const b = els[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const maxD = a.r + b.r;
          const d2 = dx * dx + dy * dy;

          if (d2 < maxD * maxD && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const ratio = d / maxD;

            if ((this.rules.r3 && this.rules.r1) || isPrewarm) {
              const nx = dx / d;
              const ny = dy / d;
              const push = (1 - ratio) * 0.07 * spd;
              a.vx -= nx * push; a.vy -= ny * push;
              b.vx += nx * push; b.vy += ny * push;
            }

            if (!isPrewarm) {
              this.overlaps.push(a.x, a.y, b.x, b.y, ratio);
            }

            if (this.rules.r4 || isPrewarm) {
              const gray = Math.round(14 + ratio * 165);
              const alpha = (0.035 + (1 - ratio) * 0.082).toFixed(3);
              actx.strokeStyle = `rgba(${gray}, ${gray}, ${gray}, ${alpha})`;
              actx.beginPath();
              actx.moveTo(a.x, a.y);
              actx.lineTo(b.x, b.y);
              actx.stroke();
            }
          }
        }
      }
    }

    _drawMonumentTitle(ctx, isXraySide) {
      // Act 04 Gatefold: Compact monumental scale leaving generous clearance above & below on laptop screens
      const fs = Math.floor(Math.min(this.w * 0.074, this.h * 0.132));
      const cy1 = this.h * 0.46;
      const cy2 = cy1 + fs * 1.04;
      ctx.font = `300 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      ctx.textBaseline = 'middle';

      if (!isXraySide) {
        // Gallery side: crisp monolithic exhibition ink typography
        ctx.fillStyle = 'rgba(14, 14, 16, 0.90)';
        drawSpacedText(ctx, '{SOFTWARE}', this.w * 0.5, cy1, fs * 0.04, false);
        drawSpacedText(ctx, 'STRUCTURES', this.w * 0.5, cy2, fs * 0.06, false);
      } else {
        // X-Ray Machine side: clinical wireframe outline + drafting bounding box & crosshairs!
        ctx.strokeStyle = 'rgba(242, 240, 234, 0.72)';
        ctx.lineWidth = 1.05;
        drawSpacedText(ctx, '{SOFTWARE}', this.w * 0.5, cy1, fs * 0.04, true);
        drawSpacedText(ctx, 'STRUCTURES', this.w * 0.5, cy2, fs * 0.06, true);

        // Tight technical bounding frame well above the Bottom-Right 4 rules
        const bw = fs * 7.5;
        const bh = fs * 2.04;
        const bx = this.w * 0.5 - bw * 0.5;
        const by = cy1 - fs * 0.50;
        ctx.strokeStyle = 'rgba(255, 51, 34, 0.34)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
      }
    }

    render(ctx, dt, paused, forceFullXray) {
      if (!paused) this._step(false);
      this.splitX += (this.targetSplitX - this.splitX) * 0.12;

      const splitPx = forceFullXray ? 0 : Math.round(this.w * this.splitX);

      // 1. LEFT SIDE: Bright Archival Gallery Paper — Pure Silk Ink Art + Solid Typography
      if (splitPx > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitPx, this.h);
        ctx.clip();
        ctx.drawImage(this.accum, 0, 0, this.w, this.h);
        this._drawMonumentTitle(ctx, false);
        ctx.restore();
      }

      // 2. RIGHT SIDE: Stark Inverted Obsidian X-Ray Radiology Darkroom!
      if (splitPx < this.w) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitPx, 0, this.w - splitPx, this.h);
        ctx.clip();

        ctx.fillStyle = '#0B0C0F';
        ctx.fillRect(splitPx, 0, this.w - splitPx, this.h);

        // Architectural radiology drafting grid
        ctx.strokeStyle = 'rgba(242, 240, 234, 0.055)';
        ctx.lineWidth = 1;
        const step = 48;
        ctx.beginPath();
        for (let gx = Math.floor(splitPx / step) * step; gx < this.w; gx += step) {
          ctx.moveTo(gx + 0.5, 0);
          ctx.lineTo(gx + 0.5, this.h);
        }
        for (let gy = 0; gy < this.h; gy += step) {
          ctx.moveTo(splitPx, gy + 0.5);
          ctx.lineTo(this.w, gy + 0.5);
        }
        ctx.stroke();

        // Wireframe sliced typography
        this._drawMonumentTitle(ctx, true);

        // Luminous moving Structure #003 circles + vectors + micro coordinates
        ctx.font = '9px "IBM Plex Mono", monospace';
        for (let i = 0; i < this.circles.length; i++) {
          const c = this.circles[i];
          if (c.x + c.r < splitPx) continue;

          ctx.strokeStyle = 'rgba(242, 240, 234, 0.34)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.stroke();

          // Velocity vector
          ctx.strokeStyle = 'rgba(242, 240, 234, 0.65)';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x + c.vx * 22, c.y + c.vy * 22);
          ctx.stroke();

          // Center pixel
          ctx.fillStyle = '#F2F0E8';
          ctx.fillRect(c.x - 1.3, c.y - 1.3, 2.6, 2.6);

          if (i % 7 === 0 && !(c.x > this.w * 0.68 && c.y > this.h * 0.66)) {
            ctx.fillStyle = 'rgba(242, 240, 234, 0.36)';
            ctx.fillText(`E${i} ${Math.round(c.x)},${Math.round(c.y)}`, c.x + 6, c.y - 5);
          }
        }

        // Blazing vermilion live intersection chords (Rule 04 exposed!)
        if (this.rules.r4) {
          ctx.lineWidth = 1.15;
          for (let k = 0; k < this.overlaps.length; k += 5) {
            const x1 = this.overlaps[k], y1 = this.overlaps[k + 1];
            const x2 = this.overlaps[k + 2], y2 = this.overlaps[k + 3];
            const ratio = this.overlaps[k + 4];
            ctx.strokeStyle = `rgba(255, 58, 42, ${(0.35 + (1 - ratio) * 0.65).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }

        ctx.restore();
      }

      // 3. Razor-clean vertical optical peel blade
      if (!forceFullXray) {
        ctx.save();
        ctx.strokeStyle = '#FF3A2A';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(splitPx + 0.5, 0);
        ctx.lineTo(splitPx + 0.5, this.h);
        ctx.stroke();

        // Tactile dual-tone ring handle at vertical midpoint
        const gy = this.h * 0.5;
        ctx.beginPath();
        ctx.arc(splitPx + 0.5, gy, 13, 0, Math.PI * 2);
        ctx.fillStyle = '#0B0C0F';
        ctx.fill();
        ctx.strokeStyle = '#FF3A2A';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.strokeStyle = '#F2F0E8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(splitPx - 3, gy - 4.5);
        ctx.lineTo(splitPx - 3, gy + 4.5);
        ctx.moveTo(splitPx + 4, gy - 4.5);
        ctx.lineTo(splitPx + 4, gy + 4.5);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * CHAPTER 06: Processing — Deep Royal Cobalt Kinetic Drafting Chamber (2001)
   * Full-bleed 3D-projected interference wave loom + live geometric protractor
   * feedback when scrubbing oversized code + hand-to-syntax ripple injection!
   * ========================================================================== */
  class ProcessingSketchScene {
    constructor() {
      this.w = 1280;
      this.h = 720;
      this.time = 0;
      this.params = {
        cols: 26,
        angle: 1.35,
        scale: 34,
        wave: 0.95,
        speed: 1.0
      };
      this.activeScrubParam = null;
      this.mouse = { x: -9999, y: -9999, active: false, down: false };
      this.capturedNodes = [];
      this.ripples = [];
      this.lastCap = { x: -9999, y: -9999 };
      // Year-shaped ripple wave mask (lights up central kinetic field with "2000", "2001", "2012"!)
      this.yearMaskW = 240;
      this.yearMaskH = 135;
      this.yearMask = null;
      this.yearPulse = 0;
      this.yearLabel = '';
    }

    triggerYearRipple(yearStr) {
      this.yearLabel = String(yearStr || '');
      this.yearPulse = 1.0;

      const mc = document.createElement('canvas');
      mc.width = this.yearMaskW;
      mc.height = this.yearMaskH;
      const mctx = mc.getContext('2d');
      mctx.clearRect(0, 0, this.yearMaskW, this.yearMaskH);
      // Center-lower-left year mask (x = 43%, y = 63%) completely clear of Top beats & Bottom-Right code block
      const fs = Math.floor(Math.min(this.yearMaskW * 0.20, this.yearMaskH * 0.33));
      mctx.fillStyle = '#FFFFFF';
      mctx.font = `700 ${fs}px "IBM Plex Mono", "Inter", monospace`;
      mctx.textBaseline = 'middle';
      drawSpacedText(mctx, this.yearLabel, this.yearMaskW * 0.43, this.yearMaskH * 0.63, fs * 0.05, false);
      this.yearMask = mctx.getImageData(0, 0, this.yearMaskW, this.yearMaskH).data;

      // Emit crisp dual concentric shockwaves outward from the center of the year digits
      this.ripples.push({ x: this.w * 0.43, y: this.h * 0.63, r: 16, life: 1.15 });
      this.ripples.push({ x: this.w * 0.43, y: this.h * 0.63, r: 62, life: 0.85 });
      if (this.ripples.length > 10) this.ripples.splice(0, this.ripples.length - 10);
    }

    _sampleYearMask(nx, ny) {
      if (!this.yearMask || this.yearPulse <= 0.01) return 0;
      const mx = Math.floor(nx * this.yearMaskW);
      const my = Math.floor(ny * this.yearMaskH);
      if (mx < 0 || mx >= this.yearMaskW || my < 0 || my >= this.yearMaskH) return 0;
      return (this.yearMask[(my * this.yearMaskW + mx) * 4 + 3] / 255) * this.yearPulse;
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
    }

    reset() {
      this.capturedNodes = [];
      this.ripples = [];
    }

    addPointerSample(x, y, isDown) {
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.active = true;
      this.mouse.down = !!isDown;

      const spacing = Math.max(24, Math.min(52, Math.round(this.w / (this.params.cols + 4))));
      const sx = Math.round(x / spacing) * spacing;
      const sy = Math.round(y / spacing) * spacing;

      if (Math.hypot(sx - this.lastCap.x, sy - this.lastCap.y) >= spacing * 0.9) {
        this.lastCap.x = sx;
        this.lastCap.y = sy;
        this.capturedNodes.push({ x: sx, y: sy, life: 1.0, strong: !!isDown });
        if (this.capturedNodes.length > 44) this.capturedNodes.shift();

        // Every captured discrete point emits a physical ripple into the kinetic wave field!
        if (isDown || this.capturedNodes.length % 2 === 0) {
          this.ripples.push({ x: sx, y: sy, r: 6, life: 1.0 });
          if (this.ripples.length > 10) this.ripples.shift();
        }
      }
    }

    render(ctx, dt, paused, xray) {
      if (!paused) this.time += dt * this.params.speed;

      const w = this.w;
      const h = this.h;

      // Iconic Deep Processing Cobalt Chamber (#041030 -> radial royal glow)
      const grad = ctx.createRadialGradient(w * 0.56, h * 0.44, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      grad.addColorStop(0, '#092266');
      grad.addColorStop(0.55, '#05143D');
      grad.addColorStop(1, '#030A1F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const cols = clamp(Math.round(this.params.cols), 10, 40);
      const cell = w / (cols + 2);
      const rows = Math.max(8, Math.floor((h - 90) / cell));
      const startX = (w - (cols - 1) * cell) * 0.5;
      const startY = (h - 70 - (rows - 1) * cell) * 0.5 + 10;

      // Subtle architectural cobalt blueprint lattice
      ctx.strokeStyle = 'rgba(130, 175, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = startX; gx <= w; gx += cell) {
        ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, h);
      }
      for (let gy = startY; gy <= h; gy += cell) {
        ctx.moveTo(0, gy + 0.5); ctx.lineTo(w, gy + 0.5);
      }
      ctx.stroke();

      // Pure creative-coding year emergence: ZERO pasted font wireframe!
      // Digits emerge SOLELY through the kinetic cobalt grid rods & concentric wave ripples.
      if (!paused && this.yearPulse > 0.62) {
        this.yearPulse = Math.max(0.62, this.yearPulse - dt * 0.32);
      }
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        if (!paused) {
          rp.r += dt * 240;
          rp.life -= dt * 0.62;
        }
      }
      this.ripples = this.ripples.filter(r => r.life > 0.02);

      const t = this.time;
      const baseAngle = this.params.angle;
      const rodLen = this.params.scale;
      const waveAmp = this.params.wave;

      // Full-bleed kinetic ribbon + vector array
      for (let r = 0; r < rows; r++) {
        ctx.beginPath();
        let prevX = 0, prevY = 0;

        for (let c = 0; c < cols; c++) {
          const px = startX + c * cell;
          const py = startY + r * cell;
          const nx = c / Math.max(1, cols - 1);
          const ny = r / Math.max(1, rows - 1);

          let field = Math.sin(nx * 5.8 + t * 1.25) * Math.cos(ny * 4.6 - t * 0.9) * waveAmp;
          field += Math.cos((nx - ny) * 5.0 + t * 0.7) * 0.45 * waveAmp;

          // Inject physical ripples from user's hand syntax strokes!
          let rippleEnergy = 0;
          for (let k = 0; k < this.ripples.length; k++) {
            const rp = this.ripples[k];
            const d = Math.hypot(px - rp.x, py - rp.y);
            const band = Math.exp(-Math.pow((d - rp.r) / 48, 2)) * rp.life;
            rippleEnergy += band;
            field += band * 2.2;
          }

          let prox = 0;
          if (this.mouse.active) {
            const dx = px - this.mouse.x;
            const dy = py - this.mouse.y;
            const d = Math.hypot(dx, dy);
            if (d < 210) {
              prox = 1 - d / 210;
              field += Math.atan2(dy, dx) * prox * 0.5;
            }
          }

          // Year-digit ripple resonance directly inside the kinetic rods!
          const yearHit = this._sampleYearMask(px / w, py / h);
          if (yearHit > 0.05) {
            field += yearHit * 1.85;
            rippleEnergy += yearHit * 0.95;
          }

          const theta = baseAngle + field * 1.9;
          const liftY = Math.sin(theta) * (8 + waveAmp * 11) + rippleEnergy * 18;
          const rx = px;
          const ry = py + liftY;

          // Continuous contour ribbon across each row
          if (c > 0) {
            ctx.strokeStyle = `rgba(92, 152, 255, ${(0.08 + Math.abs(field) * 0.08 + rippleEnergy * 0.35).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(rx, ry);
            ctx.stroke();
          }
          prevX = rx; prevY = ry;

          // Oriented kinetic rod — digits emerge organically purely from rod length, luminance & density
          const inYear = yearHit > 0.14;
          const len = rodLen * (0.36 + 0.64 * Math.abs(Math.sin(theta * 0.8 + t * 0.5))) * (1 + prox * 0.4 + rippleEnergy * 0.45) * (inYear ? 1.12 : 0.78);
          const ex = Math.cos(theta) * len * 0.5;
          const ey = Math.sin(theta) * len * 0.5;

          // Softly damp bright outer ripples inside Top text margin & Bottom-Right code zone so copy stays spotless
          const inQuietTextZone = (py < h * 0.34) || (px > w * 0.76 && py > h * 0.62);
          const bright = inYear || (!inQuietTextZone && (prox > 0.25 || rippleEnergy > 0.26));
          if (inYear) {
            ctx.strokeStyle = `rgba(232, 244, 255, ${(0.58 + yearHit * 0.34).toFixed(3)})`;
            ctx.lineWidth = 1.85;
          } else if (bright) {
            ctx.strokeStyle = `rgba(210, 232, 255, ${(0.34 + Math.min(0.40, prox * 0.36 + rippleEnergy * 0.32)).toFixed(3)})`;
            ctx.lineWidth = 1.15;
          } else {
            ctx.strokeStyle = `rgba(98, 148, 240, ${(inQuietTextZone ? 0.11 : (0.14 + Math.min(0.20, Math.abs(field) * 0.16))).toFixed(3)})`;
            ctx.lineWidth = 0.8;
          }

          ctx.beginPath();
          ctx.moveTo(rx - ex, ry - ey);
          ctx.lineTo(rx + ex, ry + ey);
          ctx.stroke();

          if (inYear) {
            ctx.fillStyle = 'rgba(236, 246, 255, 0.82)';
            ctx.fillRect(rx - 1.3, ry - 1.3, 2.6, 2.6);
          } else if (xray || bright) {
            ctx.fillStyle = 'rgba(220, 236, 255, 0.7)';
            ctx.fillRect(rx - 1.0, ry - 1.0, 2.0, 2.0);
          }
        }
      }

      // Live Geometric Protractor Arc when scrubbing any code parameter!
      if (this.activeScrubParam) {
        ctx.save();
        const cx = w * 0.5;
        const cy = h * 0.56;
        const rad = Math.min(w, h) * 0.26;
        ctx.strokeStyle = 'rgba(244, 247, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, -Math.PI * 0.5, -Math.PI * 0.5 + this.params.angle);
        ctx.stroke();
        ctx.restore();
      }

      // Render quantized hand-to-syntax nodes & vector coordinates
      if (this.capturedNodes.length > 1) {
        ctx.save();
        ctx.font = '10px "IBM Plex Mono", monospace';
        for (let i = 0; i < this.capturedNodes.length; i++) {
          const pt = this.capturedNodes[i];
          if (!paused) pt.life -= dt * (pt.strong ? 0.16 : 0.32);

          if (i > 0 && pt.life > 0.02) {
            const prev = this.capturedNodes[i - 1];
            if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 190) {
              ctx.strokeStyle = `rgba(244, 247, 255, ${(pt.life * 0.72).toFixed(3)})`;
              ctx.lineWidth = pt.strong ? 1.5 : 0.95;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(pt.x, pt.y);
              ctx.stroke();
            }
          }
          if (pt.life > 0.05) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(pt.life * 0.95).toFixed(3)})`;
            ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
            if (i % 3 === 0 || pt.strong) {
              ctx.fillStyle = `rgba(180, 212, 255, ${(pt.life * 0.78).toFixed(3)})`;
              ctx.fillText(`(${Math.round(pt.x)},${Math.round(pt.y)})`, pt.x + 8, pt.y - 6);
            }
          }
        }
        this.capturedNodes = this.capturedNodes.filter(p => p.life > 0.02);
        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * CHAPTER 07: Origin — 1 Singular Pixel + 380 Magnetic Compass Field Needles
   * + 4 Draggable Elastic Verlet Historical Milestones
   * ========================================================================== */
  class OriginGenealogyScene {
    constructor(onSelectNode) {
      this.w = 1280;
      this.h = 720;
      this.time = 0;
      this.onSelectNode = onSelectNode;
      this.activeId = 'lewitt';
      this.revealedCount = 0; // Progressive reveal: 1 -> 2 -> 3 -> 4 with each story beat!
      this.draggingEnabled = false; // Unlocked ONLY once all 4 nodes have appeared
      this.dragNode = null;
      this.hoverNode = null;
      this.mouse = { x: -9999, y: -9999, active: false };
      this.params = { speed: 1.0 };

      this.origin = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
      // Dedicated Right Constellation Arena (x: 52%..95%) — strictly separated from Left editorial beats!
      // Each node specifies explicit labelDir ('left' or 'right') so labels ALWAYS extend inward into open space!
      this.nodes = [
        {
          id: 'lewitt', year: '1968', title: 'Sol LeWitt', sub: '墙面文字指令',
          note: '“想法本身成为制造艺术的机器。” 1968 年的墙面文字指令，启发 Reas 将软件规则视为艺术作品本身。',
          rx: -0.26, ry: -0.34, radius: 9, labelDir: 'right', reveal: 0, pulseRing: 0, x: 0, y: 0, vx: 0, vy: 0
        },
        {
          id: 'maeda', year: '1999', title: 'John Maeda · MIT', sub: '美学与计算研究组',
          note: '1999 年在 MIT 媒体实验室师从 John Maeda，接触底层图形编程，确立了亲手为视觉创作编写工具的志向。',
          rx: 0.34, ry: -0.22, radius: 13, labelDir: 'left', reveal: 0, pulseRing: 0, x: 0, y: 0, vx: 0, vy: 0
        },
        {
          id: 'processing', year: '2001', title: '开发 Processing', sub: '与 Ben Fry 联手创立',
          note: '2001 年与 Ben Fry 共同开发开源语言 Processing，把复杂的图形接口大幅简化为视觉创作者的代码素描本。',
          rx: 0.28, ry: 0.44, radius: 11, labelDir: 'left', reveal: 0, pulseRing: 0, x: 0, y: 0, vx: 0, vy: 0
        },
        {
          id: 'ucla', year: '2003–', title: '任教 UCLA', sub: '设计媒体艺术系',
          note: '2003 年起任教于 UCLA 设计媒体艺术系，合著《FORM+CODE》，将创意编程的方法系统带入设计教育。',
          rx: -0.34, ry: 0.16, radius: 8, labelDir: 'right', reveal: 0, pulseRing: 0, x: 0, y: 0, vx: 0, vy: 0
        }
      ];
    }

    setRevealedCount(count) {
      const prev = this.revealedCount;
      this.revealedCount = clamp(count, 0, this.nodes.length);
      this.draggingEnabled = this.revealedCount >= this.nodes.length;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (i < this.revealedCount && i >= prev) {
          n.x = this.origin.x;
          n.y = this.origin.y;
          n.vx = (n.tx - this.origin.x) * 0.08;
          n.vy = (n.ty - this.origin.y) * 0.08;
          n.reveal = 0.01;
          n.pulseRing = 1.0;
          this.activeId = n.id;
        } else if (i >= this.revealedCount) {
          n.reveal = 0;
          n.pulseRing = 0;
        }
      }
      if (this.revealedCount > 0) {
        this.activeId = this.nodes[this.revealedCount - 1].id;
      }
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      // Right-arena anchor guarantees 100% separation from Left narrative beats (x <= 42%)
      this.origin.tx = w * 0.72;
      this.origin.ty = h * 0.49;
      this.origin.x = this.origin.tx;
      this.origin.y = this.origin.ty;

      const sx = Math.min(w * 0.44, 480);
      const sy = Math.min(h * 0.56, 360);
      this.nodes.forEach(n => {
        n.tx = clamp(this.origin.tx + n.rx * sx * 1.15, w * 0.52, w * 0.93);
        n.ty = clamp(this.origin.ty + n.ry * sy * 1.15, 105, h - 125);
        n.x = n.reveal > 0 ? n.tx : this.origin.tx;
        n.y = n.reveal > 0 ? n.ty : this.origin.ty;
        n.vx = 0;
        n.vy = 0;
      });
    }

    reset() {
      this.resize(this.w, this.h);
    }

    focusNodeById(id) {
      const target = this.nodes.find(n => n.id === id);
      if (!target) return;
      this.activeId = target.id;
      target.vx += (this.origin.x - target.x) * 0.06;
      target.vy += (this.origin.y - target.y) * 0.06;
      if (this.onSelectNode) this.onSelectNode(target);
    }

    pointerDown(x, y) {
      // Dragging is strictly disabled until ALL 4 narrative nodes have appeared;
      // Center origin pixel is never draggable.
      if (!this.draggingEnabled) return false;
      for (let i = 0; i < this.revealedCount; i++) {
        const n = this.nodes[i];
        if (Math.hypot(x - n.x, y - n.y) < 42) {
          this.dragNode = n;
          this.activeId = n.id;
          if (this.onSelectNode) this.onSelectNode(n);
          return true;
        }
      }
      return false;
    }

    pointerMove(x, y) {
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.active = true;

      if (!this.draggingEnabled) {
        this.hoverNode = null;
        return false;
      }

      if (this.dragNode) {
        this.dragNode.x = clamp(x, 60, this.w - 60);
        this.dragNode.y = clamp(y, 60, this.h - 140);
        this.dragNode.vx = 0;
        this.dragNode.vy = 0;
        return true;
      }

      this.hoverNode = null;
      for (let i = 0; i < this.revealedCount; i++) {
        const n = this.nodes[i];
        if (Math.hypot(x - n.x, y - n.y) < 42) {
          this.hoverNode = n;
          break;
        }
      }
      return false;
    }

    pointerUp() {
      const was = !!this.dragNode;
      this.dragNode = null;
      return was;
    }

    render(ctx, dt, paused, xray) {
      if (!paused) this.time += dt * this.params.speed;
      const w = this.w;
      const h = this.h;

      ctx.fillStyle = '#F6F5F0';
      ctx.fillRect(0, 0, w, h);

      // Verlet/Hooke elastic orbital physics
      if (!paused) {
        const kHome = 0.032;
        const kSpring = 0.015;
        const damp = 0.87;

        if (this.dragNode !== this.origin) {
          this.origin.vx += (this.origin.tx - this.origin.x) * kHome;
          this.origin.vy += (this.origin.ty - this.origin.y) * kHome;
        }

        for (let i = 0; i < this.revealedCount; i++) {
          const n = this.nodes[i];
          n.reveal = Math.min(1, n.reveal + dt * 2.2);
          if (n.pulseRing > 0) n.pulseRing = Math.max(0, n.pulseRing - dt * 1.1);

          if (this.dragNode !== n) {
            const bx = n.tx + Math.sin(this.time * 0.75 + i * 1.7) * 6;
            const by = n.ty + Math.cos(this.time * 0.65 + i * 2.1) * 6;
            n.vx += (bx - n.x) * kHome;
            n.vy += (by - n.y) * kHome;

            const rest = Math.hypot(n.tx - this.origin.tx, n.ty - this.origin.ty);
            const dx = n.x - this.origin.x;
            const dy = n.y - this.origin.y;
            const d = Math.hypot(dx, dy) || 1;
            const f = (d - rest) * kSpring;
            n.vx -= (dx / d) * f;
            n.vy -= (dy / d) * f;
          }
          n.vx *= damp; n.vy *= damp;
          if (this.dragNode !== n) { n.x += n.vx; n.y += n.vy; }
        }
        this.origin.vx *= damp; this.origin.vy *= damp;
        if (this.dragNode !== this.origin) { this.origin.x += this.origin.vx; this.origin.y += this.origin.vy; }
      }

      const ox = this.origin.x;
      const oy = this.origin.y;

      // FULL-BLEED MAGNETIC IRON-FILING COMPASS FIELD (Restrained, Crisp & Gently Responsive)
      const spacing = Math.max(46, Math.round(Math.min(w, h) / 14));
      ctx.lineWidth = 0.85;
      for (let gy = spacing * 0.6; gy < h - 88; gy += spacing) {
        for (let gx = spacing * 0.6; gx < w - spacing * 0.4; gx += spacing) {
          let fx = 0, fy = 0;

          // Central singularity pull
          let dx = ox - gx, dy = oy - gy;
          let d2 = dx * dx + dy * dy + 1700;
          fx += (dx / d2) * 1400;
          fy += (dy / d2) * 1400;

          for (let i = 0; i < this.revealedCount; i++) {
            const n = this.nodes[i];
            const ndx = n.x - gx, ndy = n.y - gy;
            const nd2 = ndx * ndx + ndy * ndy + 1800;
            const weight = (n.id === this.activeId ? 1350 : 560) * n.reveal;
            fx += (ndx / nd2) * weight;
            fy += (ndy / nd2) * weight;
          }

          if (this.mouse.active) {
            const mdx = gx - this.mouse.x, mdy = gy - this.mouse.y;
            const md2 = mdx * mdx + mdy * mdy + 1200;
            fx += (mdx / md2) * 1900;
            fy += (mdy / md2) * 1900;
          }

          // Subtle continuous ambient magnetic breathing so needles stay gently alive even when cursor is still
          const ambientSway = Math.sin(this.time * 1.15 + gx * 0.009 + gy * 0.007) * 0.22;
          const ang = Math.atan2(fy, fx) + ambientSway;
          const mag = Math.min(1, Math.hypot(fx, fy) * 1.55);
          const half = 5.5 + mag * 7.5;
          const ca = Math.cos(ang) * half;
          const sa = Math.sin(ang) * half;

          ctx.strokeStyle = `rgba(17, 17, 17, ${(0.09 + mag * 0.21).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(gx - ca, gy - sa);
          ctx.lineTo(gx + ca, gy + sa);
          ctx.stroke();
        }
      }

      // Full-bleed razor Cartesian axes crossing the central pixel
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, oy + 0.5); ctx.lineTo(w, oy + 0.5);
      ctx.moveTo(ox + 0.5, 0); ctx.lineTo(ox + 0.5, h);
      ctx.stroke();

      // Breathing gravitational rings around Point(0, 0)
      const pulse = Math.sin(this.time * 1.8) * 4;
      [42 + pulse, 130, 240].forEach((rad, idx) => {
        ctx.strokeStyle = idx === 0 ? 'rgba(0, 68, 255, 0.34)' : 'rgba(17, 17, 17, 0.08)';
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Elastic tension chords + progressively revealed historical milestones
      for (let i = 0; i < this.revealedCount; i++) {
        const n = this.nodes[i];
        const isActive = n.id === this.activeId;
        const isHover = this.hoverNode === n;
        const alpha = n.reveal;

        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.strokeStyle = isActive ? '#0044FF' : 'rgba(17, 17, 17, 0.28)';
        ctx.lineWidth = isActive ? 1.45 : 0.9;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();

        // Entrance bloom ripple ring
        if (n.pulseRing > 0.01) {
          ctx.strokeStyle = `rgba(0, 68, 255, ${(n.pulseRing * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius + (1 - n.pulseRing) * 56, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (xray) {
          const dist = Math.round(Math.hypot(n.x - ox, n.y - oy));
          ctx.font = '12px "IBM Plex Mono", monospace';
          ctx.fillStyle = 'rgba(0, 68, 255, 0.72)';
          ctx.textAlign = 'left';
          ctx.fillText(`${dist}px`, (ox + n.x) * 0.5 + 8, (oy + n.y) * 0.5 - 6);
        }

        // Varied node radius for visual rhythm
        const rDraw = (isActive || isHover ? n.radius + 3 : n.radius) * (0.4 + 0.6 * alpha);
        ctx.fillStyle = '#F6F5F0';
        ctx.beginPath();
        ctx.arc(n.x, n.y, rDraw, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isActive || isHover ? '#0044FF' : '#111111';
        ctx.lineWidth = isActive ? 1.9 : 1.15;
        ctx.stroke();
        if (isActive) {
          ctx.fillStyle = '#0044FF';
          ctx.beginPath();
          ctx.arc(n.x, n.y, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Labels extend cleanly INWARD inside the Right Arena — never colliding with Left text or Right viewport edge!
        const alignRight = n.labelDir === 'left';
        const tx = alignRight ? n.x - (rDraw + 14) : n.x + (rDraw + 14);
        ctx.textAlign = alignRight ? 'right' : 'left';

        ctx.font = '13px "IBM Plex Mono", monospace';
        ctx.fillStyle = isActive ? '#0044FF' : 'rgba(17, 17, 17, 0.56)';
        ctx.fillText(n.year, tx, n.y - 6);

        ctx.font = '500 19px "Inter", "Noto Sans SC", "Helvetica Neue", sans-serif';
        ctx.fillStyle = '#111111';
        ctx.fillText(n.title, tx, n.y + 16);

        ctx.font = '400 14px "Inter", "Noto Sans SC", "Helvetica Neue", sans-serif';
        ctx.fillStyle = 'rgba(17, 17, 17, 0.60)';
        ctx.fillText(n.sub, tx, n.y + 36);

        ctx.restore();
      }

      // The Singular Black Pixel at the Center of the Universe
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111111';
      ctx.fillRect(ox - 4, oy - 4, 8, 8);
      ctx.font = '13px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(17, 17, 17, 0.65)';
      ctx.fillText(`Point(${Math.round(ox)}, ${Math.round(oy)})`, ox + 14, oy - 12);
    }
  }

  /* ==========================================================================
   * CHAPTER 08: Dark-Gallery Exhibition Finale — Organic Silk-Woven "CASEY REAS"
   * Deep obsidian museum wall (#0B0B0D) with full-bleed ambient luminous threads
   * & organic jittered silk-filament typography (zero stiff square pixel grid!)
   * ========================================================================== */
  class ArchivePortraitScene {
    constructor() {
      this.w = 1280;
      this.h = 720;
      this.time = 0;
      this.points = [];
      this.ambient = [];
      this.seed = 1972;
      this.mouse = { x: -9999, y: -9999, active: false };
      this.params = { speed: 1.0 };
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this._sampleSignature();
    }

    reset(seed) {
      if (seed !== undefined) this.seed = seed;
      this._sampleSignature();
    }

    _sampleSignature() {
      const rand = createRNG(this.seed);
      const off = document.createElement('canvas');
      const ow = Math.max(540, Math.floor(this.w * 0.84));
      const oh = Math.min(200, Math.max(130, Math.floor(this.h * 0.25)));
      off.width = ow;
      off.height = oh;
      const octx = off.getContext('2d');

      const fs = Math.floor(clamp(Math.min(ow * 0.125, oh * 0.72), 48, 144));
      octx.fillStyle = '#000';
      octx.font = `300 ${fs}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      octx.textBaseline = 'middle';
      drawSpacedText(octx, 'CASEY REAS', ow * 0.5, oh * 0.52, fs * 0.08, false);

      const img = octx.getImageData(0, 0, ow, oh).data;
      const pts = [];
      const step = Math.max(5, Math.round(ow / 170));
      const offsetX = (this.w - ow) * 0.5;
      const offsetY = Math.max(26, this.h * 0.065);

      for (let y = 0; y < oh; y += step) {
        for (let x = 0; x < ow; x += step) {
          if (img[(y * ow + x) * 4 + 3] > 100 && rand() > 0.35) {
            // Organic sub-pixel jitter breaks any mechanical dot-matrix grid!
            const tx = offsetX + x + (rand() - 0.5) * step * 1.1;
            const ty = offsetY + y + (rand() - 0.5) * step * 1.1;
            pts.push({
              tx, ty,
              x: tx + (rand() - 0.5) * 110,
              y: ty + (rand() - 0.5) * 70,
              vx: 0, vy: 0,
              phase: rand() * Math.PI * 2,
              accent: rand() < 0.09
            });
          }
        }
      }

      for (let i = pts.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = pts[i]; pts[i] = pts[j]; pts[j] = tmp;
      }
      if (pts.length > 440) pts.length = 440;
      this.points = pts;

      // Full-bleed ambient Reas Process orbital filaments breathing softly across the dark gallery wall
      this.ambient = [];
      for (let i = 0; i < 42; i++) {
        const ang = rand() * Math.PI * 2;
        this.ambient.push({
          x: rand() * this.w,
          y: rand() * this.h,
          vx: Math.cos(ang) * (0.28 + rand() * 0.36),
          vy: Math.sin(ang) * (0.28 + rand() * 0.36),
          r: 65 + rand() * 95,
          accent: rand() < 0.14
        });
      }
    }

    render(ctx, dt, paused, xray) {
      if (!paused) this.time += dt * this.params.speed;

      // Deep museum gallery obsidian wall with subtle warm overhead gallery spotlight
      const grad = ctx.createRadialGradient(this.w * 0.52, this.h * 0.24, 40, this.w * 0.5, this.h * 0.45, Math.max(this.w, this.h) * 0.85);
      grad.addColorStop(0, '#17171B');
      grad.addColorStop(0.55, '#0D0D10');
      grad.addColorStop(1, '#08080A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);

      const spd = this.params.speed;

      // 1. Subtle full-bleed ambient Reas Process silk chords floating behind the gallery wall
      const amb = this.ambient;
      if (!paused) {
        for (let i = 0; i < amb.length; i++) {
          const a = amb[i];
          a.x += a.vx * spd;
          a.y += a.vy * spd;
          if (a.x < -80) a.x = this.w + 80;
          else if (a.x > this.w + 80) a.x = -80;
          if (a.y < -80) a.y = this.h + 80;
          else if (a.y > this.h + 80) a.y = -80;
        }
      }

      ctx.lineWidth = 0.6;
      for (let i = 0; i < amb.length; i++) {
        const a = amb[i];
        for (let j = i + 1; j < amb.length; j++) {
          const b = amb[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const md = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < md * md && d2 > 1) {
            const ratio = Math.sqrt(d2) / md;
            ctx.strokeStyle = (a.accent && b.accent)
              ? `rgba(255, 68, 52, ${((1 - ratio) * 0.16).toFixed(3)})`
              : `rgba(244, 242, 236, ${((1 - ratio) * 0.075).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // 2. Organic luminous silk-woven monumental signature "CASEY REAS"
      const pts = this.points;
      const n = pts.length;
      if (!paused) {
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const bx = p.tx + Math.sin(this.time * 0.9 + p.phase) * 2.2;
          const by = p.ty + Math.cos(this.time * 0.75 + p.phase * 1.3) * 2.2;
          p.vx += (bx - p.x) * 0.046 * spd;
          p.vy += (by - p.y) * 0.046 * spd;

          if (this.mouse.active) {
            const dx = p.x - this.mouse.x;
            const dy = p.y - this.mouse.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 1 && d2 < 145 * 145) {
              const d = Math.sqrt(d2);
              const f = (1 - d / 145) * 2.4;
              p.vx += (dx / d) * f;
              p.vy += (dy / d) * f;
            }
          }
          p.vx *= 0.84; p.vy *= 0.84;
          p.x += p.vx; p.y += p.vy;
        }
      }

      ctx.lineWidth = 0.65;
      const maxD = 27;
      const maxD2 = maxD * maxD;

      for (let i = 0; i < n; i++) {
        const a = pts[i];
        for (let j = i + 1; j < n; j++) {
          const b = pts[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < maxD2) {
            const ratio = Math.sqrt(d2) / maxD;
            ctx.strokeStyle = (a.accent || b.accent)
              ? `rgba(255, 74, 56, ${((1 - ratio) * 0.68).toFixed(3)})`
              : `rgba(244, 242, 236, ${((1 - ratio) * 0.56).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Delicate glowing fiber nodes (circular micro-sparks, never square pixel dots)
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        ctx.fillStyle = p.accent ? 'rgba(255, 74, 56, 0.85)' : 'rgba(244, 242, 236, 0.72)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.9, 0, Math.PI * 2);
        ctx.fill();
        if (xray) {
          ctx.strokeStyle = 'rgba(124, 192, 255, 0.34)';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.tx, p.ty);
          ctx.stroke();
        }
      }
    }

    static generateEditionPrint(seed) {
      const c = document.createElement('canvas');
      c.width = 720;
      c.height = 540;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#F2F0E8';
      ctx.fillRect(0, 0, c.width, c.height);

      const rand = createRNG(seed || 2026);
      const els = [];
      for (let i = 0; i < 72; i++) {
        const a = rand() * Math.PI * 2;
        els.push({
          x: -10 + rand() * 740,
          y: -10 + rand() * 560,
          vx: Math.cos(a) * 0.85,
          vy: Math.sin(a) * 0.85,
          r: 28 + rand() * 54,
          red: rand() < 0.1
        });
      }

      ctx.lineWidth = 0.55;
      for (let step = 0; step < 210; step++) {
        for (let i = 0; i < els.length; i++) {
          const a = els[i];
          a.x += a.vx; a.y += a.vy;
          if (a.x < -20 || a.x > 740) a.vx *= -1;
          if (a.y < -20 || a.y > 560) a.vy *= -1;
        }
        for (let i = 0; i < els.length; i++) {
          for (let j = i + 1; j < els.length; j++) {
            const a = els[i], b = els[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const md = a.r + b.r;
            const d2 = dx * dx + dy * dy;
            if (d2 < md * md && d2 > 1) {
              const d = Math.sqrt(d2);
              const ratio = d / md;
              const f = (1 - ratio) * 0.06;
              a.vx -= (dx / d) * f; a.vy -= (dy / d) * f;
              b.vx += (dx / d) * f; b.vy += (dy / d) * f;
              ctx.strokeStyle = (a.red && b.red)
                ? `rgba(217, 43, 29, ${(0.06 + (1 - ratio) * 0.11).toFixed(3)})`
                : `rgba(${Math.round(16 + ratio * 150)},${Math.round(16 + ratio * 150)},${Math.round(16 + ratio * 150)},${(0.032 + (1 - ratio) * 0.075).toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }
      return c.toDataURL('image/png');
    }
  }

  /* ==========================================================================
   * GENERATIVE OPTICAL SLIT-SCAN TRANSITION ENGINE (Horizontal Scanline Tear)
   * Replaces dull CSS slide transitions with a real-time staggered optical wipe!
   * ========================================================================== */
  class OpticalTransitionWipe {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.active = false;
      this.progress = 0;
      this.dir = 1; // 1 = left->right, -1 = right->left
      this.color = '#F2F0E8';
      this.beamColor = '#111111';
      this.strips = [];
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = Math.min(dpr || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    trigger(dir, destAct) {
      this.active = true;
      this.progress = 0;
      this.dir = dir;
      if (destAct === 'dark' || destAct === 'finale') {
        this.color = '#09090B';
        this.beamColor = '#F2F0EA';
      } else if (destAct === 'cobalt') {
        this.color = '#05143D';
        this.beamColor = '#78ACFF';
      } else {
        this.color = '#F2F0E8';
        this.beamColor = '#D92B1D';
      }

      // Generate staggered horizontal optical velocity bands
      const count = 22;
      this.strips = [];
      for (let i = 0; i < count; i++) {
        this.strips.push({
          delay: (Math.sin(i * 1.7) * 0.5 + 0.5) * 0.14,
          speed: 0.88 + (Math.cos(i * 2.3) * 0.5 + 0.5) * 0.24
        });
      }
    }

    render(dt) {
      if (!this.active) return;
      this.progress += dt * 1.85; // ~540ms crisp cinema sweep
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      ctx.clearRect(0, 0, w, h);

      if (this.progress >= 1.18) {
        this.active = false;
        return;
      }

      const n = this.strips.length;
      const sh = Math.ceil(h / n);

      for (let i = 0; i < n; i++) {
        const s = this.strips[i];
        const t = clamp((this.progress - s.delay) * s.speed, 0, 1);
        // Bell-curve width: expands cleanly to cover seam at t=0.5, then peels away revealing new scene
        const head = t < 0.5 ? (t * 2) : 1;
        const tail = t < 0.5 ? 0 : ((t - 0.5) * 2);
        const eHead = 1 - Math.pow(1 - head, 3);
        const eTail = Math.pow(tail, 2.6);

        let x0, x1;
        if (this.dir > 0) {
          x0 = eTail * w;
          x1 = eHead * w;
        } else {
          x0 = (1 - eHead) * w;
          x1 = (1 - eTail) * w;
        }

        const bw = x1 - x0;
        if (bw > 0.5) {
          ctx.fillStyle = this.color;
          ctx.fillRect(x0, i * sh, bw, sh + 1);

          // Razor leading scanline gleam
          ctx.fillStyle = this.beamColor;
          const edgeX = this.dir > 0 ? x1 - 1.5 : x0;
          ctx.globalAlpha = 0.65 * (1 - Math.abs(t - 0.5) * 1.6);
          ctx.fillRect(edgeX, i * sh, 1.8, sh + 1);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  global.ReasApp = global.ReasApp || {};
  global.ReasApp.ProcessTissueScene = ProcessTissueScene;
  global.ReasApp.ProcessGrammarScene = ProcessGrammarScene;
  global.ReasApp.SoftwareStructuresScene = SoftwareStructuresScene;
  global.ReasApp.ProcessingSketchScene = ProcessingSketchScene;
  global.ReasApp.OriginGenealogyScene = OriginGenealogyScene;
  global.ReasApp.ArchivePortraitScene = ArchivePortraitScene;
  global.ReasApp.OpticalTransitionWipe = OpticalTransitionWipe;
})(window);
