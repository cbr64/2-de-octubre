(function (window, document) {
  'use strict';

  var dialog = document.getElementById('preloader');
  var introScene = document.getElementById('intro-scene');
  var editPhoto = document.getElementById('edit-photo');
  var heroVideo = document.getElementById('hero-video');
  var staticVideo = document.getElementById('final-static-video');
  var staticPoster = document.querySelector('.poster');
  var finalSection = document.getElementById('presente');
  var soundToggle = document.getElementById('sound-toggle');
  var videoIndex;
  var audioOne = document.getElementById('background-audio-1');
  var audioTwo = document.getElementById('background-audio-2');
  var hoverAudio = document.getElementById('hover-audio');
  var clickAudio = document.getElementById('click-audio');
  var videos = document.querySelectorAll('[data-viewport-video], #hero-video');
  var introVideos = document.querySelectorAll('[data-viewport-video], #hero-video, #final-static-video');
  var effects = new window.ScrollEffects();
  var gate;
  var lenis = null;
  var entered = false;
  var zoomOnEntry = false;
  var audioEnabled = true;
  var audioStarted = false;
  var audioTwoActive = false;
  var audioFade = null;
  var audioPlayRequest = null;
  var frameRequest = null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var siteHeader = document.querySelector('.site-header');
  var mainContent = document.getElementById('main-content');
  var lastScrollY = window.scrollY;
  var introProgressBar = document.getElementById('intro-progress');
  var introProgressFill = document.getElementById('intro-progress-fill');
  var introProgressPercent = document.getElementById('intro-progress-percent');
  var introLoader = document.getElementById('intro-loader');
  var introLoadStatus = document.getElementById('intro-load-status');
  var introTasks = [];
  var introAssetsStarted = false;
  var introAssetsReady = false;
  var introMinimumElapsed = false;
  var introProgressFaded = false;
  var introExitStarted = false;
  var introLoadFailures = 0;
  var introLoadTimeout = null;

  function addIntroTask(label, weight, media) {
    var task = { label: label, weight: weight, progress: 0, complete: false, media: Boolean(media) };
    introTasks.push(task);
    return task;
  }

  function updateIntroProgress() {
    var totalWeight = 0;
    var completedWeight = 0;
    var progress;
    var i;
    for (i = 0; i < introTasks.length; i += 1) {
      totalWeight += introTasks[i].weight;
      completedWeight += introTasks[i].weight * introTasks[i].progress;
    }
    progress = totalWeight ? Math.floor(completedWeight / totalWeight * 100) : 0;
    if (!introAssetsReady) { progress = Math.min(progress, 99); }
    if (introProgressFill) { introProgressFill.style.width = progress + '%'; }
    if (introProgressPercent) { introProgressPercent.textContent = progress + '%'; }
    if (introProgressBar) { introProgressBar.setAttribute('aria-valuenow', String(progress)); }
  }

  function allIntroTasksComplete() {
    var i;
    for (i = 0; i < introTasks.length; i += 1) {
      if (!introTasks[i].complete) { return false; }
    }
    return true;
  }

  function completeIntroLoading() {
    if (introAssetsReady || !allIntroTasksComplete()) { return; }
    introAssetsReady = true;
    if (introLoadTimeout !== null) { window.clearTimeout(introLoadTimeout); }
    if (introLoadFailures && introLoadStatus) {
      introLoadStatus.textContent = 'Algunos recursos no se pudieron cargar; la experiencia continuará.';
      introLoadStatus.hidden = false;
    }
    updateIntroProgress();
    if (introLoader) {
      window.setTimeout(function () {
        introLoader.classList.add('is-fading');
        window.setTimeout(function () {
          introLoader.setAttribute('aria-hidden', 'true');
          introProgressFaded = true;
          finishIntro();
        }, 320);
      }, 500);
    } else {
      introProgressFaded = true;
      finishIntro();
    }
  }

  function completeIntroTask(task, failed, error) {
    if (task.complete) { return; }
    task.complete = true;
    task.progress = 1;
    if (failed) {
      introLoadFailures += 1;
      if (!task.media && error) { console.error('No se pudo cargar ' + task.label + '.', error); }
    }
    updateIntroProgress();
    if (introAssetsStarted) { completeIntroLoading(); }
  }

  function getBufferedRatio(media) {
    var ranges = media.buffered;
    var duration = media.duration;
    var contiguousEnd = 0;
    var hasInitialRange = false;
    var i;
    if (!ranges || !ranges.length) { return media.readyState >= 2 ? 0.1 : 0; }
    if (!isFinite(duration) || duration <= 0) { return 0.1; }
    for (i = 0; i < ranges.length; i += 1) {
      if (!hasInitialRange) {
        if (ranges.start(i) > 0.25) { continue; }
        contiguousEnd = ranges.end(i);
        hasInitialRange = true;
      } else {
        if (ranges.start(i) > contiguousEnd + 0.25) { break; }
        contiguousEnd = Math.max(contiguousEnd, ranges.end(i));
      }
      if (contiguousEnd >= duration * 0.999) { return 1; }
    }
    if (hasInitialRange) { return Math.max(0, Math.min(contiguousEnd / duration, 0.999)); }
    return media.readyState >= 2 ? 0.1 : 0;
  }

  function loadIntroMedia(media, label, weight) {
    var task = addIntroTask(label, weight, true);
    function updateProgress() {
      if (task.complete) { return; }
      task.progress = Math.max(task.progress, getBufferedRatio(media));
      updateIntroProgress();
      if (task.progress >= 1) { completeIntroTask(task, false); }
    }
    media.addEventListener('progress', updateProgress);
    media.addEventListener('loadedmetadata', updateProgress);
    media.addEventListener('loadeddata', updateProgress);
    media.addEventListener('canplaythrough', function () {
      if (media.readyState >= 4) { completeIntroTask(task, false); }
      else { updateProgress(); }
    });
    media.addEventListener('error', function () {
      completeIntroTask(task, true, media.error || new Error('Error de carga'));
    });
    media.preload = 'auto';
    media.load();
    window.setTimeout(function () {
      if (!task.complete && window.HTMLMediaElement && media.networkState === window.HTMLMediaElement.NETWORK_NO_SOURCE) {
        console.error('No se pudo cargar ' + label + '.', media.error || new Error('No hay una fuente compatible'));
        completeIntroTask(task, true);
      }
    }, 1000);
  }

  function loadIntroImage(url, label) {
    var task = addIntroTask(label, 1, false);
    var image = new window.Image();
    image.addEventListener('load', function () { completeIntroTask(task, false); }, { once: true });
    image.addEventListener('error', function (error) { completeIntroTask(task, true, error); }, { once: true });
    image.src = url;
    if (image.complete) {
      completeIntroTask(task, image.naturalWidth === 0, image.naturalWidth === 0 ? new Error('Imagen vacía') : null);
    }
  }

  function loadIntroAssets() {
    var images = document.querySelectorAll('img[src]');
    var imageUrls = {};
    var imageIndex;
    var mediaIndex;
    var task;
    var fontTask;
    var videoLabel;
    for (mediaIndex = 0; mediaIndex < introVideos.length; mediaIndex += 1) {
      videoLabel = introVideos[mediaIndex].querySelector('source');
      loadIntroMedia(introVideos[mediaIndex], videoLabel ? videoLabel.getAttribute('src') : 'video de fondo', 20);
    }
    loadIntroMedia(audioOne, 'audiofondo_1.mp3', 2);
    loadIntroMedia(audioTwo, 'audiofondo_2.mp3', 2);
    loadIntroMedia(hoverAudio, 'audio/type.wav', 1);
    loadIntroMedia(clickAudio, 'audio/click.wav', 1);
    for (imageIndex = 0; imageIndex < images.length; imageIndex += 1) {
      if (!images[imageIndex].src || imageUrls[images[imageIndex].src]) { continue; }
      imageUrls[images[imageIndex].src] = true;
      task = addIntroTask(images[imageIndex].src, 1, false);
      if (images[imageIndex].complete) {
        completeIntroTask(task, images[imageIndex].naturalWidth === 0, images[imageIndex].naturalWidth === 0 ? new Error('Imagen vacía') : null);
      } else {
        (function (image, imageTask) {
          image.addEventListener('load', function () { completeIntroTask(imageTask, false); }, { once: true });
          image.addEventListener('error', function () { completeIntroTask(imageTask, true, new Error(image.src)); }, { once: true });
        }(images[imageIndex], task));
      }
    }
    if (!imageUrls[new window.URL('img/plazatresculturas.webp', document.baseURI).href]) {
      loadIntroImage('img/plazatresculturas.webp', 'img/plazatresculturas.webp');
    }
    if (!imageUrls[new window.URL('img/sinfoto.png', document.baseURI).href]) {
      loadIntroImage('img/sinfoto.png', 'img/sinfoto.png');
    }
    if (document.fonts && document.fonts.load) {
      fontTask = addIntroTask('fuentes tipográficas', 2, false);
      Promise.all([
        document.fonts.load('400 16px "JMH Typewriter"'),
        document.fonts.load('700 16px "JMH Typewriter"'),
        document.fonts.load('700 16px "Univers Bold"')
      ]).then(function () {
        completeIntroTask(fontTask, false);
      }, function (error) {
        completeIntroTask(fontTask, true, error);
      });
    }
    task = addIntroTask('recursos de la página', 2, false);
    completeIntroTask(task, false);
    introAssetsStarted = true;
    if (allIntroTasksComplete()) {
      completeIntroLoading();
    } else {
      introLoadTimeout = window.setTimeout(function () {
        var index;
        var pendingTask;
        for (index = 0; index < introTasks.length; index += 1) {
          pendingTask = introTasks[index];
          if (!pendingTask.complete) {
            console.error('La carga de ' + pendingTask.label + ' excedió el tiempo de espera.');
            completeIntroTask(pendingTask, true);
          }
        }
      }, 45000);
    }
  }

  function finishIntro() {
    if (!introScene || !introMinimumElapsed || !introAssetsReady || !introProgressFaded || introExitStarted) { return; }
    introExitStarted = true;
    introScene.classList.add('is-exiting');
    window.setTimeout(function () {
      if (introScene.parentNode) { introScene.parentNode.removeChild(introScene); }
      dialog.classList.remove('is-intro');
    }, 320);
  }

  function markIntroMinimumElapsed() {
    introMinimumElapsed = true;
    finishIntro();
  }

  function updateHeaderVisibility() {
    var currentScrollY = window.scrollY;
    var delta = currentScrollY - lastScrollY;
    if (!siteHeader) { return; }
    if (currentScrollY <= 80) {
      siteHeader.classList.remove('is-hidden');
      lastScrollY = currentScrollY;
      return;
    }
    if (Math.abs(delta) < 8) { return; }
    siteHeader.classList.toggle('is-hidden', delta > 0);
    lastScrollY = currentScrollY;
  }

  function sizeHeroVideo() {
    var header = document.querySelector('.site-header');
    var hero = document.getElementById('inicio');
    if (header && hero) { hero.style.setProperty('--header-height', header.offsetHeight + 'px'); }
  }

  function moveHeroVideo(toGate) {
    var hero = document.getElementById('inicio');
    var target = toGate ? dialog : hero;
    if (!heroVideo || !target) { return; }
    target.appendChild(heroVideo);
    heroVideo.classList.toggle('gate-video', toGate);
    heroVideo.classList.toggle('hero-video', !toGate);
  }

  function moveSoundToggle(toGate) {
    var target = toGate ? dialog : document.querySelector('.site-header');
    if (soundToggle && target) { target.appendChild(soundToggle); }
  }

  function isInViewport(element) {
    var rect = element.getBoundingClientRect();
    if (element === heroVideo && element.parentNode === dialog && !dialog.open) { return false; }
    return rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
  }

  function isPosterHalfVisible() {
    var rect;
    var visibleWidth;
    var visibleHeight;
    if (!staticPoster) { return false; }
    rect = staticPoster.getBoundingClientRect();
    visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
    visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
    return rect.width > 0 && rect.height > 0 && visibleWidth * visibleHeight / (rect.width * rect.height) >= 0.5;
  }

  function updateVideoPlayback(video, visible, userInitiated) {
    var playRequest;
    if (document.hidden || !visible) {
      if (!video.paused) { video.pause(); }
      return;
    }
    if (video.paused && (video.dataset.playbackBlocked !== 'true' || userInitiated)) {
      playRequest = video.play();
      if (playRequest && typeof playRequest.catch === 'function') {
        playRequest.then(function () {
          delete video.dataset.playbackBlocked;
        }).catch(function (error) {
          if (error.name === 'NotAllowedError') {
            video.dataset.playbackBlocked = 'true';
          } else if (error.name !== 'AbortError') {
            console.error('No se pudo reproducir un video de fondo.', error);
          }
        });
      }
    }
  }

  function refreshVideos(userInitiated) {
    var i;
    for (i = 0; i < videos.length; i += 1) {
      updateVideoPlayback(videos[i], isInViewport(videos[i]), userInitiated);
    }
    if (staticVideo && staticPoster) {
      updateVideoPlayback(staticVideo, isPosterHalfVisible(), userInitiated);
    }
  }

  function playInterfaceSound(audio, name) {
    var playRequest;
    audio.currentTime = 0;
    playRequest = audio.play();
    if (playRequest && typeof playRequest.catch === 'function') {
      playRequest.catch(function (error) {
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
          console.error('No se pudo reproducir el sonido de ' + name + '.', error);
        }
      });
    }
  }

  document.addEventListener('pointerover', function (event) {
    var target;
    if (event.pointerType !== 'mouse' || !audioEnabled || !hoverAudio) { return; }
    target = event.target.closest('button, a[href], label.button');
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true' || (event.relatedTarget && target.contains(event.relatedTarget))) { return; }
    playInterfaceSound(hoverAudio, 'hover');
  }, { passive: true });

  document.addEventListener('click', function (event) {
    var target;
    if (!audioEnabled || !clickAudio) { return; }
    target = event.target.closest('button');
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') { return; }
    playInterfaceSound(clickAudio, 'click');
  });

  function configureVideo(video) {
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.addEventListener('error', function () {
      var source = video.currentSrc;
      var sourceElement = video.querySelector('source');
      if (!source && sourceElement) { source = sourceElement.src; }
      if (video.error) {
        console.error('No se pudo cargar el video de fondo ' + (source || 'sin origen') + '.', video.error);
      }
    });
  }

  for (videoIndex = 0; videoIndex < videos.length; videoIndex += 1) {
    configureVideo(videos[videoIndex]);
  }
  if (staticVideo) { configureVideo(staticVideo); }

  function setStaticBackgroundVisible(visible) {
    if (!staticVideo || !staticPoster || !finalSection) { return; }
    finalSection.classList.toggle('is-static-visible', visible);
    updateVideoPlayback(staticVideo, visible);
  }

  function refreshStaticBackground() {
    setStaticBackgroundVisible(isPosterHalfVisible());
  }

  if (staticVideo && staticPoster && finalSection) {
    if ('IntersectionObserver' in window) {
      var posterObserver = new IntersectionObserver(function (entries) {
        var i;
        for (i = 0; i < entries.length; i += 1) {
          setStaticBackgroundVisible(entries[i].isIntersecting && entries[i].intersectionRatio >= 0.5);
        }
      }, { threshold: 0.5 });
      posterObserver.observe(staticPoster);
    } else {
      window.addEventListener('scroll', refreshStaticBackground, { passive: true });
      window.addEventListener('resize', refreshStaticBackground);
      refreshStaticBackground();
    }
  }

  var glowHeadings = document.querySelectorAll('.section h1, .section h2');
  if ('IntersectionObserver' in window) {
    var glowObserver = new window.IntersectionObserver(function (entries) {
      var i;
      for (i = 0; i < entries.length; i += 1) {
        entries[i].target.classList.toggle('is-in-view', entries[i].isIntersecting);
      }
    }, { rootMargin: '64px 0px' });
    for (videoIndex = 0; videoIndex < glowHeadings.length; videoIndex += 1) {
      glowObserver.observe(glowHeadings[videoIndex]);
    }
  }

  document.addEventListener('pointerdown', function () { refreshVideos(true); }, { passive: true });
  document.addEventListener('keydown', function () { refreshVideos(true); });

  function setAudioEnabled(enabled) {
    audioEnabled = enabled;
    soundToggle.setAttribute('aria-pressed', String(enabled));
    soundToggle.setAttribute('aria-label', enabled ? 'Desactivar sonido' : 'Activar sonido');
    if (!enabled) {
      if (audioFade !== null) { window.cancelAnimationFrame(audioFade); audioFade = null; }
      audioPlayRequest = null;
      audioOne.pause();
      audioTwo.pause();
      if (hoverAudio) {
        hoverAudio.pause();
        hoverAudio.currentTime = 0;
      }
      if (clickAudio) {
        clickAudio.pause();
        clickAudio.currentTime = 0;
      }
      audioOne.volume = 0;
      audioTwo.volume = 0;
    } else {
      audioStarted = true;
      syncBackgroundAudio();
    }
  }

  function fadeAudio(target, other) {
    var startTime;
    var targetStart = target.volume;
    var otherStart = other.volume;
    var duration = 1600;
    function frame(time) {
      var progress;
      if (!audioEnabled) { audioFade = null; return; }
      if (!startTime) { startTime = time; }
      progress = Math.min(1, (time - startTime) / duration);
      target.volume = targetStart + (1 - targetStart) * progress;
      other.volume = otherStart * (1 - progress);
      if (progress < 1) {
        audioFade = window.requestAnimationFrame(frame);
      } else {
        other.pause();
        other.volume = 0;
        audioFade = null;
      }
    }
    if (audioFade !== null) { window.cancelAnimationFrame(audioFade); }
    audioFade = window.requestAnimationFrame(frame);
  }

  function syncBackgroundAudio() {
    var target;
    var other;
    var playRequest;
    if (!audioEnabled || !audioStarted || document.hidden) { return; }
    target = audioTwoActive ? audioTwo : audioOne;
    other = audioTwoActive ? audioOne : audioTwo;
    if (!target.paused) {
      fadeAudio(target, other);
      return;
    }
    if (audioPlayRequest === target) { return; }
    target.volume = 0;
    audioPlayRequest = target;
    playRequest = target.play();
    if (playRequest && typeof playRequest.then === 'function') {
      playRequest.then(function () {
        if (audioPlayRequest === target) { audioPlayRequest = null; }
        if (!audioEnabled) { target.pause(); return; }
        if ((audioTwoActive ? audioTwo : audioOne) !== target) { syncBackgroundAudio(); return; }
        fadeAudio(target, other);
      }).catch(function (error) {
        if (audioPlayRequest === target) { audioPlayRequest = null; }
        if (error.name === 'NotAllowedError') {
          setAudioEnabled(false);
        } else if (error.name !== 'AbortError') {
          console.error('No se pudo reproducir el audio de fondo.', error);
        }
      });
    } else {
      fadeAudio(target, other);
    }
  }

  if (heroVideo) {
    heroVideo.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }
  if (soundToggle && audioOne && audioTwo) {
    audioOne.volume = 0;
    audioTwo.volume = 0;
    soundToggle.addEventListener('click', function () {
      setAudioEnabled(!audioEnabled);
    });
    audioOne.addEventListener('error', function () {
      if (audioOne.error) { console.error('No se pudo cargar audiofondo_1.mp3.', audioOne.error); }
    });
    audioTwo.addEventListener('error', function () {
      if (audioTwo.error) { console.error('No se pudo cargar audiofondo_2.mp3.', audioTwo.error); }
    });
  }

  if ('IntersectionObserver' in window) {
    var videoObserver = new IntersectionObserver(function (entries) {
      var i;
      for (i = 0; i < entries.length; i += 1) {
        updateVideoPlayback(entries[i].target, entries[i].isIntersecting);
      }
    });
    var audioObserver = new IntersectionObserver(function (entries) {
      audioTwoActive = entries[0].boundingClientRect.top < window.innerHeight;
      syncBackgroundAudio();
    });
    for (videoIndex = 0; videoIndex < videos.length; videoIndex += 1) {
      videoObserver.observe(videos[videoIndex]);
    }
    audioObserver.observe(document.getElementById('voces'));
  } else {
    window.addEventListener('scroll', refreshVideos, { passive: true });
    window.addEventListener('resize', refreshVideos);
    window.addEventListener('scroll', function () {
      audioTwoActive = document.getElementById('voces').getBoundingClientRect().top < window.innerHeight;
      syncBackgroundAudio();
    }, { passive: true });
    window.addEventListener('resize', function () {
      audioTwoActive = document.getElementById('voces').getBoundingClientRect().top < window.innerHeight;
      syncBackgroundAudio();
    });
    refreshVideos();
  }

  function setupScroll() {
    if (lenis) { lenis.destroy(); lenis = null; }
    if (window.Lenis && !reduced.matches) {
      lenis = new window.Lenis({ autoRaf: false, anchors: false, duration: 1.15 });
      if (dialog.open) { lenis.stop(); }
    }
    effects.dirty = true;
    scheduleFrame();
  }

  document.addEventListener('gate:open', function () {
    if (lenis) { lenis.stop(); }
    if (heroVideo) {
      moveHeroVideo(true);
    }
    if (soundToggle) { moveSoundToggle(true); }
  });
  document.addEventListener('visibilitychange', function () {
    refreshVideos();
    if (!document.hidden) {
      scheduleFrame();
      audioTwoActive = document.getElementById('voces').getBoundingClientRect().top < window.innerHeight;
      syncBackgroundAudio();
    } else {
      if (audioFade !== null) { window.cancelAnimationFrame(audioFade); audioFade = null; }
      audioOne.pause();
      audioTwo.pause();
    }
  });
  document.addEventListener('gate:close', function () {
    if (lenis) { lenis.start(); lenis.resize(); }
    if (heroVideo) {
      moveHeroVideo(false);
    }
    if (soundToggle) { moveSoundToggle(false); }
    if (zoomOnEntry) {
      mainContent.classList.add('is-entering');
      zoomOnEntry = false;
    }
    refreshVideos(true);
    audioStarted = true;
    syncBackgroundAudio();
    if (entered) { effects.start(); }
    scheduleFrame();
  });
  document.addEventListener('profile:ready', function (event) {
    document.getElementById('profile-photo').src = event.detail.url;
    editPhoto.hidden = false;
    document.querySelector('.site-header').classList.add('has-profile');
    if (!entered) {
      entered = true;
      zoomOnEntry = true;
      window.requestAnimationFrame(function () {
        window.scrollTo(0, 0);
        document.getElementById('inicio').focus({ preventScroll: true });
        effects.dirty = true;
      });
    }
  });
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    var target;
    var focusTarget;
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) { return; }
    target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target || !entered) { return; }
    event.preventDefault();
    focusTarget = function () {
      if (!target.hasAttribute('tabindex')) { target.setAttribute('tabindex', '-1'); }
      target.focus({ preventScroll: true });
    };
    window.history.replaceState(null, '', '#' + target.id);
    if (lenis) {
      lenis.scrollTo(target, { offset: -document.querySelector('.site-header').offsetHeight, onComplete: focusTarget });
      scheduleFrame();
    } else {
      target.scrollIntoView({ behavior: 'instant' });
      focusTarget();
    }
  });

  reduced.addEventListener('change', setupScroll);
  sizeHeroVideo();
  window.addEventListener('scroll', function () {
    updateHeaderVisibility();
    scheduleFrame();
  }, { passive: true });
  window.addEventListener('resize', function () {
    sizeHeroVideo();
    scheduleFrame();
  });
  window.addEventListener('wheel', scheduleFrame, { passive: true });
  window.addEventListener('touchstart', scheduleFrame, { passive: true });
  window.addEventListener('touchmove', scheduleFrame, { passive: true });
  window.addEventListener('load', sizeHeroVideo);
  setupScroll();

  if (typeof dialog.showModal === 'function') {
    gate = new window.PhotoGate(dialog);
    editPhoto.addEventListener('click', function () { gate.open(); });
    if (introScene) {
      dialog.classList.add('is-intro');
      loadIntroAssets();
      gate.open();
      window.setTimeout(markIntroMinimumElapsed, 3200);
    } else {
      gate.open();
    }
  } else {
    /* Preserve access to the static document in unsupported browsers. */
    entered = true;
    if (lenis) { lenis.start(); }
    effects.start();
    if (heroVideo) {
      moveHeroVideo(false);
    }
    if (soundToggle) { moveSoundToggle(false); }
  }

  function scheduleFrame() {
    if (frameRequest !== null || document.hidden || dialog.open) { return; }
    frameRequest = window.requestAnimationFrame(frame);
  }

  function frame(time) {
    frameRequest = null;
    if (document.hidden || dialog.open) { return; }
    if (lenis) { lenis.raf(time); }
    effects.update();
    if (lenis && lenis.isScrolling) { scheduleFrame(); }
  }
  scheduleFrame();
}(window, document));
