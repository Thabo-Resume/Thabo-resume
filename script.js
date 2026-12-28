(() => {
  // Don't let the browser restore a previous scroll position on reload: the
  // hero intro only plays on load, so the page must start at the top.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const body = document.body;
  const scrollToggle = document.getElementById('scroll-toggle');
  const menuOverlay = document.getElementById('menu-overlay');
  const openMenuBtn = document.getElementById('open-menu');
  const closeMenuBtn = document.getElementById('close-menu');
  const track = document.getElementById('hero');
  const hero = track?.querySelector('.shape-hero');
  const lens = document.getElementById('shape-lens');
  const footer = document.querySelector('.site-footer');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (hero && lens) {
    const slide = lens.cloneNode(true);
    slide.removeAttribute('id');
    slide.className = 'shape-layer scroll-slide';
    const reverseLens = hero.firstElementChild.cloneNode(true);
    reverseLens.classList.add('shape-reveal-lens', 'red-lens');
    slide.append(reverseLens);
    hero.append(slide);
  }
  // 1. Scroll state: show fixed portrait after hero & toggle Scroll Down / Back to top + hero parallax
  function updateScrollState() {
    const heroHeight = hero ? hero.offsetHeight : window.innerHeight;
    const scrolled = window.scrollY > heroHeight * 0.55;
    body.classList.toggle('is-scrolled', scrolled);

    // The fixed header has no background; once the footer reaches it, hide the
    // header so its links don't sit on top of the footer copy.
    if (footer) {
      body.classList.toggle('footer-in-view', footer.getBoundingClientRect().top <= 64);
    }

    if (scrollToggle) {
      if (window.scrollY > 120) {
        scrollToggle.textContent = 'Back to top';
        scrollToggle.setAttribute('href', '#hero');
      } else {
        scrollToggle.textContent = 'Scroll Down';
        scrollToggle.setAttribute('href', '#about');
      }
    }

    if (hero) {
      const distance = Math.max(1, track.offsetHeight - heroHeight);
      const fraction = -track.getBoundingClientRect().top / distance;
      const progress = reducedMotion ? Number(fraction >= .375) : Math.min(1, Math.max(0, fraction / .375));
      hero.style.setProperty('--slide-inset', (100 - progress * 100) + '%');
      hero.style.setProperty('--slide-image-x', (reducedMotion ? 0 : (progress - 1) * 5) + '%');
      hero.style.setProperty('--hero-bg-x', (reducedMotion ? 0 : progress * 5) + '%');
      hero.style.setProperty('--slide-copy-x', (reducedMotion ? 0 : (progress - 1) * 48) + 'px');
    }
  }

  // Keep every hero headline sized to fit its column so right-aligned lines
  // never get clipped by the reveal mask (including with enlarged text).
  function fitHeroTitles() {
    document.querySelectorAll('.shape-title').forEach(title => {
      const mask = title.closest('.shape-title-mask');
      if (!mask) return;
      title.style.fontSize = '';
      const available = mask.clientWidth;
      if (!available) return;
      // Measure every intended line unwrapped so a single long word can never
      // overflow the right-aligned mask (where it would be clipped to its last
      // letters) when text is scaled up.
      title.style.whiteSpace = 'nowrap';
      const range = document.createRange();
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      let widest = 0;
      let node;
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          if (rect.width > widest) widest = rect.width;
        }
      }
      title.style.whiteSpace = '';
      const base = parseFloat(getComputedStyle(title).fontSize);
      if (widest > available && widest > 0) {
        const fitted = Math.floor((base * available) / widest * 100) / 100;
        title.style.fontSize = fitted + 'px';
      }
    });
  }

  window.addEventListener('resize', () => {
    updateScrollState();
    fitHeroTitles();
  });
  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();
  fitHeroTitles();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitHeroTitles);
  }

  // 2. Interactive Shape Reveal Lens (Red Graphic Designer -> Blue UX/UI Designer)
  if (hero && lens) {
    let x = hero.clientWidth / 2;
    let y = hero.clientHeight / 2;
    let currentX = x;
    let currentY = y;
    let frame = 0;
    let previousTime = 0;

    function moveLens(time) {
      const elapsed = previousTime ? time - previousTime : 1000 / 60;
      const glide = reducedMotion ? 1 : 1 - Math.pow(.905, elapsed * .06);
      previousTime = time;
      currentX += (x - currentX) * glide;
      currentY += (y - currentY) * glide;
      hero.style.setProperty('--lens-x', currentX + 'px');
      hero.style.setProperty('--lens-y', currentY + 'px');
      frame = Math.hypot(x - currentX, y - currentY) > .1 ? requestAnimationFrame(moveLens) : 0;
      if (!frame) previousTime = 0;
    }

    function revealAt(nextX, nextY) {
      x = Math.max(0, Math.min(hero.clientWidth, nextX));
      y = Math.max(0, Math.min(hero.clientHeight, nextY));
      if (!hero.classList.contains('has-cursor')) {
        currentX = x;
        currentY = y;
      }
      if (!frame) frame = requestAnimationFrame(moveLens);
      hero.classList.add('has-cursor');
    }

    function followPointer(event) {
      const bounds = hero.getBoundingClientRect();
      const offset = event.pointerType === 'mouse' ? 45 : 0;
      revealAt(event.clientX - bounds.left + offset, event.clientY - bounds.top);
    }

    function hideLens() {
      hero.classList.remove('has-cursor');
    }

    hero.addEventListener('pointerenter', followPointer);
    hero.addEventListener('pointermove', followPointer);
    hero.addEventListener('pointerleave', hideLens);
    hero.addEventListener('pointercancel', hideLens);
    hero.addEventListener('pointerup', event => {
      if (event.pointerType === 'touch') hideLens();
    });
    hero.addEventListener('blur', hideLens);
    hero.addEventListener('keydown', event => {
      const offsets = { ArrowLeft: [-36, 0], ArrowRight: [36, 0], ArrowUp: [0, -36], ArrowDown: [0, 36] };
      if (event.key === 'Escape') hideLens();
      const offset = offsets[event.key];
      if (!offset) return;
      event.preventDefault();
      revealAt(x + offset[0], y + offset[1]);
    });
  }

  // 3. Full-screen Menu Overlay
  function setMenuOpen(isOpen, restoreFocus = false) {
    menuOverlay.classList.toggle('is-open', isOpen);
    menuOverlay.setAttribute('aria-hidden', String(!isOpen));
    openMenuBtn.setAttribute('aria-expanded', String(isOpen));
    body.style.overflow = isOpen ? 'hidden' : '';
    if (isOpen) {
      closeMenuBtn.focus({ preventScroll: true });
    } else if (restoreFocus) {
      openMenuBtn.focus({ preventScroll: true });
    }
  }

  openMenuBtn.addEventListener('click', () => setMenuOpen(true));
  closeMenuBtn.addEventListener('click', () => setMenuOpen(false, false));

  menuOverlay.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => {
      menuOverlay.classList.remove('is-open');
      menuOverlay.setAttribute('aria-hidden', 'true');
      openMenuBtn.setAttribute('aria-expanded', 'false');
      body.style.overflow = '';
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuOverlay.classList.contains('is-open')) {
      setMenuOpen(false, true);
    }
  });

  // 3b. CV download selection dialog
  const cvDialog = document.getElementById('cv-dialog');
  const cvOpeners = document.querySelectorAll('[data-cv-open]');
  let cvTrigger = null;

  function handleCvClosed() {
    body.style.overflow = menuOverlay.classList.contains('is-open') ? 'hidden' : '';
    const trigger = cvTrigger;
    cvTrigger = null;
    if (!trigger) return;
    if (trigger.closest('#menu-overlay')) openMenuBtn.focus({ preventScroll: true });
    else trigger.focus({ preventScroll: true });
  }

  function openCvDialog(trigger) {
    if (!cvDialog) return;
    cvTrigger = trigger || null;
    if (menuOverlay.classList.contains('is-open')) setMenuOpen(false, false);
    if (typeof cvDialog.showModal === 'function') {
      if (!cvDialog.open) cvDialog.showModal();
    } else {
      cvDialog.setAttribute('open', '');
    }
    body.style.overflow = 'hidden';
    const closeBtn = cvDialog.querySelector('[data-cv-close]');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeCvDialog() {
    if (!cvDialog || !cvDialog.open) return;
    if (typeof cvDialog.close === 'function') cvDialog.close();
    else {
      cvDialog.removeAttribute('open');
      handleCvClosed();
    }
  }

  if (cvDialog) {
    // Never leave the dialog open on landing, reload, or back/forward restore.
    if (cvDialog.open) cvDialog.close();
    window.addEventListener('pageshow', () => {
      if (cvDialog.open) closeCvDialog();
    });
    cvOpeners.forEach(trigger => {
      trigger.addEventListener('click', () => openCvDialog(trigger));
    });
    cvDialog.querySelectorAll('[data-cv-close]').forEach(btn => {
      btn.addEventListener('click', closeCvDialog);
    });
    cvDialog.addEventListener('close', handleCvClosed);
    cvDialog.addEventListener('click', event => {
      if (event.target === cvDialog) closeCvDialog();
    });
  }

  const resume = document.querySelector('.resume-sections');
  const panels = Array.from(resume.querySelectorAll('.resume-section'));
  const index = document.createElement('nav');
  index.className = 'resume-index';
  index.setAttribute('aria-label', 'CV sections');
  const stage = document.createElement('div');
  stage.className = 'cv-stage';
  index.innerHTML = '<div class="cv-label"><span>The Creative Index</span><span class="cv-count"></span></div>';
  const rows = document.createElement('div');
  rows.className = 'cv-rows';
  index.append(rows);
  const links = panels.map((panel, i) => {
    const title = panel.querySelector('.sec-title').textContent;
    const link = document.createElement('a');
    link.href = '#' + panel.id;
    link.innerHTML = '<small></small><span></span>';
    link.firstChild.textContent = String(i + 1).padStart(2, '0');
    link.children[1].textContent = title;
    rows.append(link);
    stage.append(panel);
    const copy = panel.querySelector('.section-content').lastElementChild;
    copy.id = panel.id + '-copy';
    return link;
  });
  const jobs = Array.from(stage.querySelectorAll('#experience article.entry'));
  const experienceIndex = panels.findIndex(panel => panel.id === 'experience');
  // Each scroll stop is one section, except Experience which gets one stop per job.
  const stops = panels.flatMap((panel, p) => (
    p === experienceIndex && jobs.length > 1
      ? jobs.map((_, job) => ({panel: p, job}))
      : [{panel: p, job: 0}]
  ));
  let current = 0;
  let showJob;
  if (jobs.length > 1) {
    const pager = document.createElement('div');
    pager.className = 'job-pager';
    pager.innerHTML = '<button type="button">Previous job</button><span role="status"></span><button type="button">Next job</button>';
    const [previous, next] = pager.querySelectorAll('button');
    const count = pager.querySelector('[role="status"]');
    const bar = document.createElement('input');
    bar.type = 'range';
    bar.className = 'job-scrollbar';
    bar.min = '1';
    bar.max = String(jobs.length);
    bar.setAttribute('aria-label','Browse work experience');
    stage.append(bar);
    bar.addEventListener('input', () => goToJob(Number(bar.value) - 1, false));
    showJob = function(position) {
      bar.value = String(position + 1);
      bar.setAttribute('aria-valuetext','Job ' + bar.value + ' of ' + jobs.length);
      jobs[position].closest('section').scrollTop = 0;
      current = position;
      jobs.forEach((job, i) => { job.hidden = i !== current; });
      count.textContent = 'Job ' + (current + 1) + ' of ' + jobs.length;
      previous.disabled = current === 0;
      next.disabled = current === jobs.length - 1;
      if (!reducedMotion) jobs[current].animate([
        {opacity:0, transform:'translateY(10px)'},
        {opacity:1, transform:'translateY(0)'}
      ], {duration:320, easing:'cubic-bezier(.22,1,.36,1)'});
    }
    jobs[0].before(pager);
    previous.addEventListener('click', () => goToJob(current - 1, true));
    next.addEventListener('click', () => goToJob(current + 1, true));
    showJob(0);
  }
  const cta = document.createElement('div');
  cta.className = 'cv-cta';
  cta.innerHTML = '<a class="cv-cta-primary" href="#contact">Discuss your project</a><a class="cv-cta-secondary" href="work/">View my work</a><a class="cv-cta-sound" href="https://thabozvision.framer.website/" target="_blank" rel="noopener noreferrer">Sound Portfolio</a>';
  stage.append(cta);
  const pin = document.createElement('div');
  pin.className = 'cv-pin';
  const sectionPhotos = {
    about: 'images/VizT.jpg',
    experience: 'images/EXopImages.jpg',
    education: 'images/Anima.jpg?v=2',
    certificates: 'images/MaroonGal.jpg',
    skills: 'images/DoorOrange.jpg',
    competencies: 'images/Spacemen.jpg',
    tools: 'images/Lady-in-white2.jpg',
    ventures: 'images/PurpGal.jpg',
    contact: 'images/DoorWhite.jpg'
  };
  const backdrop = document.createElement('div');
  backdrop.className = 'index-backdrop';
  backdrop.setAttribute('aria-hidden','true');
  pin.append(backdrop, stage, index);
  resume.replaceChildren(pin);
  resume.classList.add('indexed');
  resume.style.setProperty('--cv-steps', String(stops.length));
  let photoRequest = 0;
  function switchPhoto(panelId) {
    const request = ++photoRequest;
    const img = new Image();
    img.alt = '';
    img.src = sectionPhotos[panelId] || sectionPhotos.about;
    img.decode().then(() => {
      if (request !== photoRequest) return;
      const previous = backdrop.lastElementChild;
      backdrop.replaceChildren(...(previous ? [previous] : []), img);
      if (!previous || reducedMotion) {
        previous?.remove();
        return;
      }
      const motion = img.animate([
        {clipPath:'inset(0 100% 0 0)',transform:'scale(1.045)'},
        {clipPath:'inset(0 0% 0 0)',transform:'scale(1)'}
      ],{duration:720,easing:'cubic-bezier(.22,1,.36,1)'});
      motion.onfinish = () => previous.remove();
    }).catch(() => {});
  }
  function animateSkills() {
    const panel = panels.find(item => item.id === 'skills');
    if (!panel) return;
    panel.querySelectorAll('.skill-row').forEach(row => {
      const value = Number(row.dataset.value || 0);
      const fill = row.querySelector('.skill-fill');
      const pct = row.querySelector('.skill-pct');
      if (fill) {
        fill.style.setProperty('--target-width', `${value}%`);
        fill.style.transition = 'none';
        fill.style.width = '0%';
        void fill.offsetWidth;
        fill.style.transition = '';
      }
      if (pct) pct.textContent = '0';
      requestAnimationFrame(() => {
        if (fill) fill.style.width = `${value}%`;
        if (pct) animateCounter(pct, value);
      });
    });
  }
  let visibleIndex = -1;
  let visibleStop = -1;
  function selectPanel(n) {
    if (n < 0 || n >= panels.length || n === visibleIndex) return;
    visibleIndex = n;
    const activePanel = panels[n];
    stage.classList.toggle('show-job-bar', activePanel.id === 'experience');
    panels.forEach((panel, i) => {
      panel.hidden = i !== n;
      if (i === n) links[i].setAttribute('aria-current','location');
      else links[i].removeAttribute('aria-current');
    });
    resume.querySelectorAll('.cv-count').forEach(el => {
      el.textContent = String(n + 1).padStart(2,'0') + ' / ' + String(panels.length).padStart(2,'0');
    });
    switchPhoto(activePanel.id);
    activePanel.scrollTop = 0;
    if (activePanel.id === 'skills') animateSkills();
    if (!reducedMotion) activePanel.animate([
      {opacity:0, transform:'translateY(14px)'},
      {opacity:1, transform:'translateY(0)'}
    ], {duration:480, easing:'cubic-bezier(.22,1,.36,1)'});
  }
  function selectStop(n) {
    if (n < 0 || n >= stops.length || n === visibleStop) return;
    visibleStop = n;
    const stop = stops[n];
    selectPanel(stop.panel);
    if (stop.panel === experienceIndex && showJob) showJob(stop.job);
  }

  // Scroll-driven stepping: the panel is pinned, scroll position picks the section (or the job within Experience).
  function scrollRange() {
    return Math.max(1, resume.offsetHeight - window.innerHeight);
  }
  function scrollToStop(n, smooth) {
    const top = resume.getBoundingClientRect().top + window.scrollY + (n / Math.max(1, stops.length - 1)) * scrollRange();
    window.scrollTo({top, behavior: smooth && !reducedMotion ? 'smooth' : 'instant'});
  }
  function stopFromScroll() {
    const progress = Math.min(1, Math.max(0, -resume.getBoundingClientRect().top / scrollRange()));
    return Math.round(progress * (stops.length - 1));
  }
  function stopForPanel(panelIndex) {
    return stops.findIndex(stop => stop.panel === panelIndex);
  }
  function stopForJob(jobIndex) {
    return stops.findIndex(stop => stop.panel === experienceIndex && stop.job === jobIndex);
  }
  function goToJob(jobIndex, smooth) {
    if (jobIndex < 0 || jobIndex >= jobs.length) return;
    const n = stopForJob(jobIndex);
    if (n >= 0) goToStop(n, smooth);
    else showJob?.(jobIndex);
  }
  let ignoreScroll = false;
  let ignoreTimer = 0;
  function updateFromScroll() {
    if (ignoreScroll) return;
    selectStop(stopFromScroll());
  }
  let scrollFrame = 0;
  function queueScrollUpdate() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      updateFromScroll();
    });
  }
  window.addEventListener('scroll', queueScrollUpdate, {passive:true});
  window.addEventListener('resize', queueScrollUpdate);
  window.addEventListener('scrollend', () => { ignoreScroll = false; });

  function panelIndexForHash() {
    return panels.findIndex(panel => '#' + panel.id === location.hash);
  }
  function goToPanel(n, smooth) {
    if (n < 0) return;
    const stop = stopForPanel(n);
    if (stop >= 0) goToStop(stop, smooth);
  }
  function goToStop(n, smooth) {
    if (n < 0 || n >= stops.length) return;
    selectStop(n);
    scrollToStop(n, smooth);
    if (smooth && !reducedMotion) {
      ignoreScroll = true;
      clearTimeout(ignoreTimer);
      ignoreTimer = setTimeout(() => { ignoreScroll = false; }, 1200);
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const n = panels.findIndex(panel => '#' + panel.id === link.getAttribute('href'));
    if (n < 0) return;
    event.preventDefault();
    history.replaceState(null, '', '#' + panels[n].id);
    goToPanel(n, true);
  });
  links.forEach((link, i) => {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      selectPanel(i);
      visibleStop = -1;
    });
    link.addEventListener('focus', () => {
      selectPanel(i);
      visibleStop = -1;
    });
  });
  window.addEventListener('hashchange', () => goToPanel(panelIndexForHash(), true));
  const initialPanel = panelIndexForHash();
  if (initialPanel > 0) {
    const alignInitial = () => goToPanel(initialPanel, false);
    requestAnimationFrame(alignInitial);
    window.addEventListener('load', () => requestAnimationFrame(alignInitial), {once:true});
  } else {
    selectStop(0);
  }
  // 4. Section reveal, active sticky header brightening, skill bar & counter animation
  function animateCounter(el, target) {
    if (reducedMotion) {
      el.textContent = `${target}`;
      return;
    }
    const duration = 1000;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(eased * target)}`;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const revealObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const target = entry.target;
        target.classList.add('is-visible');
      });
    },
    { threshold: 0.16 }
  );

  document.querySelectorAll('.resume-section, .site-footer').forEach(el => {
    revealObserver.observe(el);
  });

  const activeSectionObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-active', entry.isIntersecting);
      });
    },
    { rootMargin: '-18% 0px -52% 0px' }
  );

  document.querySelectorAll('.resume-section').forEach(sec => {
    activeSectionObserver.observe(sec);
  });

  // 5. HalftoneWordmarkFooter (exact canvas implementation for "Portfolio")
  const hwfRoot = document.getElementById('halftone-portfolio');
  if (hwfRoot) {
    const canvas = hwfRoot.querySelector('canvas');
    const ctx = canvas && canvas.getContext('2d');
    if (canvas && ctx) {
      const config = {
        wordmark: 'Portfolio',
        background: '#014cb7',
        ink: '#ffffff',
        warm: '#ff4d2e',
        dotGap: 6,
        radius: 85,
        crop: 0.2,
        grain: 0.4,
        alignment: 'center',
        fontFamily: '"Inter Tight", "Inter", "Helvetica Neue", Arial, system-ui, sans-serif',
        fontWeight: 800
      };

      const inkRGB = [255, 255, 255];
      const warmRGB = [255, 77, 46];

      let width = 0;
      let height = 0;
      let dpr = 1;
      let pointerX = -1e5;
      let pointerY = -1e5;
      let rafId = 0;
      let isVisible = true;
      let needsDraw = true;
      let ripple = { x: 0, y: 0, t: -1 };
      let dots = new Float32Array(0);
      let dotCount = 0;
      let grainCanvas = null;

      function buildDots() {
        const rect = hwfRoot.getBoundingClientRect();
        width = Math.max(1, Math.round(rect.width));
        height = Math.max(1, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);

        const offscreen = document.createElement('canvas');
        offscreen.width = width;
        offscreen.height = height;
        const octx = offscreen.getContext('2d', { willReadFrequently: true });
        if (!octx) return;

        octx.font = `${config.fontWeight} 100px ${config.fontFamily}`;
        const targetWidth = width * 0.88;
        const measured100 = octx.measureText(config.wordmark).width;
        const fontSize = measured100 > 0 ? (targetWidth / measured100) * 100 : 100;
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
          let x = dots[idx];
          let y = dots[idx + 1];
          let vx = dots[idx + 2];
          let vy = dots[idx + 3];
          const hx = dots[idx + 4];
          const hy = dots[idx + 5];
          const r = dots[idx + 6];

          if (!reducedMotion) {
            if (rippleAge < 900) {
              const rdx = hx - ripple.x;
              const rdy = hy - ripple.y;
              const dist = Math.sqrt(rdx * rdx + rdy * rdy) + 0.001;
              const band = 1 - Math.min(1, Math.abs(dist - rippleDist) / 26);
              if (band > 0) {
                const force = band * 3.2 * (1 - rippleAge / 900);
                vx += (rdx / dist) * force;
                vy += (rdy / dist) * force;
              }
            }

            const dx = x - pointerX;
            const dy = y - pointerY;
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
              x = hx;
              y = hy;
              vx = 0;
              vy = 0;
            }

            dots[idx] = x;
            dots[idx + 1] = y;
            dots[idx + 2] = vx;
            dots[idx + 3] = vy;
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
        if (needsDraw) {
          rafId = requestAnimationFrame(frame);
        }
      }

      function schedule() {
        needsDraw = true;
        if (!rafId && isVisible) {
          rafId = requestAnimationFrame(frame);
        }
      }

      function toLocal(e) {
        const rect = canvas.getBoundingClientRect();
        return [e.clientX - rect.left, e.clientY - rect.top];
      }

      hwfRoot.addEventListener('pointermove', e => {
        const [lx, ly] = toLocal(e);
        pointerX = lx;
        pointerY = ly;
        schedule();
      });

      hwfRoot.addEventListener('pointerleave', () => {
        pointerX = -1e5;
        pointerY = -1e5;
        schedule();
      });

      hwfRoot.addEventListener('pointerdown', e => {
        if (reducedMotion || (e.target && e.target.closest && e.target.closest('a,button'))) return;
        const [lx, ly] = toLocal(e);
        ripple = { x: lx, y: ly, t: performance.now() };
        schedule();
      });

      if ('ResizeObserver' in window) {
        new ResizeObserver(() => {
          buildDots();
          schedule();
        }).observe(hwfRoot);
      }

      const hwfObserver = new IntersectionObserver(entries => {
        isVisible = !entries[0] || entries[0].isIntersecting;
        if (isVisible) schedule();
      });
      hwfObserver.observe(hwfRoot);

      buildDots();
      stepAndDraw(performance.now());
      schedule();

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          buildDots();
          schedule();
        }).catch(() => {});
      }
    }
  }
})();
