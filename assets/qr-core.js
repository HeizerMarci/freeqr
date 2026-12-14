/* QR-kód generátor – közös motor (főoldal + link-API)
   Függ: assets/vendor/qrcode.js (qrcode-generator, MIT) */
(function (g) {
  'use strict';

  // UTF-8 kódolás: az alap könyvtár az ékezetes betűket elrontaná.
  if (g.qrcode) g.qrcode.stringToBytes = s => Array.from(new TextEncoder().encode(s));

  const DEFAULTS = {
    type: 'url', format: 'png', size: 512, ecc: 'M',
    fg: '#111827', bg: '#ffffff', eyecolor: '', style: 'square', eyes: 'square', margin: 4
  };
  const TYPES = ['url', 'text', 'wifi', 'email', 'phone', 'sms', 'vcard'];
  const FIELD_KEYS = ['data', 'url', 'text', 'ssid', 'pass', 'enc', 'hidden', 'to', 'subject', 'body',
    'phone', 'msg', 'first', 'last', 'org', 'tel', 'email', 'web'];
  const STYLES = ['square', 'rounded', 'dots'];
  const EYES = ['square', 'rounded', 'circle'];

  const truthy = v => v === true || /^(1|true|igen|yes|on)$/i.test(String(v || ''));
  const clamp = (v, a, b, d) => { v = parseInt(v, 10); return isNaN(v) ? d : Math.min(b, Math.max(a, v)); };

  function color(v, d) {
    if (v == null || v === '') return d;
    v = String(v).trim();
    if (/^(transparent|none|átlátszó)$/i.test(v)) return 'transparent';
    v = v.replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(v)) v = v.split('').map(c => c + c).join('');
    return /^[0-9a-f]{6}$/i.test(v) ? '#' + v.toLowerCase() : d;
  }

  /** Bármilyen paraméter-forrásból (URLSearchParams vagy objektum) egységes beállítások. */
  function normalize(src) {
    const get = k => (src instanceof URLSearchParams ? src.get(k) : src[k]);
    const o = {};
    FIELD_KEYS.forEach(k => { const v = get(k); if (v != null) o[k] = String(v); });
    const t = String(get('type') || '').toLowerCase();
    o.type = TYPES.includes(t) ? t : (o.text != null && o.url == null ? 'text' : DEFAULTS.type);
    o.format = /^svg$/i.test(get('format') || '') ? 'svg' : 'png';
    o.size = clamp(get('size'), 64, 4096, DEFAULTS.size);
    const e = String(get('ecc') || '').toUpperCase();
    o.ecc = 'LMQH'.includes(e) && e.length === 1 ? e : DEFAULTS.ecc;
    o.fg = color(get('fg'), DEFAULTS.fg);
    if (o.fg === 'transparent') o.fg = DEFAULTS.fg;
    o.bg = color(get('bg'), DEFAULTS.bg);
    const ec = color(get('eyecolor'), '');
    o.eyecolor = ec === 'transparent' ? '' : ec;
    const s = String(get('style') || '').toLowerCase();
    o.style = STYLES.includes(s) ? s : DEFAULTS.style;
    const ey = String(get('eyes') || '').toLowerCase();
    o.eyes = EYES.includes(ey) ? ey : DEFAULTS.eyes;
    o.margin = clamp(get('margin'), 0, 10, DEFAULTS.margin);
    o.download = truthy(get('download'));
    const fn = String(get('filename') || '').replace(/[^\w\-. áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/g, '').trim();
    o.filename = fn || 'qr-kod';
    return o;
  }

  const escWifi = s => s.replace(/([\\;,:"])/g, '\\$1');
  const escV = s => s.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

  /** A QR-kódba kerülő szöveg előállítása. Üres string = hiányos adat. */
  function payload(o) {
    const v = k => (o[k] == null ? '' : String(o[k])).trim();
    if (v('data')) return o.data;
    switch (o.type) {
      case 'url': {
        const u = v('url');
        if (!u) return '';
        return /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u;
      }
      case 'text': return o.text ? String(o.text) : '';
      case 'wifi': {
        const ssid = v('ssid'); if (!ssid) return '';
        const enc = /^(WEP|nopass)$/i.test(v('enc')) ? (v('enc').toLowerCase() === 'wep' ? 'WEP' : 'nopass') : 'WPA';
        const pass = v('pass');
        if (enc !== 'nopass' && !pass) return '';
        return `WIFI:T:${enc};S:${escWifi(ssid)};${enc === 'nopass' ? '' : 'P:' + escWifi(pass) + ';'}${truthy(o.hidden) ? 'H:true;' : ''};`;
      }
      case 'email': {
        const to = v('to'); if (!to) return '';
        const q = [];
        if (v('subject')) q.push('subject=' + encodeURIComponent(v('subject')));
        if (v('body')) q.push('body=' + encodeURIComponent(v('body')));
        return 'mailto:' + to + (q.length ? '?' + q.join('&') : '');
      }
      case 'phone': return v('phone') ? 'tel:' + v('phone').replace(/\s+/g, '') : '';
      case 'sms': return v('phone') ? 'SMSTO:' + v('phone').replace(/\s+/g, '') + ':' + v('msg') : '';
      case 'vcard': {
        const first = v('first'), last = v('last');
        if (!first && !last) return '';
        return ['BEGIN:VCARD', 'VERSION:3.0',
          'N:' + escV(last) + ';' + escV(first) + ';;;',
          'FN:' + escV((first + ' ' + last).trim()),
          v('org') ? 'ORG:' + escV(v('org')) : '',
          v('tel') ? 'TEL;TYPE=CELL:' + v('tel') : '',
          v('email') ? 'EMAIL:' + v('email') : '',
          v('web') ? 'URL:' + v('web') : '',
          'END:VCARD'].filter(Boolean).join('\r\n');
      }
    }
    return '';
  }

  function matrix(data, ecc) {
    const q = g.qrcode(0, ecc);
    q.addData(data, 'Byte');
    q.make();
    const n = q.getModuleCount(), m = [];
    for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
    return m;
  }

  // ---- geometria: SVG path-adat, ugyanez megy a canvasra Path2D-vel ----
  const f = x => +x.toFixed(3);
  function rect(x, y, w, h) { return `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`; }
  function rr(x, y, w, h, r) {
    if (r <= 0) return rect(x, y, w, h);
    return `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${f(-(h - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`;
  }
  function circ(cx, cy, r) {
    return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0z`;
  }

  /**
   * @param m mátrix, @param o beállítások, @param logoRatio 0 = nincs logó,
   * @param bleed canvasnál kis átfedés, hogy ne legyenek hajszálvékony rések
   */
  function geometry(m, o, logoRatio, bleed) {
    const n = m.length, q = o.margin, b = bleed || 0;
    let hs = -1, he = -1;
    if (logoRatio > 0) {
      let L = Math.ceil(n * logoRatio);
      if ((n - L) % 2) L++;
      hs = (n - L) / 2; he = hs + L;
    }
    const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    const hole = (r, c) => r >= hs && r < he && c >= hs && c < he;
    const on = (r, c) => m[r][c] && !finder(r, c) && !hole(r, c);
    let body = '';
    for (let r = 0; r < n; r++) {
      if (o.style === 'square') {
        let run = -1;
        for (let c = 0; c <= n; c++) {
          if (c < n && on(r, c)) { if (run < 0) run = c; }
          else if (run >= 0) { body += rect(run + q - b, r + q - b, c - run + 2 * b, 1 + 2 * b); run = -1; }
        }
      } else {
        for (let c = 0; c < n; c++) if (on(r, c)) {
          body += o.style === 'dots' ? circ(c + q + .5, r + q + .5, .43) : rr(c + q + .04, r + q + .04, .92, .92, .3);
        }
      }
    }
    let eyes = '';
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(([r0, c0]) => {
      const x = c0 + q, y = r0 + q;
      if (o.eyes === 'circle') {
        eyes += circ(x + 3.5, y + 3.5, 3.5) + circ(x + 3.5, y + 3.5, 2.5) + circ(x + 3.5, y + 3.5, 1.5);
      } else {
        const k = o.eyes === 'rounded' ? 1 : 0;
        eyes += rr(x, y, 7, 7, 2.1 * k) + rr(x + 1, y + 1, 5, 5, 1.3 * k) + rr(x + 2, y + 2, 3, 3, .9 * k);
      }
    });
    const logo = hs >= 0 ? { x: hs + q, y: hs + q, s: he - hs } : null;
    return { n, total: n + 2 * q, body, eyes, logo };
  }

  /** Teljes modell: adat → mátrix. Hibát dob, ha nincs adat vagy túl hosszú. */
  function build(o, logoRatio) {
    const data = payload(o);
    if (!data) { const e = new Error('Hiányzó adat'); e.code = 'EMPTY'; throw e; }
    let m;
    try { m = matrix(data, o.ecc); } catch (err) { const e = new Error('A tartalom túl hosszú a QR-kódhoz'); e.code = 'TOO_LONG'; throw e; }
    return { data, m, logoRatio: logoRatio || 0 };
  }

  function toSVG(model, o, px, logoHref) {
    const G = geometry(model.m, o, logoHref ? model.logoRatio : 0, 0);
    const T = G.total, eyeC = o.eyecolor || o.fg;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${T} ${T}"${o.style === 'square' && o.eyes === 'square' ? ' shape-rendering="crispEdges"' : ''}>`;
    if (o.bg !== 'transparent') s += `<rect width="${T}" height="${T}" fill="${o.bg}"/>`;
    s += `<path d="${G.body}" fill="${o.fg}"/>`;
    s += `<path d="${G.eyes}" fill="${eyeC}" fill-rule="evenodd"/>`;
    if (G.logo && logoHref) {
      const p = .5;
      s += `<image href="${logoHref}" x="${G.logo.x + p}" y="${G.logo.y + p}" width="${G.logo.s - 2 * p}" height="${G.logo.s - 2 * p}" preserveAspectRatio="xMidYMid meet"/>`;
    }
    return s + '</svg>';
  }

  /** @param logoImg betöltött HTMLImageElement vagy null */
  function toCanvas(model, o, px, logoImg) {
    const G = geometry(model.m, o, logoImg ? model.logoRatio : 0, o.style === 'square' ? .02 : 0);
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const x = c.getContext('2d');
    if (o.bg !== 'transparent') { x.fillStyle = o.bg; x.fillRect(0, 0, px, px); }
    const k = px / G.total;
    x.setTransform(k, 0, 0, k, 0, 0);
    x.fillStyle = o.fg; x.fill(new Path2D(G.body));
    x.fillStyle = o.eyecolor || o.fg; x.fill(new Path2D(G.eyes), 'evenodd');
    if (G.logo && logoImg) {
      const p = .5, box = G.logo.s - 2 * p, ar = logoImg.naturalWidth / logoImg.naturalHeight || 1;
      const w = ar >= 1 ? box : box * ar, h = ar >= 1 ? box / ar : box;
      x.imageSmoothingQuality = 'high';
      x.drawImage(logoImg, G.logo.x + p + (box - w) / 2, G.logo.y + p + (box - h) / 2, w, h);
    }
    return c;
  }

  /** Csak a nem alapértelmezett értékeket tartalmazó URL-paraméterek (rövid linkekhez). */
  function toParams(o, withFormat) {
    const p = new URLSearchParams();
    if (o.data) p.set('data', o.data);
    else {
      p.set('type', o.type);
      FIELD_KEYS.forEach(k => { if (k !== 'data' && o[k] != null && String(o[k]).trim() !== '') p.set(k, o[k]); });
    }
    if (withFormat && o.format !== 'png') p.set('format', o.format);
    if (o.size !== DEFAULTS.size) p.set('size', o.size);
    if (o.ecc !== DEFAULTS.ecc) p.set('ecc', o.ecc);
    const hex = v => v === 'transparent' ? v : v.replace('#', '');
    if (o.fg !== DEFAULTS.fg) p.set('fg', hex(o.fg));
    if (o.bg !== DEFAULTS.bg) p.set('bg', hex(o.bg));
    if (o.eyecolor) p.set('eyecolor', hex(o.eyecolor));
    if (o.style !== DEFAULTS.style) p.set('style', o.style);
    if (o.eyes !== DEFAULTS.eyes) p.set('eyes', o.eyes);
    if (o.margin !== DEFAULTS.margin) p.set('margin', o.margin);
    return p;
  }

  function luminance(hex) {
    const v = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255)
      .map(c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4));
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  /** Olvashatósági figyelmeztetés vagy üres string. */
  function contrastWarning(o) {
    const bg = o.bg === 'transparent' ? '#ffffff' : o.bg;
    const cols = [o.fg, o.eyecolor || o.fg];
    for (const fg of cols) {
      const a = luminance(fg), b = luminance(bg);
      if (a > b) return 'Világos kód sötét háttéren: sok olvasó nem ismeri fel. Legyen a kód sötétebb a háttérnél.';
      if ((b + .05) / (a + .05) < 3) return 'Alacsony kontraszt: a kód nehezen olvasható. Válassz sötétebb kódszínt.';
    }
    return '';
  }

  g.QRCore = { DEFAULTS, TYPES, FIELD_KEYS, normalize, payload, build, toSVG, toCanvas, toParams, contrastWarning };
})(typeof window !== 'undefined' ? window : globalThis);
