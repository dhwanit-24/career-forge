import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { BUILTIN_TEMPLATES, SAMPLE, emptyContent, renderParts, toText } from '@cf/shared';

process.env.NODE_ENV = 'test';
const { connectDb, stopDb } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { User, Template, AuditLog, ExportJob } = await import('../src/models.js');
const { runJob } = await import('../src/exporter.js');

const app = createApp();
const as = () => request.agent(app); // keeps cookies, like a browser
let tpl;

const login = async (agent, email, password) => agent.post('/api/v1/auth/login').send({ email, password });

beforeAll(async () => {
  await connectDb({ persist: false }); // throwaway in-memory MongoDB, never touches real data
  tpl = await Template.create(BUILTIN_TEMPLATES[0]);
  const passwordHash = await bcrypt.hash('Passw0rd!', 4);
  await User.create([
    { name: 'Root', email: 'root@t.test', role: 'super_admin', passwordHash, emailVerified: true },
    { name: 'Writer', email: 'content@t.test', role: 'content_admin', passwordHash, emailVerified: true },
    { name: 'Helper', email: 'support@t.test', role: 'support', passwordHash, emailVerified: true },
  ]);
}, 120000);
afterAll(() => stopDb());

describe('auth', () => {
  it('registers, blocks login until the email is confirmed, then signs in on confirm', async () => {
    const a = as();
    const reg = await a.post('/api/v1/auth/register').send({ name: 'New User', email: 'new@t.test', password: 'Abcdef12', consent: true });
    expect(reg.status).toBe(201);
    expect((await login(a, 'new@t.test', 'Abcdef12')).status).toBe(403);
    const token = reg.body.data.devLink.split('token=')[1];
    expect((await a.post('/api/v1/auth/verify-email').send({ token })).status).toBe(200);
    expect((await a.get('/api/v1/auth/me')).body.data.user.email).toBe('new@t.test');
  });

  it('rejects weak passwords and a missing consent', async () => {
    const r = await as().post('/api/v1/auth/register').send({ name: 'Weak', email: 'weak@t.test', password: 'short', consent: true });
    expect(r.status).toBe(400);
    expect((await as().post('/api/v1/auth/register').send({ name: 'No', email: 'no@t.test', password: 'Abcdef12', consent: false })).status).toBe(400);
  });

  it('rotates the refresh token: the old one stops working', async () => {
    const a = as();
    await login(a, 'root@t.test', 'Passw0rd!');
    const old = a.jar.getCookie('rt', { path: '/api/v1/auth/refresh' })?.value;
    expect((await a.post('/api/v1/auth/refresh')).status).toBe(200);
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', `rt=${old}`);
    expect(replay.status).toBe(401);
  });
});

describe('roles (server-side)', () => {
  it('keeps regular users out of /admin', async () => {
    const a = as();
    await a.post('/api/v1/auth/register').send({ name: 'Plain', email: 'plain@t.test', password: 'Abcdef12', consent: true }).then((r) => a.post('/api/v1/auth/verify-email').send({ token: r.body.data.devLink.split('token=')[1] }));
    expect((await a.get('/api/v1/admin/users')).status).toBe(403);
  });

  it('gives each staff role only its own areas', async () => {
    const content = as(), support = as(), root = as();
    await login(content, 'content@t.test', 'Passw0rd!');
    await login(support, 'support@t.test', 'Passw0rd!');
    await login(root, 'root@t.test', 'Passw0rd!');
    expect((await content.get('/api/v1/admin/templates')).status).toBe(200);
    expect((await content.get('/api/v1/admin/users')).status).toBe(403);
    expect((await support.get('/api/v1/admin/users')).status).toBe(200);
    expect((await support.get('/api/v1/admin/templates')).status).toBe(403);
    expect((await support.get('/api/v1/admin/audit')).status).toBe(403);
    expect((await root.get('/api/v1/admin/audit')).status).toBe(200);
    expect((await content.get('/api/v1/admin/analytics')).body.data.limited).toBe(true);
  });

  it('requires a reason for risky actions and logs them', async () => {
    const root = as(), victim = await User.create({ name: 'V', email: 'v@t.test', passwordHash: 'x', emailVerified: true });
    await login(root, 'root@t.test', 'Passw0rd!');
    expect((await root.patch(`/api/v1/admin/users/${victim.id}/status`).send({ status: 'suspended' })).status).toBe(400);
    expect((await root.patch(`/api/v1/admin/users/${victim.id}/status`).send({ status: 'suspended', reason: 'spam' })).status).toBe(200);
    expect(await AuditLog.countDocuments({ action: 'user.suspended', targetId: victim.id })).toBe(1);
  });

  it('makes impersonation read-only', async () => {
    const root = as(), target = await User.create({ name: 'T', email: 'target@t.test', passwordHash: 'x', emailVerified: true, onboarding: { done: true } });
    await login(root, 'root@t.test', 'Passw0rd!');
    expect((await root.post(`/api/v1/admin/users/${target.id}/impersonate`).send({ reason: 'support ticket' })).status).toBe(200);
    expect((await root.get('/api/v1/auth/me')).body.data.imp).toBeTruthy();
    expect((await root.post('/api/v1/resumes').send({})).status).toBe(403);
    expect((await root.post('/api/v1/auth/end-impersonation')).status).toBe(200);
  });
});

describe('audit log', () => {
  it('cannot be edited or deleted', async () => {
    const entry = await AuditLog.create({ action: 'test.entry', actorRole: 'x' });
    await expect(AuditLog.updateOne({ _id: entry._id }, { action: 'hacked' })).rejects.toThrow(/append-only/);
    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/);
  });
});

describe('resumes and exports', () => {
  it('autosaves content and exports TXT through the queue', async () => {
    const a = as();
    const reg = await a.post('/api/v1/auth/register').send({ name: 'Export Person', email: 'exp@t.test', password: 'Abcdef12', consent: true });
    await a.post('/api/v1/auth/verify-email').send({ token: reg.body.data.devLink.split('token=')[1] });
    const created = (await a.post('/api/v1/resumes').send({ title: 'Mine', templateId: tpl.id })).body.data;
    const content = { ...emptyContent(), basics: { ...emptyContent().basics, name: 'Export Person', summary: 'Hello there' } };
    expect((await a.patch(`/api/v1/resumes/${created._id}`).send({ content })).status).toBe(200);
    const job = (await a.post('/api/v1/exports').send({ resumeId: created._id, format: 'txt' })).body.data;
    await runJob(job.id);
    const done = await ExportJob.findById(job.id);
    expect(done.status).toBe('done');
    const file = await a.get(`/api/v1/exports/${job.id}/download`);
    expect(file.status).toBe(200);
  });

  it("cannot read another user's resume", async () => {
    const a = as(), b = as();
    const mk = async (agent, email) => { const r = await agent.post('/api/v1/auth/register').send({ name: 'Person', email, password: 'Abcdef12', consent: true }); await agent.post('/api/v1/auth/verify-email').send({ token: r.body.data.devLink.split('token=')[1] }); };
    await mk(a, 'a1@t.test'); await mk(b, 'b1@t.test');
    const r = (await a.post('/api/v1/resumes').send({ templateId: tpl.id })).body.data;
    expect((await b.get(`/api/v1/resumes/${r._id}`)).status).toBe(404);
  });
});

describe('renderer', () => {
  it('escapes user text so a resume can never run script', () => {
    const c = structuredClone(SAMPLE);
    c.basics.name = '<script>alert(1)</script>';
    const { body } = renderParts(c, {}, BUILTIN_TEMPLATES[0]);
    expect(body).not.toContain('<script>');
    expect(body).toContain('&lt;script&gt;');
  });

  it('turns profile links into safe, clickable anchors and text lines', () => {
    const c = structuredClone(SAMPLE);
    c.basics.github = 'javascript:alert(1)';
    c.basics.links = [{ label: 'Behance', url: 'behance.net/a' }, { label: 'Empty', url: '' }];
    const { body } = renderParts(c, {}, BUILTIN_TEMPLATES[0]);
    expect(body).toContain('<a class="lk" href="https://linkedin.com/in/aaravsharma"');
    expect(body).toContain('href="https://behance.net/a"'); // a bare address gets https://
    expect(body).not.toContain('href="javascript:'); // always prefixed, so it is never a live script link
    expect(body).not.toContain('>Empty<'); // a link with no address is dropped
    expect(toText(c, {}, BUILTIN_TEMPLATES[0])).toContain('Behance: https://behance.net/a');
  });

  it('keeps location out of the contact line and the form data', () => {
    expect(emptyContent().basics).not.toHaveProperty('location');
    expect(emptyContent().basics).not.toHaveProperty('website');
  });
});

describe('profile', () => {
  it('saves a colour library and rejects anything that is not a hex colour', async () => {
    const a = as();
    const reg = await a.post('/api/v1/auth/register').send({ name: 'Colour Person', email: 'col@t.test', password: 'Abcdef12', consent: true });
    await a.post('/api/v1/auth/verify-email').send({ token: reg.body.data.devLink.split('token=')[1] });
    expect((await a.patch('/api/v1/me').send({ colors: ['#386eba', '#0f766e'] })).body.data.user.colors).toEqual(['#386eba', '#0f766e']);
    expect((await a.patch('/api/v1/me').send({ colors: ['red; background:url(x)'] })).status).toBe(400);
  });
});
