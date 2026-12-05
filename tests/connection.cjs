// Integration checks against the real database. Uses two independent DOM/storage
// sessions and removes all test rows in finally. Requires jsdom and the same SDK
// served to the app. No household code is stored in this repository.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const sdk = fs.readFileSync(process.env.MATPLAN_SDK_FILE, 'utf8');
const code = fs.readFileSync(process.env.MATPLAN_CODE_FILE, 'utf8').trim();
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const url = html.match(/const SUPABASE_URL = "(.*?)"/)[1];
const key = html.match(/const SUPABASE_KEY = "(.*?)"/)[1];
const prefix = 'Anslutningstest ' + Date.now();
async function api(table, {method = 'GET', body, family = code, query = ''} = {}) {
  const response = await fetch(url + '/rest/v1/' + table + query, {
    method, headers: {apikey: key, 'x-family-code': family, 'Content-Type':'application/json', Prefer:'return=representation'},
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000)
  });
  const text = await response.text();
  return {status: response.status, data: text ? JSON.parse(text) : null};
}
function session(user, savedCode) {
  const dom = new JSDOM(html, {runScripts:'outside-only', url:'https://matplan.test/'});
  const w = dom.window;
  for (const name of ['fetch','Headers','Request','Response','AbortController','TextEncoder','TextDecoder','WebSocket']) w[name] = globalThis[name];
  w.alerts = []; w.alert = value => w.alerts.push(value);
  w.localStorage.setItem('matplan_user', user);
  w.localStorage.setItem('matplan_food_mode', 'real');
  if (savedCode) w.localStorage.setItem('matplan_family_code', savedCode);
  w.eval(sdk); w.eval(script+'\n'+fs.readFileSync(path.join(__dirname,'../calendar.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../app.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../ux.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../demo-store.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../experience.js'),'utf8'));
  return w;
}
(async () => {
  const a = session('Irina'), b = session('Patrik');
  const snapshots = await api('recipes', {method:'POST',body:{title:prefix,portions:2,planned_portions:2,irina_note:null,patrik_note:null}});
  const original = snapshots.data[0];
  try {
    for (const table of ['recipes','shopping_list','pantry','receipts']) {
      for (const family of ['', 'wrong-code', '1234']) {
        const r = await api(table, {family});
        assert.equal(r.status, 200); assert.deepEqual(r.data, []);
      }
    }
    assert.ok([401,403].includes((await api('shopping_list', {method:'POST',family:'',body:{name:prefix}})).status));
    assert.ok([401,403].includes((await api('app_settings', {query:'?select=pin_code'})).status));
    assert.equal(await a.openKitchen('wrong-code'), false);
    assert.notEqual(a.document.getElementById('pin-screen').style.display, 'none');
    assert.equal(await a.openKitchen(code), true);
    assert.equal(await b.openKitchen(code), true);
    assert.ok(a.document.querySelectorAll('.recipe-title').length >= 1);
    console.log('PASS: locked tables, denied writes, hidden PIN, wrong/right code, two sessions');

    a.document.getElementById('new-shop-name').value = prefix + ' <img src=x onerror=alert(1)>';
    a.document.getElementById('new-shop-amount').value = 'en förpackning';
    await a.addShoppingItem(); await b.loadShopping();
    assert.ok(b.document.getElementById('shopping-container').textContent.includes(prefix));
    assert.equal(b.document.querySelector('#shopping-container img'),null);
    const bought = (await api('shopping_list',{query:'?name=like.'+encodeURIComponent(prefix+'*')})).data[0];
    await b.toggleBought(bought.id,true); await a.loadShopping();
    assert.ok(a.document.querySelector('.bought-row').textContent.includes(prefix));
    await a.toggleBought(bought.id,false);
    await api('shopping_list',{method:'POST',body:{name:bought.name,amount:bought.amount}});
    await a.loadShopping();
    assert.equal([...a.document.querySelectorAll('.shopping-text')].filter(e=>e.textContent.includes(prefix)).length,1);
    await a.toggleBoughtGroup(bought.id,true);
    assert.equal([...a.document.querySelectorAll('.mini-tile-title')].filter(e=>e.textContent.includes(prefix)).length,1);
    await a.toggleBoughtGroup(bought.id,false);
    console.log('PASS: duplicate names grouped in shopping and pantry, group purchase/undo');
    console.log('PASS: shared shopping writes, purchase/undo, safe text rendering');

    a.document.getElementById('new-pantry-name').value = prefix;
    a.document.getElementById('new-pantry-amount').value = 'lite';
    a.document.getElementById('new-pantry-loc').value = 'Skafferi';
    await a.addPantryItem(); await b.loadPantry();
    assert.ok(b.document.getElementById('pantry-container').textContent.includes(prefix));

    await a.saveNote(original.id, 'irina_note', prefix);
    await b.saveNote(original.id, 'patrik_note', prefix);
    const updated = (await api('recipes',{query:'?id=eq.'+original.id})).data[0];
    assert.equal(updated.irina_note,prefix); assert.equal(updated.patrik_note,prefix);
    const receipt = await api('receipts',{method:'POST',body:{store:prefix,total_amount:1.25,receipt_date:'2026-12-05'}});
    assert.equal(receipt.status,201); await b.loadReceipts();
    assert.ok(b.document.getElementById('receipts-container').textContent.includes(prefix));
    console.log('PASS: pantry, independent review fields, receipt save/re-read');

    const restored = session('Irina', code);
    await restored.loadAllData();
    // init() is already running; await its visible completion.
    for (let i=0;i<100 && restored.document.getElementById('pin-screen').style.display !== 'none';i++) await new Promise(resolve=>setTimeout(resolve,50));
    assert.equal(restored.document.getElementById('pin-screen').style.display,'none');
    assert.ok(restored.document.getElementById('shopping-container').textContent.includes(prefix));
    restored.lockKitchen();
    assert.equal(restored.localStorage.getItem('matplan_family_code'),null);
    assert.equal(restored.document.getElementById('shopping-container').textContent,'');
    restored.close();
    // A failed request must reject and leave the user's form values available.
    a.document.getElementById('new-shop-name').value = prefix+' misslyckad';
    a.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(a.addShoppingItem());
    assert.equal(a.document.getElementById('new-shop-name').value,prefix+' misslyckad');
    assert.equal(a.document.getElementById('sync-status').textContent,'Kunde inte synka');
    console.log('PASS: remembered access, reopen, logout, network failure preserves form');
  } finally {
    await api('recipes',{method:'DELETE',query:'?id=eq.'+original.id});
    for (const table of ['shopping_list','pantry']) {
      const r=await api(table,{method:'DELETE',query:'?name=like.'+encodeURIComponent(prefix+'*')});
      assert.equal(r.status,200);
    }
    await api('receipts',{method:'DELETE',query:'?store=eq.'+encodeURIComponent(prefix)});
    a.close(); b.close();
    console.log('Test data removed; test recipe removed.');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
