/* Recipe-specific estimates: never reuse a stale calculation after ingredient edits. */
(function(root){
 const fields=['kcal','protein','fat','carbs'];
 const basis=recipe=>[recipe.portions||2,(recipe.ingredients||[]).map(i=>[i.name,i.amount])];
 function view(recipe,demo=false){const n=recipe.nutrition||{},complete=fields.every(k=>Number.isFinite(n[k])&&n[k]>=0);if(demo&&complete)return{valid:true,label:'Provvärden · per portion',values:n,notes:['Exempel för att prova appen, inte en granskad näringsberäkning.'],sources:[]};if(!complete)return{valid:false,label:'Näringsvärden behöver beräknas',notes:[],sources:[]};if(JSON.stringify(n.basis_key)!==JSON.stringify(basis(recipe)))return{valid:false,label:'Receptet har ändrats · näringsvärden behöver räknas om',notes:[],sources:[]};return{valid:true,label:n.kind==='reference'?'Referensexempel · per portion':'Ungefärligt · per portion',values:n,notes:n.assumptions||[],sources:(n.sources||[]).filter(s=>/^https:\/\//.test(s.url||''))};}
 const api={basis,view};root.RecipeNutrition=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
if(typeof document!=='undefined'){
 window.nutritionCard=function(recipe){const v=RecipeNutrition.view(recipe,foodDemo);if(!v.valid)return `<div class="macro-strip"><small>${h(v.label)}</small></div>`;const n=v.values;return `<div class="macro-strip nutrition-summary"><small>${h(v.label)}</small><b>≈ ${h(n.kcal)} kcal</b><span>Protein ${h(n.protein)} g · Fett ${h(n.fat)} g · Kolhydrater ${h(n.carbs)} g</span><details><summary>Beräkning & antaganden</summary>${v.notes.map(note=>`<p>${h(note)}</p>`).join('')}<p>Källor: ${v.sources.map(s=>`<a href="${h(s.url)}" target="_blank" rel="noopener">${h(s.name)}</a>`).join(' · ')}</p></details></div>`;}
}
