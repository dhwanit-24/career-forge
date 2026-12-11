import { Router } from 'express';
import { z } from 'zod';
import { toText } from '@cf/shared';
import { Resume, Template } from '../models.js';
import { aiReady } from '../config.js';
import { v, err } from '../mw.js';

// Optional: only works when GEMINI_API_KEY is set in server/.env and the "ai" flag is on.
const r = Router();
r.use(async (req, res, next) => (await aiReady() ? next() : next(err(503, 'AI tools are not available. An admin needs to enable them and add a Gemini key.'))));

// Google retires and overloads models from time to time (gemini-2.5-flash is already gone for new keys), so the configured
// model is tried first and the "latest" aliases, which Google keeps pointing at a live model, are the fallback.
const models = () => [...new Set([process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter(Boolean))];

async function gemini(prompt) {
  let status, why;
  for (const model of models()) {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }),
    });
    if (resp.ok) {
      const text = (await resp.json()).candidates?.[0]?.content?.parts?.[0]?.text;
      try { return JSON.parse(text); } catch { throw err(502, 'The AI returned an unreadable answer. Try again.'); }
    }
    status = resp.status;
    why = (await resp.json().catch(() => ({}))).error?.message;
    if (![404, 429, 500, 503].includes(status)) break; // a bad key or a bad request will not improve on another model
  }
  throw err(502, status === 429 || status === 503 ? 'The AI is busy right now. Please try again in a minute.' : `Gemini error ${status}: ${String(why || 'check the key in server/.env').slice(0, 160)}`);
}

const resumeText = async (req, id) => {
  const resume = await Resume.findOne({ _id: id, userId: req.user._id, deletedAt: null });
  if (!resume) throw err(404, 'Resume not found');
  return toText(resume.content, resume.customization, (await Template.findById(resume.templateId)) || { layout: {} });
};
const jd = z.string().trim().min(40, 'Paste the full job description').max(8000);

r.post('/ats-score', v(z.object({ resumeId: z.string(), jobDescription: jd.optional() })), async (req, res) => {
  const text = await resumeText(req, req.body.resumeId);
  res.ok(await gemini(`You are an ATS (applicant tracking system) expert for the Indian job market. Score this resume from 0-100 for ATS readability and content strength${req.body.jobDescription ? ' against the job description' : ''}.
Return JSON: {"score":number,"summary":string,"issues":[string],"fixes":[string],"keywords":{"present":[string],"missing":[string]}}. Keep every list under 8 short items.
RESUME:\n${text}\n${req.body.jobDescription ? `JOB DESCRIPTION:\n${req.body.jobDescription}` : ''}`));
});

r.post('/tailor', v(z.object({ resumeId: z.string(), jobDescription: jd })), async (req, res) => {
  const text = await resumeText(req, req.body.resumeId);
  res.ok(await gemini(`Compare this resume with the job description. Return JSON: {"missingKeywords":[string],"suggestions":[{"section":string,"original":string,"suggested":string}]}.
Suggestions must rewrite existing resume lines to include relevant keywords truthfully, never invent experience. Max 6 suggestions.
RESUME:\n${text}\nJOB DESCRIPTION:\n${req.body.jobDescription}`));
});

r.post('/rewrite', v(z.object({ text: z.string().trim().min(5).max(600) })), async (req, res) =>
  res.ok(await gemini(`Rewrite this resume bullet to be concise, start with a strong action verb and show impact. Do not invent numbers. Return JSON: {"text":string}.\nBULLET: ${req.body.text}`)));

r.post('/cover', v(z.object({ resumeId: z.string(), jobTitle: z.string().trim().min(2).max(100), company: z.string().trim().max(100).optional(), jobDescription: z.string().max(8000).optional() })), async (req, res) => {
  const text = await resumeText(req, req.body.resumeId);
  res.ok(await gemini(`Write a professional cover letter body (3 short paragraphs, no placeholders, no address block, no sign-off) for the role "${req.body.jobTitle}"${req.body.company ? ` at ${req.body.company}` : ''}. Use only facts from the resume. Return JSON: {"body":string}.
RESUME:\n${text}\n${req.body.jobDescription ? `JOB DESCRIPTION:\n${req.body.jobDescription}` : ''}`));
});

export default r;
