// Sample resume used by the gallery, landing hero and admin template builder.
export const SAMPLE = {
  basics: {
    name: 'Aarav Sharma', title: 'Full Stack Developer', email: 'aarav.sharma@example.com', phone: '+91 98765 43210',
    linkedin: 'linkedin.com/in/aaravsharma', github: 'github.com/aaravsharma', portfolio: 'aarav.dev', links: [], photo: '',
    summary: 'Full stack developer with 3 years of experience building fast, reliable web apps on the MERN stack. Led a team of 4 to ship a payments dashboard used by 20,000+ merchants.',
  },
  experience: [
    { id: 'e1', role: 'Software Engineer', company: 'Infosys', location: 'Bengaluru', start: 'Jul 2023', end: 'Present',
      bullets: [{ text: 'Built React dashboards that cut report generation time by 40%.' }, { text: 'Designed REST APIs in Node.js serving 1.2M requests a day.' }, { text: 'Mentored 3 interns and ran weekly code reviews.' }] },
    { id: 'e2', role: 'Web Developer Intern', company: 'Zoho', location: 'Chennai', start: 'Jan 2023', end: 'Jun 2023',
      bullets: [{ text: 'Shipped 12 UI components to the shared design system.' }, { text: 'Fixed 30+ bugs and improved Lighthouse score from 62 to 91.' }] },
  ],
  education: [{ id: 'd1', degree: 'B.Tech, Computer Science', school: 'VIT Vellore', location: 'Vellore', start: '2019', end: '2023', score: '8.6 CGPA' }],
  skills: [{ id: 's1', name: 'Languages', items: 'JavaScript, TypeScript, Python, SQL' }, { id: 's2', name: 'Frameworks', items: 'React, Node.js, Express, MongoDB' }],
  projects: [{ id: 'p1', name: 'Career Forge', tech: 'MERN', link: '', bullets: [{ text: 'Resume builder with live preview and 7 export formats.' }] }],
  certifications: [{ id: 'c1', name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon', year: '2024' }],
  languages: [{ id: 'l1', name: 'English', level: 'Fluent' }, { id: 'l2', name: 'Hindi', level: 'Native' }],
  awards: [{ id: 'a1', name: 'Smart India Hackathon Finalist', issuer: 'Govt. of India', year: '2022' }],
};
