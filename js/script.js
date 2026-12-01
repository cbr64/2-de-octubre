(function (window, document) {
  'use strict';

  var dialog = document.getElementById('preloader');
  var introScene = document.getElementById('intro-scene');
  var editPhoto = document.getElementById('edit-photo');
  var heroVideo = document.getElementById('hero-video');
  var soundToggle = document.getElementById('sound-toggle');
  var audioOne = document.getElementById('background-audio-1');
  var audioTwo = document.getElementById('background-audio-2');
  var videos = document.querySelectorAll('[data-viewport-video], #hero-video');
  var effects = new window.ScrollEffects();
  var gate;
  var lenis = null;
  var entered = false;
  var audioEnabled = true;
  var audioStarted = false;
  var audioTwoActive = false;
  var audioFade = null;
  var audioPlayRequest = null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function finishIntro(event) {
    if (event && (event.target !== introScene || event.animationName !== 'intro-scene-exit')) { return; }
    if (!introScene) { return; }
    introScene.remove();
    dialog.classList.remove('is-intro');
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

  function updateVideoPlayback(video, visible) {
    var playRequest;
    if (document.hidden || !visible) {
      if (!video.paused) { video.pause(); }
      return;
    }
    if (video.paused) {
      playRequest = video.play();
      if (playRequest && typeof playRequest.catch === 'function') {
        playRequest.catch(function (error) {
          if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
            console.error('No se pudo reproducir un video de fondo.', error);
          }
        });
      }
    }
  }

  function refreshVideos() {
    var i;
    for (i = 0; i < videos.length; i += 1) {
      updateVideoPlayback(videos[i], isInViewport(videos[i]));
    }
  }

  function setAudioEnabled(enabled) {
    audioEnabled = enabled;
    soundToggle.setAttribute('aria-pressed', String(enabled));
    soundToggle.setAttribute('aria-label', enabled ? 'Desactivar sonido' : 'Activar sonido');
    if (!enabled) {
      if (audioFade !== null) { window.cancelAnimationFrame(audioFade); audioFade = null; }
      audioPlayRequest = null;
      audioOne.pause();
      audioTwo.pause();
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
    heroVideo.muted = true;
    heroVideo.addEventListener('error', function () {
      if (heroVideo.error) { console.error('No se pudo cargar el video de inicio.', heroVideo.error); }
    });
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
    var videoIndex;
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
    audioStarted = true;
    syncBackgroundAudio();
    if (entered) { effects.start(); }
  });
  document.addEventListener('profile:ready', function (event) {
    document.getElementById('profile-photo').src = event.detail.url;
    editPhoto.hidden = false;
    document.querySelector('.site-header').classList.add('has-profile');
    if (!entered) {
      entered = true;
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
    } else {
      target.scrollIntoView({ behavior: 'instant' });
      focusTarget();
    }
  });

  reduced.addEventListener('change', setupScroll);
  sizeHeroVideo();
  window.addEventListener('resize', sizeHeroVideo);
  window.addEventListener('load', sizeHeroVideo);
  setupScroll();

  if (typeof dialog.showModal === 'function') {
    gate = new window.PhotoGate(dialog);
    editPhoto.addEventListener('click', function () { gate.open(); });
    if (introScene) {
      dialog.classList.add('is-intro');
      introScene.addEventListener('animationend', finishIntro);
      gate.open();
      window.setTimeout(finishIntro, 3200);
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

  function frame(time) {
    if (lenis) { lenis.raf(time); }
    effects.update();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}(window, document));
