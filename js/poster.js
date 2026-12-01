(function (window, document) {
  'use strict';

  /*
   * Cartel "Se busca" en formato historia de Instagram (9:16, 1080 × 1920).
   * Sketch p5 en modo instancia que compone la credencial del recorrido
   * (foto, nombre y fecha de nacimiento), un QR hacia el sitio y lo exporta
   * como PNG para descargarlo o compartirlo. Dibuja solo cuando cambia algo.
   */
  var CONFIG = {
    width: 1080,
    height: 1920,
    margin: 90,
    accent: [255, 0, 0],
    muted: 179,
    line: 56,
    cardInk: [32, 32, 30],
    fontHeading: 'universbold',
    fontBody: 'jmh_typewriterregular',
    template: 'img/credencial.png',
    fallbackPhoto: 'img/sinfoto.png',
    fileName: 'se-busca-2-de-octubre.png',
    unknownName: 'Nombre desconocido',
    unknownBirth: 'Sin registro',
    grain: 9000,
    seed: 1968,
    /* Proporciones del hueco de la credencial (mismas que .credential-* en style.css). */
    card: {
      tilt: -2,
      width: 860,
      top: 805,
      photo: { x: 0.58, y: 0.202, w: 0.2775, h: 0.448 },
      name: { x: 0.115, y: 0.456, w: 0.4275, h: 0.156 },
      birth: { x: 0.115, y: 0.724, w: 0.4275, h: 0.154 }
    }
  };

  var container = document.querySelector('[data-poster]');
  var downloadButton = document.getElementById('poster-download');
  var shareButton = document.getElementById('poster-share');
  var status = document.getElementById('poster-status');

  if (!container || !downloadButton || !shareButton || typeof window.p5 !== 'function') { return; }

  function siteUrl() {
    var custom = container.getAttribute('data-share-url');
    return custom || window.location.origin + window.location.pathname;
  }

  function displayUrl(url) {
    return url.replace(/^https?:\/\//, '').replace(/\/(index\.html)?$/, '');
  }

  function formatBirth(value) {
    var parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    return parts ? parts[3] + '/' + parts[2] + '/' + parts[1] : CONFIG.unknownBirth;
  }

  function message(text, error) {
    status.textContent = text;
    status.classList.toggle('is-error', Boolean(error));
  }

  function sketch(p) {
    var template = null;
    var photo = null;
    var qr = null;
    var fontsReady = false;
    var started = false;
    var photoTicket = 0;
    var exportTicket = 0;
    var file = null;
    var profile = { url: CONFIG.fallbackPhoto, name: '', birth: '' };

    /* ---------- utilidades de texto ---------- */

    function tracking(size) {
      p.drawingContext.letterSpacing = size ? Math.round(size * -0.04) + 'px' : '0px';
    }

    function fitSize(text, maxWidth, maxSize) {
      p.textSize(maxSize);
      return Math.min(maxSize, maxSize * maxWidth / Math.max(1, p.textWidth(text)));
    }

    function wrap(text, width) {
      var words = text.split(/\s+/);
      var lines = [];
      var line = '';
      var test;
      var cut;
      var i;
      for (i = 0; i < words.length; i += 1) {
        test = line ? line + ' ' + words[i] : words[i];
        if (p.textWidth(test) <= width) {
          line = test;
        } else {
          if (line) { lines.push(line); }
          line = words[i];
          while (line.length > 1 && p.textWidth(line) > width) {
            cut = line.length - 1;
            while (cut > 1 && p.textWidth(line.slice(0, cut)) > width) { cut -= 1; }
            lines.push(line.slice(0, cut));
            line = line.slice(cut);
          }
        }
      }
      if (line) { lines.push(line); }
      return lines;
    }

    /* Ajusta el texto dentro de una caja: reduce el tamaño hasta que quepa. */
    function textInBox(text, box, maxSize, maxLines) {
      var size = maxSize;
      var lines;
      var leading;
      var top;
      var i;
      var padX = box.w * 0.04;
      do {
        p.textSize(size);
        lines = wrap(text, box.w - padX * 2);
        leading = size * 1.25;
        size -= 1;
      } while (size > 8 && (lines.length > maxLines || lines.length * leading > box.h * 0.9));
      top = box.y + (box.h - lines.length * leading) / 2 + leading * 0.78;
      for (i = 0; i < lines.length; i += 1) {
        p.text(lines[i], box.x + padX, top + i * leading);
      }
    }

    /* ---------- capas del cartel ---------- */

    function grain() {
      var i;
      p.randomSeed(CONFIG.seed);
      p.strokeWeight(1.5);
      for (i = 0; i < CONFIG.grain; i += 1) {
        p.stroke(255, p.random(6, 26));
        p.point(p.random(p.width), p.random(p.height));
      }
      p.noStroke();
    }

    function header() {
      var m = CONFIG.margin;
      p.textFont(CONFIG.fontBody);
      p.textSize(30);
      p.fill(CONFIG.muted);
      p.textAlign(p.LEFT, p.BASELINE);
      p.text('TLATELOLCO · 1968', m, 160);
      p.textAlign(p.RIGHT, p.BASELINE);
      p.text('MEMORIA COLECTIVA', p.width - m, 160);
      p.stroke(CONFIG.line);
      p.strokeWeight(2);
      p.line(m, 190, p.width - m, 190);
      p.noStroke();
    }

    function title() {
      var m = CONFIG.margin;
      var inner = p.width - m * 2;
      var size;
      p.textFont(CONFIG.fontHeading);
      p.textAlign(p.LEFT, p.BASELINE);
      tracking(140);
      size = Math.min(fitSize('2 de Octubre', inner, 150), fitSize('No se Olvida.', inner, 150));
      p.textSize(size);
      p.fill(255);
      p.text('2 de Octubre', m, 370);
      p.fill(CONFIG.accent);
      p.text('No se Olvida.', m, 370 + size * 0.95);
      tracking(0);
    }

    function band() {
      var top = 540;
      var height = 220;
      var size;
      p.fill(CONFIG.accent);
      p.rect(0, top, p.width, height);
      p.textFont(CONFIG.fontHeading);
      tracking(200);
      size = fitSize('SE BUSCA', p.width - CONFIG.margin * 2, 230);
      p.textSize(size);
      p.fill(0);
      p.textAlign(p.CENTER, p.BASELINE);
      p.text('SE BUSCA', p.width / 2, top + height / 2 + size * 0.36);
      tracking(0);
    }

    function region(rect, w, h) {
      return { x: rect.x * w, y: rect.y * h, w: rect.w * w, h: rect.h * h };
    }

    function drawPhoto(box) {
      var scale;
      var sw;
      var sh;
      p.fill(0);
      p.rect(box.x, box.y, box.w, box.h);
      if (!photo) { return; }
      scale = Math.max(box.w / photo.width, box.h / photo.height);
      sw = box.w / scale;
      sh = box.h / scale;
      p.image(photo, box.x, box.y, box.w, box.h, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh);
    }

    function card() {
      var c = CONFIG.card;
      var w = c.width;
      var h = template ? w * template.height / template.width : w * 5 / 8;
      p.push();
      p.translate(p.width / 2, c.top + h / 2);
      p.rotate(p.radians(c.tilt));
      p.translate(-w / 2, -h / 2);
      /* La foto va debajo: el hueco de la plantilla es transparente y conserva su sombra. */
      drawPhoto(region(c.photo, w, h));
      if (template) { p.image(template, 0, 0, w, h); }
      p.textFont(CONFIG.fontBody);
      p.textAlign(p.LEFT, p.BASELINE);
      p.fill(CONFIG.cardInk);
      textInBox(profile.name || CONFIG.unknownName, region(c.name, w, h), 34, 2);
      textInBox(formatBirth(profile.birth), region(c.birth, w, h), 30, 1);
      p.pop();
    }

    function notice() {
      var m = CONFIG.margin;
      var lines;
      var i;
      p.textFont(CONFIG.fontBody);
      p.textSize(30);
      p.textAlign(p.LEFT, p.BASELINE);
      p.fill(255);
      lines = wrap('Visto por última vez el 2 de octubre de 1968 en la Plaza de las Tres Culturas, Tlatelolco.', p.width - m * 2);
      for (i = 0; i < lines.length; i += 1) { p.text(lines[i], m, 1420 + i * 42); }
    }

    function qrBlock() {
      var m = CONFIG.margin;
      var size = 190;
      var top = 1500;
      var url = siteUrl();
      var count;
      var cell;
      var offset;
      var x;
      var y;
      var textX = m + size + 40;
      p.fill(255);
      p.rect(m, top, size, size);
      if (qr) {
        count = qr.getModuleCount();
        cell = Math.floor(size / (count + 4));
        offset = (size - cell * count) / 2;
        p.fill(0);
        for (y = 0; y < count; y += 1) {
          for (x = 0; x < count; x += 1) {
            if (qr.isDark(y, x)) { p.rect(m + offset + x * cell, top + offset + y * cell, cell, cell); }
          }
        }
      }
      p.textAlign(p.LEFT, p.BASELINE);
      p.textFont(CONFIG.fontHeading);
      tracking(52);
      p.textSize(52);
      p.fill(255);
      p.text('Escanea y', textX, top + 62);
      p.text('conoce su historia.', textX, top + 118);
      tracking(0);
      p.textFont(CONFIG.fontBody);
      p.fill(CONFIG.muted);
      p.textSize(fitSize(displayUrl(url), p.width - m - textX, 26));
      p.text(displayUrl(url), textX, top + size - 8);
    }

    function footer() {
      var m = CONFIG.margin;
      p.stroke(CONFIG.line);
      p.strokeWeight(2);
      p.line(m, 1770, p.width - m, 1770);
      p.noStroke();
      p.textFont(CONFIG.fontBody);
      p.textSize(28);
      p.textAlign(p.LEFT, p.BASELINE);
      p.fill(CONFIG.accent);
      p.text('NI PERDÓN NI OLVIDO.', m, 1820);
      p.textAlign(p.RIGHT, p.BASELINE);
      p.fill(CONFIG.muted);
      p.text('#2DeOctubreNoSeOlvida', p.width - m, 1820);
    }

    /* ---------- exportación ---------- */

    function ready() {
      return Boolean(template && photo && fontsReady);
    }

    function setEnabled(enabled) {
      downloadButton.disabled = !enabled;
      shareButton.disabled = !enabled;
    }

    /* Se prepara el PNG por adelantado: compartir exige hacerlo dentro del clic. */
    function refreshFile() {
      var ticket = exportTicket += 1;
      file = null;
      setEnabled(false);
      if (!ready()) { return; }
      p.drawingContext.canvas.toBlob(function (blob) {
        if (ticket !== exportTicket) { return; }
        if (!blob) {
          message('No se pudo preparar el cartel. Intenta de nuevo.', true);
          return;
        }
        file = new window.File([blob], CONFIG.fileName, { type: 'image/png' });
        setEnabled(true);
      }, 'image/png');
    }

    function loadPhoto(url) {
      var ticket = photoTicket += 1;
      p.loadImage(url, function (image) {
        if (ticket !== photoTicket) { return; }
        image.filter(p.GRAY);
        photo = image;
        p.redraw();
      }, function () {
        if (ticket !== photoTicket) { return; }
        if (url !== CONFIG.fallbackPhoto) { loadPhoto(CONFIG.fallbackPhoto); }
      });
    }

    p.setProfile = function (detail) {
      profile.url = detail.url || CONFIG.fallbackPhoto;
      profile.name = detail.anonymous ? '' : (detail.name || '').replace(/\s+/g, ' ').trim();
      profile.birth = detail.anonymous ? '' : detail.birth || '';
      container.setAttribute('aria-label', 'Cartel «Se busca» de ' + (profile.name || CONFIG.unknownName) + ', con su credencial y un código QR al sitio.');
      if (!started) { return; }
      setEnabled(false);
      loadPhoto(profile.url);
    };

    p.getFile = function () { return file; };

    p.setup = function () {
      p.pixelDensity(1);
      p.createCanvas(CONFIG.width, CONFIG.height);
      p.noLoop();
      started = true;
      if (typeof window.qrcode === 'function') {
        qr = window.qrcode(0, 'M');
        qr.addData(siteUrl());
        qr.make();
      }
      p.loadImage(CONFIG.template, function (image) {
        template = image;
        p.redraw();
      });
      loadPhoto(profile.url);
      if (document.fonts && document.fonts.load) {
        Promise.all([
          document.fonts.load('150px ' + CONFIG.fontHeading),
          document.fonts.load('30px ' + CONFIG.fontBody)
        ]).then(function () { fontsReady = true; p.redraw(); }, function () { fontsReady = true; p.redraw(); });
      } else {
        fontsReady = true;
      }
    };

    p.draw = function () {
      p.background(0);
      grain();
      header();
      title();
      band();
      card();
      notice();
      qrBlock();
      footer();
      refreshFile();
    };
  }

  /* ---------- acciones ---------- */

  function download(blob) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = CONFIG.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  var instance = new window.p5(sketch, container);

  downloadButton.addEventListener('click', function () {
    var file = instance.getFile();
    if (!file) { return; }
    download(file);
    message('Cartel descargado. Súbelo a tu historia.');
  });

  shareButton.addEventListener('click', function () {
    var file = instance.getFile();
    var url = siteUrl();
    var data = {
      title: '2 de Octubre No se Olvida',
      text: 'Se busca. 2 de Octubre No se Olvida. Conoce su historia: ' + url
    };
    if (!file) { return; }
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      data.files = [file];
    } else if (navigator.share) {
      data.url = url;
    } else {
      download(file);
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () {
          message('Tu navegador no permite compartir. Descargamos el cartel y copiamos el enlace.');
        }, function () {
          message('Tu navegador no permite compartir. Descargamos el cartel para que lo subas.');
        });
      } else {
        message('Tu navegador no permite compartir. Descargamos el cartel para que lo subas.');
      }
      return;
    }
    navigator.share(data).then(function () {
      message('¡Gracias por compartir! La memoria continúa contigo.');
    }).catch(function (error) {
      if (error && error.name === 'AbortError') { return; }
      message('No se pudo compartir. Descarga el cartel y súbelo a tu historia.', true);
    });
  });

  document.addEventListener('profile:ready', function (event) {
    instance.setProfile(event.detail || {});
  });
}(window, document));
