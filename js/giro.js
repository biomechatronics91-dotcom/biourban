// Giro 360°: arrastra (o usa las flechas) para girar el producto. Cuadros en img/360/<producto>/NN.jpg
document.querySelectorAll('.giro[data-giro]').forEach((el) => {
  const nombre = el.dataset.giro, N = +el.dataset.n || 48;
  const img = el.querySelector('img');
  const src = (i) => `img/360/${nombre}/${String(i).padStart(2, '0')}.jpg`;
  let i = 0, cargados = false, x0 = null, i0 = 0, auto = null;
  const cache = [];
  const ver = (k) => { i = ((k % N) + N) % N; img.src = src(i); el.style.setProperty('--p', i / N); };
  const cargar = () => { if (cargados) return; cargados = true; for (let k = 0; k < N; k++) { const im = new Image(); im.src = src(k); cache.push(im); } };
  // al entrar en pantalla: carga los cuadros y da una vuelta lenta de presentación
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return; io.disconnect(); cargar();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let k = 0; setTimeout(() => { auto = setInterval(() => { ver(++k); if (k >= N) parar(); }, N > 30 ? 70 : 130); }, 600);
  }, { rootMargin: '200px' }).observe(el);
  const parar = () => { clearInterval(auto); auto = null; };
  el.addEventListener('pointerdown', (e) => { parar(); cargar(); x0 = e.clientX; i0 = i; el.setPointerCapture(e.pointerId); el.classList.add('activo'); });
  el.addEventListener('pointermove', (e) => { if (x0 === null) return; ver(i0 - Math.round((e.clientX - x0) / (el.clientWidth / N / 1.6))); });
  const fin = () => { x0 = null; el.classList.remove('activo'); };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { parar(); ver(i - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { parar(); ver(i + 1); e.preventDefault(); }
  });
});
