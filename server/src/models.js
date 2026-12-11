import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const M = Schema.Types.Mixed, ID = Schema.Types.ObjectId;
const def = (name, fields, opts = {}) => model(name, new Schema(fields, { timestamps: true, ...opts }));

export const User = def('User', {
  name: String,
  email: { type: String, unique: true, lowercase: true, trim: true },
  passwordHash: String,
  role: { type: String, default: 'user', enum: ['user', 'support', 'content_admin', 'super_admin'] },
  plan: { type: String, default: 'free' },
  status: { type: String, default: 'active', enum: ['active', 'suspended', 'banned', 'deleted'] },
  statusReason: String,
  emailVerified: { type: Boolean, default: false },
  verifyHash: String,
  resetHash: String,
  resetExp: Date,
  sessions: [String],
  onboarding: { type: M, default: {} },
  theme: { type: String, default: 'light' },
  colors: [String], // the user's saved accent colours
  lastLoginAt: Date,
  isTest: Boolean,
  consentAt: Date,
  deletedAt: Date,
});

export const Template = def('Template', {
  name: String,
  slug: { type: String, unique: true },
  category: String,
  tags: [String],
  kind: { type: String, default: 'builtin' }, // builtin | docx
  status: { type: String, default: 'published', enum: ['draft', 'published', 'archived'] },
  layout: M, page: M, theme: M,
  html: String, css: String,
  docxFile: String,
  version: { type: Number, default: 1 },
  history: [M],
  usageCount: { type: Number, default: 0 },
  createdBy: ID,
});

export const Resume = def('Resume', {
  userId: { type: ID, index: true },
  title: String,
  templateId: ID,
  content: M, customization: M,
  versions: [M],
  deletedAt: Date,
});

export const CoverLetter = def('CoverLetter', { userId: { type: ID, index: true }, resumeId: ID, title: String, recipient: String, company: String, jobTitle: String, body: String });
export const JobApp = def('JobApp', {
  userId: { type: ID, index: true },
  resumeId: ID, company: String, role: String, link: String, notes: String, appliedAt: Date, order: { type: Number, default: 0 },
  status: { type: String, default: 'applied', enum: ['applied', 'interviewing', 'offered', 'rejected'] },
});
export const Phrase = def('Phrase', { sector: { type: String, index: true }, type: { type: String, enum: ['verb', 'bullet'] }, text: String, active: { type: Boolean, default: true } });
export const ExportJob = def('ExportJob', {
  userId: { type: ID, index: true },
  resumeId: ID, coverId: ID, format: String, options: M, name: String,
  status: { type: String, default: 'queued', enum: ['queued', 'working', 'done', 'failed'] },
  file: String, size: Number, pages: Number, durationMs: Number, error: String, expiresAt: Date,
});
export const Flag = def('Flag', { key: { type: String, unique: true }, enabled: { type: Boolean, default: true }, description: String, updatedBy: ID });
export const Setting = def('Setting', { key: { type: String, unique: true }, value: M });
export const Daily = def('Daily', {
  date: { type: String, unique: true },
  signups: { type: Number, default: 0 }, active: { type: Number, default: 0 }, resumes: { type: Number, default: 0 },
  downloads: { type: Number, default: 0 }, failures: { type: Number, default: 0 }, exportMs: { type: Number, default: 0 },
  fmt: { type: M, default: {} },
});

// append-only: no API edits or deletes entries, and the model refuses to
const audit = new Schema(
  { actorId: ID, actorRole: String, action: { type: String, index: true }, targetType: String, targetId: String, reason: String, before: M, after: M, ip: String, userAgent: String },
  { timestamps: { createdAt: true, updatedAt: false } },
);
for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  audit.pre(op, () => { throw new Error('Audit log is append-only'); });
}
export const AuditLog = model('AuditLog', audit);
