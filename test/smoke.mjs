import { spawn } from 'node:child_process';
const p = spawn('node', ['server.js'], { env: { ...process.env, PORT: '4188', GENRANK_API_KEY: '' } });
await new Promise(r => setTimeout(r, 600));
try {
  const home = await (await fetch('http://localhost:4188/')).text();
  if (!home.includes('출처: GenRank.com')) throw new Error('source missing');
  if (home.includes('noindex')) throw new Error('noindex present');
  const data = await (await fetch('http://localhost:4188/api/today')).json();
  if (data.questions.length !== 5) throw new Error('questions != 5');
  for (const q of data.questions) {
    if (q.candidates.length !== 4) throw new Error('candidates != 4');
    if (!q.candidates.some(c => c.name === q.answer.name)) throw new Error('answer not in candidates');
    if (!q.weekStart || !q.sourceUrl) throw new Error('week/source missing');
  }
  const cat = await (await fetch('http://localhost:4188/category/cafe-bakery')).text();
  if (!cat.includes('og:title')) throw new Error('og missing');
  console.log('smoke ok: home, 5 questions, category page, demo=', data.demo);
} finally { p.kill(); }
