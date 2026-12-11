import { Flag, Setting } from './models.js';

export const SECTORS = ['IT & Software', 'Banking & Finance', 'Healthcare & Pharma', 'Education & EdTech', 'Manufacturing & Engineering', 'Sales & Marketing', 'Government & PSU', 'Design & Creative'];

export const DEFAULT_SETTINGS = {
  freeResumeLimit: 5,
  maintenance: false,
  banner: '',
  // editable from Admin > Settings; every answer is stored on user.onboarding[key]
  onboarding: [
    { key: 'sector', label: 'Which sector do you work in?', options: SECTORS },
    { key: 'role', label: 'What role are you applying for?', options: [] },
    { key: 'level', label: 'How much experience do you have?', options: ['Fresher (0-1 yr)', '1-3 years', '3-7 years', '7+ years'] },
  ],
};

export const FLAGS = [
  ['ai', 'AI tools (ATS score, job tailoring, rewrite, cover letter) - also needs GEMINI_API_KEY'],
  ['signups', 'Allow new signups'],
  ['export_pdf', 'PDF export engine'],
  ['export_docx', 'DOCX export engine'],
  ['export_image', 'JPG / PNG export engine'],
  ['tracker', 'Job application tracker'],
  ['cover_letters', 'Cover letter builder'],
];

export const settings = async () => ({ ...DEFAULT_SETTINGS, ...Object.fromEntries((await Setting.find()).map((s) => [s.key, s.value])) });
export const flags = async () => Object.fromEntries((await Flag.find()).map((f) => [f.key, f.enabled]));
export const flagOn = async (key) => (await flags())[key] !== false;
export const aiReady = async () => !!process.env.GEMINI_API_KEY && (await flagOn('ai'));
