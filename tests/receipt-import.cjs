const assert=require('node:assert/strict'),I=require('../receipt-import.js');
const text=`Maxi ICA Stormarknad Exempel
Datum 2026-12-07
Kvitto nr 1234
Beskrivning Artikelnummer Pris Mängd Summa(SEK)
*Mjölkdryck 1,3% 2063068 16,00 2,00 st 35,30
Mjölkdryck 2 för 32 kr -3,30
Pant 2,00 1 2,00
Betalat 34,00
Kort 24,00
Lojalitetspoäng 10,00`;
const d=I.parse(text);assert.equal(d.total_amount,34);assert.equal(d.line_items.length,3);assert.equal(d.line_items[0].name,'Mjölkdryck 1,3%');assert.equal(d.line_items[1].category,'Rabatt');assert.equal(d.line_items[1].total_amount,-3.3);assert.equal(d.receipt_date,'2026-12-07');assert.ok(d.note.includes('Kvitto 1234'));assert.ok(d.note.includes('Lojalitetspoäng: 10,00 kr'));assert.ok(d.note.includes('Kort: 24,00 kr'));assert.equal(d.warnings.length,0);d.line_items.forEach(l=>l.category||= 'Övrigt');assert.equal(I.validate(d),d);assert.throws(()=>I.validate({...d,total_amount:24}),/stämma/);assert.throws(()=>I.validate({...d,total_amount:34.001}));assert.throws(()=>I.validate({...d,receipt_date:'2026-02-30'}));assert.throws(()=>I.validate({...d,line_items:[]}));assert.throws(()=>I.parse('a'.repeat(100001)));const unknown=I.parse(text.replace('Pant 2,00 1 2,00','Okänd rad 2,00'));assert.equal(unknown.warnings.length,1);assert.throws(()=>I.validate({...unknown,line_items:unknown.line_items.map(l=>({...l,category:'Övrigt'}))}));assert.equal(I.norm(' ICA   Maxi '),'ica maxi');console.log('PASS: ICA lines, separate discounts/deposit, goods total rather than card payment, invalid dates and unreconciled/unknown lines');
