import './env.js';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { SAMPLE, BASE_HTML, BUILTIN_TEMPLATES, emptyCustom, emptyContent } from '@cf/shared';
import { connectDb, stopDb, UPLOADS, ROOT } from './db.js';
import { User, Template, Resume, Phrase, Flag, Daily, AuditLog, JobApp, CoverLetter } from './models.js';
import { FLAGS } from './config.js';

const PW = { super: 'Admin@12345', content: 'Content@12345', support: 'Support@12345', demo: 'Demo@12345' };
const R = (a, b) => a + Math.random() * (b - a);
const ago = (d) => new Date(Date.now() - d * 864e5);

const PHRASES = {
  'IT & Software': [
    ['Built', 'Designed', 'Developed', 'Optimised', 'Automated', 'Deployed', 'Debugged', 'Architected'],
    ['Built and deployed REST APIs in Node.js handling 1M+ requests per day', 'Reduced page load time by 40% by optimising React rendering and bundle size', 'Wrote unit and integration tests that raised code coverage from 55% to 85%', 'Migrated a monolith to microservices on AWS, cutting infrastructure cost by 25%', 'Automated CI/CD pipelines with GitHub Actions, shortening releases from days to hours', 'Resolved 50+ production bugs and cut critical incident time by 35%', 'Collaborated with product and design teams in agile sprints to ship features on schedule', 'Mentored junior developers through code reviews and pair programming'],
  ],
  'Banking & Finance': [
    ['Reconciled', 'Audited', 'Forecasted', 'Analysed', 'Underwrote', 'Budgeted', 'Mitigated', 'Appraised'],
    ['Reconciled daily transactions worth ₹5 crore with 99.9% accuracy', 'Processed 200+ loan applications a month while keeping NPAs below 2%', 'Prepared monthly MIS and variance reports for senior management', 'Cut month-end closing time from 7 days to 4 through process automation', 'Ensured compliance with RBI and SEBI guidelines during internal audits', 'Managed a portfolio of 150 retail clients with 95% retention', 'Identified revenue leakage of ₹12 lakh through GST reconciliation', 'Cross-sold insurance and mutual funds, achieving 120% of quarterly target'],
  ],
  'Healthcare & Pharma': [
    ['Administered', 'Diagnosed', 'Coordinated', 'Monitored', 'Counselled', 'Dispensed', 'Validated', 'Documented'],
    ['Attended to 40+ patients daily while maintaining accurate clinical records', 'Assisted in 300+ procedures following NABH infection-control protocols', 'Reduced medication errors by 30% by introducing a double-check system', 'Coordinated with doctors, labs and pharmacy to cut patient waiting time by 20%', 'Conducted health awareness camps reaching 1,500 villagers', 'Ensured GMP and Schedule M compliance across production batches', 'Detailed 25 doctors a week and grew territory sales by 18%', 'Maintained audit-ready documentation for CDSCO inspections'],
  ],
  'Education & EdTech': [
    ['Taught', 'Mentored', 'Designed', 'Evaluated', 'Facilitated', 'Counselled', 'Simplified', 'Curated'],
    ['Taught 120+ students across 4 sections with a 94% pass rate', 'Designed engaging lesson plans aligned with NEP 2020 and the CBSE curriculum', 'Raised average class scores by 15% using activity-based learning', 'Created 60+ video lessons viewed over 50,000 times', 'Mentored 25 students for JEE and NEET, with 8 clearing top-tier cut-offs', 'Organised science exhibitions and inter-school competitions for 500+ participants', 'Introduced Google Classroom, cutting paperwork and improving parent communication', 'Analysed learner data to personalise content and lift course completion by 22%'],
  ],
  'Manufacturing & Engineering': [
    ['Engineered', 'Supervised', 'Commissioned', 'Streamlined', 'Fabricated', 'Calibrated', 'Inspected', 'Maintained'],
    ['Improved line efficiency by 18% through Kaizen and 5S implementation', 'Reduced rejection rate from 4% to 1.5% using root-cause analysis', 'Managed a team of 25 operators across two shifts with zero safety incidents', 'Cut machine downtime by 30% with a preventive maintenance schedule', 'Supervised installation of CNC machines worth ₹2 crore on schedule', 'Prepared drawings in AutoCAD and SolidWorks for 40+ components', 'Ensured ISO 9001 and IATF 16949 compliance during customer audits', 'Saved ₹8 lakh a year by optimising raw material usage'],
  ],
  'Sales & Marketing': [
    ['Generated', 'Negotiated', 'Launched', 'Converted', 'Expanded', 'Pitched', 'Promoted', 'Acquired'],
    ['Exceeded annual sales target by 125%, generating ₹3.2 crore in revenue', 'Grew a territory of 80 distributors, increasing market share by 9%', 'Launched Instagram and Google Ads campaigns that delivered 4x ROAS', 'Generated 1,200 qualified leads a quarter through content and email marketing', 'Closed 35 B2B deals by managing the full cycle from demo to contract', 'Increased organic website traffic by 70% in 6 months through SEO', 'Trained a team of 10 sales executives, lifting team conversion by 20%', 'Negotiated contracts with key accounts, improving margins by 6%'],
  ],
  'Government & PSU': [
    ['Administered', 'Drafted', 'Implemented', 'Coordinated', 'Inspected', 'Regulated', 'Sanctioned', 'Monitored'],
    ['Processed 500+ files a month following government rules and timelines', 'Coordinated implementation of a state scheme benefitting 10,000 families', 'Prepared noting, drafting and reports for the Joint Secretary', 'Handled RTI applications with 100% on-time disposal', 'Maintained departmental budgets of ₹4 crore with zero audit objections', 'Digitised 8,000 records using e-Office, speeding up retrieval', 'Conducted field inspections across 12 blocks and submitted action reports', 'Organised training programmes for 200 staff under Mission Karmayogi'],
  ],
  'Design & Creative': [
    ['Designed', 'Illustrated', 'Prototyped', 'Branded', 'Storyboarded', 'Animated', 'Visualised', 'Crafted'],
    ['Redesigned the onboarding flow, raising activation by 28%', 'Created brand identity and 40+ social assets for 5 clients', 'Built a Figma design system that cut design-to-dev handoff time by 35%', 'Conducted 15 user interviews and usability tests to guide product decisions', 'Produced 30+ explainer videos viewed over 200,000 times', 'Collaborated with developers to deliver pixel-perfect, accessible interfaces', 'Delivered 12 print and packaging projects on tight deadlines', 'Presented design concepts to stakeholders and incorporated feedback quickly'],
  ],
};

const NAMES = ['Priya Nair', 'Rohan Mehta', 'Ananya Iyer', 'Karthik Reddy', 'Sneha Patil', 'Vikram Singh', 'Meera Joshi', 'Arjun Kapoor', 'Divya Menon', 'Siddharth Rao', 'Kavya Gupta', 'Aditya Verma', 'Ishita Banerjee', 'Rahul Desai', 'Pooja Shetty', 'Nikhil Chawla', 'Tanvi Kulkarni', 'Harsh Agarwal', 'Neha Sharma', 'Manish Yadav', 'Shruti Pillai', 'Varun Malhotra'];

export async function seed({ reset = false } = {}) {
  if (reset) await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const hash = Object.fromEntries(await Promise.all(Object.entries(PW).map(async ([k, p]) => [k, await bcrypt.hash(p, 10)])));

  await Flag.insertMany(FLAGS.map(([key, description]) => ({ key, description, enabled: true })));
  const tpls = Object.fromEntries((await Template.insertMany(BUILTIN_TEMPLATES)).map((t) => [t.slug, t]));
  await Phrase.insertMany(Object.entries(PHRASES).flatMap(([sector, [verbs, bullets]]) => [...verbs.map((text) => ({ sector, type: 'verb', text })), ...bullets.map((text) => ({ sector, type: 'bullet', text }))]));

  const mk = (name, email, role, pw, extra = {}) => ({ name, email, role, passwordHash: hash[pw], emailVerified: true, consentAt: new Date(), ...extra });
  const staff = await User.insertMany([
    mk('Saumya Admin', 'superadmin@careerforge.test', 'super_admin', 'super'),
    mk('Content Admin', 'content@careerforge.test', 'content_admin', 'content'),
    mk('Support Agent', 'support@careerforge.test', 'support', 'support'),
  ]);
  const onboarding = (sector, role, level) => ({ done: true, sector, role, level });
  const demo = await User.insertMany([
    mk('Aarav Sharma', 'aarav@example.com', 'user', 'demo', { onboarding: onboarding('IT & Software', 'Full Stack Developer', '1-3 years'), lastLoginAt: new Date() }),
    mk('Priya Nair', 'priya@example.com', 'user', 'demo', { onboarding: onboarding('Banking & Finance', 'Credit Analyst', 'Fresher (0-1 yr)'), lastLoginAt: ago(1) }),
    ...NAMES.slice(1).map((n, i) => mk(n, `${n.toLowerCase().replace(/ /g, '.')}@example.com`, 'user', 'demo', {
      createdAt: ago(R(1, 45)), lastLoginAt: ago(R(0, 20)), status: i === 4 ? 'suspended' : 'active', statusReason: i === 4 ? 'Repeated spam resumes' : undefined, isTest: i === 9,
      onboarding: onboarding(Object.keys(PHRASES)[i % 8], 'Executive', '3-7 years'),
    })),
  ]);
  [...staff, ...demo].forEach((u) => fs.mkdirSync(path.join(UPLOADS, u.id), { recursive: true }));

  const [aarav, priya] = demo;
  const fresh = emptyContent();
  Object.assign(fresh.basics, { name: 'Priya Nair', title: 'Credit Analyst', email: 'priya@example.com', phone: '+91 91234 56780', linkedin: 'linkedin.com/in/priyanair', summary: 'Commerce graduate with CFA Level 1 cleared and an internship in retail credit.' });
  fresh.education = [{ id: 'd1', degree: 'B.Com (Finance)', school: 'St. Xavier\'s College', location: 'Mumbai', start: '2021', end: '2024', score: '8.9 CGPA' }];
  fresh.skills = [{ id: 's1', name: 'Tools', items: 'Excel, Tally, Power BI, SQL' }];
  const resumes = await Resume.insertMany([
    { userId: aarav._id, title: 'Full Stack Developer', templateId: tpls['modern-two-column']._id, content: SAMPLE, customization: emptyCustom() },
    { userId: aarav._id, title: 'Aarav - Classic ATS', templateId: tpls['classic-ats']._id, content: SAMPLE, customization: emptyCustom() },
    { userId: priya._id, title: 'Credit Analyst', templateId: tpls['fresher-starter']._id, content: fresh, customization: emptyCustom() },
  ]);
  await Template.updateMany({}, { usageCount: 0 });
  await Promise.all(['modern-two-column', 'classic-ats', 'fresher-starter'].map((s, i) => Template.updateOne({ slug: s }, { usageCount: [14, 9, 6][i] })));

  await JobApp.insertMany([
    { userId: aarav._id, company: 'Razorpay', role: 'SDE II', status: 'applied', order: 0, appliedAt: ago(3) },
    { userId: aarav._id, company: 'Swiggy', role: 'Full Stack Engineer', status: 'interviewing', order: 0, appliedAt: ago(9), notes: 'Round 2 on Friday' },
    { userId: aarav._id, company: 'Freshworks', role: 'Software Engineer', status: 'offered', order: 0, appliedAt: ago(20) },
    { userId: aarav._id, company: 'Paytm', role: 'Backend Developer', status: 'rejected', order: 0, appliedAt: ago(30) },
  ]);
  await CoverLetter.create({ userId: aarav._id, resumeId: resumes[1]._id, title: 'Razorpay application', recipient: 'Hiring Manager', company: 'Razorpay', jobTitle: 'SDE II', body: 'I am excited to apply for the SDE II role at Razorpay. Over the last three years I have built payment-grade APIs and dashboards on the MERN stack.\n\nAt Infosys I cut report generation time by 40% and mentored three interns. I would love to bring the same ownership to your payments team.' });

  // fake but believable 30-day history so the admin charts have something to draw
  await Daily.insertMany(Array.from({ length: 30 }, (_, i) => {
    const downloads = Math.round(10 + i * 0.9 + R(0, 12)), split = { pdf: 0.5, docx: 0.2, png: 0.1, jpg: 0.08, txt: 0.05, html: 0.04, json: 0.03 };
    return {
      date: ago(29 - i).toISOString().slice(0, 10), signups: Math.round(2 + i * 0.15 + R(0, 4)), active: Math.round(12 + i * 0.7 + R(0, 10)), resumes: Math.round(5 + i * 0.2 + R(0, 10)),
      downloads, failures: Math.random() < 0.35 ? Math.ceil(R(0, 2)) : 0, exportMs: downloads * Math.round(R(900, 2000)),
      fmt: Object.fromEntries(Object.entries(split).map(([f, p]) => [f, Math.round(downloads * p)])),
    };
  }));
  const su = staff[0], ce = staff[1];
  await AuditLog.insertMany([
    { actorId: su._id, actorRole: 'super_admin', action: 'flag.toggle', targetType: 'flag', targetId: 'ai', before: { enabled: true }, after: { enabled: false }, ip: '127.0.0.1', createdAt: ago(6) },
    { actorId: su._id, actorRole: 'super_admin', action: 'flag.toggle', targetType: 'flag', targetId: 'ai', before: { enabled: false }, after: { enabled: true }, ip: '127.0.0.1', createdAt: ago(6) },
    { actorId: ce._id, actorRole: 'content_admin', action: 'template.edit', targetType: 'template', targetId: String(tpls['classic-ats']._id), after: { version: 2 }, ip: '127.0.0.1', createdAt: ago(4) },
    { actorId: staff[2]._id, actorRole: 'support', action: 'user.suspended', targetType: 'user', targetId: String(demo[5]._id), reason: 'Repeated spam resumes', after: { status: 'suspended' }, ip: '127.0.0.1', createdAt: ago(2) },
  ]);

  fs.writeFileSync(path.resolve(ROOT, '..', 'DEMO-CREDENTIALS.md'), `# Demo accounts (local only, gitignored)\n\n| Role | Email | Password |\n|---|---|---|\n| Super Admin | superadmin@careerforge.test | ${PW.super} |\n| Content Admin | content@careerforge.test | ${PW.content} |\n| Support | support@careerforge.test | ${PW.support} |\n| User (IT, has resumes) | aarav@example.com | ${PW.demo} |\n| User (fresher) | priya@example.com | ${PW.demo} |\n\nAll seeded users share the user password. Staff sign in on the normal login page and are redirected to /admin.\n`);
  console.log('Seeded: 3 staff, 24 users, 5 templates, phrases, 30 days of analytics. Credentials: DEMO-CREDENTIALS.md');
}

export async function seedIfEmpty() {
  // exists() is a real query; estimatedDocumentCount() can read 0 after an unclean shutdown and would re-seed over live data
  if (!(await User.exists({}))) await seed();
  // every built-in or admin-built template shares one header markup; keep stored copies current when it changes (uploaded Word templates bring their own)
  await Template.updateMany({ kind: { $ne: 'docx' }, html: { $ne: BASE_HTML } }, { $set: { html: BASE_HTML } });
}

if (import.meta.filename === process.argv[1]) {
  await connectDb();
  await seed({ reset: process.argv.includes('--reset') });
  await stopDb();
}
