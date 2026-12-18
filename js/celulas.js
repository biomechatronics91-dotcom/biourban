// Campo vivo de células de microalgas: canvas 2D, verde sobre oscuro, lento, reacciona suave al cursor.
// Se usa en <canvas class="celulas" data-n="90"> dentro de una sección. Sólo dibuja cuando la sección está en pantalla.
// Respeta prefers-reduced-motion (dibuja un cuadro fijo) y limita el devicePixelRatio para ir a 60 fps en laptops medias y celulares.
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('canvas.celulas').forEach(function (cv) {
    var ctx = cv.getContext('2d', { alpha: true }), dpr = Math.min(devicePixelRatio || 1, 1.5);
    var N = +cv.dataset.n || 80, cel = [], W = 0, H = 0, mx = -1e4, my = -1e4, on = false, t0 = performance.now();
    var color = cv.dataset.color || '155,225,93';
    function size() {
      var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!cel.length) for (var i = 0; i < N; i++) cel.push(nueva(true));
    }
    function nueva(any) {
      var r = 2 + Math.random() * Math.random() * 14;   // muchas chicas, pocas grandes
      return { x: Math.random() * W, y: any ? Math.random() * H : H + r * 2, r: r, vx: (Math.random() - .5) * .12, vy: -.04 - Math.random() * .1, f: Math.random() * Math.PI * 2, a: .25 + Math.random() * .5, d: Math.random() < .12 };
    }
    function paso(t) {
      ctx.clearRect(0, 0, W, H);
      var dt = Math.min(32, t - t0); t0 = t;
      for (var i = 0; i < cel.length; i++) {
        var c = cel[i];
        // deriva lenta + ligero vaivén
        c.x += (c.vx + Math.sin(t * .0004 + c.f) * .05) * dt * .06;
        c.y += c.vy * dt * .06;
        // el cursor empuja suavemente a las células cercanas
        var dx = c.x - mx, dy = c.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 22500) { var k = (1 - d2 / 22500) * .9; c.x += dx / Math.sqrt(d2 + 1) * k; c.y += dy / Math.sqrt(d2 + 1) * k; }
        if (c.y < -c.r * 3 || c.x < -40 || c.x > W + 40) cel[i] = c = nueva(false);
        // célula: halo, cuerpo translúcido, cloroplasto; algunas en división (dos lóbulos)
        var g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 2.2);
        g.addColorStop(0, 'rgba(' + color + ',' + (c.a * .55) + ')'); g.addColorStop(.45, 'rgba(' + color + ',' + (c.a * .18) + ')'); g.addColorStop(1, 'rgba(' + color + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 2.2, 0, 7); ctx.fill();
        ctx.beginPath();
        if (c.d) { ctx.ellipse(c.x - c.r * .45, c.y, c.r * .6, c.r * .5, c.f, 0, 7); ctx.ellipse(c.x + c.r * .45, c.y, c.r * .6, c.r * .5, c.f, 0, 7); }
        else ctx.arc(c.x, c.y, c.r * .62, 0, 7);
        ctx.fillStyle = 'rgba(' + color + ',' + (c.a * .7) + ')'; ctx.fill();
        if (c.r > 6) { ctx.beginPath(); ctx.arc(c.x + c.r * .18, c.y - c.r * .15, c.r * .22, 0, 7); ctx.fillStyle = 'rgba(230,255,200,' + (c.a * .55) + ')'; ctx.fill(); }
      }
      if (on && !reduce) requestAnimationFrame(paso);
    }
    size(); addEventListener('resize', size);
    var sec = cv.closest('section') || cv.parentElement;
    sec.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    sec.addEventListener('pointerleave', function () { mx = my = -1e4; });
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !on) { on = true; t0 = performance.now(); requestAnimationFrame(paso); }
      if (!v) on = false;
    }, { threshold: 0.02 }).observe(cv);
    if (reduce) paso(performance.now());
  });
})();
