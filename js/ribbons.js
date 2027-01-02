/* The hero artwork: the speaker's voice leaves the microphone as silk ribbons.
   One face of every ribbon carries the talk in Arabic, the other face carries a translation,
   so the point where a ribbon turns over is the point where the talk is translated.
   Two canvases share the same geometry: one sits behind the speaker, one in front. */
const heroRibbons = (() => {
  const hero = document.querySelector('.hero');
  const rtl = document.documentElement.dir === 'rtl';
  const speaker = document.querySelector('.speaker');
  /* Keep the approved speaker previews addressable without rotating the main portrait. */
  const preview = new URLSearchParams(location.search);
  const portrait = preview.get('speaker') ?? (preview.get('art') === '3d' ? 'keynote' : 'hoopoe');
  const micTips = { hoopoe: [.12, .56], panelist: [.435, .455], lecturer: [.46, .457], keynote: [.35, .434] };
  if (Object.hasOwn(micTips, portrait) && portrait !== speaker.dataset.portrait) {
    speaker.dataset.portrait = portrait;
    speaker.width = 1189;
    speaker.height = 1323;
    speaker.alt = rtl ? 'متحدث في مؤتمر' : 'Conference speaker';
    speaker.src = `img/speaker-${portrait}.webp`;
  }
  const micTip = micTips[speaker.dataset.portrait];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const STEPS = 260;

  const TALK = {
    ar: 'أهلا بكم في إسطنبول     نتحدث اليوم بلغات مختلفة لكننا نتشارك فكرة واحدة     يبدأ الحوار حين يستطيع الجميع الاستماع',
    en: 'Welcome to Istanbul.  Today, we speak different languages, but we share one idea.  Great conversations begin when everyone can listen.',
    tr: 'İstanbul’a hoş geldiniz.  Bugün farklı diller konuşuyoruz, ama ortak bir fikrimiz var.  Diyalog herkes dinleyebildiğinde başlar.',
    fr: 'Bienvenue à Istanbul.  Aujourd’hui, nos langues sont différentes, mais nous partageons une idée.  Le dialogue commence quand chacun peut écouter.',
    de: 'Willkommen in Istanbul.  Heute sprechen wir verschiedene Sprachen, aber wir teilen eine Idee.  Gute Gespräche beginnen, wenn alle zuhören können.',
    es: 'Bienvenidos a Estambul.  Hoy hablamos idiomas distintos, pero compartimos una idea.  Las grandes conversaciones empiezan cuando todos pueden escuchar.',
  };
  const inks = dark => ({
    ar: [dark ? '#7a4df0' : '#5b2fd6', '#ffffff'],
    en: ['#ff7dae', '#2b1660'],
    tr: ['#ffffff', '#5b2fd6'],
    fr: dark ? ['#e3d8fc', '#2b1660'] : ['#2b1660', '#ffc4dc'],
    de: ['#ffc4dc', '#5a1440'],
    es: [dark ? '#a78bff' : '#9a78f7', '#1d0d47'],
  });
  /* Back to front. `turn` is where along its length a ribbon shows its other face. */
  const RIBBONS = [
    { back: 'es', route: 'over', turn: .34 },
    { back: 'de', route: 'fan', turn: .62 },
    { back: 'fr', route: 'fan', turn: .46 },
    { back: 'tr', route: 'fan', turn: .56 },
    { back: 'en', route: 'fan', turn: .4 },
  ].map((ribbon, i) => ({ ...ribbon, i, grow: 1 }));
  const FAN = RIBBONS.filter(r => r.route === 'fan').length;

  const VERTEX = `
    attribute vec2 place; attribute vec4 cloth; attribute vec2 turn;
    uniform vec2 size; uniform vec2 shift;
    varying vec4 vCloth; varying vec2 vTurn;
    void main() {
      vCloth = cloth; vTurn = turn;
      vec2 p = (place + shift) / size * 2. - 1.;
      gl_Position = vec4(${rtl ? '-p.x' : 'p.x'}, -p.y, 0., 1.);
    }`;
  /* cloth = distance along the ribbon, position across it, depth, softness of the start */
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D front, back; uniform vec2 repeat; uniform float side, travel, shadow, over, quiet;
    varying vec4 vCloth; varying vec2 vTurn;
    void main() {
      if (vCloth.z * side < 0.) discard;
      if (shadow > 0.) {
        float edge = min(vCloth.y, 1. - vCloth.y) * 2.;
        float a = shadow * smoothstep(0., .75, edge) * vCloth.w;
        gl_FragColor = vec4(vec3(.11, .03, .27) * a, a);
        return;
      }
      bool face = vTurn.x > 0.;
      // Reverse the print direction together with the path so letters stay readable.
      float along = ${rtl ? 'vCloth.x - travel' : 'travel - vCloth.x'};
      vec3 ink = face ? texture2D(front, vec2(along * repeat.x, vCloth.y)).rgb
                      : texture2D(back, over > 0. ? vec2(-along * repeat.y, vCloth.y) : vec2(along * repeat.y, 1. - vCloth.y)).rgb;
      // Plain silk at the microphone, where the ribbons are bundled. The words appear as they part.
      if (face) ink = mix(texture2D(front, vec2(0., .03)).rgb, ink, smoothstep(quiet, quiet * 1.7, vCloth.x));
      float bend = abs(vTurn.y);
      // Diffuse shading keeps the ink legible as the fabric turns.
      float light = 1. - .3 * bend * bend;
      light *= .965 + .035 * sin(vCloth.y * 3.1416);
      gl_FragColor = vec4(ink * light, 1.);
    }`;

  function painter(layer, side) {
    // Present complete frames even when only part of the hero is visible during a scroll.
    const options = { antialias: true, alpha: true, premultipliedAlpha: true };
    const buffer = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : null;
    const context = buffer?.getContext('webgl', options);
    const display = context && layer.getContext('bitmaprenderer');
    const gl = display ? context : layer.getContext('webgl', options);
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    [['place', 2, 0], ['cloth', 4, 8], ['turn', 2, 24]].forEach(([name, count, offset]) => {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, 32, offset);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const at = Object.fromEntries(['size', 'shift', 'front', 'back', 'repeat', 'side', 'travel', 'shadow', 'over', 'quiet'].map(n => [n, gl.getUniformLocation(program, n)]));
    gl.uniform1i(at.back, 1);
    gl.uniform1f(at.side, side);
    const anisotropic = gl.getExtension('EXT_texture_filter_anisotropic');
    let cloths = {};
    return {
      resize(width, height) {
        if (layer.width === width && layer.height === height && gl.canvas.width === width && gl.canvas.height === height) return;
        layer.width = width;
        layer.height = height;
        if (display) {
          buffer.width = width;
          buffer.height = height;
        }
      },
      present() {
        if (display) display.transferFromImageBitmap(buffer.transferToImageBitmap());
      },
      weave(strips) {
        for (const { texture } of Object.values(cloths)) gl.deleteTexture(texture);
        cloths = {};
        for (const [code, strip] of Object.entries(strips)) {
          const texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, strip.canvas);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          cloths[code] = { texture, ratio: strip.ratio };
        }
      },
      begin(width, height) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(at.size, width, height);
      },
      draw(points, ribbon, width, travel, shadow) {
        const front = cloths.ar, back = cloths[ribbon.back];
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW);
        gl.uniform1f(at.shadow, shadow);
        gl.uniform2f(at.shift, shadow ? -width * .12 : 0, shadow ? width * .3 : 0);
        gl.uniform1f(at.travel, travel);
        gl.uniform1f(at.quiet, width * (ribbon.route === 'over' ? 1.6 : 3.2));
        gl.uniform1f(at.over, ribbon.route === 'over' ? 1 : 0);
        gl.uniform2f(at.repeat, 1 / (width * front.ratio), 1 / (width * back.ratio));
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, back.texture);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, front.texture);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, points.length / 8);
      },
    };
  }

  /* A strip of printed silk that tiles end to end. Sizes are powers of two, as WebGL 1 repeats need. */
  function print(code, [cloth, ink]) {
    const height = 128, width = 4096;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = code === 'ar' ? '600 58px "Readex Pro"' : '700 58px "Tarjuman Sans"';
    ctx.font = font;
    const natural = ctx.measureText(TALK[code]).width + 110;
    Object.assign(canvas, { width, height });
    ctx.fillStyle = cloth;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = ink;
    ctx.globalAlpha = .4;
    ctx.fillRect(0, 9, width, 2.5);
    ctx.fillRect(0, height - 11.5, width, 2.5);
    ctx.globalAlpha = 1;
    ctx.scale(width / natural, 1);
    ctx.font = font;
    ctx.direction = code === 'ar' ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(TALK[code], natural / 2, code === 'ar' ? 81 : 84);
    return { canvas, ratio: natural / height };
  }

  const painters = [painter(document.querySelector('.ribbons-back'), -1), painter(document.querySelector('.ribbons-front'), 1)];
  const ready = painters.every(Boolean);
  let scene, visible = true, frame = 0, clock = 0, last = 0, energy = 0, printed = false;
  const state = { playing: false, language: 'en', paused: false };

  function measure() {
    const box = hero.getBoundingClientRect(), man = speaker.getBoundingClientRect();
    const action = document.querySelector('.hero-text .text-button').getBoundingClientRect();
    const panel = document.querySelector('.receiver').getBoundingClientRect();
    const copy = document.createRange();
    copy.setStart(document.querySelector('.hero h1'), 0);
    const intro = document.querySelector('.hero .intro');
    copy.setEnd(intro, intro.childNodes.length);
    // Use the same breakpoint as the hero grid, regardless of the scrollbar width.
    const W = box.width, H = box.height, stacked = matchMedia('(max-width: 899px)').matches;
    const end = rect => rtl ? box.right - rect.left : rect.right - box.left;
    const manX = rtl ? box.right - man.right : man.left - box.left;
    const mic = { x: manX + man.width * micTip[0], y: man.top - box.top + man.height * micTip[1] };
    // Fit the four lanes, their folds and the playing track below the buttons.
    const actionsBottom = action.bottom - box.top;
    const width = stacked ? Math.min(34, Math.max(20, W * .058)) : Math.min(58, W * .036, (H - actionsBottom) / 6.5);
    const top = stacked ? mic.y + width * .45 : Math.max(actionsBottom + width * 1.55, H * .65);
    const bottom = stacked ? Math.min(mic.y + man.height * .31, panel.top - box.top - width) : H - width * 1.15;
    scene = {
      W, H, stacked, mic, width, top, bottom,
      clear: stacked ? width : end(copy.getBoundingClientRect()) + width,
      actionEdge: stacked ? 0 : end(action) + width * 1.4,
      man: { x: manX, y: man.top - box.top, w: man.width, h: man.height },
    };
    const ratio = Math.min(devicePixelRatio || 1, 2);
    for (const p of painters) p.resize(Math.round(W * ratio), Math.round(H * ratio));
  }

  /* Control points: x, y, depth, width, half turns */
  function route(ribbon, n) {
    const { W, H, mic: m, man, stacked, top, bottom, clear } = scene;
    if (ribbon.route === 'over') {
      // Up from the microphone, behind the head, out of the picture, then back across the chest.
      const x = part => man.x + man.w * part, y = part => man.y + man.h * part;
      const left = Math.max(clear, x(stacked ? -.11 : -.045));
      const high = stacked ? y(.035) : Math.max(y(.035), 84 + scene.width);
      return [
        [m.x, m.y, -1, .3, 0],
        [Math.max(left, m.x - man.w * .13), m.y - man.h * .025, -1, .9, .04],
        [left + (m.x - left) * .2, y(.33), -1, 1, .3],
        [left, y(.17), -1, .96, .8],
        [left + (x(.42) - left) * .45, high, -1, .92, 1],
        [x(.52), y(.1), -1, .9, 1],
        [x(.92), y(.09), -1, .9, 1.03],
        [W + 150, y(.26), -1, 1, 1.2],
        [W + 190, y(.47), 1, 1.2, 1.8],
        [x(.86), y(.6), 1, 1.3, 2],
        [x(.6), y(.655), 1, 1.3, 1.96],
        [x(.43), y(.77), 1, 1.25, 2.05],
        [x(.36), y(1.02), 1, 1.2, 2],
      ];
    }
    const spread = n / (FAN - 1), y = top + (bottom - top) * spread;
    if (stacked) {
      // Short folds let the translated side show beside the beak on narrow screens.
      return [
        [m.x, m.y, -1, .28, 0],
        [m.x * .87, m.y + (y - m.y) * .27, -1, .53, .09],
        [m.x * .7, m.y + (y - m.y) * .72, -1, .85, .58],
        [m.x * .43, y, -1, 1, 1],
        [0, y + (spread - .6) * scene.width, -1, 1, 1],
        [-90, y + 8, -1, 1, 1.03],
      ];
    }
    const reach = m.x;
    return [
      [m.x, m.y, -1, .3, 0],
      [m.x - reach * .1, m.y + (y - m.y) * (.06 + spread * .14), -1, .85, .05],
      [Math.max(scene.actionEdge, m.x - reach * .26), m.y + (y - m.y) * (.4 + spread * .22), -1, 1, .02],
      [m.x - reach * .47, y - H * .045 * (1 - spread) + H * .012, -1, 1, .5 + (ribbon.turn < .5 ? .3 : -.3)],
      [m.x - reach * .74, y + H * .022 * (spread - .3), -1, 1, 1],
      [-90, y - H * .035 + spread * H * .02, -1, 1, 1.03],
    ];
  }

  const mix = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function cut(ribbon, n, widen, grown) {
    const knots = route(ribbon, n), spans = knots.length - 1;
    const centre = [];
    let length = 0;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS * grown, k = Math.min(spans - 1, Math.floor(t * spans)), f = t * spans - k;
      const at = j => knots[Math.max(0, Math.min(spans, j))];
      const [x, y, z, w, turn] = [0, 1, 2, 3, 4].map(v => mix(at(k - 1)[v], at(k)[v], at(k + 1)[v], at(k + 2)[v], f));
      const loose = Math.min(1, t * 2.2), swell = scene.width * (.16 + energy * .12) * loose;
      const wave = Math.sin(t * 9 - clock * 1.25 + ribbon.i * .9) * swell + Math.sin(t * 21 - clock * 5) * energy * scene.width * .09 * (1 - t);
      const point = { x: x + wave * .25, y: y + wave, z, w: Math.max(.04, w), turn: turn + Math.sin(t * 7 - clock * .9 + ribbon.i) * .045 * loose, t };
      const before = centre[i - 1];
      if (before) length += Math.hypot(point.x - before.x, point.y - before.y);
      point.s = length;
      centre.push(point);
    }
    const points = new Float32Array((STEPS + 1) * 16);
    centre.forEach((p, i) => {
      const a = centre[Math.max(0, i - 1)], b = centre[Math.min(STEPS, i + 1)];
      const run = Math.hypot(b.x - a.x, b.y - a.y) || 1, tx = (b.x - a.x) / run, ty = (b.y - a.y) / run;
      const angle = p.turn * Math.PI, c = Math.cos(angle), s = Math.sin(angle);
      const half = scene.width * ribbon.grow * widen * p.w / 2;
      for (const edge of [-1, 1]) {
        // An edge-on ribbon still leans along its own path, which draws the fold.
        const across = edge * half * c, lean = edge * half * s * .62;
        points.set([p.x + ty * across + tx * lean, p.y - tx * across + ty * lean, p.s, (edge + 1) / 2, p.z, Math.min(1, p.t * 9), c, s], (i * 2 + (edge + 1) / 2) * 8);
      }
    });
    return points;
  }

  function paint(grown = 1) {
    for (const p of painters) p.begin(scene.W, scene.H);
    let n = 0;
    for (const ribbon of RIBBONS) {
      const lane = ribbon.route === 'fan' ? n++ : 0;
      const target = ribbon.back === state.language && state.playing ? 1.16 : 1;
      ribbon.grow += (target - ribbon.grow) * (still.matches ? 1 : .08);
      const width = scene.width * ribbon.grow, travel = clock * 26 + ribbon.i * 210;
      const shade = cut(ribbon, lane, 1.5, grown), cloth = cut(ribbon, lane, 1, grown);
      for (const p of painters) {
        p.draw(shade, ribbon, width, travel, .17);
        p.draw(cloth, ribbon, width, travel, 0);
      }
    }
    for (const p of painters) p.present();
  }

  let born = 0;
  const unfurled = () => still.matches ? 1 : 1 - (1 - Math.min(1, born / 1.9)) ** 3;
  function run(now) {
    const step = Math.min(.05, (now - last) / 1000);
    last = now;
    born += step;
    energy += ((state.playing ? 1 : 0) - energy) * .05;
    clock += step * (1 + energy * .8);
    const progress = unfurled();
    paint(progress);
    // After a pause request the drawing first finishes unrolling, then rests.
    frame = visible && !still.matches && !(state.paused && progress === 1) ? requestAnimationFrame(run) : 0;
  }
  function wake() {
    if (!printed) return;
    if (still.matches) { cancelAnimationFrame(frame); frame = 0; clock = 1.4; energy = 0; return paint(); }
    if (!frame && visible && !state.paused) { last = performance.now(); frame = requestAnimationFrame(run); }
  }
  function dye() {
    const colours = inks(document.documentElement.dataset.theme === 'dark');
    const strips = Object.fromEntries(Object.keys(TALK).map(code => [code, print(code, colours[code])]));
    for (const p of painters) p.weave(strips);
    printed = true;
  }
  function refresh() {
    measure();
    if (printed) paint(unfurled());
  }

  if (ready) {
    Promise.all([
      document.fonts.load('600 58px "Readex Pro"', TALK.ar),
      document.fonts.load('700 58px "Tarjuman Sans"', TALK.en + TALK.tr),
      speaker.decode?.().catch(() => {}),
    ]).then(() => {
      hero.classList.add('silk');
      dye();
      measure();
      const sizes = new ResizeObserver(refresh);
      for (const part of [hero, speaker, document.querySelector('.hero-text')]) sizes.observe(part);
      window.addEventListener('resize', refresh);
      new MutationObserver(() => { dye(); if (!frame) paint(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(hero);
      still.addEventListener('change', wake);
      wake();
    });
  }
  return {
    ready,
    set(change) { Object.assign(state, change); wake(); if (printed && !frame) paint(); },
  };
})();
