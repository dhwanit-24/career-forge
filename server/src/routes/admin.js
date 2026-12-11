import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import mammoth from 'mammoth';
import sanitizeHtml from 'sanitize-html';
import Mustache from 'mustache';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_HTML, FONTS, ORDER, SAMPLE, resumeData } from '@cf/shared';
import { User, Resume, Template, Phrase, ExportJob, Flag, Setting, AuditLog, Daily } from '../models.js';
import { UPLOADS } from '../db.js';
import { settings, flags, SECTORS } from '../config.js';
import { need, can, v, err, audit, accessCookie, rand } from '../mw.js';

const r = Router();
const reason = z.string().trim().min(3, 'A reason is required').max(300);
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const page = (req) => ({ page: Math.max(1, +req.query.page || 1), limit: Math.min(100, +req.query.limit || 20) });

// ======================= users =======================
const userFilter = (q) => ({
  status: q.status ? q.status : { $ne: 'deleted' },
  ...(q.role && { role: q.role === 'staff' ? { $ne: 'user' } : q.role }),
  ...(q.q && { $or: [{ name: new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { email: new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }] }),
});
const SORTS = ['createdAt', '-createdAt', 'name', '-name', 'lastLoginAt', '-lastLoginAt'];

r.get('/users', need('users_view'), async (req, res) => {
  const { page: p, limit } = page(req);
  const sort = SORTS.includes(req.query.sort) ? req.query.sort : '-createdAt', f = userFilter(req.query);
  const [items, total] = await Promise.all([User.find(f).select('-passwordHash -sessions -verifyHash -resetHash').sort(sort).skip((p - 1) * limit).limit(limit).lean(), User.countDocuments(f)]);
  const counts = Object.fromEntries((await Resume.aggregate([{ $match: { userId: { $in: items.map((u) => u._id) }, deletedAt: null } }, { $group: { _id: '$userId', n: { $sum: 1 } } }])).map((c) => [String(c._id), c.n]));
  res.ok({ items: items.map((u) => ({ ...u, id: String(u._id), resumes: counts[String(u._id)] || 0 })), total });
});

r.get('/users.csv', need('users_view'), async (req, res) => {
  const users = await User.find(userFilter(req.query)).sort('-createdAt').limit(5000);
  const cell = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const rows = [['Name', 'Email', 'Role', 'Plan', 'Status', 'Joined', 'Last login'], ...users.map((u) => [u.name, u.email, u.role, u.plan, u.status, u.createdAt?.toISOString(), u.lastLoginAt?.toISOString()])];
  await audit(req, 'users.export_csv', 'user', '', { after: { rows: users.length } });
  res.attachment('users.csv').type('csv').send(rows.map((x) => x.map(cell).join(',')).join('\n'));
});

const target = async (req, { allowStaff = false } = {}) => {
  const u = await User.findById(req.params.id).select('-passwordHash -sessions -verifyHash -resetHash');
  if (!u) throw err(404, 'User not found');
  if (u.id === req.user.id) throw err(400, 'You cannot do this to your own account');
  if (!allowStaff && u.role === 'super_admin' && req.user.role !== 'super_admin') throw err(403, 'Only a Super Admin can change a Super Admin');
  return u;
};

r.get('/users/:id', need('users_view'), async (req, res) => {
  const u = await User.findById(req.params.id).select('-passwordHash -sessions -verifyHash -resetHash').lean();
  if (!u) throw err(404, 'User not found');
  const [resumes, exports, history] = await Promise.all([Resume.countDocuments({ userId: u._id, deletedAt: null }), ExportJob.countDocuments({ userId: u._id }), AuditLog.find({ targetType: 'user', targetId: String(u._id) }).sort('-createdAt').limit(8).lean()]);
  res.ok({ user: { ...u, id: String(u._id) }, resumes, exports, history: can(req.user.role, 'audit') ? history : [] });
});

r.patch('/users/:id/status', need('users_manage'), v(z.object({ status: z.enum(['active', 'suspended', 'banned']), reason })), async (req, res) => {
  const u = await target(req);
  const before = { status: u.status };
  Object.assign(u, { status: req.body.status, statusReason: req.body.status === 'active' ? undefined : req.body.reason });
  if (u.status !== 'active') u.sessions = [];
  await u.save();
  await audit(req, `user.${req.body.status === 'active' ? 'reactivate' : req.body.status}`, 'user', u.id, { before, after: { status: u.status }, reason: req.body.reason });
  res.ok({});
});

r.delete('/users/:id', need('users_manage'), v(z.object({ reason })), async (req, res) => {
  const u = await target(req);
  const before = { email: u.email, status: u.status };
  Object.assign(u, { status: 'deleted', deletedAt: new Date(), sessions: [], email: `deleted+${u.id}@deleted.local` });
  await u.save();
  await audit(req, 'user.delete', 'user', u.id, { before, reason: req.body.reason });
  res.ok({});
});

r.patch('/users/:id/plan', need('users_tier'), v(z.object({ plan: z.enum(['free', 'premium']), isTest: z.boolean().optional() })), async (req, res) => {
  const u = await target(req, { allowStaff: true });
  const before = { plan: u.plan, isTest: !!u.isTest };
  Object.assign(u, pick(req.body, ['plan', 'isTest']));
  await u.save();
  await audit(req, 'user.tier_change', 'user', u.id, { before, after: pick(req.body, ['plan', 'isTest']) });
  res.ok({});
});

r.patch('/users/:id/role', need('staff'), v(z.object({ role: z.enum(['user', 'support', 'content_admin', 'super_admin']) })), async (req, res) => {
  const u = await target(req, { allowStaff: true });
  const before = { role: u.role };
  u.role = req.body.role;
  await u.save();
  await audit(req, 'staff.role_change', 'user', u.id, { before, after: { role: u.role } });
  res.ok({});
});

r.post('/users', need('staff'), v(z.object({ name: z.string().trim().min(2).max(60), email: z.string().trim().email(), password: z.string().min(8).regex(/[A-Za-z]/).regex(/\d/), role: z.enum(['user', 'support', 'content_admin', 'super_admin']), isTest: z.boolean().optional() })), async (req, res) => {
  const { password, ...rest } = req.body;
  if (await User.exists({ email: rest.email.toLowerCase() })) throw err(409, 'Email already registered');
  const u = await User.create({ ...rest, passwordHash: await bcrypt.hash(password, 10), emailVerified: true });
  fs.mkdirSync(path.join(UPLOADS, u.id), { recursive: true });
  await audit(req, rest.role === 'user' ? 'user.create' : 'staff.create', 'user', u.id, { after: { email: u.email, role: u.role, isTest: !!u.isTest } });
  res.ok({ id: u.id }, 201);
});

// time-limited (15 min, the token's own lifetime), read-only, reason required, logged
r.post('/users/:id/impersonate', need('impersonate'), v(z.object({ reason })), async (req, res) => {
  const u = await target(req);
  if (u.role !== 'user' || u.status !== 'active') throw err(400, 'Only active regular users can be impersonated');
  accessCookie(res, u, { by: req.user.id, reason: req.body.reason });
  await audit(req, 'user.impersonate', 'user', u.id, { reason: req.body.reason });
  res.ok({});
});

// ======================= templates =======================
const cleanCss = (s) => s.replace(/@import[^;]*;?/gi, '').replace(/url\s*\([^)]*\)/gi, '').replace(/expression\s*\(/gi, '').replace(/<\/?style/gi, '');
const tplBody = z.object({
  name: z.string().trim().min(2).max(60), category: z.string().trim().max(30), tags: z.array(z.string().trim().max(30)).max(8),
  layoutType: z.enum(['one', 'two']), sidebar: z.array(z.enum(ORDER)), order: z.array(z.enum(ORDER)),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/), fontHeading: z.enum(FONTS), fontBody: z.enum(FONTS),
  baseSize: z.number().min(8).max(13), margin: z.number().min(16).max(80), css: z.string().max(6000),
}).partial();
const EDITABLE = ['name', 'category', 'tags', 'layout', 'page', 'theme', 'css'];
const snapshot = (t) => ({ version: t.version, at: new Date(), ...Object.fromEntries(EDITABLE.map((k) => [k, t[k]])) });
function apply(t, b) {
  Object.assign(t, pick(b, ['name', 'category', 'tags']));
  t.layout = { ...t.layout, ...(b.layoutType && { type: b.layoutType }), ...(b.sidebar && { sidebar: b.sidebar }), ...(b.order && { order: b.order }) };
  t.page = { ...t.page, ...(b.margin && { margin: b.margin }) };
  t.theme = { ...t.theme, ...pick(b, ['accent', 'fontHeading', 'fontBody', 'baseSize']) };
  if (b.css !== undefined) t.css = cleanCss(b.css);
}
const slugify = async (name) => {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'template';
  return (await Template.exists({ slug: s })) ? `${s}-${rand(2)}` : s;
};
const doc = async (req) => (await Template.findById(req.params.id)) || Promise.reject(err(404, 'Template not found'));

r.get('/templates', need('templates'), async (req, res) => res.ok(await Template.find({}).select('-history.html').sort('createdAt')));

r.post('/templates', need('templates'), v(tplBody.required({ name: true })), async (req, res) => {
  const t = new Template({ slug: await slugify(req.body.name), kind: 'builtin', html: BASE_HTML, status: 'published', category: 'modern', tags: [], layout: { type: 'one', order: ORDER, sidebar: [] }, page: { size: 'A4', margin: 40 }, theme: { accent: '#2563eb', fontHeading: 'Poppins', fontBody: 'Inter', baseSize: 10.5 }, css: '', createdBy: req.user._id });
  apply(t, req.body);
  await t.save();
  await audit(req, 'template.create', 'template', t.id, { after: { name: t.name } });
  res.ok(t, 201);
});

r.patch('/templates/:id', need('templates'), v(tplBody), async (req, res) => {
  const t = await doc(req);
  t.history = [...t.history, snapshot(t)].slice(-20);
  t.version += 1;
  apply(t, req.body);
  await t.save();
  await audit(req, 'template.edit', 'template', t.id, { after: { version: t.version } });
  res.ok(t);
});

r.post('/templates/:id/status', need('templates'), v(z.object({ status: z.enum(['draft', 'published', 'archived']) })), async (req, res) => {
  const t = await doc(req);
  const before = { status: t.status };
  t.status = req.body.status;
  await t.save();
  await audit(req, 'template.status', 'template', t.id, { before, after: { status: t.status } });
  res.ok({});
});

r.post('/templates/:id/duplicate', need('templates'), async (req, res) => {
  const t = (await doc(req)).toObject();
  const copy = await Template.create({ ...t, _id: undefined, history: [], version: 1, usageCount: 0, status: 'draft', name: `${t.name} (copy)`, slug: await slugify(t.name), createdBy: req.user._id, createdAt: undefined, updatedAt: undefined });
  await audit(req, 'template.duplicate', 'template', copy.id, { before: { from: t.slug } });
  res.ok(copy, 201);
});

r.post('/templates/:id/rollback', need('templates'), v(z.object({ version: z.number().int() })), async (req, res) => {
  const t = await doc(req);
  const old = t.history.find((h) => h.version === req.body.version);
  if (!old) throw err(404, 'Version not found');
  t.history = [...t.history, snapshot(t)].slice(-20);
  t.version += 1;
  Object.assign(t, pick(old, EDITABLE));
  await t.save();
  await audit(req, 'template.rollback', 'template', t.id, { after: { restored: req.body.version } });
  res.ok(t);
});

// Word template with {{placeholders}}: mammoth gives the web view (preview, PDF, images), the original file is filled for DOCX export
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
r.post('/templates/upload', need('templates'), upload.single('file'), async (req, res) => {
  const f = req.file;
  if (!f || !/\.docx$/i.test(f.originalname) || f.buffer.subarray(0, 2).toString() !== 'PK') throw err(400, 'Upload a Word .docx file');
  const html = sanitizeHtml((await mammoth.convertToHtml({ buffer: f.buffer })).value, {
    allowedTags: ['p', 'h1', 'h2', 'h3', 'h4', 'strong', 'em', 'u', 'b', 'i', 'ul', 'ol', 'li', 'br', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'span'], allowedAttributes: {},
  });
  if (!/\{\{\s*name\s*\}\}/.test(html)) throw err(400, 'The file needs at least the {{name}} placeholder. See samples/faculty-demo-template.docx');
  try {
    Mustache.render(html, resumeData(SAMPLE));
    new Docxtemplater(new PizZip(f.buffer), { delimiters: { start: '{{', end: '}}' }, paragraphLoop: true, nullGetter: () => '' }).render(resumeData(SAMPLE));
  } catch (e) {
    throw err(400, `Placeholders are broken: ${e.properties?.errors?.map((x) => x.properties.explanation).join('; ') || e.message}`);
  }
  const name = (req.body.name || f.originalname.replace(/\.docx$/i, '')).slice(0, 60), slug = await slugify(name);
  fs.mkdirSync(path.join(UPLOADS, '_templates'), { recursive: true });
  const docxFile = path.join(UPLOADS, '_templates', `${slug}.docx`);
  fs.writeFileSync(docxFile, f.buffer);
  const t = await Template.create({
    name, slug, kind: 'docx', status: 'published', category: req.body.category || 'professional', tags: ['Uploaded'], html, docxFile, createdBy: req.user._id,
    layout: { type: 'one', order: ORDER }, page: { size: 'A4', margin: 48 }, theme: { accent: '#1f2937', fontHeading: 'Source Sans 3', fontBody: 'Source Sans 3', baseSize: 10.5 },
    css: '.paper h1{font-size:2em}.paper h2{font-size:1.1em;text-transform:none;letter-spacing:0;color:var(--accent);border-bottom:1px solid #d4d4d8}.paper p{margin:0 0 4px}.paper table{border-collapse:collapse;width:100%}.paper td{vertical-align:top;padding:2px 6px}',
  });
  await audit(req, 'template.upload', 'template', t.id, { after: { name, file: f.originalname } });
  res.ok(t, 201);
});

// ======================= phrase libraries =======================
const phrase = z.object({ sector: z.enum(SECTORS), type: z.enum(['verb', 'bullet']), text: z.string().trim().min(2).max(300), active: z.boolean().optional() });
r.get('/phrases', need('phrases'), async (req, res) => {
  const { page: p, limit } = page(req);
  const f = { ...(req.query.sector && { sector: req.query.sector }), ...(req.query.type && { type: req.query.type }), ...(req.query.q && { text: new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }) };
  res.ok({ items: await Phrase.find(f).sort('sector type text').skip((p - 1) * limit).limit(limit), total: await Phrase.countDocuments(f) });
});
r.post('/phrases', need('phrases'), v(phrase), async (req, res) => { const x = await Phrase.create(req.body); await audit(req, 'phrase.create', 'phrase', x.id); res.ok(x, 201); });
r.patch('/phrases/:id', need('phrases'), v(phrase.partial()), async (req, res) => { const x = await Phrase.findByIdAndUpdate(req.params.id, req.body, { new: true }); await audit(req, 'phrase.edit', 'phrase', req.params.id); res.ok(x); });
r.delete('/phrases/:id', need('phrases'), async (req, res) => { await Phrase.deleteOne({ _id: req.params.id }); await audit(req, 'phrase.delete', 'phrase', req.params.id); res.ok({}); });
r.post('/phrases/import', need('phrases'), v(z.object({ items: z.array(phrase).min(1).max(2000) })), async (req, res) => {
  await Phrase.insertMany(req.body.items);
  await audit(req, 'phrase.import', 'phrase', '', { after: { count: req.body.items.length } });
  res.ok({ imported: req.body.items.length });
});
r.get('/phrases/export', need('phrases'), async (req, res) => {
  const items = (await Phrase.find({}).sort('sector type text').lean()).map(({ sector, type, text, active }) => ({ sector, type, text, active }));
  if (req.query.format === 'csv') return res.attachment('phrases.csv').type('csv').send(['sector,type,text,active', ...items.map((i) => [i.sector, i.type, `"${i.text.replace(/"/g, '""')}"`, i.active].join(','))].join('\n'));
  res.attachment('phrases.json').json(items);
});

// ======================= flags, settings, audit =======================
r.get('/flags', need('flags'), async (req, res) => res.ok(await Flag.find({}).sort('key')));
r.patch('/flags/:key', need('flags'), v(z.object({ enabled: z.boolean() })), async (req, res) => {
  const f = await Flag.findOne({ key: req.params.key });
  if (!f) throw err(404, 'Unknown flag');
  const before = { enabled: f.enabled };
  Object.assign(f, { enabled: req.body.enabled, updatedBy: req.user._id });
  await f.save();
  await audit(req, 'flag.toggle', 'flag', f.key, { before, after: { enabled: f.enabled } });
  res.ok(f);
});

r.get('/settings', need('settings'), async (req, res) => res.ok(await settings()));
r.patch('/settings', need('settings'), v(z.object({
  freeResumeLimit: z.number().int().min(1).max(100), maintenance: z.boolean(), banner: z.string().max(200),
  onboarding: z.array(z.object({ key: z.string().regex(/^[a-z]+$/).max(20), label: z.string().trim().min(3).max(120), options: z.array(z.string().trim().min(1).max(60)).max(20) })).min(1).max(6),
}).partial()), async (req, res) => {
  const before = await settings();
  for (const [key, value] of Object.entries(req.body)) await Setting.updateOne({ key }, { value }, { upsert: true });
  await audit(req, 'settings.update', 'settings', '', { before: pick(before, Object.keys(req.body)), after: req.body });
  res.ok(await settings());
});

r.get('/audit', need('audit'), async (req, res) => {
  const { page: p, limit } = page(req);
  const f = { ...(req.query.action && { action: new RegExp(`^${req.query.action.replace(/[^\w.]/g, '')}`) }), ...(req.query.actor && { actorId: req.query.actor }) };
  const items = await AuditLog.find(f).sort('-createdAt').skip((p - 1) * limit).limit(limit).lean();
  const names = Object.fromEntries((await User.find({ _id: { $in: items.map((i) => i.actorId) } }).select('name')).map((u) => [String(u._id), u.name]));
  res.ok({ items: items.map((i) => ({ ...i, actorName: names[String(i.actorId)] || 'Unknown' })), total: await AuditLog.countDocuments(f) });
});

// ======================= analytics =======================
r.get('/analytics', need('analytics'), async (req, res) => {
  const full = can(req.user.role, 'analytics_full'), dates = [];
  for (let i = 29; i >= 0; i--) dates.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const rows = Object.fromEntries((await Daily.find({ date: { $in: dates } }).lean()).map((d) => [d.date, d]));
  const series = dates.map((date) => { const d = rows[date] || {}; return { date: date.slice(5), signups: d.signups || 0, active: d.active || 0, resumes: d.resumes || 0, downloads: d.downloads || 0, failures: d.failures || 0, latency: d.downloads ? Math.round(d.exportMs / d.downloads) : 0 }; });
  const sum = (k) => series.reduce((a, d) => a + d[k], 0);
  const fmt = {};
  for (const d of Object.values(rows)) for (const [k, n] of Object.entries(d.fmt || {})) fmt[k] = (fmt[k] || 0) + n;
  const out = { limited: !full, totals: { users: await User.countDocuments({ role: 'user', status: { $ne: 'deleted' } }), resumes: await Resume.countDocuments({ deletedAt: null }), signups: sum('signups'), downloads: sum('downloads'), failures: sum('failures'), activeToday: series.at(-1).active }, series: full ? series : series.map(({ date, signups, active }) => ({ date, signups, active })), flags: await flags() };
  if (full) {
    out.formats = Object.entries(fmt).filter(([k]) => !k.endsWith('_failed')).map(([format, count]) => ({ format, count, failed: fmt[`${format}_failed`] || 0 }));
    out.latency = sum('downloads') ? Math.round(series.reduce((a, d) => a + d.latency * d.downloads, 0) / sum('downloads')) : 0;
    out.failedExports = await ExportJob.find({ status: 'failed' }).sort('-createdAt').limit(5).select('format error createdAt').lean();
    out.recent = await AuditLog.find({}).sort('-createdAt').limit(6).lean();
  }
  res.ok(out);
});

export default r;
