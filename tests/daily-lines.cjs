const assert=require('node:assert/strict');const D=require('../daily-lines.js');
assert.equal(D.quotes.length,21);assert.equal(D.extras.length,42);
const texts=[...D.quotes,...D.extras].map(x=>x.text);assert.equal(new Set(texts).size,63);
const lastSeen=new Map();for(let n=0;n<800;n++){const date=new Date(Date.UTC(2026,11,7+n,12)).toISOString().slice(0,10),s=D.schedule(date);const entries=[s.featured,...s.extras.map(x=>x.entry)];assert.equal(new Set(entries.map(x=>x.text)).size,3);assert.ok(entries.filter(x=>x.chef).length<=1);assert.equal(new Set(s.extras.map(x=>x.place)).size,2);for(const q of entries){if(lastSeen.has(q.text))assert.equal(n-lastSeen.get(q.text),21);lastSeen.set(q.text,n);}assert.deepEqual(D.schedule(date),s);}
for(const q of D.quotes)assert.ok(q.url.startsWith('https://')&&q.author&&q.work);
console.log('PASS: 63 unique entries, three per Swedish day, 21-day repeat gap, separate placements, at most one chef prompt, stable across reloads and years');
