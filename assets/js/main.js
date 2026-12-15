/* Ri.Vi.Vi. Infissi — script del sito (nessun cookie, nessun tracciamento) */
(function () {
  'use strict';

  var WA_NUMBER = '393927136881';
  var GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

  // Orari in minuti dalla mezzanotte (fonte: scheda Google, 15 dicembre 2026)
  var FERIALE = [[480, 1080]]; // 8:00-18:00
  var ORARI = { 0: [], 1: FERIALE, 2: FERIALE, 3: FERIALE, 4: FERIALE, 5: FERIALE, 6: [] };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  var ridotto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- ora italiana (Europe/Rome) ---------- */
  function oraDiRoma() {
    var d = new Date();
    try {
      var parti = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Rome', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', weekday: 'short', hourCycle: 'h23'
      }).formatToParts(d);
      var p = {};
      parti.forEach(function (x) { p[x.type] = x.value; });
      var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
      var h = parseInt(p.hour, 10) % 24;
      if (wd >= 0) return { y: +p.year, m: +p.month, d: +p.day, h: h, min: +p.minute, wd: wd };
    } catch (e) { /* browser senza fusi orari: uso l'ora del dispositivo */ }
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes(), wd: d.getDay() };
  }

  /* ---------- festività (orari da verificare) ---------- */
  function pasqua(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return { m: Math.floor((h + l - 7 * m + 114) / 31), d: ((h + l - 7 * m + 114) % 31) + 1 };
  }

  // 4 ottobre: festa nazionale di San Francesco dal 2026 (legge 8 ottobre 2025, n. 151)
  // 15 maggio e 6 dicembre: feste dei patroni di Soriano nel Cimino
  var FESTE = {
    '1-1': 'Capodanno', '1-6': 'Epifania', '4-25': 'Festa della Liberazione', '5-1': 'Festa del lavoro',
    '5-15': 'Sant’Eutizio, patrono di Soriano', '6-2': 'Festa della Repubblica', '8-15': 'Ferragosto',
    '10-4': 'San Francesco, patrono d’Italia', '11-1': 'Ognissanti', '12-6': 'San Nicola, patrono di Soriano',
    '12-8': 'Immacolata', '12-25': 'Natale', '12-26': 'Santo Stefano'
  };

  function festa(y, m, d) {
    if (FESTE[m + '-' + d]) return FESTE[m + '-' + d];
    var p = pasqua(y);
    var lunedi = new Date(Date.UTC(y, p.m - 1, p.d + 1));
    if (lunedi.getUTCMonth() + 1 === m && lunedi.getUTCDate() === d) return 'Lunedì dell’Angelo';
    return null;
  }

  function hhmm(min) {
    var m = min % 60;
    return Math.floor(min / 60) + ':' + (m < 10 ? '0' : '') + m;
  }

  /* ---------- aperto / chiuso ---------- */
  function statoApertura(now) {
    var t = now.h * 60 + now.min;
    var oggi = ORARI[now.wd];
    var nomeFesta = festa(now.y, now.m, now.d);
    if (nomeFesta && oggi.length) {
      return {
        state: 'holiday', short: 'Oggi festivo', title: 'Oggi è festivo',
        sub: nomeFesta + ': gli orari possono variare, meglio chiamare prima.', riga: 'meglio chiamare prima'
      };
    }
    for (var i = 0; i < oggi.length; i++) {
      if (t >= oggi[i][0] && t < oggi[i][1]) {
        var resta = oggi[i][1] - t;
        var riga = resta <= 30
          ? 'chiude tra ' + resta + (resta === 1 ? ' minuto' : ' minuti')
          : 'chiude alle ' + hhmm(oggi[i][1]);
        return { state: 'open', short: 'Aperto ora', title: 'Aperto ora', sub: riga.charAt(0).toUpperCase() + riga.slice(1) + '.', riga: riga };
      }
    }
    var quando = null;
    for (var j = 0; j < oggi.length; j++) {
      if (oggi[j][0] > t) { quando = 'oggi alle ' + hhmm(oggi[j][0]); break; }
    }
    for (var k = 1; !quando && k <= 9; k++) {
      var dt = new Date(Date.UTC(now.y, now.m - 1, now.d + k));
      var wd = dt.getUTCDay();
      if (!ORARI[wd].length || festa(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())) continue;
      quando = (k === 1 ? 'domani' : GIORNI[wd]) + ' alle ' + hhmm(ORARI[wd][0][0]);
    }
    return { state: 'closed', short: 'Chiuso ora', title: 'Chiuso ora', sub: 'Riapre ' + (quando || 'presto') + '.', riga: 'riapre ' + (quando || 'presto') };
  }

  function aggiornaStato() {
    var now = oraDiRoma();
    var s = statoApertura(now);
    $$('[data-status]').forEach(function (el) {
      el.setAttribute('data-state', s.state);
      var a = $('[data-status-short]', el); if (a) a.textContent = s.short;
      var b = $('[data-status-title]', el); if (b) b.textContent = s.title;
      var c = $('[data-status-dettaglio]', el); if (c) c.textContent = s.riga;
      var d = $('[data-status-sub]', el); if (d) d.textContent = s.sub;
    });
    var pill = $('.stato');
    if (pill) pill.setAttribute('aria-label', s.title + '. ' + s.sub + ' Vai agli orari.');
    $$('.settimana li').forEach(function (li) {
      var oggi = +li.getAttribute('data-day') === now.wd;
      li.classList.toggle('is-oggi', oggi);
      if (oggi) li.setAttribute('aria-current', 'date'); else li.removeAttribute('aria-current');
    });
    return now;
  }

  /* ---------- la finestra in apertura ---------- */
  function initFinestra() {
    var hero = $('[data-finestra]');
    if (!hero) return;
    var comando = $('[data-finestra-comando]', hero);
    var testo = $('[data-finestra-testo]', hero);
    function pronta() { hero.classList.remove('hero--avvio'); }
    window.setTimeout(pronta, ridotto ? 0 : 2100);
    if (!comando) return;
    comando.hidden = false;
    comando.addEventListener('click', function () {
      pronta();
      var chiusa = hero.classList.toggle('is-chiusa');
      testo.textContent = chiusa ? 'Apri la finestra' : 'Chiudi la finestra';
    });
  }

  /* ---------- stecche delle persiane ---------- */
  function initStecche() {
    $$('[data-stecche]').forEach(function (box) {
      var n = +box.getAttribute('data-stecche');
      for (var i = 0; i < n; i++) box.appendChild(document.createElement('i'));
    });
  }

  /* ---------- infissi del prospetto: si aprono scorrendo o toccandoli ---------- */
  function initInfissi() {
    var tutti = $$('[data-infisso]');
    tutti.forEach(function (x) {
      x.addEventListener('click', function () {
        x.setAttribute('data-toccato', '');
        x.classList.toggle('is-aperto');
      });
    });
    if (ridotto || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var ritardo = window.innerWidth >= 700 ? tutti.indexOf(en.target) * 170 : 120;
        window.setTimeout(function () {
          if (!en.target.hasAttribute('data-toccato')) en.target.classList.add('is-aperto');
        }, 250 + ritardo);
      });
    }, { rootMargin: '-12% 0px -22% 0px', threshold: 0.7 });
    tutti.forEach(function (x) { io.observe(x); });
  }

  /* ---------- la luce nella stanza ---------- */
  function initLuce() {
    var sez = $('[data-luce]');
    if (!sez) return;
    var quadro = $('[data-luce-quadro]', sez);
    var raggi = $('[data-luce-raggi]', sez);
    var cursore = $('[data-luce-cursore]', sez);
    var testo = $('[data-luce-testo]', sez);
    var toccato = false;

    function disegna() {
      var v = +cursore.value;
      var o = v / 100;
      var nome = v <= 4 ? 'Chiuse' : v < 30 ? 'Un filo di luce' : v < 68 ? 'Socchiuse' : v < 96 ? 'Quasi aperte' : 'Aperte';
      if (testo.textContent !== nome) testo.textContent = nome;
      cursore.setAttribute('aria-valuetext', nome);
      // le strisce seguono l'inclinazione della macchia di sole nella foto
      var passo = quadro.clientWidth * 0.0374;
      var luce = passo * o, sfuma = passo * 0.055;
      var maschera = 'none';
      if (o < 0.985) {
        maschera = 'repeating-linear-gradient(166.7deg, transparent 0, transparent ' + Math.max(0, (passo - luce) / 2 - sfuma).toFixed(2) + 'px, #000 ' +
          ((passo - luce) / 2 + sfuma).toFixed(2) + 'px, #000 ' + ((passo + luce) / 2 - sfuma).toFixed(2) + 'px, transparent ' +
          Math.min(passo, (passo + luce) / 2 + sfuma).toFixed(2) + 'px, transparent ' + passo.toFixed(2) + 'px)';
      }
      raggi.style.webkitMaskImage = maschera;
      raggi.style.maskImage = maschera;
      sez.style.setProperty('--raggi', Math.min(1, Math.max(0, (o - 0.02) / 0.1)).toFixed(3));
      sez.style.setProperty('--chiaro', (0.5 + 0.5 * Math.pow(o, 0.8)).toFixed(3));
      sez.style.setProperty('--aletta', (1.02 - 0.84 * o).toFixed(3));
      sez.style.setProperty('--bagliore', (o * 0.9).toFixed(3));
    }

    cursore.addEventListener('input', function () { toccato = true; disegna(); });
    window.addEventListener('resize', disegna);
    disegna();

    // la prima volta che si vede, le alette si aprono da sole
    if (ridotto || !('IntersectionObserver' in window)) return;
    var arrivo = +cursore.value;
    cursore.value = 0;
    disegna();
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      var inizio = null;
      function passo(t) {
        if (toccato) return;
        if (inizio === null) inizio = t;
        var x = Math.min(1, (t - inizio) / 1900);
        cursore.value = Math.round(arrivo * (1 - Math.pow(1 - x, 3)));
        disegna();
        if (x < 1) window.requestAnimationFrame(passo);
      }
      window.setTimeout(function () { window.requestAnimationFrame(passo); }, 350);
    }, { threshold: 0.45 });
    io.observe(quadro);
  }

  /* ---------- compositore del messaggio WhatsApp ---------- */
  var TIPI = {
    finestre: { uno: 'finestra', tanti: 'finestre', l: 120, a: 140 },
    portefinestre: { uno: 'porta finestra', tanti: 'porte finestre', l: 130, a: 230 },
    persiane: { uno: 'persiana', tanti: 'persiane', l: 120, a: 140 },
    porte: { uno: 'porta d’ingresso', tanti: 'porte d’ingresso', l: 95, a: 215 },
    zanzariere: { uno: 'zanzariera', tanti: 'zanzariere', l: 120, a: 140 }
  };

  function pulisci(s) {
    return String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function misura(s) {
    var n = parseInt(String(s || '').replace(/[^\d]/g, ''), 10);
    return n >= 10 && n <= 999 ? n : null;
  }
  function elenco(v) {
    return v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ' e ' + v[v.length - 1];
  }

  function disegnaInfisso(tipo, L, A, vere) {
    var maxL = 190, maxA = 196;
    var k = Math.min(maxL / L, maxA / A);
    var w = L * k, h = A * k, x = 150 - w / 2, y = 112 - h / 2;
    var p = 9, s = '';
    function r(a, b, c, d, extra) {
      return '<rect x="' + a.toFixed(1) + '" y="' + b.toFixed(1) + '" width="' + Math.max(0, c).toFixed(1) + '" height="' + Math.max(0, d).toFixed(1) + '" ' + extra + '/>';
    }
    var telaio = 'fill="#fff" stroke="#0b4f63" stroke-width="1.8"';
    var vetro = 'fill="url(#dv)" stroke="#0b4f63" stroke-width="1.4"';
    var xi = x + p, yi = y + p, wi = w - 2 * p, hi = h - 2 * p;
    if (tipo === 'persiane') {
      s += r(x, y, w, h, 'fill="#0e5a71"');
      var meta = wi / 2 - 2;
      [xi, xi + wi / 2 + 2].forEach(function (cx) {
        var n = Math.max(4, Math.round((hi - 8) / 9)), ps = (hi - 8) / n;
        for (var i = 0; i < n; i++) s += r(cx + 4, yi + 4 + i * ps, meta - 8, ps * 0.58, 'fill="#8cc4d6"');
      });
      s += '<path d="M150 ' + y.toFixed(1) + 'v' + h.toFixed(1) + '" stroke="#062a36" stroke-width="1.4"/>';
    } else if (tipo === 'porte') {
      s += r(x, y, w, h, 'fill="#35434b"') + r(x + 6, y + 6, w - 12, h - 6, 'fill="#4b5c66"');
      s += r(x + w * 0.2, y + h * 0.12, w * 0.14, h * 0.76, 'fill="#bfe0ee"');
      s += r(x + w * 0.78, y + h * 0.36, 4.5, h * 0.28, 'fill="#fff" rx="2"');
    } else {
      s += r(x, y, w, h, telaio);
      if (tipo === 'zanzariere') {
        s += r(xi, yi, wi, hi, 'fill="#eaf5fa" stroke="#0b4f63" stroke-width="1.4"') + r(xi, yi, wi, hi, 'fill="url(#dr)"');
        s += r(xi, yi + hi - 6, wi, 6, telaio);
      } else {
        var ante = L >= 85 ? 2 : 1, wa = wi / ante;
        for (var j = 0; j < ante; j++) {
          var ax = xi + j * wa;
          s += r(ax, yi, wa, hi, telaio) + r(ax + 7, yi + 7, wa - 14, hi - 14, vetro);
          s += '<path d="M' + (ax + 7 + (wa - 14) * 0.14).toFixed(1) + ' ' + (yi + 7 + (hi - 14) * 0.34).toFixed(1) + 'l' + ((wa - 14) * 0.34).toFixed(1) + ' ' + (-(hi - 14) * 0.24).toFixed(1) + '" stroke="#fff" stroke-width="3" opacity=".9"/>';
        }
        s += r(xi + (ante === 2 ? wa : 0) + 1.6, yi + hi * 0.5 - 8, 3.6, 18, 'fill="#0b4f63" rx="1.8"');
      }
    }
    var col = vere ? '#0a2631' : '#4c606a';
    var qy = y + h + 17, qx = x - 17;
    s += '<g stroke="' + col + '" stroke-width="1.2" fill="none"><path d="M' + x.toFixed(1) + ' ' + (qy - 6) + 'v12M' + (x + w).toFixed(1) + ' ' + (qy - 6) + 'v12M' + x.toFixed(1) + ' ' + qy + 'h' + w.toFixed(1) +
      'M' + (qx - 6) + ' ' + y.toFixed(1) + 'h12M' + (qx - 6) + ' ' + (y + h).toFixed(1) + 'h12M' + qx + ' ' + y.toFixed(1) + 'v' + h.toFixed(1) + '"/></g>';
    var t = 'font-family="Hubot Sans, sans-serif" font-size="15" font-weight="' + (vere ? 620 : 420) + '" fill="' + col + '" text-anchor="middle"';
    s += '<text x="150" y="' + (qy + 21).toFixed(1) + '" ' + t + '>' + L + ' cm</text>';
    s += '<text transform="translate(' + (qx - 11).toFixed(1) + ' ' + (y + h / 2).toFixed(1) + ') rotate(-90)" ' + t + '>' + A + ' cm</text>';
    return '<svg viewBox="0 0 300 262" focusable="false"><defs><linearGradient id="dv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d6e8"/><stop offset="1" stop-color="#e6f3f8"/></linearGradient>' +
      '<pattern id="dr" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0H5M0 0V5" stroke="#3f5661" stroke-width=".9"/></pattern></defs>' + s + '</svg>';
  }

  function initCompositore() {
    var box = $('[data-compositore]');
    if (!box) return;
    var anteprima = $('[data-anteprima]', box);
    var link = $('[data-wa-link]', box);
    var disegno = $('[data-disegno]', box);
    var larg = $('#larghezza', box), alt = $('#altezza', box), comune = $('#comune', box), foto = $('#foto', box);
    var tipoMisura = $('[data-misura-tipo]', box);
    var conta = {}, ultimo = 'finestre', firma = '';
    $$('[data-pezzo]', box).forEach(function (r) { conta[r.getAttribute('data-pezzo')] = 0; });

    function componi() {
      var pezzi = [];
      Object.keys(conta).forEach(function (k) {
        if (conta[k]) pezzi.push(conta[k] + ' ' + (conta[k] === 1 ? TIPI[k].uno : TIPI[k].tanti));
      });
      var L = misura(larg.value), A = misura(alt.value);
      var casa = $('input[name="casa"]:checked', box);
      var com = pulisci(comune.value);
      var righe = ['Buongiorno, vorrei un preventivo per ' + (pezzi.length ? elenco(pezzi) : 'degli infissi') + '.'];
      var di = ' di una ' + TIPI[ultimo].uno + ': ';
      if (L && A) righe.push('Misure indicative' + di + L + ' × ' + A + ' cm (larghezza × altezza).');
      else if (L || A) righe.push('Misura indicativa' + di + (L ? L + ' cm di larghezza.' : A + ' cm di altezza.'));
      if (casa) righe.push(casa.value === 'nuova' ? 'È per una casa nuova.' : 'Devo sostituire quelli che ho.');
      if (com) righe.push('Comune: ' + com + '.');
      if (foto.checked) righe.push('Mando le foto qui sotto.');
      if (righe.length > 1) righe.push('Grazie!');
      var testo = righe.join('\n');
      if (anteprima.textContent !== testo) anteprima.textContent = testo;
      link.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(testo);

      var tipo = TIPI[ultimo];
      tipoMisura.textContent = 'di una ' + tipo.uno;
      var nuova = [ultimo, L || tipo.l, A || tipo.a, !!(L && A)].join('|');
      if (nuova !== firma) {
        firma = nuova;
        disegno.innerHTML = disegnaInfisso(ultimo, L || tipo.l, A || tipo.a, !!(L && A));
      }
    }

    function cambia(k, d) {
      conta[k] = Math.max(0, Math.min(50, conta[k] + d));
      // il disegno segue l'ultimo pezzo scelto; se ci sono gia' delle misure resta sul pezzo a cui si riferiscono
      var misurato = (misura(larg.value) || misura(alt.value)) && conta[ultimo];
      if (conta[k] && (!misurato || k === ultimo)) ultimo = k;
      else if (!conta[ultimo]) {
        var altri = Object.keys(conta).filter(function (x) { return conta[x]; });
        if (altri.length) ultimo = altri[0];
      }
      var riga = $('[data-pezzo="' + k + '"]', box);
      $('[data-conta]', riga).textContent = conta[k];
      $('[data-meno]', riga).disabled = !conta[k];
      riga.classList.toggle('is-scelto', !!conta[k]);
      componi();
    }

    $$('[data-pezzo]', box).forEach(function (riga) {
      var k = riga.getAttribute('data-pezzo');
      $('[data-piu]', riga).addEventListener('click', function () { cambia(k, 1); });
      $('[data-meno]', riga).addEventListener('click', function () { cambia(k, -1); });
      $('[data-meno]', riga).disabled = true;
      // toccando il nome si sceglie il pezzo a cui si riferiscono le misure
      $('.pezzo__nome', riga).addEventListener('click', function () {
        if (!conta[k]) cambia(k, 1);
        ultimo = k;
        componi();
      });
    });
    [larg, alt].forEach(function (c) {
      c.addEventListener('input', function () {
        var v = c.value.replace(/[^\d]/g, '').slice(0, 3);
        if (v !== c.value) c.value = v;
      });
    });
    box.addEventListener('input', componi);
    box.addEventListener('change', componi);
    componi();

    // "Aggiungi al preventivo" dai lavori: conta un pezzo e porta al modulo
    $$('[data-aggiungi]').forEach(function (a) {
      a.addEventListener('click', function () {
        var k = a.getAttribute('data-aggiungi');
        if (!conta[k]) cambia(k, 1);
      });
    });
  }

  /* ---------- menu del telefono ---------- */
  function initMenu() {
    var dlg = $('#menu');
    var apri = $('[data-menu-open]');
    if (!dlg || !apri) return;
    if (typeof dlg.showModal !== 'function') {
      apri.addEventListener('click', function () { location.hash = '#orari'; });
      return;
    }
    apri.addEventListener('click', function () {
      dlg.showModal();
      apri.setAttribute('aria-expanded', 'true');
    });
    dlg.addEventListener('close', function () { apri.setAttribute('aria-expanded', 'false'); });
    $('[data-menu-close]', dlg).addEventListener('click', function () { dlg.close(); });
    $$('a[href^="#"]', dlg).forEach(function (a) {
      a.addEventListener('click', function () { dlg.close(); });
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1000 && dlg.open) dlg.close();
    });
  }

  function initTestata() {
    var t = $('[data-testata]');
    if (!t) return;
    var attesa = false;
    function controlla() { t.classList.toggle('is-mossa', window.scrollY > 40); attesa = false; }
    window.addEventListener('scroll', function () {
      if (!attesa) { attesa = true; window.requestAnimationFrame(controlla); }
    }, { passive: true });
    controlla();
  }

  function init() {
    var now = aggiornaStato();
    var anno = $('[data-year]'); if (anno) anno.textContent = String(now.y);
    initStecche();
    initFinestra();
    initInfissi();
    initLuce();
    initCompositore();
    initMenu();
    initTestata();
    window.setInterval(aggiornaStato, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) aggiornaStato(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
