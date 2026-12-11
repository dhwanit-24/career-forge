import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { Document, Packer, Paragraph, TextRun, ExternalHyperlink, BorderStyle, TabStopType } from 'docx';
import { renderParts, coverParts, toDoc, toText, resumeData, layoutOf, orderOf, hasData, linksOf, SCHEMA, SECTIONS, PAGES } from '@cf/shared';
import { ExportJob, Resume, Template, CoverLetter } from './models.js';
import { UPLOADS } from './db.js';
import { track } from './mw.js';

// ---- queue: at most 2 exports at a time so headless Chrome can never overload the machine
const LIMIT = 2;
let running = 0;
const waiting = [];
const pump = () => {
  while (running < LIMIT && waiting.length) {
    running++;
    waiting.shift()().finally(() => { running--; pump(); });
  }
};
export const runJob = (id) => new Promise((done) => { waiting.push(() => work(id).then(done, done)); pump(); });

// ---- headless browser (system Chrome or Edge, nothing to download)
let browser;
const chromePath = () =>
  process.env.CHROME_PATH ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(fs.existsSync);
async function withPage(fn) {
  const exe = chromePath();
  if (!exe) throw new Error('Chrome or Edge was not found. Install one or set CHROME_PATH in server/.env');
  browser = browser?.connected ? browser : await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  try { return await fn(page); } finally { await page.close(); }
}
export const closeBrowser = () => browser?.close();

const load = async (page, html) => {
  await page.setContent(html, { waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {}); // offline: fall back to system fonts
  await page.evaluate(() => document.fonts.ready);
};

// uploaded photos become data URIs so the headless page needs no server
function inlinePhoto(content) {
  const p = content.basics.photo;
  if (!p?.startsWith('/uploads/')) return content;
  const file = path.resolve(UPLOADS, p.replace('/uploads/', ''));
  if (!file.startsWith(UPLOADS) || !fs.existsSync(file)) return { ...content, basics: { ...content.basics, photo: '' } };
  const ext = path.extname(file).slice(1).replace('jpg', 'jpeg');
  return { ...content, basics: { ...content.basics, photo: `data:image/${ext};base64,${fs.readFileSync(file).toString('base64')}` } };
}

const pdfPages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length || 1;

// ---- DOCX: uploaded templates are filled in place; built-in ones are generated from the data
function docxFromUpload(tpl, c, z) {
  const doc = new Docxtemplater(new PizZip(fs.readFileSync(tpl.docxFile)), { delimiters: { start: '{{', end: '}}' }, paragraphLoop: true, linebreaks: true, nullGetter: () => '' });
  doc.render(resumeData(c, layoutOf(tpl, z)));
  return doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

function docxBuilt(c, z, tpl) {
  const t = { ...tpl.theme, ...Object.fromEntries(Object.entries({ accent: z.accent, fontHeading: z.fontHeading, fontBody: z.fontBody, baseSize: z.size }).filter(([, val]) => val)) };
  const color = t.accent.replace('#', ''), size = Math.round(t.baseSize * 2), b = c.basics;
  const run = (text, o = {}) => new TextRun({ text: String(text), font: t.fontBody, size, ...o });
  const p = (children, o = {}) => new Paragraph({ children, spacing: { after: 60 }, ...o });
  // email and phone as text, profile links as real hyperlinks (Word has no room for the logos)
  const contact = [...[b.email, b.phone].filter(Boolean).map((s) => run(s, { color: '555555' })), ...linksOf(b).map((l) => new ExternalHyperlink({ link: l.url, children: [run(l.label, { bold: true, color })] }))];
  const kids = [p([run(b.name, { bold: true, size: 48, font: t.fontHeading })]), p([run(b.title, { color, size: size + 4 })]),
    p(contact.flatMap((x, i) => (i ? [run('  |  ', { color: '555555' }), x] : [x])), { spacing: { after: 160 } })];
  for (const k of orderOf(tpl, z)) {
    const head = new Paragraph({ spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB', space: 1 } }, children: [run(SECTIONS[k].toUpperCase(), { bold: true, color, font: t.fontHeading })] });
    if (k === 'summary') { if (b.summary?.trim()) kids.push(head, p([run(b.summary)])); continue; }
    const items = (c[k] || []).filter(hasData), sc = SCHEMA[k];
    if (!items.length) continue;
    kids.push(head);
    for (const it of items) {
      const date = (sc.d || []).map((d) => it[d]).filter(Boolean).join(' – '), sub = (sc.s || []).map((d) => it[d]).filter(Boolean).join(' · ');
      kids.push(new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: 10400 }], spacing: { after: 20 }, children: [run(it[sc.t] || '', { bold: true }), ...(date ? [run(`\t${date}`, { color: '666666' })] : [])] }));
      if (sub) kids.push(p([run(sub, { color: '555555' })]));
      if (sc.x && it[sc.x]) kids.push(p([run(`${sc.f.find((f) => f[0] === sc.x)[1]}: ${it[sc.x]}`, { color: '555555' })]));
      if (sc.chips) kids.push(p([run(it[sc.chips])]));
      (it.bullets || []).filter((x) => x.text?.trim()).forEach((x) => kids.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 20 }, children: [run(x.text)] })));
    }
  }
  const [w, h] = z.page === 'Letter' ? [12240, 15840] : [11906, 16838];
  return Packer.toBuffer(new Document({ sections: [{ properties: { page: { size: { width: w, height: h }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: kids }] }));
}

// ---- one job
async function work(id) {
  const job = await ExportJob.findById(id);
  const t0 = Date.now();
  try {
    job.status = 'working';
    await job.save();
    const resume = job.resumeId ? await Resume.findById(job.resumeId) : null;
    const cover = job.coverId ? await CoverLetter.findById(job.coverId) : null;
    const base = cover ? await Resume.findById(cover.resumeId) : resume;
    if (!base) throw new Error('Resume not found');
    const tpl = (await Template.findById(base.templateId)) || (await Template.findOne({ status: 'published' }));
    const o = job.options || {}, z = { ...base.customization, page: o.page || base.customization?.page || 'A4', bw: !!o.bw };
    const content = inlinePhoto(base.content);
    const [w, h] = PAGES[z.page], fmt = job.format;
    let buf, ext = fmt, pages = 1;
    const parts = (mode) => (cover ? coverParts(cover, content, z, tpl, { mode }) : renderParts(content, z, tpl, { mode }));

    if (fmt === 'pdf') {
      buf = await withPage(async (pg) => { await load(pg, toDoc(parts('print'))); return Buffer.from(await pg.pdf({ preferCSSPageSize: true, printBackground: true })); });
      pages = pdfPages(buf);
    } else if (fmt === 'jpg' || fmt === 'png') {
      // shortcut: pages are sliced from one continuous layout at page height; fine for 1-page resumes, upgrade by paginating through the PDF
      const strip = `<style>.paper{background-image:none!important;${o.transparent && fmt === 'png' ? 'background-color:transparent!important' : ''}}body{${o.transparent && fmt === 'png' ? 'background:transparent' : ''}}</style>`;
      const shots = await withPage(async (pg) => {
        await pg.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
        await load(pg, toDoc(parts('screen')).replace('</head>', `${strip}</head>`));
        const total = Math.max(1, Math.ceil((await pg.evaluate(() => document.querySelector('.paper').scrollHeight)) / h));
        const out = [];
        for (let i = 0; i < total; i++) out.push(Buffer.from(await pg.screenshot({ type: fmt === 'jpg' ? 'jpeg' : 'png', quality: fmt === 'jpg' ? o.quality || 90 : undefined, omitBackground: !!o.transparent && fmt === 'png', clip: { x: 0, y: i * h, width: w, height: h } })));
        return out;
      });
      pages = shots.length;
      if (pages === 1) buf = shots[0];
      else { const zip = new PizZip(); shots.forEach((s, i) => zip.file(`page-${i + 1}.${fmt}`, s)); buf = zip.generate({ type: 'nodebuffer' }); ext = 'zip'; }
    } else if (fmt === 'docx') {
      buf = tpl.kind === 'docx' && tpl.docxFile ? docxFromUpload(tpl, content, z) : await docxBuilt(content, z, tpl);
    } else if (fmt === 'html') {
      const shell = '<style>body{background:#e5e5e5;display:flex;justify-content:center;padding:24px}.paper{background-image:none!important;box-shadow:0 4px 24px #0003}</style>';
      buf = Buffer.from(toDoc(parts('screen')).replace('</head>', `${shell}</head>`));
    } else if (fmt === 'txt') {
      buf = Buffer.from(cover ? `${cover.recipient}\n${cover.company}\n\n${cover.body}\n\n${content.basics.name}\n` : toText(content, z, tpl));
    } else {
      buf = Buffer.from(JSON.stringify({ app: 'career-forge', content: base.content, customization: base.customization, template: tpl.slug }, null, 2));
    }

    const dir = path.join(UPLOADS, String(job.userId), 'exports');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${job.id}.${ext}`);
    fs.writeFileSync(file, buf);
    Object.assign(job, { status: 'done', file, size: buf.length, pages, durationMs: Date.now() - t0, expiresAt: new Date(Date.now() + 24 * 3600e3), name: `${(cover?.title || base.title || 'resume').replace(/[^\w\- ]+/g, '').trim() || 'resume'}.${ext}` });
    track({ downloads: 1, exportMs: job.durationMs, [`fmt.${fmt}`]: 1 });
  } catch (e) {
    Object.assign(job, { status: 'failed', error: e.message, durationMs: Date.now() - t0 });
    track({ failures: 1, [`fmt.${job.format}_failed`]: 1 });
  }
  await job.save();
}

// downloads expire after 24h: delete the files, keep the history row
export async function cleanup() {
  for (const j of await ExportJob.find({ status: 'done', file: { $ne: null }, expiresAt: { $lt: new Date() } })) {
    fs.rmSync(j.file, { force: true });
    j.file = undefined;
    await j.save();
  }
}
