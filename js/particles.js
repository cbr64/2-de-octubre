(function (window, document) {
  'use strict';

  /*
   * Bengala: partículas blancas sobre fondo negro, en un canvas p5 del tamaño
   * de la pantalla. Se disparan desde abajo cuando #voces entra al viewport y,
   * al salir por el borde inferior, siguen cayendo desde arriba como ceniza.
   */
  var CONFIG = {
    trigger: 'voces',
    rootMargin: '0px 0px -20% 0px',
    areaPerParticle: 4000,
    minParticles: 120,
    maxParticles: 480,
    maxPixelDensity: 2,
    gravity: 0.00018,
    launchSpread: 0.0025,
    launchDelay: 45,
    apexMin: 0.35,
    apexMax: 0.95,
    drag: 0.985,
    fallSpeed: 0.0035,
    sizeMin: 1,
    sizeMax: 2.6,
    streak: 1.6
  };

  var section = document.getElementById(CONFIG.trigger);
  var container = section ? section.querySelector('[data-particles]') : null;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!section || !container || typeof window.p5 !== 'function') { return; }

  function Particle(p) {
    this.p = p;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.delay = 0;
    this.size = p.random(CONFIG.sizeMin, CONFIG.sizeMax);
    this.alpha = p.random(150, 255);
    this.falling = false;
  }

  Particle.prototype.fire = function () {
    var p = this.p;
    var g = CONFIG.gravity * p.height;
    var apex = p.random(CONFIG.apexMin, CONFIG.apexMax) * p.height;
    this.x = p.width / 2 + p.random(-12, 12);
    this.y = p.height + this.size;
    this.vx = p.randomGaussian(0, CONFIG.launchSpread * p.width);
    this.vy = -Math.sqrt(2 * g * apex);
    this.delay = Math.floor(p.random(CONFIG.launchDelay));
    this.falling = false;
  };

  Particle.prototype.drop = function (anywhere) {
    var p = this.p;
    this.x = p.random(p.width);
    this.y = anywhere ? p.random(p.height) : -p.random(p.height * 0.5) - this.size;
    this.vx = p.random(-0.3, 0.3);
    this.vy = p.random(0.3, 1) * CONFIG.fallSpeed * p.height;
    this.delay = 0;
    this.falling = true;
  };

  Particle.prototype.update = function () {
    var p = this.p;
    var terminal = CONFIG.fallSpeed * p.height;
    if (this.delay > 0) {
      this.delay -= 1;
      return;
    }
    this.vy += CONFIG.gravity * p.height;
    this.vx *= CONFIG.drag;
    if (this.vy > terminal) { this.vy = terminal; }
    this.x += this.vx;
    this.y += this.vy;
    if (this.y > p.height + this.size * 4) { this.drop(false); }
  };

  Particle.prototype.draw = function () {
    var p = this.p;
    var flicker;
    if (this.delay > 0) { return; }
    flicker = this.falling ? this.alpha : this.alpha * p.random(0.6, 1);
    p.stroke(255, flicker);
    p.strokeWeight(this.size);
    p.line(this.x, this.y, this.x - this.vx * CONFIG.streak, this.y - this.vy * CONFIG.streak);
  };

  function sketch(p) {
    var particles = [];
    var ready = false;
    var fired = false;
    var visible = false;

    function targetCount() {
      var count = Math.round((p.width * p.height) / CONFIG.areaPerParticle);
      return Math.max(CONFIG.minParticles, Math.min(CONFIG.maxParticles, count));
    }

    function populate() {
      var count = targetCount();
      var particle;
      while (particles.length < count) {
        particle = new Particle(p);
        if (fired || reduced.matches) { particle.drop(true); }
        particles.push(particle);
      }
      particles.length = count;
    }

    function render() {
      var i;
      p.background(0);
      for (i = 0; i < particles.length; i += 1) { particles[i].draw(); }
    }

    function fire() {
      var i;
      fired = true;
      for (i = 0; i < particles.length; i += 1) { particles[i].fire(); }
    }

    function scatter() {
      var i;
      fired = true;
      for (i = 0; i < particles.length; i += 1) { particles[i].drop(true); }
    }

    function syncLoop() {
      if (!ready) { return; }
      if (visible && fired && !reduced.matches) { p.loop(); }
      else {
        p.noLoop();
        p.redraw();
      }
    }

    p.setup = function () {
      p.pixelDensity(Math.min(CONFIG.maxPixelDensity, window.devicePixelRatio || 1));
      p.createCanvas(p.windowWidth, p.windowHeight);
      p.noFill();
      populate();
      ready = true;
      syncLoop();
    };

    p.draw = function () {
      var i;
      if (!fired) {
        p.background(0);
        return;
      }
      if (p.isLooping()) {
        for (i = 0; i < particles.length; i += 1) { particles[i].update(); }
      }
      render();
    };

    p.windowResized = function () {
      p.resizeCanvas(p.windowWidth, p.windowHeight);
      populate();
      syncLoop();
    };

    p.setVisible = function (isVisible) {
      visible = isVisible;
      if (visible && !fired) {
        if (reduced.matches) { scatter(); }
        else { fire(); }
      }
      syncLoop();
    };

    reduced.addEventListener('change', function () {
      if (reduced.matches && fired) { scatter(); }
      syncLoop();
    });
  }

  function start() {
    var instance = new window.p5(sketch, container);
    var observer;

    if (!('IntersectionObserver' in window)) {
      instance.setVisible(true);
      return;
    }
    observer = new window.IntersectionObserver(function (entries) {
      instance.setVisible(entries[0].isIntersecting);
    }, { rootMargin: CONFIG.rootMargin });
    observer.observe(section);
  }

  start();
}(window, document));
