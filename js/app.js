(function (global) {
  'use strict';

  const AppNS = global.ReasApp;
  const SLIDE_COUNT = 8;
  const SLIDE_ACTS = ['dark', 'alabaster', 'cobalt', 'paper', 'paper', 'paper', 'dark', 'finale'];

  const state = {
    slide: 0,
    beat: 0,
    seed: (Date.now() & 0xffff) || 0x2004,
    paused: false,
    xray: false,
    pureCanvas: false,
    labOpen: false,
    draggingDivider: false,
    scrubbing: null,
    touring: false,
    tourTimer: null,
    beatDemoTimer: null,
    collectedSlice: null,
    sliceCount: 0,
    lastWheelAt: 0,
    touchStartX: 0,
    touchStartY: 0
  };

  // DOM References
  const cameraRig = document.getElementById('camera-rig');
  const glCanvas = document.getElementById('gl-canvas');
  const c2dCanvas = document.getElementById('c2d-canvas');
  const wipeCanvas = document.getElementById('wipe-canvas');
  const shutterFlash = document.getElementById('shutter-flash');
  const c2d = c2dCanvas.getContext('2d');
  const dragDivider = document.getElementById('drag-divider');
  const chapters = Array.from(document.querySelectorAll('.chapter'));
  const tlStops = Array.from(document.querySelectorAll('.tl-stop'));
  const beatDotsWrap = document.getElementById('beat-dots');

  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnAudio = document.getElementById('btn-audio');
  const btnCinemaAudio = document.getElementById('btn-cinema-audio');
  const btnLab = document.getElementById('btn-lab');
  const btnLabClose = document.getElementById('btn-lab-close');
  const labDrawer = document.getElementById('lab-drawer');
  const labSeed = document.getElementById('lab-seed');
  const ctrlSpeed = document.getElementById('ctrl-speed');
  const ctrlDensity = document.getElementById('ctrl-density');
  const labXray = document.getElementById('lab-xray');
  const labPause = document.getElementById('lab-pause');
  const labReseed = document.getElementById('lab-reseed');
  const labPure = document.getElementById('lab-pure');
  const labSave = document.getElementById('lab-save');
  const btnSlice = document.getElementById('btn-slice');
  const sliceFeedback = document.getElementById('slice-feedback');
  const editionPreview = document.getElementById('edition-preview');
  const editionCaption = document.getElementById('edition-caption');
  const btnExportPrint = document.getElementById('btn-export-print');
  const btnAutoTour = document.getElementById('btn-auto-tour');
  const genYear = document.getElementById('gen-year');
  const genNote = document.getElementById('gen-note');

  // Instantiate Engines & Generative Scenes
  const glEngine = new AppNS.CompressedCinemaEngine(glCanvas);
  const audio = new AppNS.ProceduralAudio();
  const wipe = new AppNS.OpticalTransitionWipe(wipeCanvas);

  const scenes = {
    1: new AppNS.OriginGenealogyScene(function (node) {
      if (state.slide === 1 && state.beat === 3 && genNote) {
        genNote.textContent = `${node.year} · ${node.title} — ${node.note}`;
      }
      audio.ping(340 + Math.random() * 140, 0.14);
    }),
    2: new AppNS.ProcessingSketchScene(),
    3: new AppNS.SoftwareStructuresScene(),
    4: new AppNS.ProcessTissueScene(),
    5: new AppNS.ProcessGrammarScene(),
    7: new AppNS.ArchivePortraitScene()
  };

  function getBeatCount(slideIdx) {
    return Number(chapters[slideIdx].dataset.beats) || 1;
  }

  function seedHex() {
    return '0x' + (state.seed >>> 0).toString(16).toUpperCase().padStart(4, '0');
  }

  function updateSeedLabel() {
    labSeed.textContent = `SEED ${seedHex()}`;
  }

  function isWebGLSlide(idx) {
    return idx === 0 || idx === 6;
  }

  /* ==========================================================================
   * Algorithmic Kinetic Title Decode
   * ========================================================================== */
  const DECODE_GLYPHS = '01·+×/—[]{}#';
  function runKineticDecode(containerEl) {
    const headings = containerEl.querySelectorAll('.kinetic-title');
    headings.forEach(el => {
      const target = el.dataset.text || el.textContent;
      if (el._decodeRaf) cancelAnimationFrame(el._decodeRaf);
      const start = performance.now() + 180;
      const dur = 560;

      function frame(now) {
        if (now < start) {
          el._decodeRaf = requestAnimationFrame(frame);
          return;
        }
        const p = Math.min(1, (now - start) / dur);
        const settled = Math.floor(p * target.length);
        let out = '';
        for (let i = 0; i < target.length; i++) {
          if (i < settled || target[i] === ' ' || target[i] === '，') {
            out += target[i];
          } else if (i === settled) {
            out += DECODE_GLYPHS[Math.floor((now / 36 + i) % DECODE_GLYPHS.length)];
          } else {
            out += target[i];
          }
        }
        el.textContent = out;
        if (p < 1) el._decodeRaf = requestAnimationFrame(frame);
        else el.textContent = target;
      }
      el._decodeRaf = requestAnimationFrame(frame);
    });
  }

  /* ==========================================================================
   * Cinematic Camera Micro-Motion
   * ========================================================================== */
  function pulseCamera(dx, dy, scale) {
    cameraRig.style.transition = 'transform 0.36s ease-out';
    cameraRig.style.transform = `scale(${scale || 1.028}) translate3d(${dx || 0}px, ${dy || 0}px, 0)`;
    window.setTimeout(() => {
      cameraRig.style.transition = 'transform 1.2s cubic-bezier(0.22, 1, 0.36, 1)';
      cameraRig.style.transform = 'scale(1) translate3d(0, 0, 0)';
    }, 260);
  }

  function resizeAll() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    glEngine.resize(w, h, dpr);
    wipe.resize(w, h, dpr);

    c2dCanvas.width = Math.max(1, Math.floor(w * dpr));
    c2dCanvas.height = Math.max(1, Math.floor(h * dpr));
    c2d.setTransform(dpr, 0, 0, dpr, 0, 0);

    Object.keys(scenes).forEach(k => scenes[k].resize(w, h, dpr));
    syncDividerPosition();
  }

  function syncDividerPosition() {
    if (state.slide === 3 && !state.xray) {
      dragDivider.classList.add('is-visible');
      const pct = scenes[3].splitX * 100;
      dragDivider.style.left = pct + '%';
      dragDivider.setAttribute('aria-valuenow', String(Math.round(pct)));
    } else if (state.slide === 6) {
      dragDivider.classList.add('is-visible');
      const pct = glEngine.slitX * 100;
      dragDivider.style.left = pct + '%';
      dragDivider.setAttribute('aria-valuenow', String(Math.round(pct)));
    } else {
      dragDivider.classList.remove('is-visible');
    }
  }

  function ensureEditionPlate() {
    if (!state.collectedSlice || state.sliceCount === 0) {
      state.collectedSlice = AppNS.ArchivePortraitScene.generateEditionPrint(state.seed);
      editionCaption.textContent = `EDITION #01 · SEED ${seedHex()}`;
    } else {
      editionCaption.textContent = `SLICE #0${state.sliceCount} · SEED ${seedHex()}`;
    }
    editionPreview.src = state.collectedSlice;
  }

  function syncAudioButtons(on) {
    btnAudio.setAttribute('aria-pressed', String(on));
    btnAudio.textContent = on ? '静音' : '声音';
    if (btnCinemaAudio) {
      btnCinemaAudio.textContent = on ? '暂停生成音景' : '开启生成音景';
    }
  }

  function renderBeatDots() {
    const count = getBeatCount(state.slide);
    beatDotsWrap.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'beat-dot' + (i === state.beat ? ' is-current' : '');
      dot.setAttribute('aria-label', `第 ${i + 1} 拍`);
      dot.addEventListener('click', () => setBeat(i));
      beatDotsWrap.appendChild(dot);
    }
  }

  function updateNavButtons() {
    const atStart = state.slide === 0 && state.beat === 0;
    const atEnd = state.slide === SLIDE_COUNT - 1 && state.beat === getBeatCount(state.slide) - 1;
    btnPrev.disabled = atStart;
    btnNext.disabled = atEnd;
  }

  /* ==========================================================================
   * BEAT-TO-ALGORITHM CHOREOGRAPHY
   * Every story beat automatically drives the live generative scene & camera!
   * ========================================================================== */
  function choreographBeat(slideIdx, beatIdx) {
    if (state.beatDemoTimer) {
      clearTimeout(state.beatDemoTimer);
      state.beatDemoTimer = null;
    }

    if (slideIdx === 0) {
      // Prologue: WebGL focus lens gently glides across CASEY REAS
      const nx = beatIdx === 0 ? 0.38 : 0.64;
      glEngine.setPointer(nx, 0.44, false);
      pulseCamera(beatIdx === 0 ? 8 : -10, 0, 1.022);
    } else if (slideIdx === 1) {
      // Act 02: Reveal 1 -> 2 -> 3 -> 4 historical nodes sequentially with their story beats!
      // Dragging stays disabled until beatIdx === 3 (all 4 nodes visible).
      scenes[1].setRevealedCount(beatIdx + 1);
      if (beatIdx === 3 && genNote) {
        genNote.textContent = '此后二十多年里，他始终同时扮演着三个角色：工具开发者、艺术家与教师。';
      }
      const camShifts = [[10, 6], [-12, 4], [-10, -8], [12, -6]];
      const sh = camShifts[beatIdx] || [0, 0];
      pulseCamera(sh[0], sh[1], 1.022);
    } else if (slideIdx === 2) {
      // Act 03: Emit matching year-digit ripple ("2000" -> "2001" -> "2012") in the central cobalt matrix!
      const p = scenes[2].params;
      if (beatIdx === 0) {
        p.cols = 30; p.angle = 1.10; p.wave = 0.72;
        scenes[2].triggerYearRipple('2000');
      } else if (beatIdx === 1) {
        p.cols = 32; p.angle = 1.95; p.wave = 0.96;
        scenes[2].triggerYearRipple('2001');
        pulseCamera(-12, 0, 1.024);
      } else if (beatIdx === 2) {
        p.cols = 32; p.angle = 1.35; p.wave = 0.92;
        scenes[2].triggerYearRipple('2012');
        pulseCamera(0, -8, 1.026);
      }
      const elCols = document.querySelector('.scrub-num[data-param="cols"]');
      const elAng = document.querySelector('.scrub-num[data-param="angle"]');
      const elWave = document.querySelector('.scrub-num[data-param="wave"]');
      if (elCols) elCols.textContent = String(p.cols);
      if (elAng) elAng.textContent = p.angle.toFixed(2);
      if (elWave) elWave.textContent = p.wave.toFixed(2);
    } else if (slideIdx === 3) {
      // Act 04: Pure Silk Art (Beat 0) -> X-Ray Sweep 50% (Beat 1) -> Core Thesis in BL (Beat 2) -> Rules OFF (Beat 3)
      const ruleBtns = document.querySelectorAll('[data-rule]');
      if (beatIdx === 0) {
        scenes[3].setAllRules(true, false);
        scenes[3].reset(state.seed + 11);
        scenes[3].setSplit(0.88, false);
        pulseCamera(12, 0, 1.022);
      } else if (beatIdx === 1) {
        scenes[3].setAllRules(true, false);
        scenes[3].setSplit(0.50, false);
        pulseCamera(-16, 0, 1.03);
      } else if (beatIdx === 2) {
        scenes[3].setAllRules(true, false);
        scenes[3].setSplit(0.50, false);
        pulseCamera(0, -6, 1.018);
      } else if (beatIdx === 3) {
        scenes[3].setAllRules(false, true); // All 4 rules OFF + clean paper so user builds Structure #003 step-by-step!
        ruleBtns.forEach(b => b.classList.remove('is-on'));
        scenes[3].setSplit(0.46, false);
        pulseCamera(0, -6, 1.015);
      }
    } else if (slideIdx === 4) {
      // Act 05: Process — Split Beat 0/1 -> Crimson Bloom on Beat 2 Quote -> Stamp on Beat 3
      if (beatIdx === 1) {
        pulseCamera(8, 0, 1.018);
      } else if (beatIdx === 2) {
        scenes[4].injectPulse(window.innerWidth * 0.36, window.innerHeight * 0.46);
        scenes[4].injectPulse(window.innerWidth * 0.62, window.innerHeight * 0.44);
        pulseCamera(0, -10, 1.026);
      } else if (beatIdx === 3) {
        pulseCamera(8, 0, 1.016);
      }
    } else if (slideIdx === 5) {
      // Act V: UCLA & FORM+CODE — Particle letters automatically demonstrate Avoid -> Orbit -> Reform!
      const syncGrammarUI = (behaviorVal) => {
        document.querySelectorAll('[data-grammar="behavior"]').forEach(b => {
          b.classList.toggle('is-selected', b.dataset.val === behaviorVal);
        });
      };
      if (beatIdx === 0) {
        scenes[5].setOption('behavior', 'reform');
        syncGrammarUI('reform');
      } else if (beatIdx === 1) {
        scenes[5].setOption('behavior', 'avoid');
        syncGrammarUI('avoid');
        pulseCamera(0, -10, 1.028);
        state.beatDemoTimer = window.setTimeout(() => {
          if (state.slide === 5 && state.beat === 1) {
            scenes[5].setOption('behavior', 'orbit');
            syncGrammarUI('orbit');
          }
        }, 1250);
      } else if (beatIdx === 2) {
        scenes[5].setOption('behavior', 'reform');
        syncGrammarUI('reform');
        pulseCamera(0, 6, 1.018);
      }
    } else if (slideIdx === 6) {
      // Act VI: Compressed Cinema — Optical Slit-Scan knife sweeps across time on Beat 1!
      if (beatIdx === 0) {
        glEngine.setSlit(0.78, false);
        pulseCamera(10, 0, 1.02);
      } else if (beatIdx === 1) {
        glEngine.setSlit(0.36, false);
        pulseCamera(-16, 0, 1.028);
      }
    } else if (slideIdx === 7) {
      // Finale: Closing tribute -> Full 3-column museum archive
      if (beatIdx === 1) {
        ensureEditionPlate();
        pulseCamera(0, -6, 1.014);
      }
    }
  }

  /* ==========================================================================
   * Beat & Chapter Navigation Engine
   * ========================================================================== */
  function setBeat(targetBeat, options) {
    const opts = options || {};
    const maxBeat = getBeatCount(state.slide) - 1;
    const nextBeat = Math.max(0, Math.min(maxBeat, targetBeat));
    state.beat = nextBeat;
    document.body.dataset.beat = String(nextBeat);

    const activeChapter = chapters[state.slide];
    const beats = activeChapter.querySelectorAll('.beat');
    beats.forEach(b => {
      const isNow = Number(b.dataset.beat) === nextBeat;
      b.classList.toggle('is-current', isNow);
      if (isNow) runKineticDecode(b);
    });

    // Wake detached native interactive instruments ONLY when story reaches their designated beat
    const instruments = activeChapter.querySelectorAll('.instrument');
    instruments.forEach(inst => {
      const showFrom = Number(inst.dataset.showFrom || 0);
      inst.classList.toggle('is-awake', nextBeat >= showFrom);
    });

    renderBeatDots();
    updateNavButtons();

    if (!opts.skipChoreo) {
      choreographBeat(state.slide, nextBeat);
      audio.ping(300 + nextBeat * 65, 0.12);
    }
  }

  function goToChapter(targetSlide, targetBeat, options) {
    const opts = options || {};
    const next = Math.max(0, Math.min(SLIDE_COUNT - 1, targetSlide));
    const desiredBeat = targetBeat !== undefined ? targetBeat : 0;

    if (next === state.slide && !opts.force) {
      setBeat(desiredBeat);
      return;
    }

    if (!opts.keepTour && state.touring) stopAutoTour();

    const prev = state.slide;
    const dir = next > prev ? 1 : -1;
    const destAct = SLIDE_ACTS[next];

    wipe.trigger(dir, destAct);
    pulseCamera(-dir * 18, 0, 1.036);

    const swapDelay = opts.instant ? 0 : 210;
    window.setTimeout(function () {
      chapters[prev].classList.remove('is-active');
      chapters[prev].querySelectorAll('.beat').forEach(b => b.classList.remove('is-current'));
      chapters[prev].querySelectorAll('.instrument').forEach(inst => inst.classList.remove('is-awake'));

      state.slide = next;
      document.body.dataset.slide = String(next);
      document.body.dataset.act = destAct;
      chapters[next].classList.add('is-active');

      if (next === 0) glEngine.setMode(0);
      if (next === 6) glEngine.setMode(1);

      if (next === 7) {
        ensureEditionPlate();
        scenes[7].reset(state.seed);
      }

      tlStops.forEach((btn, i) => {
        const active = i === next;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });

      setBeat(desiredBeat);
      syncDividerPosition();
      audio.updateForSlide(next);
    }, swapDelay);
  }

  function stepForward(keepTour) {
    const maxBeat = getBeatCount(state.slide) - 1;
    if (state.beat < maxBeat) {
      if (!keepTour && state.touring) stopAutoTour();
      setBeat(state.beat + 1);
    } else if (state.slide < SLIDE_COUNT - 1) {
      goToChapter(state.slide + 1, 0, { keepTour });
    } else if (keepTour) {
      stopAutoTour();
    }
  }

  function stepBackward() {
    if (state.touring) stopAutoTour();
    if (state.beat > 0) {
      setBeat(state.beat - 1);
    } else if (state.slide > 0) {
      const prevSlide = state.slide - 1;
      goToChapter(prevSlide, getBeatCount(prevSlide) - 1);
    }
  }

  function stopAutoTour() {
    state.touring = false;
    if (state.tourTimer) {
      clearInterval(state.tourTimer);
      state.tourTimer = null;
    }
    btnAutoTour.textContent = '自动重温全篇';
  }

  function startAutoTour() {
    if (state.touring) {
      stopAutoTour();
      return;
    }
    state.touring = true;
    btnAutoTour.textContent = '停止自动巡展';
    goToChapter(0, 0, { keepTour: true });
    state.tourTimer = window.setInterval(function () {
      stepForward(true);
    }, 3400);
  }

  /* ==========================================================================
   * Export High-Res Archival PNG Print
   * ========================================================================== */
  function exportCurrentCanvasPNG(customImgDataUrl) {
    const out = document.createElement('canvas');
    const W = 1600;
    const H = 1200;
    out.width = W;
    out.height = H;
    const octx = out.getContext('2d');

    const darkFrame = (SLIDE_ACTS[state.slide] === 'dark' || SLIDE_ACTS[state.slide] === 'cobalt') && !customImgDataUrl;
    octx.fillStyle = darkFrame ? '#09090B' : '#F2F0E8';
    octx.fillRect(0, 0, W, H);

    const pad = 90;
    const boxW = W - pad * 2;
    const boxH = H - pad * 2 - 48;

    const finish = function () {
      octx.fillStyle = darkFrame ? 'rgba(242,240,234,0.65)' : 'rgba(17,17,17,0.58)';
      octx.font = '15px "IBM Plex Mono", monospace';
      octx.fillText(`CASEY REAS MONOGRAPH  ·  SEED ${seedHex()}  ·  ${new Date().toISOString().slice(0, 10)}`, pad, H - 52);

      const link = document.createElement('a');
      link.download = `casey-reas-${seedHex().toLowerCase()}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
    };

    if (customImgDataUrl) {
      const img = new Image();
      img.onload = function () {
        octx.drawImage(img, pad, pad, boxW, boxH);
        octx.strokeStyle = 'rgba(17,17,17,0.16)';
        octx.strokeRect(pad + 0.5, pad + 0.5, boxW - 1, boxH - 1);
        finish();
      };
      img.src = customImgDataUrl;
    } else {
      const src = isWebGLSlide(state.slide) ? glCanvas : c2dCanvas;
      const sAspect = src.width / Math.max(1, src.height);
      const bAspect = boxW / boxH;
      let sx = 0, sy = 0, sw = src.width, sh = src.height;
      if (sAspect > bAspect) {
        sw = src.height * bAspect;
        sx = (src.width - sw) * 0.5;
      } else {
        sh = src.width / bAspect;
        sy = (src.height - sh) * 0.5;
      }
      octx.drawImage(src, sx, sy, sw, sh, pad, pad, boxW, boxH);
      finish();
    }
  }

  /* ==========================================================================
   * Lab Drawer & Live Controls
   * ========================================================================== */
  function setLabOpen(open) {
    state.labOpen = open;
    labDrawer.classList.toggle('is-open', open);
    labDrawer.setAttribute('aria-hidden', String(!open));
    btnLab.setAttribute('aria-expanded', String(open));
    if (!open && document.activeElement && labDrawer.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  function applyLabParams() {
    const spd = parseFloat(ctrlSpeed.value);
    const dens = parseFloat(ctrlDensity.value);

    glEngine.params.speed = spd;
    glEngine.params.warp = 1.25 * dens;
    scenes[1].params.speed = spd;
    scenes[2].params.speed = spd;
    scenes[3].params.speed = spd;
    scenes[3].params.density = Math.round(94 * dens);
    scenes[4].params.speed = spd;
    scenes[4].params.density = Math.round(128 * dens);
    scenes[5].params.speed = spd;
    scenes[5].params.density = dens;
    scenes[7].params.speed = spd;
  }

  function reseedAll() {
    state.seed = ((state.seed * 1664525 + 1013904223) >>> 0) & 0xffff;
    updateSeedLabel();
    glEngine.reseed(state.seed);
    scenes[3].reset(state.seed + 11);
    scenes[4].reset(state.seed + 23);
    scenes[5].reset(state.seed + 31);
    scenes[7].reset(state.seed + 41);
    if (state.slide === 7) {
      state.collectedSlice = null;
      ensureEditionPlate();
    }
    audio.ping(520, 0.16);
  }

  function toggleXray() {
    state.xray = !state.xray;
    labXray.classList.toggle('is-active', state.xray);
    syncDividerPosition();
  }

  function togglePause() {
    state.paused = !state.paused;
    labPause.classList.toggle('is-active', state.paused);
    labPause.firstChild.nodeValue = state.paused ? '继续演化 ' : '暂停演化 ';
  }

  function togglePureCanvas() {
    state.pureCanvas = !state.pureCanvas;
    document.body.classList.toggle('is-pure-canvas', state.pureCanvas);
    labPure.classList.toggle('is-active', state.pureCanvas);
  }

  /* ==========================================================================
   * Event Listeners
   * ========================================================================== */
  btnPrev.addEventListener('click', stepBackward);
  btnNext.addEventListener('click', () => stepForward(false));

  tlStops.forEach(btn => {
    btn.addEventListener('click', () => goToChapter(Number(btn.dataset.goto), 0));
  });

  // Act 04: 4 Original Rules Toggle
  document.querySelectorAll('[data-rule]').forEach(btn => {
    btn.addEventListener('click', () => {
      const on = scenes[3].toggleRule(btn.dataset.rule);
      btn.classList.toggle('is-on', on);
      audio.ping(on ? 540 : 250, 0.12);
    });
  });

  // Act 05: Process Shutter Flash + Slice Capture
  btnSlice.addEventListener('click', () => {
    shutterFlash.classList.add('is-flashing');
    window.setTimeout(() => shutterFlash.classList.remove('is-flashing'), 90);
    state.collectedSlice = scenes[4].captureSlice();
    state.sliceCount++;
    sliceFeedback.textContent = `已收录第 0${state.sliceCount} 幅`;
    sliceFeedback.classList.add('is-visible');
    audio.ping(700, 0.18);
  });

  // Act 06: Grammar Strip Switches
  document.querySelectorAll('[data-grammar]').forEach(btn => {
    btn.addEventListener('click', () => {
      const group = btn.dataset.grammar;
      const val = btn.dataset.val;
      document.querySelectorAll(`[data-grammar="${group}"]`).forEach(b => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      scenes[5].setOption(group, val);
      audio.ping(440, 0.12);
    });
  });

  // Act 03: Scrubbable Processing Code Tokens
  document.querySelectorAll('.scrub-num').forEach(el => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const param = el.dataset.param;
      scenes[2].activeScrubParam = param;
      state.scrubbing = {
        el,
        param,
        min: parseFloat(el.dataset.min),
        max: parseFloat(el.dataset.max),
        step: parseFloat(el.dataset.step),
        startX: e.clientX,
        startVal: scenes[2].params[param]
      };
      el.classList.add('is-scrubbing');
      document.body.style.cursor = 'ew-resize';
    });
  });

  // Audio Toggle
  const handleAudioToggle = () => {
    const on = audio.toggle();
    syncAudioButtons(on);
  };
  btnAudio.addEventListener('click', handleAudioToggle);
  if (btnCinemaAudio) btnCinemaAudio.addEventListener('click', handleAudioToggle);

  // Act 08: Export Print & Auto Tour
  btnExportPrint.addEventListener('click', () => {
    ensureEditionPlate();
    exportCurrentCanvasPNG(state.collectedSlice);
  });
  btnAutoTour.addEventListener('click', startAutoTour);

  // Lab Controls
  btnLab.addEventListener('click', () => setLabOpen(!state.labOpen));
  btnLabClose.addEventListener('click', () => setLabOpen(false));
  ctrlSpeed.addEventListener('input', applyLabParams);
  ctrlDensity.addEventListener('input', applyLabParams);
  ctrlDensity.addEventListener('change', () => {
    applyLabParams();
    if (state.slide === 3 || state.slide === 4 || state.slide === 5) {
      scenes[state.slide].reset(state.seed);
    }
  });

  labXray.addEventListener('click', toggleXray);
  labPause.addEventListener('click', togglePause);
  labReseed.addEventListener('click', reseedAll);
  labPure.addEventListener('click', togglePureCanvas);
  labSave.addEventListener('click', () => exportCurrentCanvasPNG());

  // Direct Drag Divider (Act 04 X-Ray & Act 07 Slit-Scan)
  dragDivider.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    state.draggingDivider = true;
    document.body.style.cursor = 'ew-resize';
  });

  dragDivider.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.stopPropagation();
      const delta = e.key === 'ArrowRight' ? 0.03 : -0.03;
      if (state.slide === 3) scenes[3].setSplit(scenes[3].splitX + delta, true);
      if (state.slide === 6) glEngine.setSlit(glEngine.slitX + delta, true);
      syncDividerPosition();
    }
  });

  // Direct Canvas Pointer Interactions
  window.addEventListener('pointerdown', (e) => {
    if (state.draggingDivider || state.scrubbing) return;
    if (e.target && e.target.closest('button, a, input, #lab-drawer, #bottom-nav')) return;

    const x = e.clientX;
    const y = e.clientY;
    const nx = x / Math.max(1, window.innerWidth);
    const ny = y / Math.max(1, window.innerHeight);

    if (isWebGLSlide(state.slide)) {
      glEngine.setPointer(nx, ny, true);
    } else if (state.slide === 1) {
      scenes[1].pointerDown(x, y);
    } else if (state.slide === 2) {
      scenes[2].addPointerSample(x, y, true);
    } else if (state.slide === 4) {
      scenes[4].injectPulse(x, y);
      audio.ping(580, 0.14);
    }
  });

  window.addEventListener('pointermove', (e) => {
    const x = e.clientX;
    const y = e.clientY;
    const nx = x / Math.max(1, window.innerWidth);
    const ny = y / Math.max(1, window.innerHeight);

    if (state.draggingDivider) {
      if (state.slide === 3) scenes[3].setSplit(nx, true);
      if (state.slide === 6) glEngine.setSlit(nx, true);
      syncDividerPosition();
      audio.modulate(nx, ny);
      return;
    }

    if (state.scrubbing) {
      const s = state.scrubbing;
      const dx = x - s.startX;
      const sensitivity = s.step < 0.1 ? 0.014 : 0.2;
      let val = s.startVal + dx * sensitivity;
      val = Math.max(s.min, Math.min(s.max, Math.round(val / s.step) * s.step));
      scenes[2].params[s.param] = val;
      s.el.textContent = s.step < 0.1 ? val.toFixed(2) : String(Math.round(val));
      return;
    }

    if (isWebGLSlide(state.slide)) {
      glEngine.setPointer(nx, ny);
      audio.modulate(nx, ny);
    } else if (state.slide === 1) {
      scenes[1].pointerMove(x, y);
      c2dCanvas.style.cursor = (scenes[1].hoverNode || scenes[1].dragNode) ? 'grab' : 'default';
    } else if (state.slide === 2) {
      if (y < window.innerHeight - 100) {
        scenes[2].addPointerSample(x, y, e.buttons > 0);
      }
    } else if (state.slide === 4) {
      scenes[4].mouse.x = x;
      scenes[4].mouse.y = y;
      scenes[4].mouse.active = true;
    } else if (state.slide === 5) {
      scenes[5].mouse.x = x;
      scenes[5].mouse.y = y;
      scenes[5].mouse.active = true;
    } else if (state.slide === 7) {
      scenes[7].mouse.x = x;
      scenes[7].mouse.y = y;
      scenes[7].mouse.active = true;
    }
  });

  window.addEventListener('pointerup', () => {
    if (state.draggingDivider) {
      state.draggingDivider = false;
      document.body.style.cursor = '';
    }
    if (state.scrubbing) {
      state.scrubbing.el.classList.remove('is-scrubbing');
      state.scrubbing = null;
      scenes[2].activeScrubParam = null;
      document.body.style.cursor = '';
    }
    if (isWebGLSlide(state.slide)) glEngine.setPointer(glEngine.mouse.tx, 1 - glEngine.mouse.ty, false);
    if (state.slide === 1) scenes[1].pointerUp();
  });

  // Strictly Horizontal Keyboard Beat Progression + Safe Tab Toggle
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      setLabOpen(!state.labOpen);
      return;
    }
    if (e.key === 'Escape') {
      if (state.labOpen) setLabOpen(false);
      if (state.pureCanvas) togglePureCanvas();
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === ' ') {
      e.preventDefault();
      stepForward(false);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      stepBackward();
    } else if (e.key === 'p' || e.key === 'P') {
      togglePause();
    } else if (e.key === 'x' || e.key === 'X') {
      toggleXray();
    } else if (e.key === 'r' || e.key === 'R') {
      reseedAll();
    } else if (e.key === 'h' || e.key === 'H') {
      togglePureCanvas();
    } else if (e.key === 's' || e.key === 'S') {
      exportCurrentCanvasPNG();
    } else if (e.key === 'm' || e.key === 'M') {
      handleAudioToggle();
    }
  });

  // Horizontal Wheel Beat Flip (Debounced)
  window.addEventListener('wheel', (e) => {
    if (state.labOpen) return;
    const now = performance.now();
    if (now - state.lastWheelAt < 520) return;

    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 16) return;

    state.lastWheelAt = now;
    if (delta > 0) stepForward(false);
    else stepBackward();
  }, { passive: true });

  // Horizontal Touch Swipe
  window.addEventListener('touchstart', (e) => {
    if (!e.touches.length) return;
    state.touchStartX = e.touches[0].clientX;
    state.touchStartY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (state.draggingDivider || state.scrubbing || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - state.touchStartX;
    const dy = e.changedTouches[0].clientY - state.touchStartY;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) stepForward(false);
      else stepBackward();
    }
  }, { passive: true });

  /* ==========================================================================
   * Main 60fps Generative Loop
   * ========================================================================== */
  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (isWebGLSlide(state.slide)) {
      glEngine.render(dt, state.paused);
      if (state.slide === 6 && !state.draggingDivider) {
        const pct = glEngine.slitX * 100;
        dragDivider.style.left = pct + '%';
        dragDivider.setAttribute('aria-valuenow', String(Math.round(pct)));
      }
    } else {
      const activeScene = scenes[state.slide];
      if (activeScene) {
        activeScene.render(c2d, dt, state.paused, state.xray);
        if (state.slide === 3 && !state.draggingDivider && !state.xray) {
          const pct = scenes[3].splitX * 100;
          dragDivider.style.left = pct + '%';
          dragDivider.setAttribute('aria-valuenow', String(Math.round(pct)));
        }
      }
    }

    wipe.render(dt);
    requestAnimationFrame(tick);
  }

  // Boot cleanly on Act 01 Beat 0
  window.addEventListener('resize', resizeAll);
  updateSeedLabel();
  resizeAll();
  setBeat(0, { skipChoreo: true });
  requestAnimationFrame(tick);
})(window);
