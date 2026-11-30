(() => {
  'use strict';

  document.body.classList.add('editorial-case-active');
  window.scrollTo(0, 0);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.querySelector('.editorial-case');
  const slug = root ? root.dataset.slug : '';

  // 1. Lenis smooth scroll + GSAP ScrollTrigger sync
  if (!reducedMotion && window.Lenis) {
    const lenis = new window.Lenis({
      duration: 1.4,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5
    });
    window.lenis = lenis;

    if (window.ScrollTrigger) {
      lenis.on('scroll', window.ScrollTrigger.update);
    }

    if (window.gsap && window.gsap.ticker) {
      window.gsap.ticker.add(time => lenis.raf(time * 1000));
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const loop = time => {
        lenis.raf(time);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    document.addEventListener('click', e => {
      const target = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || href === '#') return;
      const el = document.querySelector(href);
      if (el) {
        e.preventDefault();
        lenis.scrollTo(el, { offset: 0, duration: 1.4 });
      }
    });
  }

  // 2. Hero / Gallery / Walkthrough video controllers + play/pause toggles
  document.querySelectorAll('video[data-case-video]').forEach(video => {
    const trigger = video.dataset.trigger || '';
    const wrapper = video.parentElement;
    const toggle = wrapper ? wrapper.querySelector('.cs-video-toggle, .cs-trace-toggle') : null;
    const iconMode = toggle && toggle.classList.contains('cs-trace-toggle');

    function syncButton() {
      if (!toggle) return;
      const playing = !video.paused && !video.ended;
      toggle.setAttribute('aria-label', playing ? 'Pause background video' : 'Play background video');
      toggle.textContent = iconMode ? (playing ? '\u23F8' : '\u25B6') : (playing ? 'Pause motion' : 'Play motion');
    }

    video.addEventListener('play', syncButton);
    video.addEventListener('pause', syncButton);

    if (toggle) {
      toggle.addEventListener('click', () => {
        if (trigger) video.dataset.manual = 'true';
        if (video.paused) void video.play().catch(() => {});
        else video.pause();
      });
    }

    if (reducedMotion) return;

    if (trigger === 'arrival') {
      let visible = true;
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) video.pause();
        else {
          void video.play().catch(err => {
            if (visible && err && err.name === 'NotAllowedError' && !video.muted) {
              video.muted = true;
              void video.play().catch(() => {});
            }
          });
        }
      });
      io.observe(video);
    } else if (trigger === 'visible') {
      const io = new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio >= 0.25) {
          if (!video.dataset.manual) void video.play().catch(() => {});
        } else {
          video.pause();
        }
      }, { threshold: 0.25 });
      io.observe(video);
    } else {
      void video.play().catch(() => {});
    }
  });

  document.querySelectorAll('video[data-demo-video]').forEach(video => {
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    });
    io.observe(video);
  });

  // 3. TracePromo interactive YouTube facade (Results auto-activates on scroll; click plays with sound)
  const promoFigures = Array.from(document.querySelectorAll('.cs-trace-promo[data-video-id]'));
  if (promoFigures.length) {
    let interacted = false;

    function activatePromo(fig) {
      const videoId = fig.dataset.videoId;
      const title = fig.dataset.title || 'House of TRACE promo';
      if (!videoId || fig.querySelector('iframe')) return;
      promoFigures.forEach(other => {
        if (other === fig) return;
        const iframe = other.querySelector('iframe');
        if (iframe && other.dataset.origHtml) {
          other.innerHTML = other.dataset.origHtml;
          bindPromoButton(other);
        }
      });
      if (!fig.dataset.origHtml) fig.dataset.origHtml = fig.innerHTML;
      const iframe = document.createElement('iframe');
      iframe.title = title;
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&controls=1&mute=0`;
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      fig.replaceChildren(iframe);
    }

    function bindPromoButton(fig) {
      const btn = fig.querySelector('button.cs-trace-promo__label');
      if (btn) {
        btn.addEventListener('click', () => {
          interacted = true;
          activatePromo(fig);
        });
      }
    }

    promoFigures.forEach(fig => {
      fig.dataset.origHtml = fig.innerHTML;
      bindPromoButton(fig);
      if (fig.dataset.autoEnter === 'true' && !reducedMotion) {
        const io = new IntersectionObserver(([entry]) => {
          if (entry.intersectionRatio < 0.45 || interacted) return;
          io.disconnect();
          activatePromo(fig);
        }, { threshold: 0.45 });
        io.observe(fig);
      }
    });
  }

  // 4. GSAP + ScrollTrigger editorial choreography
  if (window.gsap && window.ScrollTrigger && root) {
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();

    mm.add('(min-width: 701px) and (prefers-reduced-motion: no-preference)', () => {
      const conclusion = root.querySelector('.cs-closing');
      const footer = root.nextElementSibling;
      if (!conclusion || !footer || !footer.matches('.project-footer, .project-footer-continuation')) return;
      ScrollTrigger.create({
        trigger: conclusion,
        start: 'bottom bottom',
        endTrigger: footer,
        end: 'top top',
        pin: conclusion,
        pinSpacing: false
      });
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        if (root.querySelector('.cs-hero__copy')) {
          gsap.from('.cs-hero__copy > *', { y: 45, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'power3.out' });
        }
        if (root.querySelector('.cs-hero__visual') && root.querySelector('.cs-hero')) {
          gsap.to('.cs-hero__visual', {
            yPercent: 18,
            ease: 'none',
            scrollTrigger: { trigger: '.cs-hero', start: 'top top', end: 'bottom top', scrub: true }
          });
        }
        gsap.utils.toArray('[data-parallax]').forEach(el => {
          gsap.fromTo(
            el,
            { yPercent: -10, scale: 1.2 },
            {
              yPercent: 10,
              scale: 1.2,
              ease: 'none',
              scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
            }
          );
        });
        if (slug !== 'haus-of-taste' && slug !== 'bitsync' && root.querySelector('.cs-immersive img')) {
          gsap.fromTo(
            '.cs-immersive img',
            { scale: 1.6, y: 100 },
            {
              scale: 1,
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: '.cs-immersive', start: 'top bottom', end: 'bottom top', scrub: true }
            }
          );
        }
        if (root.querySelector('.cs-banner__letter') && root.querySelector('.cs-banner__title')) {
          gsap.from('.cs-banner__letter', {
            yPercent: 100,
            opacity: 0,
            stagger: 0.035,
            ease: 'power3.out',
            duration: 0.8,
            scrollTrigger: { trigger: '.cs-banner__title', start: 'top 85%', once: true }
          });
        }
        gsap.utils.toArray('.cs-editorial h2').forEach(el => {
          gsap.from(el, {
            clipPath: 'inset(100% 0 0 0)',
            y: 55,
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true }
          });
        });
        gsap.utils.toArray('[data-reveal]').forEach(el => {
          gsap.from(el, {
            y: 36,
            opacity: 0,
            duration: 0.9,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 92%', once: true }
          });
        });
      }, root);
      return () => ctx.revert();
    });
  }
})();
