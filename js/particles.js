(function (window, document) {
  'use strict';

  var section = document.getElementById('voces');
  var container = section ? section.querySelector('[data-particles]') : null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!section || !container || typeof window.p5 !== 'function') { return; }

  function createSmokeTexture() {
    var sprite = document.createElement('canvas');
    var context;
    var gradient;
    sprite.width = 128;
    sprite.height = 96;
    context = sprite.getContext('2d');
    gradient = context.createRadialGradient(64, 48, 4, 64, 48, 62);
    gradient.addColorStop(0, 'rgba(190,195,200,0.72)');
    gradient.addColorStop(0.38, 'rgba(145,150,155,0.5)');
    gradient.addColorStop(0.76, 'rgba(95,100,105,0.2)');
    gradient.addColorStop(1, 'rgba(75,80,85,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.ellipse(64, 48, 60, 44, -0.15, 0, Math.PI * 2);
    context.fill();
    return sprite;
  }

  function Flare(p, index, smokeTexture) {
    this.p = p;
    this.index = index;
    this.smokeTexture = smokeTexture;
    this.started = false;
    this.finished = false;
    this.delay = index * 450;
    this.elapsed = 0;
    this.fadeElapsed = 0;
    this.duration = p.random(2800, 3600);
    this.flicker = 1;
    this.smoke = [];
    this.smokeElapsed = 0;
  }

  Flare.prototype.start = function () {
    this.started = true;
    this.finished = false;
    this.elapsed = 0;
    this.fadeElapsed = 0;
    this.delay = this.index * 450;
    this.duration = this.p.random(2800, 3600);
    this.smoke = [];
    this.smokeElapsed = 0;
  };

  Flare.prototype.reset = function () {
    this.started = false;
    this.finished = false;
    this.elapsed = 0;
    this.fadeElapsed = 0;
    this.smoke = [];
    this.smokeElapsed = 0;
  };

  Flare.prototype.update = function (delta) {
    var i;
    var puff;
    if (!this.started || this.finished) { return; }
    if (this.delay > 0) {
      this.delay = Math.max(0, this.delay - delta);
      return;
    }
    this.flicker = this.p.random(0.72, 1.12);
    if (this.elapsed < this.duration) {
      this.elapsed = Math.min(this.duration, this.elapsed + delta);
      this.smokeElapsed += delta;
      if (this.smokeElapsed >= 90) {
        this.smokeElapsed -= 90;
        this.emitSmoke();
      }
    } else {
      this.fadeElapsed += delta;
      if (this.fadeElapsed >= 1400) { this.finished = true; }
    }
    for (i = this.smoke.length - 1; i >= 0; i -= 1) {
      puff = this.smoke[i];
      puff.elapsed += delta;
      puff.x += puff.drift * delta;
      puff.y -= puff.rise * delta;
      puff.size += puff.growth * delta;
      if (puff.elapsed >= puff.life) { this.smoke.splice(i, 1); }
    }
  };

  Flare.prototype.position = function () {
    var p = this.p;
    var progress = Math.min(1, this.elapsed / this.duration);
    var radius = Math.max(12, Math.min(24, p.width * 0.04));
    return {
      x: p.width * (this.index === 0 ? 0.35 : 0.65) +
        Math.sin(progress * Math.PI * 2) * p.width * 0.018,
      y: -radius * 2 + (p.height - radius * 1.25 + radius * 2) * progress * progress
    };
  };

  Flare.prototype.emitSmoke = function () {
    var p = this.p;
    var point = this.position();
    var radius = Math.max(12, Math.min(24, p.width * 0.04));
    this.smoke.push({
      x: point.x + p.random(-radius * 0.25, radius * 0.25),
      y: point.y + radius * 0.5,
      size: p.random(radius * 0.65, radius * 1.15),
      alpha: p.random(0.55, 0.85),
      life: p.random(1400, 1900),
      elapsed: 0,
      drift: p.random(-0.02, 0.02),
      rise: p.random(0.012, 0.022),
      growth: p.random(0.008, 0.016)
    });
  };

  Flare.prototype.drawSmoke = function () {
    var context = this.p.drawingContext;
    var i;
    var puff;
    if (!this.smoke.length) { return; }
    context.save();
    context.globalCompositeOperation = 'source-over';
    for (i = 0; i < this.smoke.length; i += 1) {
      puff = this.smoke[i];
      context.globalAlpha = puff.alpha * (1 - puff.elapsed / puff.life);
      context.drawImage(this.smokeTexture, puff.x - puff.size * 1.4, puff.y - puff.size, puff.size * 2.8, puff.size * 2);
    }
    context.restore();
  };

  Flare.prototype.draw = function () {
    var p = this.p;
    var progress;
    var radius;
    var x;
    var y;
    var point;
    var alpha;
    var color;
    var red;
    var green;
    var blue;
    var context;
    if (!this.started || this.finished || this.delay > 0) { return; }

    this.drawSmoke();
    progress = Math.min(1, this.elapsed / this.duration);
    radius = Math.max(12, Math.min(24, p.width * 0.04));
    point = this.position();
    x = point.x;
    y = point.y;
    alpha = this.elapsed >= this.duration ? Math.max(0, 1 - this.fadeElapsed / 1400) : 1;
    color = p.lerpColor(p.color(255), p.color(85, 255, 101), progress);
    red = p.red(color);
    green = p.green(color);
    blue = p.blue(color);
    context = p.drawingContext;
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.shadowColor = 'rgba(' + red + ',' + green + ',' + blue + ',' + alpha + ')';
    context.shadowBlur = radius * 2.2 * this.flicker;
    p.noStroke();
    p.fill(red, green, blue, 22 * alpha);
    p.ellipse(x, y, radius * 6 * this.flicker, radius * 6 * this.flicker);
    p.fill(red, green, blue, 58 * alpha);
    p.ellipse(x, y, radius * 3.5 * this.flicker, radius * 3.5 * this.flicker);
    p.fill(red, green, blue, 180 * alpha);
    p.ellipse(x, y, radius * 1.6, radius * 2.2);
    p.fill(red, green, blue, 255 * alpha);
    p.ellipse(x, y, radius * 0.75, radius * 1.1);
    context.restore();
  };

  function sketch(p) {
    var flares = [];
    var smokeTexture;
    var ready = false;
    var visible = false;
    var started = false;

    function start() {
      var i;
      if (!ready) { return; }
      started = true;
      for (i = 0; i < flares.length; i += 1) { flares[i].start(); }
    }

    function allFinished() {
      var i;
      for (i = 0; i < flares.length; i += 1) {
        if (!flares[i].finished) { return false; }
      }
      return true;
    }

    function syncLoop() {
      if (!ready) { return; }
      if (visible && !reduced.matches && (!started || allFinished())) { start(); }
      if (visible && started && !reduced.matches) { p.loop(); }
      else { p.noLoop(); p.redraw(); }
    }

    p.setup = function () {
      var i;
      p.pixelDensity(1);
      p.createCanvas(p.windowWidth, p.windowHeight);
      smokeTexture = createSmokeTexture();
      for (i = 0; i < 2; i += 1) { flares.push(new Flare(p, i, smokeTexture)); }
      ready = true;
      syncLoop();
    };

    p.draw = function () {
      var i;
      var delta = Math.min(p.deltaTime, 50);
      p.clear();
      if (!started || reduced.matches) { return; }
      if (p.isLooping()) {
        for (i = 0; i < flares.length; i += 1) { flares[i].update(delta); }
      }
      for (i = 0; i < flares.length; i += 1) { flares[i].draw(); }
      if (visible && allFinished()) { start(); }
    };

    p.windowResized = function () {
      p.resizeCanvas(p.windowWidth, p.windowHeight);
      syncLoop();
    };

    p.setVisible = function (isVisible) {
      if (visible === isVisible) { return; }
      visible = isVisible;
      syncLoop();
    };

    reduced.addEventListener('change', function () {
      if (reduced.matches) {
        started = false;
        flares.forEach(function (flare) { flare.reset(); });
      }
      syncLoop();
    });
  }

  function startSketch() {
    var instance = new window.p5(sketch, container);
    var observer;
    var visibilityFrame = null;

    function syncVisibility() {
      var rect = section.getBoundingClientRect();
      instance.setVisible(!document.hidden && rect.bottom > 0 && rect.top < window.innerHeight);
    }

    function scheduleVisibilitySync() {
      if (visibilityFrame !== null) { return; }
      visibilityFrame = window.requestAnimationFrame(function () {
        visibilityFrame = null;
        syncVisibility();
      });
    }

    if ('IntersectionObserver' in window) {
      observer = new window.IntersectionObserver(function (entries) {
        instance.setVisible(entries[0].isIntersecting && !document.hidden);
      }, { rootMargin: '0px 0px -20% 0px' });
      observer.observe(section);
    } else {
      window.addEventListener('scroll', scheduleVisibilitySync, { passive: true });
      window.addEventListener('resize', scheduleVisibilitySync);
      syncVisibility();
    }

    document.addEventListener('visibilitychange', syncVisibility);
  }

  startSketch();
}(window, document));
