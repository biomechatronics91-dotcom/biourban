// Menú móvil, galería con visor ampliado y animación de entrada
document.querySelector('.burger')?.addEventListener('click', e => {
  const m = document.querySelector('.menu'); m.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', m.classList.contains('open'));
});

const items = [...document.querySelectorAll('.gallery a')];
if (items.length) {
  const lb = document.createElement('div');
  lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', 'Imagen ampliada');
  lb.innerHTML = '<img alt=""><p></p><button class="x" aria-label="Cerrar">×</button><button class="prev" aria-label="Anterior">‹</button><button class="next" aria-label="Siguiente">›</button>';
  document.body.appendChild(lb);
  let i = 0;
  const show = n => { i = (n + items.length) % items.length; const a = items[i]; lb.querySelector('img').src = a.href; lb.querySelector('img').alt = a.querySelector('img').alt; lb.querySelector('p').textContent = a.dataset.cap || ''; lb.classList.add('open'); };
  const close = () => lb.classList.remove('open');
  items.forEach((a, n) => a.addEventListener('click', e => { e.preventDefault(); show(n); }));
  lb.querySelector('.x').onclick = close;
  lb.querySelector('.prev').onclick = () => show(i - 1);
  lb.querySelector('.next').onclick = () => show(i + 1);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
}

// interés preseleccionado desde un enlace (?interes=piloto)
const pre = new URLSearchParams(location.search).get('interes');
if (pre) document.querySelectorAll('select[name=interes]').forEach(s => { if ([...s.options].some(o => o.value === pre)) s.value = pre; });

// barra de navegación sólida al bajar (portada)
const navEl = document.querySelector('.nav');
if (document.body.classList.contains('home') && navEl) {
  const f = () => navEl.classList.toggle('solid', scrollY > 40); f(); addEventListener('scroll', f, { passive: true });
}

// cargas diferidas: video de portada (no en datos limitados ni movimiento reducido) e iframes pesados
const vid = document.querySelector('video[data-src]');
if (vid) {
  const ahorro = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
  if (!ahorro && !matchMedia('(prefers-reduced-motion: reduce)').matches) { vid.src = vid.dataset.src; vid.play().catch(() => {}); }
}
const lazyIo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.src = e.target.dataset.src; lazyIo.unobserve(e.target); } }), { rootMargin: '400px' });
document.querySelectorAll('iframe[data-src]').forEach(f => lazyIo.observe(f));

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
document.querySelectorAll('.rv').forEach(el => io.observe(el));

// Formulario de contacto: lo recibe servidor.js y lo guarda en contactos/solicitudes.csv
document.querySelectorAll('form[data-local]').forEach(f => f.addEventListener('submit', async e => {
  e.preventDefault();
  const ok = f.querySelector('.ok'), err = f.querySelector('.err'), btn = f.querySelector('button[type=submit]');
  ok.hidden = true; err.hidden = true; btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    const datos = new FormData(f);
    // en el sitio publicado (Netlify) el formulario lo recibe Netlify Forms; en local, servidor.js
    if ('mailto' in f.dataset) {
      const o = Object.fromEntries(datos); if (o.web) return;
      if (!f.dataset.mailto) { err.textContent = 'El formulario se activa en cuanto BIOMITECH confirme su correo de contacto. Gracias por la paciencia.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Enviar mensaje →'; return; }
      const cuerpo = Object.entries(o).filter(([k]) => k !== 'web').map(([k, v]) => k + ': ' + v).join('\n');
      location.href = 'mailto:' + f.dataset.mailto + '?subject=' + encodeURIComponent('BioUrban · ' + (o.tipo || 'contacto')) + '&body=' + encodeURIComponent(cuerpo);
      // el mensaje sale desde el correo del visitante: aún no se ha recibido nada
      ok.textContent = 'Se abrió tu correo con el mensaje listo: sólo falta que lo envíes. Si no se abrió, escríbenos a ' + f.dataset.mailto + '.';
      ok.hidden = false; btn.disabled = false; btn.textContent = 'Enviar mensaje →'; return;
    }
    const r = f.dataset.netlify
      ? await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(datos).toString() })
      : await fetch('/api/contacto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(datos)) });
    if (!r.ok) throw new Error(r.status);
    ok.hidden = false; f.reset(); ok.focus();
  } catch { err.hidden = false; }
  btn.disabled = false; btn.textContent = 'Enviar solicitud';
}));

// fondos en video (microalgas al microscopio): se pausan fuera de pantalla, con "reducir movimiento" y con su botón
const reduceMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fondos = [...document.querySelectorAll('video[data-fondo]')];
if (fondos.length) {
  let quieto = reduceMov; try { quieto = quieto || localStorage.getItem('fondo-pausa') === '1'; } catch {}
  // los que traen data-entero se bajan completos antes de mostrarse (no se traban con red lenta) y no se bajan en celular ni con ahorro de datos
  const red = navigator.connection || {}, conVideo = innerWidth >= 800 && !reduceMov && !red.saveData && !/2g/.test(red.effectiveType || "");
  const baja = (v) => { if (v.dataset.pedido || !conVideo) return; v.dataset.pedido = "1";
    fetch(v.dataset.entero).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => { v.src = URL.createObjectURL(b); aplica(); }).catch(() => {}); };
  const vis = new Map(), aplica = () => fondos.forEach((v) => {
    if (v.dataset.entero && !v.src) { if (!quieto && vis.get(v)) baja(v); return; }
    if (quieto || !vis.get(v)) v.pause(); else v.play().catch(() => {}); });
  const io = new IntersectionObserver((es) => { es.forEach((e) => vis.set(e.target, e.isIntersecting)); aplica(); });
  fondos.forEach((v) => { if (reduceMov) v.removeAttribute('autoplay'); io.observe(v); });
  const icono = () => quieto ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>' : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>';
  const sitio = document.querySelector('.cine .pantalla, .page-hero');
  if (sitio && !reduceMov && (conVideo || fondos.some((v) => !v.dataset.entero))) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pausa-video';
    const pon = () => { b.innerHTML = icono(); b.setAttribute('aria-label', quieto ? 'Reanudar animación de fondo' : 'Pausar animación de fondo'); b.title = b.getAttribute('aria-label'); };
    b.addEventListener('click', () => { quieto = !quieto; try { localStorage.setItem('fondo-pausa', quieto ? '1' : '0'); } catch {} pon(); aplica(); });
    pon(); sitio.append(b);
  }
}
// inicio: al bajar, el microscopio pierde el foco y la misión aparece sobre el mismo fondo
const inm = document.querySelector('.inmersion');
if (inm && !reduceMov) {
  let pend = false;
  const pinta = () => { pend = false; const q = Math.min(1, Math.max(0, -inm.getBoundingClientRect().top / innerHeight)); inm.style.setProperty('--q', q.toFixed(3)); };
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(pinta); } }, { passive: true }); addEventListener('resize', pinta); pinta();
}

// contadores: los números suben cuando entran en pantalla
const cuentas = [...document.querySelectorAll('[data-cuenta]')];
if (cuentas.length) {
  const fmt = (n) => n.toLocaleString('es-MX');
  const anima = (el) => { const fin = +el.dataset.cuenta, suf = el.dataset.suf || '', t0 = performance.now(), dur = 1400; const paso = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(fin * e)) + suf; if (k < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) cuentas.forEach((el) => el.textContent = fmt(+el.dataset.cuenta) + (el.dataset.suf || ''));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { anima(e.target); io.unobserve(e.target); } }), { threshold: 0.4 }); cuentas.forEach((el) => io.observe(el)); }
}

// misión: cada palabra se enciende conforme bajas
const rel = document.querySelector('.relleno');
if (rel) {
  const marcar = (nodo) => { [...nodo.childNodes].forEach((n) => { if (n.nodeType === 3) { const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) f.append(t); else { const w = document.createElement('span'); w.className = 'w'; w.textContent = t; f.append(w); } }); n.replaceWith(f); } else marcar(n); }); };
  marcar(rel); const ws = [...rel.querySelectorAll('.w')];
  const pinta = () => { const r = rel.getBoundingClientRect(); const p = Math.min(1, Math.max(0, (innerHeight * 0.78 - r.top) / (r.height + innerHeight * 0.2))); const n = Math.round(p * ws.length); ws.forEach((w, i) => w.classList.toggle('lit', i < n)); };
  addEventListener('scroll', pinta, { passive: true }); pinta();
}

// diagrama: pausar el movimiento
const pd = document.getElementById('pausa-diag');
if (pd) pd.onclick = () => { const d = document.getElementById('diagrama'); const q = d.classList.toggle('quieto'); pd.setAttribute('aria-pressed', q); pd.textContent = q ? '▶ Reanudar' : '❚❚ Pausar'; };

// película: el botón quita la capa y reproduce con controles
const pf = document.getElementById('play-film');
if (pf) pf.onclick = () => { const f = document.getElementById('film'), v = f.querySelector('video'); f.classList.add('activo'); v.controls = true; v.muted = false; v.play().catch(() => { v.muted = true; v.play(); }); };

// enlaces que preseleccionan «Escribo como» en el formulario
document.querySelectorAll('[data-tipo]').forEach((a) => a.addEventListener('click', () => { const r = document.querySelector('input[name=tipo][value="' + a.dataset.tipo + '"]'); if (r) r.checked = true; }));

// menú: resalta la sección visible en la portada
const anclas = [...document.querySelectorAll('.menu a[data-ancla]')].filter((a) => a.dataset.ancla);
if (anclas.length && document.body.classList.contains('home')) {
  const secs = anclas.map((a) => document.getElementById(a.dataset.ancla)).filter(Boolean);
  const marca = () => { let act = null; for (const s of secs) if (s.getBoundingClientRect().top <= 120) act = s.id; anclas.forEach((a) => a.classList.toggle('on', a.dataset.ancla === act)); };
  addEventListener('scroll', marca, { passive: true }); marca();
}
