import { ORDER } from './schema.js';

// One markup for every built-in template; layout + CSS make them different. Admin-uploaded DOCX templates bring their own html.
export const BASE_HTML =
  '<header class="hd">{{#photo}}<img class="ph" src="{{photo}}" alt="">{{/photo}}<div><h1>{{name}}</h1><div class="role">{{title}}</div>' +
  '<div class="contact">{{{contactHtml}}}</div></div></header>' +
  '{{#two}}<div class="cols"><aside>{{{sidebar}}}</aside><main>{{{main}}}</main></div>{{/two}}{{^two}}<main>{{{main}}}</main>{{/two}}';

const one = (order = ORDER) => ({ type: 'one', order });
const two = (sidebar, order = ORDER) => ({ type: 'two', sidebar, order });
const page = { size: 'A4', margin: 40 };

export const BUILTIN_TEMPLATES = [
  {
    name: 'Classic ATS', slug: 'classic-ats', category: 'ats-safe', tags: ['ATS-safe', 'Professional'],
    layout: one(), page, theme: { accent: '#1f2937', fontHeading: 'Lora', fontBody: 'Source Sans 3', baseSize: 10.5 },
    css: '.paper .hd{display:block;border-bottom:2px solid var(--accent);padding-bottom:10px}.paper h2{border-bottom:1px solid #d4d4d8;padding-bottom:3px}.paper .chips span{border:0;padding:0 6px 0 0}.paper .chips span:not(:last-child)::after{content:","}',
  },
  {
    name: 'Modern Two-Column', slug: 'modern-two-column', category: 'modern', tags: ['Modern', 'Professional'],
    layout: two(['skills', 'languages', 'certifications'], ['summary', 'experience', 'education', 'projects', 'awards', 'skills', 'languages', 'certifications']),
    page: { ...page, margin: 36 }, theme: { accent: '#2563eb', fontHeading: 'Poppins', fontBody: 'Inter', baseSize: 10 },
    css: '.paper .hd{border-left:6px solid var(--accent);padding-left:16px}.paper .cols{grid-template-columns:1fr 2.3fr}.paper aside{background:#f4f4f5;border-radius:14px;padding:16px;align-self:start}.paper aside .chips span{background:#fff}',
  },
  {
    name: 'Creative Bold', slug: 'creative-bold', category: 'creative', tags: ['Creative', 'Modern'],
    layout: two(['skills', 'languages', 'certifications', 'awards'], ['summary', 'experience', 'projects', 'education', 'skills', 'languages', 'certifications', 'awards']),
    page: { ...page, margin: 32 }, theme: { accent: '#0f766e', fontHeading: 'Poppins', fontBody: 'DM Sans', baseSize: 10 },
    css: '.paper .hd{background:var(--accent);color:#fff;padding:22px 24px;border-radius:18px}.paper .hd .role,.paper .hd .contact{color:#ffffffdd}.paper .cols{grid-template-columns:2.3fr 1fr}.paper aside{order:2;border-left:3px solid var(--accent);padding-left:16px}.paper h2{font-size:1.05em}.paper .chips span{background:var(--accent);color:#fff;border:0}',
  },
  {
    name: 'Fresher Starter', slug: 'fresher-starter', category: 'fresher', tags: ['Fresher', 'ATS-safe'],
    layout: one(['summary', 'education', 'projects', 'skills', 'experience', 'certifications', 'awards', 'languages']),
    page, theme: { accent: '#0369a1', fontHeading: 'DM Sans', fontBody: 'DM Sans', baseSize: 10.5 },
    css: '.paper .hd{text-align:center;display:block}.paper .contact{justify-content:center}.paper h2{background:color-mix(in srgb,var(--accent) 12%,#fff);padding:3px 10px;border-radius:8px}.paper .chips span{background:#f4f4f5}',
  },
  {
    name: 'Executive Serif', slug: 'executive-serif', category: 'executive', tags: ['Executive', 'Professional'],
    layout: one(['summary', 'experience', 'education', 'awards', 'certifications', 'skills', 'languages', 'projects']),
    page: { ...page, margin: 48 }, theme: { accent: '#111111', fontHeading: 'Playfair Display', fontBody: 'Merriweather', baseSize: 10 },
    css: '.paper .hd{display:block;text-align:center;border-bottom:1px solid #111;padding-bottom:14px}.paper .contact{justify-content:center}.paper h1{font-weight:700;letter-spacing:.02em}.paper h2{letter-spacing:.2em;text-align:center;font-size:.9em;margin-top:6px}.paper .chips span{border:0;padding:0 8px 0 0}',
  },
].map((t) => ({ ...t, html: BASE_HTML, kind: 'builtin', status: 'published' }));
