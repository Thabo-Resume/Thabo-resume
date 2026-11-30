(() => {
  'use strict';

  document.documentElement.classList.add('work-gallery-active');
  document.body.classList.add('work-gallery-active');
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

  const stage = document.getElementById('work-stage');
  if (!stage) return;

  const scenes = Array.from(stage.querySelectorAll('.work-gallery__scene'));
  const titles = Array.from(stage.querySelectorAll('.work-gallery__title'));
  const thumbs = Array.from(stage.querySelectorAll('.work-gallery__thumb'));
  const caseLink = document.getElementById('work-case-link');
  const caseTitle = document.getElementById('work-case-title');
  const dockWrap = document.getElementById('work-dock-wrap');
  const dock = dockWrap ? dockWrap.querySelector('.work-gallery__dock') : null;
  const dragHandle = document.getElementById('work-drag-handle');

  let dockIndicator = null;
  if (dock && thumbs.length > 0) {
    dockIndicator = document.createElement('span');
    dockIndicator.className = 'work-gallery__dock-indicator';
    dockIndicator.setAttribute('aria-hidden', 'true');
    dock.appendChild(dockIndicator);
    dock.classList.add('has-indicator');
  }

  const meta = scenes.map(el => ({
    title: el.dataset.title || '',
    href: el.dataset.href || '#'
  }));

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeIndex = 0;
  let rafId = null;
  let snapAnimId = null;
  let isSnapping = false;
  let wheelDelta = 0;
  let wheelResetId = null;

  function playActiveSceneVideos(index) {
    scenes.forEach((scene, i) => {
      scene.querySelectorAll('video').forEach(video => {
        if (i === index) {
          void video.play().catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      });
    });
  }

  function updateActiveState(index) {
    if (index === activeIndex && scenes[index].classList.contains('is-active')) return;
    activeIndex = index;

    scenes.forEach((el, i) => el.classList.toggle('is-active', i === index));
    titles.forEach((el, i) => {
      el.classList.toggle('is-active', i === index);
      const isHidden = el.dataset.hidden === 'true';
      el.setAttribute('aria-hidden', String(isHidden || i !== index));
    });
    thumbs.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === index);
      if (i === index) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });

    if (caseLink && caseTitle && meta[index]) {
      caseLink.href = meta[index].href;
      caseLink.setAttribute('aria-label', `View the ${meta[index].title} project case study`);
      caseTitle.textContent = `${meta[index].title} \u2197`;
    }

    playActiveSceneVideos(index);
  }

  function applyParallax(progress) {
    scenes.forEach((scene, i) => {
      const distance = i - progress;
      const magnitude = Math.min(1, Math.abs(distance));
      const opacity = Math.max(0, 1 - Math.abs(distance));
      const shift = Math.max(-1, Math.min(1, distance)) * 8;

      scene.style.opacity = String(opacity);
      scene.style.zIndex = opacity > 0 ? '1' : '0';
      scene.style.transform = reducedMotion
        ? `scale(${opacity > 0.5 ? 1 : 1.08})`
        : `translate3d(0, ${shift}vh, 0) scale(${1 + magnitude * 0.08})`;
    });

    titles.forEach((title, i) => {
      const distance = i - progress;
      const magnitude = Math.min(1, Math.abs(distance));
      const opacity = Math.max(0, 1 - Math.abs(distance));
      const shift = Math.max(-1, Math.min(1, distance)) * 10;

      title.style.opacity = String(opacity);
      title.style.transform = reducedMotion
        ? `scale(${opacity > 0.5 ? 1 : 1.08})`
        : `translate3d(0, ${shift}vh, 0) scale(${1 + magnitude * 0.08})`;
    });
  }

  function syncDockToProgress(progress) {
    if (!dock || !thumbs.length) return;
    const maxIndex = thumbs.length - 1;
    const clamped = Math.max(0, Math.min(maxIndex, progress));

    if (dockIndicator) {
      const lower = Math.floor(clamped);
      const upper = Math.min(maxIndex, lower + 1);
      const frac = clamped - lower;
      const startLeft = thumbs[lower].offsetLeft;
      const endLeft = thumbs[upper].offsetLeft;
      const x = startLeft + (endLeft - startLeft) * frac - 5;
      dockIndicator.style.transform = `translate3d(${x - 5}px, 0, 0)`;
    }

    const maxScroll = dock.scrollWidth - dock.clientWidth;
    if (maxScroll > 0 && maxIndex > 0) {
      dock.scrollLeft = (clamped / maxIndex) * maxScroll;
    }
  }

  function syncSceneToScroll() {
    rafId = null;
    const vh = Math.max(window.innerHeight, 1);
    const progress = Math.max(0, Math.min(scenes.length - 1, window.scrollY / vh));
    const nextIndex = Math.max(0, Math.min(scenes.length - 1, Math.round(progress)));

    applyParallax(progress);
    syncDockToProgress(progress);
    updateActiveState(nextIndex);
  }

  function animateToScene(requestedIndex) {
    const index = Math.max(0, Math.min(scenes.length - 1, requestedIndex));
    const startY = window.scrollY;
    const targetY = index * window.innerHeight;
    const distance = targetY - startY;

    if (snapAnimId !== null) window.cancelAnimationFrame(snapAnimId);
    updateActiveState(index);

    if (reducedMotion || Math.abs(distance) < 1) {
      window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      isSnapping = false;
      document.documentElement.classList.remove('work-gallery-snapping');
      syncSceneToScroll();
      return;
    }

    isSnapping = true;
    document.documentElement.classList.add('work-gallery-snapping');
    const startedAt = performance.now();
    const duration = 820;

    function tick(now) {
      const elapsed = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 5);
      window.scrollTo({ top: startY + distance * eased, left: 0, behavior: 'auto' });

      if (elapsed < 1) {
        snapAnimId = window.requestAnimationFrame(tick);
        return;
      }
      window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      snapAnimId = null;
      isSnapping = false;
      document.documentElement.classList.remove('work-gallery-snapping');
      syncSceneToScroll();
    }

    snapAnimId = window.requestAnimationFrame(tick);
  }

  const scheduleSync = () => {
    if (rafId === null) rafId = window.requestAnimationFrame(syncSceneToScroll);
  };

  window.addEventListener('scroll', scheduleSync, { passive: true });
  window.addEventListener('resize', scheduleSync);

  window.addEventListener('wheel', event => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    if (isSnapping) return;

    wheelDelta += event.deltaY;
    if (wheelResetId !== null) window.clearTimeout(wheelResetId);
    wheelResetId = window.setTimeout(() => { wheelDelta = 0; }, 140);

    if (Math.abs(wheelDelta) < 8) return;
    const dir = wheelDelta > 0 ? 1 : -1;
    wheelDelta = 0;
    animateToScene(activeIndex + dir);
  }, { passive: false });

  window.addEventListener('keydown', event => {
    const target = event.target;
    if (target && target.closest && target.closest('.work-gallery__dock-wrap, .nav-wrapper')) return;

    let nextIndex = null;
    if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
      nextIndex = activeIndex + 1;
    } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      nextIndex = activeIndex - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = scenes.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    animateToScene(nextIndex);
  });

  thumbs.forEach((btn, i) => {
    btn.addEventListener('click', () => animateToScene(i));
  });

  stage.addEventListener('click', event => {
    if (event.target && event.target.closest && event.target.closest('a, button, .work-gallery__dock-wrap')) return;
    window.location.assign(meta[activeIndex].href);
  });

  // Draggable & keyboard-movable thumbnail dock
  let dockX = 0;
  let dockY = 0;
  let dragStart = null;

  function applyDockOffset(x, y) {
    dockX = x;
    dockY = y;
    if (dockWrap) {
      dockWrap.style.setProperty('--dock-x', `${x}px`);
      dockWrap.style.setProperty('--dock-y', `${y}px`);
    }
  }

  if (dragHandle && dockWrap) {
    dragHandle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragHandle.setPointerCapture(event.pointerId);
      dragStart = {
        pointerId: event.pointerId,
        pointerX: event.clientX,
        pointerY: event.clientY,
        offsetX: dockX,
        offsetY: dockY
      };
      dockWrap.classList.add('is-dragging');
    });

    dragHandle.addEventListener('pointermove', event => {
      if (!dragStart || dragStart.pointerId !== event.pointerId) return;
      const rect = dockWrap.getBoundingClientRect();
      const baseLeft = rect.left - dockX;
      const baseTop = rect.top - dockY;
      const edge = 12;
      const nextX = dragStart.offsetX + event.clientX - dragStart.pointerX;
      const nextY = dragStart.offsetY + event.clientY - dragStart.pointerY;
      const minX = edge - baseLeft;
      const maxX = window.innerWidth - rect.width - edge - baseLeft;
      const minY = 64 - baseTop;
      const maxY = window.innerHeight - rect.height - edge - baseTop;
      applyDockOffset(
        Math.min(maxX, Math.max(minX, nextX)),
        Math.min(maxY, Math.max(minY, nextY))
      );
    });

    const endDrag = event => {
      if (!dragStart || dragStart.pointerId !== event.pointerId) return;
      dragStart = null;
      dockWrap.classList.remove('is-dragging');
      try { dragHandle.releasePointerCapture(event.pointerId); } catch {}
    };
    dragHandle.addEventListener('pointerup', endDrag);
    dragHandle.addEventListener('pointercancel', endDrag);

    dragHandle.addEventListener('keydown', event => {
      const step = event.shiftKey ? 32 : 12;
      if (event.key === 'Home') {
        event.preventDefault();
        applyDockOffset(0, 0);
        return;
      }
      const moves = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step]
      };
      const delta = moves[event.key];
      if (!delta) return;
      event.preventDefault();
      applyDockOffset(dockX + delta[0], dockY + delta[1]);
    });
  }

  // Resume playback on first gesture & visibility return
  const resumeActive = () => playActiveSceneVideos(activeIndex);
  window.addEventListener('pointerdown', resumeActive, { once: true, passive: true });
  window.addEventListener('touchstart', resumeActive, { once: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resumeActive();
  });

  updateActiveState(0);
  syncSceneToScroll();
  playActiveSceneVideos(0);
})();
