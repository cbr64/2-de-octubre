(function (window, document) {
  'use strict';

  var section = document.getElementById('voces');
  var container = section ? section.querySelector('[data-particles]') : null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!section || !container || typeof window.p5 !== 'function') { return; }

  function Flare(p, index) {
    this.p = p;
    this.index = index;
    this.started = false;
    this.finished = false;
    this.delay = index * 450;
    this.elapsed = 0;
    this.fadeElapsed = 0;
    this.duration = p.random(2800, 3600);
    this.flicker = 1;
  }

  Flare.prototype.start = function () {
    this.started = true;
    this.finished = false;
    this.elapsed = 0;
    this.fadeElapsed = 0;
    this.delay = this.index * 450;
    this.duration = this.p.random(2800, 3600);
  };

  Flare.prototype.reset = function () {
    this.started = false;
    this.finished = false;
    this.elapsed = 0;
    this.fadeElapsed = 0;
  };

  Flare.prototype.update = function (delta) {
    if (!this.started || this.finished) { return; }
    if (this.delay > 0) {
      this.delay = Math.max(0, this.delay - delta);
      return;
    }
    this.flicker = this.p.random(0.72, 1.12);
    if (this.elapsed < this.duration) {
      this.elapsed = Math.min(this.duration, this.elapsed + delta);
    } else {
      this.fadeElapsed += delta;
      if (this.fadeElapsed >= 1400) { this.finished = true; }
    }
  };

  Flare.prototype.draw = function () {
    var p = this.p;
    var progress;
    var eased;
    var radius;
    var x;
    var y;
    var alpha;
    var color;
    var red;
    var green;
    var blue;
    var context;
    if (!this.started || this.finished || this.delay > 0) { return; }

    progress = Math.min(1, this.elapsed / this.duration);
    eased = progress * progress;
    radius = Math.max(12, Math.min(24, p.width * 0.04));
    x = p.width * (this.index === 0 ? 0.35 : 0.65) +
      Math.sin(progress * Math.PI * 2) * p.width * 0.018;
    y = -radius * 2 + (p.height - radius * 1.25 + radius * 2) * eased;
    alpha = this.elapsed >= this.duration ? Math.max(0, 1 - this.fadeElapsed / 1400) : 1;
    color = p.lerpColor(p.color(255), p.color(255, 0, 0), progress);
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
    var ready = false;
    var visible = false;
    var started = false;

    function start() {
      var i;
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
      if (visible && started && !reduced.matches && allFinished()) { start(); }
      if (visible && started && !reduced.matches) { p.loop(); }
      else { p.noLoop(); p.redraw(); }
    }

    p.setup = function () {
      var i;
      p.pixelDensity(Math.min(2, window.devicePixelRatio || 1));
      p.createCanvas(p.windowWidth, p.windowHeight);
      for (i = 0; i < 2; i += 1) { flares.push(new Flare(p, i)); }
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
      visible = isVisible;
      if (visible && !started && !reduced.matches) { start(); }
      syncLoop();
    };

    reduced.addEventListener('change', function () {
      if (reduced.matches) {
        started = false;
        flares.forEach(function (flare) { flare.reset(); });
      } else if (visible && !started) {
        start();
      }
      syncLoop();
    });
  }

  function startSketch() {
    var instance = new window.p5(sketch, container);
    var observer;

    if (!('IntersectionObserver' in window)) {
      instance.setVisible(true);
      return;
    }
    observer = new window.IntersectionObserver(function (entries) {
      instance.setVisible(entries[0].isIntersecting);
    }, { rootMargin: '0px 0px -20% 0px' });
    observer.observe(section);
  }

  startSketch();
}(window, document));
