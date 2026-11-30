(() => {
  'use strict';

  // Navbar mobile drawer + scroll visibility
  const header = document.querySelector('.nav-wrapper');
  const burger = document.querySelector('.nav-burger');
  const mobileMenu = document.getElementById('mobile-menu');

  function setMenuOpen(open) {
    if (!burger || !mobileMenu || !header) return;
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    header.classList.toggle('menu-is-open', open);
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (window.lenis) {
      if (open) window.lenis.stop();
      else window.lenis.start();
    }
  }

  if (burger && mobileMenu) {
    burger.addEventListener('click', () => {
      setMenuOpen(!mobileMenu.classList.contains('is-open'));
    });

    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('is-open')) {
        setMenuOpen(false);
        burger.focus();
      }
    });

    const desktopMq = window.matchMedia('(min-width: 641px)');
    const onMq = () => { if (desktopMq.matches) setMenuOpen(false); };
    if (desktopMq.addEventListener) desktopMq.addEventListener('change', onMq);
  }

  // Case study navbar hide/reveal on scroll velocity
  if (header && !document.documentElement.classList.contains('work-gallery-active') && window.gsap) {
    let lastY = window.scrollY;
    let hidden = false;
    let lastVel = 0;

    function tickNav() {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;

      if (y < 100) {
        header.classList.add('is-top');
        if (hidden) {
          hidden = false;
          window.gsap.to(header, { yPercent: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
        }
      } else {
        header.classList.remove('is-top');
      }

      const norm = Math.max(-1, Math.min(1, dy / 60));
      lastVel += (norm - lastVel) * 0.2;
      if (lastVel > 0.03 && !hidden && y > 100) {
        hidden = true;
        window.gsap.to(header, { yPercent: -140, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
      } else if (lastVel < -0.02 && hidden) {
        hidden = false;
        window.gsap.to(header, { yPercent: 0, duration: 0.75, ease: 'power3.out', overwrite: 'auto' });
      }
      requestAnimationFrame(tickNav);
    }

    window.addEventListener('pointermove', e => {
      if (e.clientY < 120 && hidden) {
        hidden = false;
        window.gsap.to(header, { yPercent: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
      }
    }, { passive: true });

    requestAnimationFrame(tickNav);
  }

  // HalftoneWordmarkFooter canvas engine (shared on Case Study pages)
  const hwfRoot = document.getElementById('halftone-portfolio');
  if (hwfRoot) {
    const canvas = hwfRoot.querySelector('canvas');
    const ctx = canvas && canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (canvas && ctx) {
      const config = {
        wordmark: 'Portfolio',
        background: '#014cb7',
        ink: '#ffffff',
        warm: '#ff4d2e',
        dotGap: 6,
        radius: 85,
        grain: 0.4,
        fontFamily: '"Inter Tight", "Inter", "Plus Jakarta Sans", Arial, system-ui, sans-serif',
        fontWeight: 800
      };
      const inkRGB = [255, 255, 255];
      const warmRGB = [255, 77, 46];
      let width = 0, height = 0, dpr = 1;
      let pointerX = -1e5, pointerY = -1e5;
      let rafId = 0, isVisible = true, needsDraw = true;
      let ripple = { x: 0, y: 0, t: -1 };
      let dots = new Float32Array(0), dotCount = 0, grainCanvas = null;

      function buildDots() {
        const rect = hwfRoot.getBoundingClientRect();
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        const off = document.createElement('canvas');
        off.width = width;
        off.height = height;
        const octx = off.getContext('2d', { willReadFrequently: true });
        if (!octx) return;

        octx.font = `${config.fontWeight} 100px ${config.fontFamily}`;
        const m100 = octx.measureText(config.wordmark).width;
        const fontSize = m100 > 0 ? ((width * 0.88) / m100) * 100 : 100;
        octx.font = `${config.fontWeight} ${fontSize}px ${config.fontFamily}`;

        const metrics = octx.measureText(config.wordmark);
        const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
        const descent = metrics.actualBoundingBoxDescent || fontSize * 0.18;
        const baselineY = height / 2 + (ascent - descent) / 2;

        octx.fillStyle = '#000000';
        octx.textBaseline = 'alphabetic';
        octx.fillText(config.wordmark, (width - metrics.width) / 2, baselineY);

        const pixels = octx.getImageData(0, 0, width, height).data;
        const gap = Math.max(3, config.dotGap);
        const cols = Math.ceil(width / gap);
        const rows = Math.ceil(height / gap);
        const packed = [];

        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            let alphaSum = 0;
            for (let sy = 0; sy < 3; sy++) {
              for (let sx = 0; sx < 3; sx++) {
                const px = Math.min(width - 1, Math.floor(col * gap + ((sx + 0.5) * gap) / 3));
                const py = Math.min(height - 1, Math.floor(row * gap + ((sy + 0.5) * gap) / 3));
                alphaSum += pixels[(py * width + px) * 4 + 3];
              }
            }
            const coverage = alphaSum / 2295;
            if (coverage < 0.06) continue;
            const cx = col * gap + gap / 2;
            const cy = row * gap + gap / 2;
            const dotRadius = Math.sqrt(Math.min(1, Math.max(0, coverage))) * gap * 0.56;
            packed.push(cx, cy, 0, 0, cx, cy, dotRadius);
          }
        }
        dots = new Float32Array(packed);
        dotCount = packed.length / 7;

        grainCanvas = document.createElement('canvas');
        grainCanvas.width = 256;
        grainCanvas.height = 256;
        const gctx = grainCanvas.getContext('2d');
        if (gctx) {
          const gimg = gctx.createImageData(256, 256);
          for (let i = 0; i < gimg.data.length; i += 4) {
            const v = Math.random() * 255;
            gimg.data[i] = v;
            gimg.data[i + 1] = v;
            gimg.data[i + 2] = v;
            gimg.data[i + 3] = Math.random() < 0.5 ? 0 : 255;
          }
          gctx.putImageData(gimg, 0, 0);
        }
        needsDraw = true;
      }

      function stepAndDraw(now) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = config.background;
        ctx.fillRect(0, 0, width, height);

        const activeRadius = reducedMotion ? 0 : config.radius;
        const rippleAge = ripple.t < 0 ? 1e9 : now - ripple.t;
        const rippleDist = rippleAge * 0.9;
        let moving = false;

        for (let i = 0; i < dotCount; i++) {
          const idx = i * 7;
          let x = dots[idx], y = dots[idx + 1];
          let vx = dots[idx + 2], vy = dots[idx + 3];
          const hx = dots[idx + 4], hy = dots[idx + 5], r = dots[idx + 6];

          if (!reducedMotion) {
            if (rippleAge < 900) {
              const rdx = hx - ripple.x, rdy = hy - ripple.y;
              const dist = Math.sqrt(rdx * rdx + rdy * rdy) + 0.001;
              const band = 1 - Math.min(1, Math.abs(dist - rippleDist) / 26);
              if (band > 0) {
                const force = band * 3.2 * (1 - rippleAge / 900);
                vx += (rdx / dist) * force;
                vy += (rdy / dist) * force;
              }
            }
            const dx = x - pointerX, dy = y - pointerY;
            const d2 = dx * dx + dy * dy;
            if (activeRadius > 0 && d2 < activeRadius * activeRadius) {
              const d = Math.sqrt(d2) + 0.001;
              const push = (1 - d / activeRadius) * 2.6;
              vx += (dx / d) * push;
              vy += (dy / d) * push;
            }
            vx = (vx + (hx - x) * 0.05) * 0.84;
            vy = (vy + (hy - y) * 0.05) * 0.84;
            x += vx;
            y += vy;
            if (Math.abs(vx) + Math.abs(vy) > 0.02 || Math.abs(x - hx) + Math.abs(y - hy) > 0.05) {
              moving = true;
            } else {
              x = hx; y = hy; vx = 0; vy = 0;
            }
            dots[idx] = x; dots[idx + 1] = y; dots[idx + 2] = vx; dots[idx + 3] = vy;
          }

          const disp = Math.min(1, Math.hypot(x - hx, y - hy) / 28);
          if (disp > 0.02) {
            const cr = Math.round(inkRGB[0] + (warmRGB[0] - inkRGB[0]) * disp);
            const cg = Math.round(inkRGB[1] + (warmRGB[1] - inkRGB[1]) * disp);
            const cb = Math.round(inkRGB[2] + (warmRGB[2] - inkRGB[2]) * disp);
            ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          } else {
            ctx.fillStyle = config.ink;
          }
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (grainCanvas && config.grain > 0) {
          ctx.globalAlpha = Math.min(1, config.grain) * 0.09;
          ctx.globalCompositeOperation = 'overlay';
          const pattern = ctx.createPattern(grainCanvas, 'repeat');
          if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, width, height);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        needsDraw = moving || rippleAge < 900 || pointerX > -1e4;
      }

      function frame(now) {
        rafId = 0;
        if (!isVisible) return;
        stepAndDraw(now);
        if (needsDraw) rafId = requestAnimationFrame(frame);
      }
      function schedule() {
        needsDraw = true;
        if (!rafId && isVisible) rafId = requestAnimationFrame(frame);
      }
      function toLocal(e) {
        const rect = canvas.getBoundingClientRect();
        return [e.clientX - rect.left, e.clientY - rect.top];
      }

      hwfRoot.addEventListener('pointermove', e => { [pointerX, pointerY] = toLocal(e); schedule(); });
      hwfRoot.addEventListener('pointerleave', () => { pointerX = -1e5; pointerY = -1e5; schedule(); });
      hwfRoot.addEventListener('pointerdown', e => {
        if (reducedMotion || (e.target && e.target.closest && e.target.closest('a,button'))) return;
        const [lx, ly] = toLocal(e);
        ripple = { x: lx, y: ly, t: performance.now() };
        schedule();
      });
      if ('ResizeObserver' in window) {
        new ResizeObserver(() => { buildDots(); schedule(); }).observe(hwfRoot);
      }
      new IntersectionObserver(entries => {
        isVisible = !entries[0] || entries[0].isIntersecting;
        if (isVisible) schedule();
      }).observe(hwfRoot);

      buildDots();
      stepAndDraw(performance.now());
      schedule();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => { buildDots(); schedule(); }).catch(() => {});
      }
    }
  }
})();
