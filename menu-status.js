/* Menu status: archive a canceled or completed dish without recording cooking. */
let recipeArchiveRows=[],recipeArchiveMode=null,pendingRecipeArchive=null;
const menuStatusBeforeRender=renderRecipes;
renderRecipes=function(){
 menuStatusBeforeRender();
 for(const card of document.querySelectorAll('.recipe-card')){
  const r=allRecipes.find(x=>x.id===card.dataset.recipeId);
  const actions=card.querySelector('.card-body .recipe-actions');
  if(!r||!actions)continue;
  const button=document.createElement('button');button.type='button';button.className='btn-ghost';
  button.textContent=r.cooked_at?'Ta bort från Meny':'Inte lagat';
  button.title=r.cooked_at?'Dölj receptet utan att radera historiken':'Ändrade planer – ta bort utan att registrera tillagning';
  button.onclick=()=>confirmRecipeArchive(r.id);actions.after(button);
 }
};
// Tillagade rätter belong in history, not among the actionable days of the week.
// Keep their originally planned portions in the weekly coverage calculation.
const menuStatusBeforeWeek=renderWeekPlan;
renderWeekPlan=function(){
 menuStatusBeforeWeek();
 const cooked=new Set(allRecipes.filter(r=>r.cooked_at).map(r=>`scheduleDish('${r.id}')`));
 for(const row of document.querySelectorAll('#week-plan .week-day-row')){
  const dishes=row.querySelector('div');if(!dishes)continue;
  for(const button of dishes.querySelectorAll('button'))if(cooked.has(button.getAttribute('onclick')))button.remove();
  if(!dishes.children.length)dishes.innerHTML='<span>Inget kvar att laga</span>';
 }
};
function confirmRecipeArchive(id){
 if(!unlocked||isReadOnly)return;
 const r=allRecipes.find(x=>x.id===id);if(!r)return;
 pendingRecipeArchive={id,mode:foodDemo,cookedAt:r.cooked_at??null};
 openDialog(dialogHeader(r.cooked_at?'Ta bort från Meny':'Inte lagat')+`<p><b>${h(r.title)}</b></p><p>${r.cooked_at?'Receptet döljs i Meny. Tillagning, matlådor och omdömen ligger kvar.':'Rätten tas bort från planeringen. Ingenting registreras som tillagat och inga råvaror dras från Hemma.'}</p><p class="note">Receptet finns kvar i Arkiv. Inköpslistan ändras inte.</p><div class="recipe-actions"><button class="btn-coral" type="button" onclick="archiveRecipeFromMenu()">Ta bort från Meny</button><button class="btn-ghost" type="button" onclick="closeEditor()">Avbryt</button></div>`);
}
async function archiveRecipeFromMenu(){
 const p=pendingRecipeArchive;if(!p||!unlocked||isReadOnly||p.mode!==foodDemo)return;
 await busy('archive-recipe-'+p.id,async()=>{
  let q=db.from('recipes').update({archived:true}).eq('id',p.id).eq('archived',false);
  q=p.cookedAt===null?q.is('cooked_at',null):q.eq('cooked_at',p.cookedAt);
  await runQuery(q.select(),true);
  pendingRecipeArchive=null;closeEditor();await loadRecipes();toast('Rätten finns i Arkiv.');
 });
}
// Also guard against legacy delete buttons: never physically delete a recipe.
deleteRecipe=confirmRecipeArchive;
async function showRecipeArchive(){
 if(!unlocked||isReadOnly)return;
 const mode=foodDemo;
 const {data}=await runQuery(db.from('recipes').select('id,title,cooked_at,planned_day').eq('archived',true).order('created_at',{ascending:false}));
 if(mode!==foodDemo||!unlocked)return;
 recipeArchiveRows=data||[];recipeArchiveMode=mode;
 openDialog(dialogHeader('Arkiv')+`<p>Recept som tagits bort från Meny. Tillagning och omdömen sparas.</p>${recipeArchiveRows.length?recipeArchiveRows.map(r=>`<div class="colored-box box-cream"><b>${h(r.title)}</b><p class="note">${r.cooked_at?'Tillagat '+shortDate(r.cooked_at):'Inte markerat som tillagat'}${r.planned_day?' · tidigare plan: '+h(r.planned_day):''}</p><button class="btn-ghost" type="button" onclick="restoreRecipeFromArchive('${r.id}')">Återställ recept</button></div>`).join(''):'<p>Arkivet är tomt.</p>'}`);
}
async function restoreRecipeFromArchive(id){
 if(!unlocked||isReadOnly||recipeArchiveMode!==foodDemo)return;
 const r=recipeArchiveRows.find(x=>x.id===id);if(!r)return;
 await busy('restore-recipe-'+id,async()=>{
  const patch=r.cooked_at?{archived:false}:{archived:false,planned_day:null};
  let q=db.from('recipes').update(patch).eq('id',id).eq('archived',true);
  q=r.cooked_at?q.eq('cooked_at',r.cooked_at):q.is('cooked_at',null);
  await runQuery(q.select(),true);closeEditor();
  recipeFilter=r.cooked_at?'cooked':'planned';
  document.querySelectorAll('#tab-meny .pill').forEach(b=>b.classList.toggle('active',b.getAttribute('onclick')?.startsWith(`setRecipeFilter('${recipeFilter}'`)||false));
  await loadRecipes();toast(r.cooked_at?'Receptet finns under Tillagat.':'Receptet finns under Att laga. Välj ny dag.');
 });
}
function setupMenuStatus(){
 document.querySelector('#tab-meny .filter-row')?.insertAdjacentHTML('beforeend','<button class="pill" type="button" onclick="showRecipeArchive()">Arkiv</button>');
}
