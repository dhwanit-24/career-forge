// Resume content model: one SCHEMA drives the editor form, the renderer and every export.
// f: [key, label, date kind]. Kinds: month, month+ (or Present), year, year+ (or Present). r: fields that must be filled once an entry has anything in it.
export const SCHEMA = {
  experience: { label: 'Experience', t: 'role', s: ['company', 'location'], d: ['start', 'end'], bullets: true, r: ['role', 'company', 'start', 'end'],
    f: [['role', 'Job title'], ['company', 'Company'], ['location', 'Location'], ['start', 'Start', 'month'], ['end', 'End', 'month+']] },
  education: { label: 'Education', t: 'degree', s: ['school', 'location'], d: ['start', 'end'], x: 'score', r: ['degree', 'school', 'start', 'end'],
    f: [['degree', 'Degree'], ['school', 'College / University'], ['location', 'Location'], ['start', 'Start', 'year'], ['end', 'End', 'year+'], ['score', 'CGPA / %']] },
  skills: { label: 'Skills', t: 'name', chips: 'items', r: ['name', 'items'], f: [['name', 'Group (e.g. Languages)'], ['items', 'Skills, comma separated']] },
  projects: { label: 'Projects', t: 'name', s: ['tech', 'link'], bullets: true, r: ['name', 'tech'],
    f: [['name', 'Project'], ['tech', 'Tech stack'], ['link', 'Link']] },
  certifications: { label: 'Certifications', t: 'name', s: ['issuer'], d: ['year'], r: ['name', 'issuer', 'year'],
    f: [['name', 'Certification'], ['issuer', 'Issued by'], ['year', 'Year', 'year']] },
  languages: { label: 'Languages', t: 'name', s: ['level'], r: ['name', 'level'], f: [['name', 'Language'], ['level', 'Proficiency']] },
  awards: { label: 'Awards', t: 'name', s: ['issuer'], d: ['year'], r: ['name', 'issuer', 'year'],
    f: [['name', 'Award'], ['issuer', 'Awarded by'], ['year', 'Year', 'year']] },
};
export const SECTIONS = { summary: 'Summary', ...Object.fromEntries(Object.entries(SCHEMA).map(([k, v]) => [k, v.label])) };
export const ORDER = Object.keys(SECTIONS);
export const FONTS = ['Inter', 'DM Sans', 'Poppins', 'Source Sans 3', 'Lora', 'Merriweather', 'Playfair Display', 'Roboto Slab'];
export const PAGES = { A4: [794, 1123], Letter: [816, 1056] };
export const emptyContent = () => ({
  basics: { name: '', title: '', email: '', phone: '', linkedin: '', github: '', portfolio: '', links: [], photo: '', summary: '' },
  ...Object.fromEntries(Object.keys(SCHEMA).map((k) => [k, []])),
});
export const emptyCustom = () => ({ accent: '', fontHeading: '', fontBody: '', size: 0, spacing: 'normal', order: null, hidden: [], page: 'A4', bw: false });
export const newItem = (key) => ({ id: Math.random().toString(36).slice(2, 9), ...(SCHEMA[key].bullets ? { bullets: [{ text: '' }] } : {}) });
