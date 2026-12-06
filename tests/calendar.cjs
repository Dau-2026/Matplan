const assert=require('node:assert/strict');const C=require('../calendar.js');
const h=C.holidays(2026),find=t=>h.find(x=>x.title===t);
assert.equal(find('Midsommardagen').date,'2026-06-20');assert.equal(find('Alla helgons dag').date,'2026-10-31');assert.equal(find('Påskdagen').date,'2026-04-05');assert.equal(find('Kristi himmelsfärdsdag').date,'2026-05-14');
assert.deepEqual(h.filter(x=>x.title.endsWith(' advent')).map(x=>x.date),['2026-11-29','2026-12-06','2026-12-13','2026-12-20']);assert.equal(find('Julafton').red,false);assert.equal(find('Juldagen').red,true);
assert.deepEqual(C.week('2027-01-01'),{year:2026,week:53});assert.equal(C.week('2027-01-04').week,1);
assert.equal(C.easter(2027),'2027-03-28');assert.equal(C.easter(2028),'2028-04-16');
const event={start_date:'2026-12-01',end_date:'2026-12-02',repeat:'weekly',excluded_dates:['2026-12-08']};assert.deepEqual(C.occurrences([event],'2026-12-01','2026-12-31').map(x=>x.occurrence_date),['2026-12-01','2026-12-15','2026-12-22','2026-12-29']);assert.equal(C.occurrences([event],'2026-12-02','2026-12-02').length,1);
assert.equal(C.occurs({start_date:'2026-01-31',repeat:'monthly'},'2026-02-28'),false);assert.equal(C.occurs({start_date:'2026-01-01',repeat:'daily',repeat_until:'2026-01-03'},'2026-01-04'),false);
console.log('PASS: Swedish holidays, four Advent Sundays, Easter, ISO weeks, multi-day recurrence and exceptions');

const english={start_date:'2026-12-07',end_date:'2026-12-07',repeat:'weekly',repeat_weekdays:[2,4,5],repeat_until:'2026-12-19',excluded_dates:[]};
assert.deepEqual(C.occurrences([english],'2026-12-07','2026-12-31').map(x=>x.occurrence_date),['2026-12-08','2026-12-10','2026-12-11','2026-12-15','2026-12-17','2026-12-18']);
assert.equal(C.occurrences([{...english,excluded_dates:['2026-12-10']}],'2026-12-07','2026-12-11').length,2);
console.log('PASS: Tuesday/Thursday/Friday recurrence and inclusive series end');
const fortnight={start_date:'2026-12-29',end_date:'2026-12-29',repeat:'biweekly',repeat_weekdays:[2,4],repeat_until:'2027-01-15',excluded_dates:['2027-01-12']};
assert.deepEqual(C.occurrences([fortnight],'2026-12-28','2027-01-31').map(x=>x.occurrence_date),['2026-12-29','2026-12-31','2027-01-14']);
assert.deepEqual(C.occurrences([{start_date:'2026-03-22',end_date:'2026-03-22',repeat:'biweekly'}],'2026-03-22','2026-04-20').map(x=>x.occurrence_date),['2026-03-22','2026-04-05','2026-04-19']);
const crossing={start_date:'2026-12-31',end_date:'2027-01-01',repeat:'biweekly',repeat_weekdays:[4]};assert.equal(C.occurrences([crossing],'2027-01-15','2027-01-15')[0].occurrence_date,'2027-01-14');
console.log('PASS: alternate calendar weeks, multiple weekdays, year/DST boundaries, exceptions and multi-day spillover');
