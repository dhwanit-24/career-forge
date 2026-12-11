// Writes samples/faculty-demo-template.docx: a Word file with {{placeholders}} that an admin can upload as a new template.
import fs from 'node:fs';
import path from 'node:path';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, BorderStyle } from 'docx';

const font = 'Calibri';
const t = (text, o = {}) => new TextRun({ text, font, size: 22, ...o });
const p = (text, o = {}) => new Paragraph({ children: [t(text, o.run)], spacing: { after: 60 }, ...o.para });
const h = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '7C3AED', space: 1 } }, children: [t(text, { bold: true, color: '7C3AED', size: 24 })] });
const bullet = (text) => new Paragraph({ children: [t(text)], bullet: { level: 0 }, spacing: { after: 20 } });
const loop = (name, ...inner) => [p(`{{#${name}}}`), ...inner, p(`{{/${name}}}`)];

const doc = new Document({
  sections: [{
    children: [
      p('{{name}}', { run: { bold: true, size: 52, color: '4C1D95' } }),
      p('{{title}}', { run: { size: 26, color: '7C3AED' } }),
      p('{{email}}  |  {{phone}}', { run: { color: '555555' } }),
      ...loop('links', p('{{label}}: {{url}}', { run: { color: '555555' } })),
      h('PROFILE'), p('{{summary}}'),
      h('EXPERIENCE'), ...loop('experience', p('{{role}} - {{company}}  ({{date}})', { run: { bold: true } }), ...loop('bullets', bullet('{{text}}'))),
      h('EDUCATION'), ...loop('education', p('{{degree}} - {{school}}  ({{date}})  {{score}}', { run: { bold: true } })),
      h('SKILLS'), ...loop('skills', p('{{name}}: {{items}}')),
      h('PROJECTS'), ...loop('projects', p('{{name}} - {{tech}}', { run: { bold: true } }), ...loop('bullets', bullet('{{text}}'))),
      h('CERTIFICATIONS'), ...loop('certifications', p('{{name}} - {{issuer}} {{year}}')),
    ],
  }],
});

const out = path.resolve(import.meta.dirname, '../../samples/faculty-demo-template.docx');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, await Packer.toBuffer(doc));
console.log('wrote', out);
