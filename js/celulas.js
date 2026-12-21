// Microalgas animadas para portadas y secciones. Uso: <canvas class="celulas" data-escena="..."></canvas>
// Escenas (una especie y un movimiento por escena):
//   clorela       células redondas que derivan, crecen y se dividen en cuatro
//   scenedesmus   colonias de cuatro células con espinas que ruedan
//   espirulina    filamentos en hélice que avanzan girando
//   clamidomonas  células que nadan con dos flagelos
//   volvox        colonias esféricas que rotan, con colonias hijas dentro
//   diatomeas     láminas de sílice doradas que se deslizan sobre su eje
//   burbujas      fotobiorreactor: burbujas que suben y arrastran el cultivo
// data-claro: versión para fondo claro. Se detiene fuera de pantalla, con la pestaña oculta, con el botón de pausa
// y con "reducir movimiento" (en ese caso queda un cuadro fijo).
(() => {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pausa = false; try { pausa = localStorage.getItem('celulas-pausa') === '1'; } catch {}
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h || w); return c; };
  // desenfoque portátil (Safari no tiene ctx.filter): reducir y volver a ampliar
  const borrosa = (src, f) => {
    const esc = (o, w, h) => { const c = lienzo(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, c.width, c.height); return c; };
    let c = src; const tam = []; for (let k = 1; k < f; k *= 2) { tam.push([c.width, c.height]); c = esc(c, c.width / 2, c.height / 2); }
    // al volver a ampliar se promedian copias corridas medio píxel: el borde queda suave, sin cuadros
    while (tam.length > 1) { const [w, h] = tam.pop(), n = lienzo(w, h), g = n.getContext('2d'), d = w / c.width * .5; g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .25; for (const [x, y] of [[-d, -d], [d, -d], [-d, d], [d, d]]) g.drawImage(c, x, y, w, h); c = n; }
    return c;
  };
  const tono = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

  // ---------- sprites ----------
  // célula vista al microscopio: pared, cloroplasto en copa, pirenoide
  function cuerpo(g, R, h, forma) {
    const trazo = forma || (() => { g.beginPath(); g.arc(0, 0, R, 0, TAU); });
    trazo();
    const f = g.createRadialGradient(-R * .25, -R * .3, R * .05, 0, 0, R * 1.15);
    f.addColorStop(0, tono(h - 14, 82, 66, .95)); f.addColorStop(.5, tono(h, 72, 42, .92)); f.addColorStop(.86, tono(h + 8, 78, 25, .95)); f.addColorStop(1, tono(h + 4, 70, 40, .9));
    g.fillStyle = f; g.fill();
    g.save(); trazo(); g.clip();
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = R * rnd(.45, .95); g.fillStyle = tono(h + rnd(-8, 14), 80, rnd(18, 34), .28); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, R * rnd(.07, .2), 0, TAU); g.fill(); }
    for (let i = 0; i < 9; i++) { g.fillStyle = tono(h - 30, 90, 80, .35); g.beginPath(); g.arc(rnd(-.6, .6) * R, rnd(-.6, .6) * R, R * rnd(.02, .05), 0, TAU); g.fill(); }
    const p = g.createRadialGradient(R * .22, R * .3, 0, R * .22, R * .3, R * .26);
    p.addColorStop(0, tono(h - 22, 88, 78, .9)); p.addColorStop(.6, tono(h - 10, 75, 50, .6)); p.addColorStop(1, tono(h, 70, 40, 0));
    g.fillStyle = p; g.beginPath(); g.arc(R * .22, R * .3, R * .26, 0, TAU); g.fill();
    g.restore();
    trazo(); g.lineWidth = R * .05; g.strokeStyle = tono(h - 18, 85, 76, .75); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-R * .38, -R * .5, R * .22, R * .1, -.7, 0, TAU); g.fill();
  }
  function halo(g, R, h, claro) {
    if (claro) return;
    const f = g.createRadialGradient(0, 0, R * .8, 0, 0, R * 1.7); f.addColorStop(0, tono(h, 85, 50, .3)); f.addColorStop(1, tono(h, 85, 50, 0));
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, R * 1.7, 0, TAU); g.fill();
  }
  const sprite = (w, h, fn) => { const c = lienzo(w, h), g = c.getContext('2d'); g.translate(w / 2, h / 2); fn(g); return [c, borrosa(c, 8), borrosa(c, 16)]; };
  const redonda = (h, claro) => sprite(400, 400, (g) => { halo(g, 112, h, claro); cuerpo(g, 112, h); });
  const colonia = (h) => sprite(460, 460, (g) => {
    g.lineCap = 'round'; g.strokeStyle = tono(h - 12, 70, 72, .8); g.lineWidth = 4;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(x * 105, y * 88); g.quadraticCurveTo(x * 150, y * 120, x * 185, y * 190); g.stroke(); }
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(-108 + i * 72, i % 2 ? 9 : -9);
      cuerpo(g, 98, h + rnd(-5, 5), () => { g.beginPath(); g.ellipse(0, 0, 37, 98, 0, 0, TAU); }); g.restore();
    }
  });
  // el polo de los flagelos queda hacia +x
  const huevo = (h, claro) => sprite(400, 400, (g) => {
    halo(g, 105, h, claro); cuerpo(g, 110, h, () => { g.beginPath(); g.ellipse(0, 0, 112, 88, 0, 0, TAU); });
    const v = g.createRadialGradient(62, 0, 0, 62, 0, 44); v.addColorStop(0, tono(h - 25, 70, 80, .75)); v.addColorStop(1, tono(h - 20, 70, 60, 0));
    g.fillStyle = v; g.beginPath(); g.arc(62, 0, 44, 0, TAU); g.fill();
    g.fillStyle = 'hsla(18,95%,56%,.95)'; g.beginPath(); g.ellipse(34, -56, 13, 8, .4, 0, TAU); g.fill();
  });
  const naveta = (h) => sprite(560, 200, (g) => {
    const el = () => { g.beginPath(); g.moveTo(-250, 0); g.bezierCurveTo(-150, -88, 150, -88, 250, 0); g.bezierCurveTo(150, 88, -150, 88, -250, 0); };
    el(); const f = g.createLinearGradient(0, -70, 0, 70); f.addColorStop(0, tono(h + 8, 70, 62, .85)); f.addColorStop(.5, tono(h, 75, 42, .8)); f.addColorStop(1, tono(h - 6, 75, 30, .9)); g.fillStyle = f; g.fill();
    g.save(); el(); g.clip(); g.lineWidth = 2; g.strokeStyle = tono(h + 12, 85, 80, .38);
    for (let x = -245; x <= 245; x += 9) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, s * 9); g.lineTo(x + x / 250 * 7, s * 90); g.stroke(); }
    for (const s of [-1, 1]) { g.fillStyle = tono(h - 4, 88, 34, .55); g.beginPath(); g.ellipse(0, s * 38, 150, 17, 0, 0, TAU); g.fill(); }
    g.restore(); g.strokeStyle = tono(h + 14, 90, 82, .9); g.lineWidth = 3; g.beginPath(); g.moveTo(-235, 0); g.lineTo(-16, 0); g.moveTo(16, 0); g.lineTo(235, 0); g.stroke();
    g.fillStyle = tono(h + 14, 90, 82, .7); g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); el(); g.lineWidth = 5; g.stroke();
  });
  const centrica = (h) => sprite(400, 400, (g) => {
    const f = g.createRadialGradient(0, 0, 10, 0, 0, 170); f.addColorStop(0, tono(h + 8, 80, 60, .75)); f.addColorStop(.7, tono(h, 70, 36, .75)); f.addColorStop(1, tono(h + 6, 75, 55, .9));
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, 170, 0, TAU); g.fill();
    for (let r = 22; r < 165; r += 13) { const n = Math.round(r * .5); for (let i = 0; i < n; i++) { const a = i / n * TAU; g.fillStyle = tono(h + 14, 90, 82, .5); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 3.4, 0, TAU); g.fill(); } }
    g.strokeStyle = tono(h + 14, 90, 80, .9); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 170, 0, TAU); g.stroke();
  });

  // profundidad: 0 lejos (chica y borrosa) · 1 en foco · 2 muy cerca (grande y borrosa)
  const planos = (n) => Array.from({ length: n }, (_, i) => i < n * .5 ? 0 : i < n * .9 ? 1 : 2);
  const ESC = [.45, 1, 2.3], ALFA = [.5, 1, .5], NIT = [1, 0, 2];
  const pinta = (g, sp, z, x, y, tam, rot, a = 1, sx = 1) => {
    const b = sp[0], e = tam / b.width; g.save(); g.globalAlpha *= ALFA[z] * a; g.translate(x, y); g.rotate(rot); g.scale(sx, 1);
    g.drawImage(sp[NIT[z]], -b.width * e / 2, -b.height * e / 2, b.width * e, b.height * e); g.restore();
  };
  // sale por un lado, entra por el otro
  const vuelta = (o, W, H, m) => { if (o.x < -m) o.x = W + m; if (o.x > W + m) o.x = -m; if (o.y < -m) o.y = H + m; if (o.y > H + m) o.y = -m; };
  const uno = (l) => l[Math.random() * l.length | 0];

  const ESCENAS = {
    clorela(S) {
      const sp = [92, 104, 82].map((h) => redonda(h, S.claro));
      const nueva = (z, x, y, k = rnd(.55, 1)) => ({ z, x, y, k, vx: rnd(-6, 6), vy: rnd(-6, 6), rot: rnd(0, TAU), w: rnd(-.12, .12), s: uno(sp), a: 1, viva: true, div: 0 });
      let C = planos(S.num(26)).map((z) => nueva(z, rnd(0, S.W), rnd(0, S.H))), espera = 1.5;
      return (g, dt, t) => {
        if ((espera -= dt) < 0) { // una célula en foco se divide en cuatro y otras tres se desvanecen
          const m = uno(C.filter((c) => c.z === 1 && c.k > .85 && c.viva && !c.div && c.x > 0 && c.x < S.W && c.y > 0 && c.y < S.H)); if (m) m.div = .001; espera = 2.6;
        }
        const nac = [];
        for (const c of C) {
          c.x += (c.vx + Math.sin(t * .4 + c.rot) * 5) * dt * ESC[c.z]; c.y += (c.vy + Math.cos(t * .33 + c.rot) * 5) * dt * ESC[c.z]; c.rot += c.w * dt; S.empuja(c, dt);
          c.k = Math.min(1, c.k + dt * .045); if (!c.viva) c.a = Math.max(0, c.a - dt * .6);
          const R = S.u * .15 * ESC[c.z] * c.k, L = R * 1.8; vuelta(c, S.W, S.H, R * 1.2);
          if (!c.div) { pinta(g, c.s, c.z, c.x, c.y, L, c.rot, c.a); continue; }
          c.div += dt / 2.4; const p = Math.min(1, c.div), q = p * p * (3 - 2 * p), hijas = [0, 1, 2, 3].map((i) => c.rot + i * TAU / 4 + .4);
          pinta(g, c.s, 1, c.x, c.y, L * (1 + q * .12), c.rot, 1 - q);
          for (const a of hijas) pinta(g, c.s, 1, c.x + Math.cos(a) * R * .52 * q, c.y + Math.sin(a) * R * .52 * q, L * .55, a, q);
          if (p >= 1) { for (const a of hijas) nac.push(Object.assign(nueva(1, c.x + Math.cos(a) * R * .52, c.y + Math.sin(a) * R * .52, c.k * .55), { s: c.s, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, rot: a })); c.a = 0; c.viva = false; }
        }
        if (nac.length) { C.filter((c) => c.z === 1 && c.viva && !c.div).slice(0, 3).forEach((c) => { c.viva = false; }); C.push(...nac); }
        C = C.filter((c) => c.a > 0);
      };
    },
    scenedesmus(S) {
      const sp = [96, 84, 108].map(colonia);
      const C = planos(S.num(20)).map((z) => ({ z, x: rnd(0, S.W), y: rnd(0, S.H), vx: rnd(-9, 9), vy: rnd(-7, 7), rot: rnd(0, TAU), w: rnd(-.25, .25), q: rnd(0, TAU), wq: rnd(.25, .6), s: uno(sp), k: rnd(.75, 1.1) }));
      return (g, dt) => {
        for (const c of C) {
          c.x += c.vx * dt * ESC[c.z]; c.y += c.vy * dt * ESC[c.z]; c.rot += c.w * dt; c.q += c.wq * dt; S.empuja(c, dt);
          const L = S.u * .32 * ESC[c.z] * c.k, sx = Math.cos(c.q), v = Math.abs(sx); vuelta(c, S.W, S.H, L * .6);
          pinta(g, c.s, c.z, c.x, c.y, L, c.rot, .55 + .45 * v, (sx < 0 ? -1 : 1) * (.28 + .72 * v));
        }
      };
    },
    espirulina(S) {
      const C = planos(S.num(13)).map((z) => ({ z, x: rnd(0, S.W), y: rnd(0, S.H), rot: rnd(-.7, .7) + (Math.random() < .5 ? Math.PI : 0), f: rnd(0, TAU), v: rnd(10, 24), n: rnd(4.5, 8), h: rnd(118, 158), c: rnd(-.5, .5) }));
      return (g, dt, t) => {
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const c of C) {
          const e = ESC[c.z], paso = S.u * .085 * e, A = S.u * .042 * e, L = paso * c.n, gr = S.u * .019 * e, P = [];
          c.x += Math.cos(c.rot) * c.v * dt * e; c.y += Math.sin(c.rot) * c.v * dt * e; c.f += dt * 1.5; c.rot += Math.sin(t * .2 + c.h) * .03 * dt; S.empuja(c, dt); vuelta(c, S.W, S.H, L * .6);
          for (let i = 0; i <= c.n * 22; i++) { const u = i / 22, a = u * TAU - c.f, x = u * paso - L / 2, fin = Math.min(1, Math.min(u, c.n - u) * 1.6 + .25); P.push([x, Math.sin(a) * A * fin + Math.sin(x / L * 2.4 + t * .5 + c.h) * c.c * A * 2.2, Math.cos(a)]); }
          g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha *= [.55, 1, .35][c.z];
          // cada vuelta pasa por detrás (oscura) y por delante (clara)
          const tira = (delante, w, col, dash) => {
            g.beginPath(); let on = false;
            for (const p of P) { if (delante ? p[2] > -.12 : p[2] < .12) { on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } else on = false; }
            g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash || []); g.stroke();
          };
          if (c.z !== 1) for (const [w, a] of [[2.6, .16], [1.8, .25], [1, .5]]) { tira(false, gr * w, tono(c.h, 60, 34, a)); tira(true, gr * w, tono(c.h, 62, 46, a)); }
          else {
            tira(false, gr * .92, tono(c.h, 62, 24)); tira(true, gr * 1.12, tono(c.h, 60, 26)); tira(true, gr * .9, tono(c.h - 6, 58, 42));
            g.lineCap = 'butt'; tira(true, gr * .9, tono(c.h, 70, 20, .45), [gr * .1, gr * .42]); g.lineCap = 'round'; g.translate(0, -gr * .2); tira(true, gr * .24, tono(c.h - 22, 80, 78, .6));
          }
          g.setLineDash([]); g.restore();
        }
      };
    },
    clamidomonas(S) {
      const sp = [98, 88, 110].map((h) => huevo(h, S.claro));
      const C = planos(S.num(24)).map((z) => ({ z, x: rnd(0, S.W), y: rnd(0, S.H), rot: rnd(0, TAU), f: rnd(0, TAU), wf: rnd(5, 7.5), gi: rnd(-.35, .35), s: uno(sp), k: rnd(.8, 1.1) }));
      return (g, dt, t) => {
        g.lineCap = 'round';
        for (const c of C) {
          c.f += c.wf * dt; const golpe = Math.sin(c.f), vel = 26 + 44 * Math.max(0, golpe);
          c.rot += (c.gi + Math.sin(t * .7 + c.wf * 9) * .5) * dt; if (Math.random() < dt * .12) c.gi = rnd(-.9, .9);
          c.x += Math.cos(c.rot) * vel * dt * ESC[c.z]; c.y += Math.sin(c.rot) * vel * dt * ESC[c.z]; S.empuja(c, dt);
          const L = S.u * .2 * ESC[c.z] * c.k, R = L * .28; vuelta(c, S.W, S.H, L);
          if (c.z < 2) {
            g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha *= c.z ? .95 : .35; g.strokeStyle = S.claro ? tono(100, 45, 38) : tono(84, 75, 78); g.lineWidth = Math.max(.8, R * .07);
            const ab = .55 + .95 * (golpe * .5 + .5); // brazada: de extendidos al frente a recogidos atrás
            for (const s of [-1, 1]) {
              let a = s * ab * .35, x = R * .95, y = s * R * .14; g.beginPath(); g.moveTo(x, y);
              for (let i = 0; i < 14; i++) { a += s * (ab * .19 + Math.sin(c.f - i * .45) * .07); x += Math.cos(a) * R * .19; y += Math.sin(a) * R * .19; g.lineTo(x, y); }
              g.stroke();
            }
            g.restore();
          }
          pinta(g, c.s, c.z, c.x, c.y, L, c.rot);
        }
      };
    },
    volvox(S) {
      const N = 420, B = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
      const pto = lienzo(32), pg = pto.getContext('2d'), f = pg.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, tono(78, 90, 78)); f.addColorStop(.4, tono(92, 78, 50)); f.addColorStop(1, tono(100, 80, 30, 0)); pg.fillStyle = f; pg.fillRect(0, 0, 32, 32);
      const hija = redonda(96, false)[0], n = S.num(9);
      const C = Array.from({ length: n }, (_, i) => ({ z: i < n * .55 ? 0 : 1, x: S.W * (.15 + .85 * ((i * .618 + .3) % 1)), y: S.H * ((i * .37 + .2) % 1), vx: rnd(-7, 7), vy: rnd(-6, 6), q: rnd(0, TAU), w: rnd(.18, .4), inc: rnd(-.6, .6), k: rnd(.75, 1.2), H: Array.from({ length: 5 }, () => [rnd(-.5, .5), rnd(-.5, .5), rnd(-.5, .5), rnd(.13, .22)]) }));
      return (g, dt) => {
        for (const c of C) {
          c.x += c.vx * dt; c.y += c.vy * dt; c.q += c.w * dt; S.empuja(c, dt); const R = S.u * .3 * (c.z ? 1 : .42) * c.k; vuelta(c, S.W, S.H, R * 1.1);
          const cq = Math.cos(c.q), sq = Math.sin(c.q), ci = Math.cos(c.inc), si = Math.sin(c.inc);
          const gira = ([x, y, z]) => { const X = x * cq + z * sq, Z = z * cq - x * sq; return [X * ci - y * si, X * si + y * ci, Z]; };
          g.save(); g.translate(c.x, c.y); const a0 = g.globalAlpha * (c.z ? 1 : .6); g.globalAlpha = a0;
          const e = g.createRadialGradient(-R * .2, -R * .25, R * .1, 0, 0, R * 1.04); e.addColorStop(0, tono(95, 60, 40, .1)); e.addColorStop(.8, tono(100, 65, 32, .24)); e.addColorStop(.97, tono(88, 75, 60, .42)); e.addColorStop(1, tono(88, 75, 60, 0));
          g.fillStyle = e; g.beginPath(); g.arc(0, 0, R * 1.04, 0, TAU); g.fill();
          const pts = []; for (let i = 0; i < N; i += c.z ? 1 : 3) pts.push(gira(B[i]));
          const capa = (del) => { for (const p of pts) if (p[2] > 0 === del) { const s = R * (.05 + .028 * p[2]) * (c.z ? 1 : 1.5); g.globalAlpha = a0 * (del ? .6 + .4 * p[2] : .3); g.drawImage(pto, p[0] * R - s, p[1] * R - s, s * 2, s * 2); } };
          capa(false);
          for (const h of c.H) { const p = gira(h), s = h[3] * R * 3.5; g.globalAlpha = a0 * (.75 + .25 * p[2]); g.drawImage(hija, p[0] * R - s / 2, p[1] * R - s / 2, s, s); }
          capa(true); g.restore();
        }
      };
    },
    diatomeas(S) {
      const nv = [44, 58, 74].map(naveta), ce = [46, 64].map(centrica);
      const C = planos(S.num(26)).map((z, i) => ({ z, r: i % 4 === 0, x: rnd(0, S.W), y: rnd(0, S.H), rot: rnd(0, TAU), v: rnd(14, 34) * (Math.random() < .5 ? -1 : 1), w: rnd(-.07, .07), s: i % 4 === 0 ? uno(ce) : uno(nv), k: rnd(.7, 1.15), q: rnd(0, 9) }));
      return (g, dt, t) => {
        for (const c of C) {
          const v = c.r ? c.v * .25 : c.v * Math.max(-1, Math.min(1, Math.sin(t * .35 + c.q) * 3)); // avanzan, se detienen y regresan
          c.rot += c.w * dt; c.x += Math.cos(c.rot) * v * dt * ESC[c.z]; c.y += Math.sin(c.rot) * v * dt * ESC[c.z]; S.empuja(c, dt);
          const L = S.u * (c.r ? .2 : .36) * ESC[c.z] * c.k; vuelta(c, S.W, S.H, L * .6); pinta(g, c.s, c.z, c.x, c.y, L, c.rot, .92);
        }
      };
    },
    burbujas(S) {
      const sp = [92, 104].map((h) => redonda(h, S.claro)), nace = (y) => ({ x: rnd(0, S.W), y, r: S.u * rnd(.008, .034) * (Math.random() < .12 ? 1.8 : 1), f: rnd(0, TAU), v: rnd(.8, 1.2) });
      const B = Array.from({ length: S.num(46) }, () => nace(rnd(0, S.H)));
      const C = planos(S.num(80)).map((z) => ({ z, x: rnd(0, S.W), y: rnd(0, S.H), vx: 0, vy: 0, f: rnd(0, TAU), s: uno(sp), k: rnd(.5, 1) }));
      return (g, dt, t) => {
        for (const c of C) {
          c.vx += (Math.sin(t * .5 + c.f + c.y * .006) * 14 - c.vx) * dt; c.vy += (9 * Math.sin(c.f * 3 + t * .2) + 6 - c.vy) * dt;
          if (c.z === 1) for (const b of B) { const dx = c.x - b.x, dy = c.y - b.y, d2 = dx * dx + dy * dy, R = b.r * 5; if (d2 < R * R) { const k = 1 - Math.sqrt(d2) / R; c.vy -= 260 * k * dt; c.vx += Math.sign(dx) * 90 * k * dt; } }
          c.x += c.vx * dt; c.y += c.vy * dt; S.empuja(c, dt); const R = S.u * .042 * ESC[c.z] * c.k; vuelta(c, S.W, S.H, R * 2); pinta(g, c.s, c.z, c.x, c.y, R * 3.6, c.f + t * .1);
        }
        for (const b of B) {
          b.y -= (34 + b.r * 3.2) * b.v * dt; b.x += Math.sin(t * 2.4 + b.f) * 16 * dt; if (b.y < -b.r * 2) Object.assign(b, nace(S.H + b.r * 2));
          const ex = 1 + Math.sin(t * 5 + b.f) * .05; g.beginPath(); g.ellipse(b.x, b.y, b.r * ex, b.r / ex, 0, 0, TAU);
          g.fillStyle = S.claro ? 'rgba(255,255,255,.4)' : 'rgba(200,255,170,.07)'; g.fill(); g.lineWidth = Math.max(1, b.r * .09); g.strokeStyle = S.claro ? 'rgba(70,110,60,.5)' : 'rgba(225,255,205,.75)'; g.stroke();
          g.beginPath(); g.arc(b.x, b.y, b.r * .68, 3.5, 4.5); g.lineWidth = Math.max(1, b.r * .16); g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
        }
      };
    },
  };

  // ---------- motor ----------
  const todos = [];
  document.querySelectorAll('canvas.celulas').forEach((cv) => {
    const g = cv.getContext('2d'), S = { claro: 'claro' in cv.dataset };
    let cuadro, vis = false, id = 0, ant = 0, t = rnd(0, 50), raton = null;
    S.num = (n) => Math.max(4, Math.round(n * Math.min(1.25, Math.max(.5, S.W * S.H / 1.1e6))));
    // el cursor aparta las células con suavidad
    S.empuja = (o, dt) => { if (!raton) return; const dx = o.x - raton[0], dy = o.y - raton[1], d = Math.hypot(dx, dy) || 1, R = S.u * .32; if (d < R) { const k = (1 - d / R) * 130 * dt; o.x += dx / d * k; o.y += dy / d * k; } };
    const pinto = (dt) => { t += dt; g.clearRect(0, 0, S.W, S.H); g.globalAlpha = 1; cuadro(g, dt, t); };
    const mide = () => {
      const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H || (cuadro && W === S.W && Math.abs(H - S.H) < 90)) return;
      const d = Math.min(devicePixelRatio || 1, 1.5); S.W = W; S.H = H; S.u = Math.min(560, Math.max(300, Math.sqrt(W * H) * .5)); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      cuadro = (ESCENAS[cv.dataset.escena] || ESCENAS.clorela)(S); pinto(0);
    };
    const ciclo = (ms) => { id = 0; if (!vis || pausa || quieto || document.hidden) return; const dt = Math.min(.05, Math.max(0, ms - ant) / 1000); ant = ms; pinto(dt); id = requestAnimationFrame(ciclo); };
    const sigue = () => { if (vis && cuadro && !id) { ant = performance.now(); id = requestAnimationFrame(ciclo); } };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { mide(); sigue(); } }, { rootMargin: '80px' }).observe(cv);
    new ResizeObserver(() => { if (vis) mide(); }).observe(cv);
    if (matchMedia('(hover: hover)').matches) {
      const p = cv.parentElement;
      p.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); raton = [e.clientX - r.left, e.clientY - r.top]; });
      p.addEventListener('pointerleave', () => { raton = null; });
    }
    todos.push(sigue);
  });
  document.addEventListener('visibilitychange', () => todos.forEach((f) => f()));
  // un solo botón de pausa para todas las animaciones de fondo de la página
  const portada = document.querySelector('.page-hero,.cine .pantalla,.cab-prod,.cab-ficha');
  if (todos.length && !quieto && portada) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pausa-celulas';
    const pon = () => { b.textContent = pausa ? 'Animar fondo' : 'Pausar fondo'; };
    b.addEventListener('click', () => { pausa = !pausa; try { localStorage.setItem('celulas-pausa', pausa ? '1' : '0'); } catch {} pon(); todos.forEach((f) => f()); dispatchEvent(new Event('celulas-pausa')); });
    pon(); portada.append(b);
  }
})();
