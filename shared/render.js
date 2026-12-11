// The single renderer: resume JSON + template JSON -> HTML. Used by the live preview, PDF/image/HTML export and the gallery.
import Mustache from 'mustache';
import { SCHEMA, SECTIONS, ORDER, PAGES } from './schema.js';
import { ICONS, linksOf } from './links.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
Mustache.escape = esc;

// a clickable "logo + bold name" for each profile link (clickable in the preview, PDF, HTML and Word; images and text can only show it)
const linkHtml = (l) => `<a class="lk" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[l.icon]}</svg><b>${esc(l.label)}</b></a>`;
export const contactHtml = (b) => [b.email, b.phone].filter(Boolean).map((s) => `<span>${esc(s)}</span>`).join('') + linksOf(b).map(linkHtml).join('');

const live = (b) => (b || []).filter((x) => x.text?.trim());
export const hasData = (it) =>
  Object.entries(it).some(([k, v]) => (k === 'id' ? false : k === 'bullets' ? live(v).length : String(v ?? '').trim()));
const join = (it, keys, sep) => (keys || []).map((k) => it[k]).filter(Boolean).join(sep);
const listOf = (s) => String(s || '').split(',').map((t) => t.trim()).filter(Boolean).map((text) => ({ text }));

function itemHtml(sc, it) {
  const date = join(it, sc.d, ' – '), sub = join(it, sc.s, ' · ');
  const x = sc.x && it[sc.x] ? `<div class="sub">${esc(sc.f.find((f) => f[0] === sc.x)[1])}: ${esc(it[sc.x])}</div>` : '';
  const chips = sc.chips ? `<div class="chips">${listOf(it[sc.chips]).map((s) => `<span>${esc(s.text)}</span>`).join('')}</div>` : '';
  const li = live(it.bullets);
  return (
    `<div class="item"><div class="row"><b>${esc(it[sc.t])}</b>${date ? `<span class="date">${esc(date)}</span>` : ''}</div>` +
    `${sub ? `<div class="sub">${esc(sub)}</div>` : ''}${x}${chips}${li.length ? `<ul>${li.map((b) => `<li>${esc(b.text)}</li>`).join('')}</ul>` : ''}</div>`
  );
}
const wrap = (k, body) => `<section class="sec sec-${k}"><h2>${SECTIONS[k]}</h2>${body}</section>`;
function section(k, c) {
  if (k === 'summary') return c.basics.summary?.trim() ? wrap(k, `<p>${esc(c.basics.summary)}</p>`) : '';
  const items = (c[k] || []).filter(hasData);
  return items.length ? wrap(k, items.map((i) => itemHtml(SCHEMA[k], i)).join('')) : '';
}

// visible section order: the user's own order wins over the template's default
export const orderOf = (tpl, z = {}) => (z.order?.length ? z.order : tpl.layout?.order || ORDER).filter((k) => !(z.hidden || []).includes(k));
export function layoutOf(tpl, z = {}) {
  const order = orderOf(tpl, z);
  const side = new Set(tpl.layout?.type === 'two' ? tpl.layout.sidebar || [] : []);
  return { sidebar: order.filter((k) => side.has(k)), main: order.filter((k) => !side.has(k)) };
}

// Flat data for Mustache; uploaded DOCX templates use these same names ({{name}}, {{#experience}}...{{/experience}}).
export function resumeData(c, lay = { sidebar: [], main: ORDER }, two = false) {
  const b = c.basics;
  const links = linksOf(b);
  // contact: plain text for uploaded Word templates; contactHtml: the built-in header with clickable links
  const d = { ...b, links, contact: [b.email, b.phone, ...links.map((l) => `${l.label}: ${l.url}`)].filter(Boolean), contactHtml: contactHtml(b) };
  for (const [k, sc] of Object.entries(SCHEMA)) {
    d[k] = (c[k] || []).filter(hasData).map((it) => ({
      ...it,
      date: join(it, sc.d, ' – '),
      bullets: live(it.bullets),
      list: sc.chips ? listOf(it[sc.chips]) : undefined,
    }));
  }
  return { ...d, two, sidebar: lay.sidebar.map((k) => section(k, c)).join(''), main: lay.main.map((k) => section(k, c)).join('') };
}

const theme = (tpl, z) => ({
  ...tpl.theme,
  ...Object.fromEntries(Object.entries({ accent: z.accent, fontHeading: z.fontHeading, fontBody: z.fontBody, baseSize: z.size }).filter(([, v]) => v)),
});
export const fontsUrl = (list) => `https://fonts.googleapis.com/css2?${[...new Set(list)].map((f) => `family=${f.replace(/ /g, '+')}:wght@400;600;700`).join('&')}&display=swap`;
export const fontsHref = (tpl, z = {}) => { const t = theme(tpl, z); return fontsUrl([t.fontHeading, t.fontBody]); };

function baseCss(tpl, z, mode) {
  const t = theme(tpl, z);
  const sp = { compact: 0.8, normal: 1, relaxed: 1.25 }[z.spacing || 'normal'];
  const [w, h] = PAGES[z.page || tpl.page?.size || 'A4'];
  const m = tpl.page?.margin ?? 40, p = h - 2 * m;
  // screen: page-break guide lines drawn where the printed page would break; print: real @page margins
  const paper =
    mode === 'print'
      ? `@page{size:${w}px ${h}px;margin:${m}px}.paper{width:auto}`
      : `.paper{width:${w}px;padding:${m}px;min-height:${h}px;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent ${p - 1}px,#d4d4d8 ${p - 1}px,#d4d4d8 ${p}px);background-position:0 ${m}px;background-repeat:repeat-y}`;
  return `.paper{--accent:${t.accent};--sp:${sp};--fh:'${t.fontHeading}',serif;--fb:'${t.fontBody}',sans-serif;font:${t.baseSize}pt/1.45 var(--fb);color:#1c1c1c;background-color:#fff;box-sizing:border-box;${z.bw ? 'filter:grayscale(1);' : ''}}
.paper *{box-sizing:border-box}.paper h1,.paper h2{font-family:var(--fh);margin:0}.paper p{margin:0;white-space:pre-line}
.paper .hd{display:flex;gap:16px;align-items:center;margin-bottom:calc(14px*var(--sp))}.paper h1{font-size:2.3em;line-height:1.1}
.paper .role{font-size:1.1em;color:var(--accent);margin-top:2px}.paper .contact{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:.9em;color:#555;margin-top:6px}
.paper .sec{margin-bottom:calc(14px*var(--sp))}.paper h2{font-size:1em;text-transform:uppercase;letter-spacing:.08em;color:var(--accent);margin-bottom:calc(6px*var(--sp))}
.paper .item{margin-bottom:calc(9px*var(--sp));break-inside:avoid}.paper .row{display:flex;justify-content:space-between;gap:12px}
.paper .date{color:#666;font-size:.9em;white-space:nowrap}.paper .sub{color:#555;font-size:.95em}
.paper ul{margin:4px 0 0;padding-left:1.1em}.paper li{margin-bottom:calc(2px*var(--sp))}
.paper .chips span{display:inline-block;margin:2px 4px 2px 0;padding:1px 8px;border:1px solid #d4d4d8;border-radius:99px;font-size:.9em}
.paper .sec-skills .item{display:flex;gap:10px;align-items:baseline;margin-bottom:calc(3px*var(--sp))}.paper .sec-skills .row{min-width:92px}.paper .sec-skills .chips span{margin-top:0;margin-bottom:0}
.paper .sec-languages .item{display:inline-block;margin-right:20px}.paper .sec-languages .row,.paper .sec-languages .sub{display:inline}.paper .sec-languages .sub::before{content:" · "}
.paper aside .sec-skills .item{display:block}.paper aside .sec-languages .item{display:block;margin-right:0}
.paper a.lk{display:inline-flex;align-items:center;gap:4px;color:inherit;text-decoration:none}.paper a.lk svg{width:1em;height:1em;flex:none;fill:currentColor}
.paper .cols{display:grid;gap:24px}.paper img.ph{width:84px;height:84px;object-fit:cover;border-radius:50%}
${paper}${tpl.css || ''}`;
}

export function renderParts(c, z, tpl, { mode = 'screen' } = {}) {
  z = z || {};
  const two = tpl.layout?.type === 'two';
  let body = Mustache.render(tpl.html, resumeData(c, layoutOf(tpl, z), two));
  if (tpl.kind === 'docx') body = body.replace(/<p>\s*<\/p>/g, '');
  return { css: baseCss(tpl, z, mode), body, fonts: fontsHref(tpl, z) };
}

export function coverParts(cv, c, z, tpl, opts) {
  const b = c.basics, paras = String(cv.body || '').split(/\n{2,}/).filter((p) => p.trim());
  const contact = contactHtml(b);
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const body =
    `<header class="hd"><div><h1>${esc(b.name)}</h1><div class="role">${esc(b.title)}</div><div class="contact">${contact}</div></div></header>` +
    `<div class="cover"><p>${esc(date)}</p><br><p>${esc(cv.recipient)}${cv.company ? `\n${esc(cv.company)}` : ''}</p><br>` +
    (cv.jobTitle ? `<p><b>Subject: Application for ${esc(cv.jobTitle)}</b></p><br>` : '') +
    paras.map((p) => `<p>${esc(p)}</p><br>`).join('') +
    `<p>Sincerely,\n${esc(b.name)}</p></div>`;
  return { ...renderParts(c, z, { ...tpl, html: '' }, opts), body };
}

export const toDoc = ({ css, body, fonts }) =>
  `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}"><style>body{margin:0}${css}</style></head><body><div class="paper">${body}</div></body></html>`;

export function toText(c, z, tpl) {
  const b = c.basics;
  const out = [b.name, b.title, [b.email, b.phone].filter(Boolean).join(' | '), linksOf(b).map((l) => `${l.label}: ${l.url}`).join(' | ')].filter(Boolean);
  out.push('');
  for (const k of orderOf(tpl, z)) {
    if (k === 'summary') {
      if (b.summary?.trim()) out.push('SUMMARY', b.summary, '');
      continue;
    }
    const items = (c[k] || []).filter(hasData);
    if (!items.length) continue;
    const sc = SCHEMA[k];
    out.push(sc.label.toUpperCase());
    for (const it of items) {
      out.push([it[sc.t], join(it, sc.s, ', '), join(it, sc.d, ' - '), sc.x ? it[sc.x] : ''].filter(Boolean).join(' | '));
      if (sc.chips) out.push(it[sc.chips]);
      live(it.bullets).forEach((x) => out.push(`- ${x.text}`));
    }
    out.push('');
  }
  return out.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim() + '\n';
}
