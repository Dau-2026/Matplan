/* Each method owns its own procedure; old single-method recipes still work. */
(function(root){
 function steps(recipe,method,mode){const key=mode==='detailed'?'steps_detailed':'steps_short';return method?.[key]||recipe[key]||[];}
 const api={steps};root.RecipeDirections=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
