import { Link } from 'react-router-dom';
import { Logo } from '../ui';

const TEXT = {
  terms: ['Terms of Use', ['Career Forge is a college project that helps you create resumes. It is provided as is, without any guarantee of results.', 'You own the content you write. Do not upload anything unlawful or anything that belongs to someone else.', 'Accounts that abuse the service can be suspended by an administrator. This page is a placeholder for the final terms.']],
  privacy: ['Privacy Policy', ['We store only what you give us: your account details, your resumes, cover letters and job applications.', 'Your data is never sold. You can download all of it from Settings, and you can delete your account at any time.', 'Deleted accounts are locked immediately and their data is removed after the retention window. This page is a placeholder for the final policy.']],
};

export default function Legal({ kind }) {
  const [title, paras] = TEXT[kind];
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <Link to="/"><Logo /></Link>
      <h1 className="mt-10 text-4xl font-semibold tracking-tight">{title}</h1>
      {paras.map((p) => <p key={p} className="mt-5 leading-relaxed text-muted-foreground">{p}</p>)}
      <Link to="/" className="mt-10 inline-block text-sm underline underline-offset-4">Back home</Link>
    </div>
  );
}
