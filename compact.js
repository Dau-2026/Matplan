/* Compact browsing; recipes and household data remain in their original stores. */
const openRecipePanels=new Set();
function toggleRecipePanel(id){if(openRecipePanels.has(id))openRecipePanels.delete(id);else{openRecipePanels.add(id);if(recipeViewState[id])recipeViewState[id].openDetails=true;}renderRecipes();}
const renderBeforeCompact=renderRecipes;
function recipeAudience(r){const value=r?.cooking_methods?.[0]?.audience;return ['Irina','Patrik','Gemensamt'].includes(value)?value:'Gemensamt';}
renderRecipes=function(){
 renderBeforeCompact();
 for(const card of document.querySelectorAll('.recipe-card')){
  const id=card.dataset.recipeId,r=allRecipes.find(r=>r.id===id),body=card.querySelector('.card-body'),hero=card.querySelector('.hero-wrap'),title=body?.querySelector('.recipe-title');
  if(!body||!hero||!title)continue;
  const opened=openRecipePanels.has(id),summary=document.createElement('div'),panel=document.createElement('div');
  summary.className='recipe-summary';panel.className='recipe-expanded';panel.hidden=!opened;panel.id='recipe-panel-'+id;card.classList.toggle('is-open',opened);
  const audience=recipeAudience(r),badge=document.createElement('span');badge.className='recipe-audience audience-'+audience.toLowerCase();badge.textContent=audience;hero.append(badge);
  title.innerHTML=`<button type="button" class="recipe-open-button" onclick="toggleRecipePanel('${id}')" aria-expanded="${opened}" aria-controls="${panel.id}"><span>${h(title.textContent)}</span><span aria-hidden="true">${opened?'−':'＋'}</span></button>`;
  hero.addEventListener('click',e=>{if(!e.target.closest('button,a'))toggleRecipePanel(id)});
  summary.append(hero,title);card.prepend(summary);panel.append(body);card.append(panel);
  const nutrition=body.querySelector('.nutrition-summary,.macro-strip'),portions=body.querySelector('.portion-control');
  if(nutrition&&portions){const facts=document.createElement('div');facts.className='recipe-facts';body.prepend(facts);facts.append(nutrition,portions);}
  const favorites=body.querySelector('.favorite-buttons'),date=body.querySelector('.plan-date-button');
  if(favorites){const meta=document.createElement('div');meta.className='recipe-meta';favorites.before(meta);meta.append(favorites);if(date)meta.append(date);}
  for(const el of body.querySelectorAll('.recipe-source-note,.recipe-provenance'))el.remove();
  for(const a of body.querySelectorAll('a'))if(a.textContent==='Receptkälla'){a.className='recipe-source-link';a.textContent='Källa ↗';a.addEventListener('click',e=>{e.preventDefault();showRecipeSources(id)});}
 }
};
let weekPanelOpen=false;
const weekBeforeCompact=renderWeekPlan;
renderWeekPlan=function(){weekBeforeCompact();const box=document.getElementById('week-plan');if(!box)return;const details=document.createElement('details');details.className='compact-week-plan';details.open=weekPanelOpen;const summary=document.createElement('summary');summary.textContent='📅 Vecka '+C.week(menuWeek).week+' · planering';details.append(summary);const lunches=document.createElement('button');lunches.className='btn-ghost full-width';lunches.textContent='🍱 Föreslå luncher från kylen';lunches.onclick=previewLunches;box.append(lunches);while(box.firstChild)details.append(box.firstChild);box.append(details);details.addEventListener('toggle',()=>{weekPanelOpen=details.open});};
let manualReadyRequest=null,manualReadyMode=null;
window.addManualReadyFood=function(){manualReadyRequest=crypto.randomUUID();manualReadyMode=foodDemo;openDialog(dialogHeader('Lägg till matlåda')+`<form onsubmit="event.preventDefault();saveManualReadyFood()"><label>Namn<input id="manual-ready-title" maxlength="160" value="Egen matlåda" required></label><div class="box-input-grid"><label>Vem?<select id="manual-ready-owner">${['Irina','Patrik'].map(p=>`<option ${p===selectedUser?'selected':''}>${p}</option>`).join('')}</select></label><label>Antal<input id="manual-ready-quantity" type="number" min="1" max="100" value="1" step="1" required></label><label>Förvaring<select id="manual-ready-location"><option>Kyl</option><option>Frys</option></select></label></div><button class="btn full-width" type="submit">Spara matlåda</button></form>`);};
window.saveManualReadyFood=async function(){await busy('manual-ready',async()=>{if(!manualReadyRequest||manualReadyMode!==foodDemo)return;const p_title=document.getElementById('manual-ready-title').value.trim(),p_owner=document.getElementById('manual-ready-owner').value,p_location=document.getElementById('manual-ready-location').value,p_quantity=Number(document.getElementById('manual-ready-quantity').value);if(!p_title||!Number.isInteger(p_quantity)||p_quantity<1||p_quantity>100)return toast('Ange namn och 1–100 matlådor.');await runQuery(db.rpc('add_ready_food',{p_title,p_owner,p_location,p_quantity,p_request:manualReadyRequest,p_demo:foodDemo}));closeEditor();manualReadyRequest=null;await loadReadyFood();renderToday();toast('Matlådan är tillagd');});};
const readyBeforeCompact=renderReadyFood;
renderReadyFood=function(){readyBeforeCompact();const box=document.getElementById('ready-food-container');if(!box)return;const title=box.querySelector('h3');if(title){const bar=document.createElement('div');bar.className='ready-food-heading';title.before(bar);bar.append(title);bar.insertAdjacentHTML('beforeend','<button class="btn-sky" onclick="addManualReadyFood()">＋ Lägg till matlåda</button>');}box.querySelectorAll('.ready-row').forEach((row,i)=>{const f=readyFood[i];if(f&&f.run_id==null)row.querySelector('small').textContent=`${f.owner} · ${f.location} · ${f.quantity} ${f.quantity===1?'portion':'portioner'} · egen matlåda`;});box.querySelector('.colored-box>p.note')?.remove();};
// Keep the required data attribution in settings, away from cooking instructions.
const nutritionCredit=document.createElement('p');nutritionCredit.className='note';nutritionCredit.innerHTML='Näringsdata: <a href="https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen/" target="_blank" rel="noopener">Livsmedelsverket · CC BY 4.0</a>. Värdena i recepten är ungefärliga.';document.getElementById('tab-installningar')?.append(nutritionCredit);
document.querySelector('#tab-inkop [onclick="clearBought()"]')?.classList.add('purchase-history-link');

// A proposal never reserves, consumes or creates food. Frozen boxes stay reserve.
function lunchProposal(foods,week,today){
 const stock=foods.filter(f=>f.location==='Kyl'&&['Irina','Patrik'].includes(f.owner)&&Number.isInteger(f.quantity)&&f.quantity>0).map(f=>({...f}));
 return Array.from({length:5},(_,i)=>C.add(week,i)).filter(day=>day>=today).map(day=>({day,people:['Irina','Patrik'].map(owner=>{const box=stock.find(f=>f.owner===owner&&f.quantity>0);if(box)box.quantity--;return {owner,food:box?{id:box.id,title:box.title}:null};})}));
}
async function previewLunches(){
 await loadReadyFood();
 const rows=lunchProposal(readyFood,menuWeek,localToday());
 openDialog(dialogHeader('Lunchförslag från kylen')+`<p class="note">Förslag, inte en sparad plan. Kontrollera hållbarheten. Ingenting räknas av förrän ni markerar att maten är uppäten.</p>${rows.length?rows.map(row=>`<div class="lunch-proposal-day"><b>${h(C.date(row.day).toLocaleDateString('sv-SE',{weekday:'long',day:'numeric',month:'short'}))}</b><div class="lunch-proposal-people">${row.people.map(p=>`<div class="person-${p.owner.toLowerCase()}"><b>${p.owner}</b><span>${p.food?h(p.food.title):'Välj rester efter en middag'}</span>${p.food?'<small>1 matlåda · finns i kylen</small>':''}</div>`).join('')}</div></div>`).join(''):'<p>Inga vardagar kvar i den valda veckan. Välj nästa vecka.</p>'}<p class="note">Frysta matlådor är reserv. Flytta dem till Kyl när ni vill ta med dem i förslaget.</p>`);
}

function showRecipeSources(id){
 const r=allRecipes.find(r=>r.id===id);if(!r)return;
 const urls=[...new Set([r.source_url,...(r.cooking_methods||[]).flatMap(m=>[...(m.source_urls||[]),m.appliance_manual_url].filter(Boolean))].filter(u=>/^https?:\/\//.test(u||'')))];
 openDialog(dialogHeader('Receptkällor')+urls.map(url=>`<p><a href="${h(url)}" target="_blank" rel="noopener">${h(new URL(url).hostname)} ↗</a></p>`).join(''));
}
