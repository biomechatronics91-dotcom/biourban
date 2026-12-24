// Plataforma BioUrban (demo). Datos de ciudad: de ejemplo o en vivo (CAMS vía Open-Meteo), según el interruptor EN_VIVO. Unidades y variación local: simulación.
(function () {
  'use strict';
  // ======================= INTERRUPTOR DE DATOS =======================
  // false: la plataforma muestra DATOS DE EJEMPLO generados en el navegador y no consulta ninguna fuente externa.
  // true:  consulta en vivo el modelo CAMS de Copernicus a través de Open-Meteo.
  // Está en false desde el 24/12/2026 porque el plan gratuito de Open-Meteo solo permite uso no comercial.
  // Para volver a datos en vivo basta poner true y publicar: los textos de plataforma.html marcados con data-modo
  // cambian solos. Si la fuente pasa a ser otra o de paga, su dirección va en la función cargar().
  // Al cambiarlo, actualizar también lo que el agente de IA sabe de la plataforma (agente/src/conocimiento.js).
  var EN_VIVO = false;
  // =====================================================================
  var CENTRO = [19.42, -99.13];
  // Índice AIRE Y SALUD según la NOM-172-SEMARNAT-2023 (DOF 25/01/2024), con los intervalos que aplican desde enero de 2026.
  // esc: límite superior de Buena, Aceptable, Mala y Muy mala, en la unidad del índice (ui).
  // base: concentración base que pide la norma. 'pond12' = promedio móvil ponderado de 12 h por el factor de ajuste fa;
  // 'movil8' = promedio móvil de 8 h; 'hora' = promedio de 1 h. M: masa molar, para pasar los gases de µg/m³ a ppm.
  var VARS = [
    { k: 'pm2_5', n: 'PM2.5', u: 'µg/m³', ui: 'µg/m³', esc: [15, 25, 79, 130], base: 'pond12', fa: 0.694, dec: 0 },
    { k: 'pm10', n: 'PM10', u: 'µg/m³', ui: 'µg/m³', esc: [45, 50, 132, 213], base: 'pond12', fa: 0.714, dec: 0 },
    { k: 'nitrogen_dioxide', n: 'NO₂', u: 'µg/m³', ui: 'ppm', esc: [0.053, 0.106, 0.16, 0.213], base: 'hora', M: 46.0055, dec: 3 },
    { k: 'ozone', n: 'O₃', u: 'µg/m³', ui: 'ppm', esc: [0.058, 0.09, 0.135, 0.175], base: 'hora', M: 47.9982, dec: 3 },
    { k: 'carbon_monoxide', n: 'CO', u: 'µg/m³', ui: 'ppm', esc: [5, 9, 12, 16], base: 'movil8', M: 28.0101, dec: 2 }
  ];
  var BASE_T = { pond12: 'promedio ponderado de 12 h', movil8: 'promedio móvil de 8 h', hora: 'promedio de 1 h' };
  // Open-Meteo entrega los gases de CAMS como razón de mezcla en masa por una densidad de aire fija (1.223803 kg/m³).
  // Con esa misma densidad y la masa molar del aire seco (28.9647 g/mol) se recupera la razón de mezcla en ppm.
  var A_PPM = 28.9647 / 1.223803 / 1000;
  var COL = ['#6bbf59', '#f2d43d', '#f08a24', '#e0362c', '#8e3a8f'];
  var CAT = ['Buena', 'Aceptable', 'Mala', 'Muy mala', 'Extremadamente mala'];
  var REC = [
    'Disfruta las actividades al aire libre.',
    'Las personas muy sensibles pueden reducir la actividad intensa al aire libre.',
    'Reduce la actividad física intensa al aire libre. Personas sensibles: evítala.',
    'Evita la actividad al aire libre. Personas sensibles: permanece en interiores.',
    'Permanece en interiores. Sigue las indicaciones de las autoridades.'
  ];
  var $ = function (id) { return document.getElementById(id); };
  var estado = { v: 0, h: 24, sel: null, datos: null, real: true };

  // ---------- campo local simulado (variación entre colonias) ----------
  var F = [[19.526, -99.075, 1.7], [19.49, -99.15, 1.45], [19.495, -99.12, 1.4], [19.43, -99.17, 1.0], [19.36, -99.14, 0.95],
    [19.415, -99.072, 1.3], [19.433, -99.133, 1.15], [19.46, -99.215, 1.2], [19.345, -99.064, 1.05], [19.33, -99.187, 0.6],
    [19.56, -99.02, 1.5], [19.28, -99.17, 0.45], [19.3, -99.25, 0.4], [19.4, -99.27, 0.55], [19.25, -99.05, 0.55], [19.56, -99.2, 0.85], [19.39, -99.0, 1.0]];
  function factor(la, lo) { var n = 0, d = 0; F.forEach(function (f) { var w = 1 / Math.pow((f[0] - la) * (f[0] - la) + (f[1] - lo) * (f[1] - lo) + 1e-5, 1.3); n += w * f[2]; d += w; }); return n / d; }
  var semilla = 11; function R() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
  function cat(v, x) { var e = VARS[v].esc; for (var i = 0; i < 4; i++) if (x <= e[i]) return i; return 4; }
  function redondea(x, dec) { var p = Math.pow(10, dec); return Math.round(x * p + 1e-9) / p; }
  // concentración base del índice para n horas a partir del índice a de la serie horaria s (s incluye las horas previas)
  function bases(V, s, a, n) {
    var out = [], i, j, x;
    for (j = a; j < a + n; j++) {
      if (V.base === 'pond12') {
        var c = []; for (i = 0; i < 12 && j - i >= 0; i++) c.push(s[j - i]);
        var mx = Math.max.apply(null, c), mn = Math.min.apply(null, c);
        var W = Math.max(0.5, redondea(mx > 0 ? 1 - (mx - mn) / mx : 1, 2)), num = 0, den = 0;
        for (i = 0; i < c.length; i++) { var p = Math.pow(W, i); num += c[i] * p; den += p; }
        x = num / den * V.fa;
      } else if (V.base === 'movil8') {
        var t = 0, m = 0; for (i = 0; i < 8 && j - i >= 0; i++) { t += s[j - i]; m++; }
        x = t / m * A_PPM / V.M;
      } else x = s[j] * A_PPM / V.M;
      out.push(redondea(x, V.dec));
    }
    return out;
  }
  // de las series completas (con horas previas) a la ventana de 48 h que se muestra, con su concentración base
  function armar(time, full, a, ahora) {
    var n = Math.min(48, time.length - a), d = {}, b = {};
    VARS.forEach(function (V) { d[V.k] = full[V.k].slice(a, a + n); b[V.k] = bases(V, full[V.k], a, n); });
    return { time: time.slice(a, a + n), d: d, b: b, ahora: Math.min(ahora, n - 1) };
  }
  function fmt(x) { return x >= 1000 ? Math.round(x).toLocaleString('es-MX') : (x < 10 ? x.toFixed(1) : Math.round(x)); }

  // ---------- unidades simuladas ----------
  var SITIOS = [['Indios Verdes', 19.496, -99.119], ['Pantitlán', 19.415, -99.072], ['Centro Histórico', 19.433, -99.135], ['Vallejo', 19.487, -99.147],
    ['Xalostoc', 19.526, -99.078], ['Cuatro Caminos', 19.459, -99.215], ['Reforma', 19.427, -99.167], ['Tasqueña', 19.344, -99.141],
    ['Constitución de 1917', 19.346, -99.064], ['Observatorio', 19.398, -99.2], ['Buenavista', 19.446, -99.152], ['Taxqueña Sur', 19.33, -99.13],
    ['Zaragoza', 19.412, -99.08], ['El Rosario', 19.504, -99.2], ['Universidad', 19.324, -99.174], ['Martín Carrera', 19.485, -99.104]];
  var U = [];
  SITIOS.forEach(function (s, i) { U.push({ id: 'T-' + String(i + 1).padStart(2, '0'), tipo: 'torre', nom: 'Torre BioUrban · ' + s[0], la: s[1], lo: s[2], ef: 0.3 + R() * 0.15, cultivo: R() > 0.12 ? 'saludable' : 'en ajuste' }); });
  for (var i = 0; i < 56; i++) U.push({ id: 'L-' + String(i + 1).padStart(2, '0'), tipo: 'lamp', nom: 'BioLamp ' + String(i + 1).padStart(2, '0'), la: 19.29 + R() * 0.27, lo: -99.25 + R() * 0.23 });
  for (i = 0; i < 24; i++) U.push({ id: 'E-' + String(i + 1).padStart(2, '0'), tipo: 'est', nom: 'BioEstación ' + String(i + 1).padStart(2, '0'), la: 19.3 + R() * 0.25, lo: -99.23 + R() * 0.2 });
  U.forEach(function (u) { u.f = factor(u.la, u.lo) * (0.92 + R() * 0.16); u.senal = R() > 0.04; });

  // ---------- mapa ----------
  var mapa = L.map('mapa', { preferCanvas: true, zoomControl: true, attributionControl: true }).setView(CENTRO, 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, className: 'pd-base', attribution: '© colaboradores de OpenStreetMap' }).addTo(mapa);
  var capaCalor = L.layerGroup().addTo(mapa), celdas = [];
  var paso = 0.014;
  for (var la = 19.12; la < 19.72; la += paso) for (var lo = -99.42; lo < -98.84; lo += paso) {
    var r = L.rectangle([[la, lo], [la + paso, lo + paso]], { stroke: false, fillOpacity: 0.3 * Math.min(1, Math.max(0, 1.6 - Math.hypot((la - 19.42) / 0.3, (lo + 99.13) / 0.3))), interactive: false });
    r._f = factor(la + paso / 2, lo + paso / 2); celdas.push(r); capaCalor.addLayer(r);
  }
  var grupos = { torre: L.layerGroup().addTo(mapa), lamp: L.layerGroup().addTo(mapa), est: L.layerGroup().addTo(mapa) };
  U.forEach(function (u) {
    var m = u.tipo === 'torre'
      ? L.marker([u.la, u.lo], { icon: L.divIcon({ className: 'pd-mk-torre', html: '<i></i>', iconSize: [18, 18] }), title: u.nom })
      : L.circleMarker([u.la, u.lo], { radius: u.tipo === 'lamp' ? 4 : 5.5, weight: 1.5, color: '#fff', fillColor: u.tipo === 'lamp' ? '#111' : '#2c5aa0', fillOpacity: 1 });
    m.on('click', function () { estado.sel = u; pintar(); });
    u.m = m; grupos[u.tipo].addLayer(m);
  });
  [['c-calor', capaCalor], ['c-torre', grupos.torre], ['c-lamp', grupos.lamp], ['c-est', grupos.est]].forEach(function (p) {
    $(p[0]).addEventListener('change', function (e) { if (e.target.checked) mapa.addLayer(p[1]); else mapa.removeLayer(p[1]); });
  });

  // ---------- selector de contaminante ----------
  VARS.forEach(function (v, i) {
    var b = document.createElement('button'); b.textContent = v.n; b.setAttribute('aria-pressed', i === 0);
    b.onclick = function () { estado.v = i; [].forEach.call($('seg').children, function (c, j) { c.setAttribute('aria-pressed', j === i); }); pintar(); };
    $('seg').appendChild(b);
  });

  // ---------- datos ----------
  function ejemplo() {
    var t = [], d = {}, ahora = new Date(); ahora.setMinutes(0, 0, 0);
    VARS.forEach(function (v) { d[v.k] = []; });
    for (var h = -36; h < 24; h++) {
      var f = new Date(ahora.getTime() + h * 3600e3), x = f.getHours();
      t.push(f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0') + 'T' + String(f.getHours()).padStart(2, '0') + ':00');
      // Patrón de un día típico (tráfico de la mañana y de la noche, ozono por la tarde) con una variación suave
      // entre horas y entre días. Depende solo de la fecha y la hora, así que no salta al recargar la página.
      var H = Math.floor(f.getTime() / 3600e3), dia = Math.floor((H - 6) / 24);
      var vd = 1 + 0.22 * Math.sin(dia * 1.7 + 0.6), vh = 1 + 0.07 * Math.sin(H * 0.9) + 0.05 * Math.sin(H * 0.37 + 1);
      var p = (16 + 22 * Math.exp(-Math.pow((x - 8) / 2.5, 2)) + 11 * Math.exp(-Math.pow((x - 20) / 3, 2))) * vd * vh;
      var sol = 1 + 0.25 * Math.sin(dia * 2.3 + 2);
      d.pm2_5.push(Math.round(p * 10) / 10); d.pm10.push(Math.round(p * (1.6 + 0.15 * Math.sin(H * 0.5)) * 10) / 10); d.nitrogen_dioxide.push(Math.round((22 + p * 1.25) * 10) / 10);
      d.ozone.push(Math.round((28 + 105 * sol * Math.exp(-Math.pow((x - 15) / 3, 2))) * (1 + 0.05 * Math.sin(H * 0.6 + 2)) * 10) / 10); d.carbon_monoxide.push(Math.round(480 + p * 26));
    }
    return armar(t, d, 12, 24);
  }
  function cargar() {
    var url = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + CENTRO[0] + '&longitude=' + CENTRO[1] +
      '&hourly=' + VARS.map(function (v) { return v.k; }).join(',') + '&timezone=America%2FMexico_City&past_days=2&forecast_days=2';
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      var now = new Date(), loc = new Date(now.toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
      var clave = loc.getFullYear() + '-' + String(loc.getMonth() + 1).padStart(2, '0') + '-' + String(loc.getDate()).padStart(2, '0') + 'T' + String(loc.getHours()).padStart(2, '0') + ':00';
      var k = j.hourly.time.indexOf(clave); if (k < 24) k = 48;
      var full = {};
      VARS.forEach(function (v) { var prev = 0; full[v.k] = j.hourly[v.k].map(function (x) { if (x != null) prev = x; return prev; }); });
      return armar(j.hourly.time, full, k - 24, 24);
    });
  }

  // ---------- pintar ----------
  function valor(v, h, f) { return estado.datos.d[VARS[v].k][h] * f; }
  function base(v, h, f) { return redondea(estado.datos.b[VARS[v].k][h] * f, VARS[v].dec); }
  // índice de la hora: el del contaminante en peor categoría (NOM-172-SEMARNAT-2023, 5.4.2)
  function indice(h) { var m = -1, q = 0; VARS.forEach(function (V, i) { var c = cat(i, estado.datos.b[V.k][h]); if (c > m) { m = c; q = i; } }); return { c: m, v: q }; }
  function hora(t) { var p = t.split('T'), dd = p[0].split('-'); return dd[2] + '/' + dd[1] + ' ' + p[1] + ' h'; }
  function pintar() {
    var D = estado.datos, h = estado.h, v = estado.v, V = VARS[v];
    // índice de la ciudad: categoría del contaminante en peor nivel; el número grande es el PM2.5 de la hora
    var pm = D.d.pm2_5[h], I = indice(h), c = I.c, VI = VARS[I.v];
    $('ind').style.background = COL[c]; $('ind').style.color = c === 1 ? '#111' : '#fff';
    $('ind-t').textContent = (h === D.ahora ? 'Ahora' : h < D.ahora ? 'Registro' : 'Pronóstico') + ' · ' + hora(D.time[h]);
    $('ind-v').textContent = fmt(pm); $('ind-c').textContent = CAT[c]; $('ind-r').textContent = REC[c];
    $('ind-b').textContent = 'Lo define ' + VI.n + ': ' + BASE_T[VI.base] + ', ' + D.b[VI.k][h].toFixed(VI.dec) + ' ' + VI.ui;
    $('esc-t').textContent = 'Límites de ' + V.n + ', ' + BASE_T[V.base]; $('esc-n').textContent = V.esc.map(function (x) { return x.toFixed(V.dec); }).join(' · ') + ' ' + V.ui;
    $('vars').innerHTML = VARS.map(function (x, i) { var y = D.d[x.k][h], cc = cat(i, D.b[x.k][h]); return '<button data-i="' + i + '"' + (i === v ? ' class="on"' : '') + '><small>' + x.n + '</small><b>' + fmt(y) + '</b><i style="background:' + COL[cc] + '"></i></button>'; }).join('');
    [].forEach.call($('vars').children, function (b) { b.onclick = function () { $('seg').children[+b.dataset.i].click(); }; });
    $('hora-t').textContent = hora(D.time[h]) + (h > D.ahora ? ' · pronóstico' : '');
    // capa
    celdas.forEach(function (r) { r.setStyle({ fillColor: COL[cat(v, base(v, h, r._f))] }); });
    // marcadores
    U.forEach(function (u) {
      if (u.tipo === 'torre') u.m.getElement && u.m.getElement() && u.m.getElement().classList.toggle('sel', estado.sel === u);
      else u.m.setStyle({ color: estado.sel === u ? '#1f7a3a' : '#fff', weight: estado.sel === u ? 3 : 1.5, fillOpacity: u.senal ? 1 : 0.35 });
    });
    ficha(); grafica(); alertas(); red();
  }
  function ficha() {
    var u = estado.sel, h = estado.h, v = estado.v, V = VARS[v];
    if (!u) { $('ficha').innerHTML = '<h4>Unidad seleccionada</h4><p class="pd-vacio">Toca una unidad en el mapa para ver su entrada y salida.</p>'; return; }
    var e = valor(v, h, u.f), tipo = { torre: 'Torre de biofiltración', lamp: 'Luminaria con sensor', est: 'Estación de información' }[u.tipo];
    var html = '<h4>Unidad seleccionada · simulación</h4><b class="pd-fn">' + u.nom + '</b><span class="pd-ft">' + u.id + ' · ' + tipo + (u.senal ? ' · <em class="ok">en línea</em>' : ' · <em class="no">sin señal</em>') + '</span><div class="pd-kp">';
    html += '<div><small>' + (u.tipo === 'torre' ? 'Entrada (S1) ' : 'Lectura ') + V.n + '</small><b>' + fmt(e) + ' <span>' + V.u + '</span></b></div>';
    if (u.tipo === 'torre') {
      html += '<div><small>Salida (S2) ' + V.n + '</small><b>' + fmt(e * (1 - u.ef)) + ' <span>' + V.u + '</span></b></div>';
      html += '<div><small>Caudal de diseño</small><b>1,500 <span>m³/h</span></b></div><div><small>Cultivo</small><b class="pd-cul">' + u.cultivo + '</b></div>';
    } else {
      html += '<div><small>Índice local</small><b>' + CAT[cat(v, base(v, h, u.f))] + '</b></div>';
    }
    html += '</div>';
    $('ficha').innerHTML = html;
  }
  function grafica() {
    var D = estado.datos, v = estado.v, V = VARS[v], s = D.d[V.k], u = estado.sel, n = s.length;
    var ent = u ? s.map(function (x) { return x * u.f; }) : null, sal = u && u.tipo === 'torre' ? ent.map(function (x) { return x * (1 - u.ef); }) : null;
    var todo = s.concat(ent || []), max = (Math.max.apply(null, todo) || 1) * 1.12, W = 1000, H = 260, ml = 44, mb = 26, mt = 12;
    var X = function (i) { return ml + i * (W - ml - 8) / (n - 1); }, Y = function (y) { return mt + (H - mt - mb) * (1 - y / max); };
    var line = function (arr, a, b) { var p = ''; for (var i = a; i <= b; i++) p += (i === a ? 'M' : 'L') + X(i).toFixed(1) + ' ' + Y(arr[i]).toFixed(1); return p; };
    var g = '';
    // categoría del índice en cada hora: fondo tenue y franja al pie (de la unidad seleccionada o de la ciudad)
    var pw = (W - ml - 8) / (n - 1), catH = function (i) { return cat(v, u ? base(v, i, u.f) : D.b[V.k][i]); };
    for (var k = 0; k < n; k++) {
      var x0 = Math.max(ml, X(k) - pw / 2), x1 = Math.min(W - 8, X(k) + pw / 2), cc = COL[catH(k)];
      g += '<rect x="' + x0.toFixed(1) + '" y="' + mt + '" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - mt - mb) + '" fill="' + cc + '" opacity=".1"/><rect x="' + x0.toFixed(1) + '" y="' + (H - mb - 5) + '" width="' + (x1 - x0).toFixed(1) + '" height="5" fill="' + cc + '"/>';
    }
    // ejes
    var st = [1,2,5,10,20,25,50,100,200,500,1000,2000,5000].find(function (q) { return max / q <= 6; }) || 10000; for (k = 0; k * st < max; k++) { var yy = k * st; g += '<line x1="' + ml + '" x2="' + (W - 8) + '" y1="' + Y(yy) + '" y2="' + Y(yy) + '" class="gl"/><text x="' + (ml - 6) + '" y="' + (Y(yy) + 4) + '" class="gy">' + (yy ? fmt(yy) : '0') + '</text>'; }
    for (k = 0; k < n; k += 6) g += '<text x="' + X(k) + '" y="' + (H - 6) + '" class="gx">' + D.time[k].slice(11, 13) + ' h</text>';
    g += '<line x1="' + X(D.ahora) + '" x2="' + X(D.ahora) + '" y1="' + mt + '" y2="' + (H - mb) + '" class="g-ahora"/><text x="' + (X(D.ahora) + 5) + '" y="' + (mt + 12) + '" class="g-ahora-t">ahora</text>';
    if (ent) g += '<path d="' + line(ent, 0, n - 1) + '" class="g-ent"/>';
    if (sal) g += '<path d="' + line(sal, 0, n - 1) + '" class="g-sal"/>';
    g += '<path d="' + line(s, 0, D.ahora) + '" class="g-real"/><path d="' + line(s, D.ahora, n - 1) + '" class="g-pron"/>';
    g += '<line x1="' + X(estado.h) + '" x2="' + X(estado.h) + '" y1="' + mt + '" y2="' + (H - mb) + '" class="g-h"/><circle cx="' + X(estado.h) + '" cy="' + Y(s[estado.h]) + '" r="5" class="g-pt"/>';
    g += '<rect x="' + ml + '" y="0" width="' + (W - ml) + '" height="' + H + '" fill="transparent" id="g-hit"/>';
    $('graf').innerHTML = g;
    $('g-t').textContent = V.n + (u ? ' · ' + u.nom : ' en la ciudad') + ' · 24 h pasadas y pronóstico 24 h (' + V.u + ')';
    document.querySelector('.pd-graf-ley').classList.toggle('con-u', !!u);
    document.querySelector('.pd-graf-ley').classList.toggle('con-t', !!sal);
    var hit = $('g-hit'), tt = $('tt');
    hit.onmousemove = function (ev) {
      var r = $('graf').getBoundingClientRect(), i = Math.round(((ev.clientX - r.left) / r.width * W - ml) / ((W - ml - 8) / (n - 1)));
      i = Math.max(0, Math.min(n - 1, i));
      tt.style.display = 'block'; tt.style.left = ((X(i) / W) * r.width) + 'px';
      tt.innerHTML = '<b>' + hora(D.time[i]) + '</b>Ciudad: ' + fmt(s[i]) + (ent ? '<br>Entrada: ' + fmt(ent[i]) : '') + (sal ? '<br>Salida: ' + fmt(sal[i]) : '') + '<br>Índice: ' + CAT[catH(i)].toLowerCase();
    };
    hit.onmouseleave = function () { tt.style.display = 'none'; };
    hit.onclick = function (ev) { var r = $('graf').getBoundingClientRect(), i = Math.round(((ev.clientX - r.left) / r.width * W - ml) / ((W - ml - 8) / (n - 1))); estado.h = Math.max(0, Math.min(n - 1, i)); $('hora').value = estado.h; pintar(); };
  }
  function alertas() {
    var D = estado.datos, a = [], fp = estado.real ? 'Pronóstico CAMS' : 'Pronóstico de ejemplo';
    var picos = [];
    for (var i = D.ahora; i < D.time.length; i++) if (cat(0, D.b.pm2_5[i]) >= 2) picos.push(i);
    if (picos.length) a.push(['r', 'Pronóstico: PM2.5 en categoría ' + CAT[cat(0, D.b.pm2_5[picos[0]])].toLowerCase() + ' desde ' + hora(D.time[picos[0]]), fp]);
    var o = D.b.ozone.slice(D.ahora), om = Math.max.apply(null, o), oi = o.indexOf(om) + D.ahora, oc = cat(3, om);
    a.push([oc >= 2 ? 'r' : oc === 1 ? 'a' : 'v', 'Máximo de ozono previsto: ' + om.toFixed(3) + ' ppm, categoría ' + CAT[oc].toLowerCase() + ', a las ' + D.time[oi].slice(11, 13) + ' h', fp]);
    if (!picos.length) a.push(['v', 'Sin episodios de PM2.5 previstos en las próximas 24 h', fp]);
    U.filter(function (u) { return !u.senal; }).slice(0, 2).forEach(function (u) { a.push(['a', u.nom + ': sin señal desde hace 2 h', 'Simulación']); });
    U.filter(function (u) { return u.tipo === 'torre' && u.cultivo !== 'saludable'; }).slice(0, 1).forEach(function (u) { a.push(['a', u.nom + ': cultivo en ajuste de nutrientes', 'Simulación']); });
    $('alertas').innerHTML = a.map(function (x) { return '<li class="' + x[0] + '"><i></i><span>' + x[1] + '<small>' + x[2] + '</small></span></li>'; }).join('');
  }
  function red() {
    var t = U.filter(function (u) { return u.tipo === 'torre'; }), lin = U.filter(function (u) { return u.senal; }).length;
    var h = estado.h, tratado = t.length * 1500 * (h + 1);
    $('red').innerHTML = '<div><b>' + t.length + '</b><small>torres</small></div><div><b>' + U.filter(function (u) { return u.tipo === 'lamp'; }).length + '</b><small>BioLamp</small></div><div><b>' + U.filter(function (u) { return u.tipo === 'est'; }).length + '</b><small>BioEstación</small></div><div><b>' + lin + '/' + U.length + '</b><small>en línea</small></div><p>Unidades y estados simulados.</p>';
  }

  // ---------- tiempo ----------
  var timer = null;
  $('hora').addEventListener('input', function (e) { estado.h = +e.target.value; pintar(); });
  $('play').addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; this.textContent = '▶'; return; }
    this.textContent = '❚❚';
    timer = setInterval(function () { estado.h = (estado.h + 1) % estado.datos.time.length; $('hora').value = estado.h; pintar(); }, 450);
  });
  $('csv').addEventListener('click', function () {
    var D = estado.datos, filas = ['hora_local,' + VARS.map(function (v) { return v.k + '_ugm3'; }).join(',') + ',' + VARS.map(function (v) { return v.k + '_base_' + (v.ui === 'ppm' ? 'ppm' : 'ugm3'); }).join(',') + ',categoria_indice,tipo'];
    D.time.forEach(function (t, i) { filas.push(t + ',' + VARS.map(function (v) { return D.d[v.k][i]; }).join(',') + ',' + VARS.map(function (v) { return D.b[v.k][i].toFixed(v.dec); }).join(',') + ',' + CAT[indice(i).c] + ',' + (i <= D.ahora ? 'registro' : 'pronostico')); });
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([filas.join('\n') + '\n# ' + (estado.real ? 'Fuente: Copernicus CAMS via Open-Meteo. Punto: ' + CENTRO.join(',') : 'DATOS DE EJEMPLO generados por la demo. No son mediciones ni pronosticos reales.') + '\n# Columnas _base: concentracion base del indice (PM: promedio movil ponderado de 12 h por el factor de ajuste; CO: promedio movil de 8 h; NO2 y O3: promedio de 1 h en ppm).\n# categoria_indice: intervalos de la NOM-172-SEMARNAT-2023 que aplican desde enero de 2026, con cinco de sus seis contaminantes (sin SO2). ' + (estado.real ? 'Referencia sobre un modelo, no es el indice oficial.' : 'Muestra el metodo sobre datos de ejemplo, no es el indice oficial.')], { type: 'text/csv' }));
    a.download = estado.real ? 'biourban-cdmx-calidad-aire.csv' : 'biourban-demo-datos-de-ejemplo.csv'; a.click();
  });

  function iniciar(D, real) {
    estado.datos = D; estado.h = D.ahora; estado.real = real;
    $('hora').max = D.time.length - 1; $('hora').value = D.ahora;
    var e = $('estado'); e.className = 'pd-estado ' + (real ? 'ok' : EN_VIVO ? 'no' : 'ej');
    e.innerHTML = '<i></i>' + (real ? 'En vivo · Copernicus CAMS vía Open-Meteo · actualizado ' + D.time[D.ahora].slice(11, 16) + ' h' : EN_VIVO ? 'Sin conexión con la fuente: se muestran datos de ejemplo' : 'Datos de ejemplo · no son mediciones reales');
    // Los textos de la página tienen dos versiones (data-modo="vivo" y data-modo="ejemplo"): se muestra la que corresponde a los datos en pantalla.
    [].forEach.call(document.querySelectorAll('[data-modo]'), function (n) { n.hidden = (n.getAttribute('data-modo') === 'vivo') !== real; });
    pintar();
  }
  if (EN_VIVO) cargar().then(function (D) { iniciar(D, true); }).catch(function () { iniciar(ejemplo(), false); });
  else iniciar(ejemplo(), false);
})();
