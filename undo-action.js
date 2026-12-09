/* One atomic food action on this device; never restores a whole stale household snapshot. */
(function(){
 const nativeFetch=window.fetch.bind(window);
 let client;try{client=localStorage.getItem('matplan_undo_client');if(!client){client=crypto.randomUUID();localStorage.setItem('matplan_undo_client',client)}}catch{client=crypto.randomUUID()}
 let latest=null,loading=false;
 // Header values must be ASCII. Swedish display labels are resolved on the server.
 const labels={recipes:'recipe',pantry:'pantry',ready_food:'ready_food',finish_cooking_batch:'cooking',finish_cooking:'cooking',change_ready_food:'ready_food',move_ready_food:'move_ready_food',add_ready_food:'add_ready_food'};
 window.fetch=async function(input,options={}){
  const url=typeof input==='string'?input:input.url;
  if(!url.startsWith(SUPABASE_URL+'/rest/v1/'))return nativeFetch(input,options);
  const headers=new Headers(options.headers),endpoint=new URL(url).pathname.split('/').pop();
  headers.set('x-undo-client',client);
  const verb=(options.method||'GET').toUpperCase();
  const mutation=verb!=='GET'&&labels[endpoint]&&!(endpoint==='recipes'&&verb==='DELETE');
  if(mutation)headers.set('x-undo-label',labels[endpoint]);else headers.delete('x-undo-label');
  // Only explicitly supported food mutations are eligible. Other changes still log conflicts.
  if(!mutation&&endpoint!=='latest_food_action'&&endpoint!=='undo_food_action')headers.delete('x-undo-client');
  const response=await nativeFetch(input,{...options,headers});
  if(response.ok&&mutation)setTimeout(refreshUndoAction,0);
  return response;
 };
 function button(){let b=document.getElementById('undo-action');if(!b){b=document.createElement('button');b.id='undo-action';b.className='btn-ghost';b.type='button';b.onclick=showUndoAction;document.querySelector('header').append(b);}return b;}
 window.refreshUndoAction=async function(){const b=button();b.hidden=!unlocked;if(!unlocked)return; if(foodDemo){latest=null;b.disabled=true;b.textContent='↶ Ångra · endast riktiga uppgifter';return;}try{const {data,error}=await db.rpc('latest_food_action');if(error)throw error;latest=data;b.disabled=!data||loading;b.innerHTML='↶ <span>Ångra</span>';b.setAttribute('aria-label','Ångra senaste åtgärden');b.title=data?data.label:'Ingen ny åtgärd att ångra på den här enheten';}catch{latest=null;b.disabled=true;b.textContent='↶ Ångra · ej tillgängligt';}};
 window.showUndoAction=function(){if(!latest||loading||!unlocked||foodDemo)return;const action={...latest};openDialog(dialogHeader('Ångra senaste?')+`<p>${h(action.label)}</p><p class="note">Återställ ändringen och tillhörande matlådor eller lager. Om samma uppgifter har ändrats efteråt stoppas ångringen.</p><div class="recipe-actions"><button class="btn-ghost" onclick="closeEditor()">Behåll</button><button class="btn" id="confirm-undo-action">Ångra ändringen</button></div><p id="undo-feedback" role="status"></p>`);document.getElementById('confirm-undo-action').onclick=async()=>{if(loading)return;loading=true;document.getElementById('confirm-undo-action').disabled=true;try{await runQuery(db.rpc('undo_food_action',{p_action:action.id}));closeEditor();await loadAllData();toast('Ångrat. Uppgifterna är återställda.');}catch(e){const feedback=document.getElementById('undo-feedback');if(feedback)feedback.textContent=e.message;}finally{loading=false;await refreshUndoAction();const confirm=document.getElementById('confirm-undo-action');if(confirm)confirm.disabled=false;}};};
 const previousOpen=openKitchen;openKitchen=async function(...args){const result=await previousOpen(...args);await refreshUndoAction();return result;};
 const previousLoad=loadAllData;loadAllData=async function(){await previousLoad();await refreshUndoAction();};
 const previousLock=lockKitchen;lockKitchen=function(...args){latest=null;const b=document.getElementById('undo-action');if(b)b.hidden=true;return previousLock(...args);};
})();
