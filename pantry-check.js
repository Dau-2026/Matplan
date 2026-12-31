/* Quick shelf check: one product at a time, three answers. Nothing is saved until a person answers. */
(function(root){
 const DAYS=3,PLACES=[['Kyl','🧊','Kylen'],['none','🧺','Utan plats'],['Frys','❄️','Frysen'],['Skafferi','🫙','Skafferiet']];
 const place=p=>['Kyl','Frys','Skafferi'].includes(p.location)?p.location:'none';
 const active=p=>!p.archived&&(p.quantity==null||p.quantity===''||Number(p.quantity)>0);
 const recent=(marks,now)=>Object.fromEntries(Object.entries(marks||{}).filter(([,t])=>Number.isFinite(t)&&now-t<DAYS*864e5&&t<=now));
 function queue(items,where,marks={}){return items.filter(p=>active(p)&&place(p)===where&&!marks[p.id]).sort((a,b)=>Number(!!b.use_first)-Number(!!a.use_first)||Number(!!b.is_opened)-Number(!!a.is_opened)||String(a.name||'').localeCompare(String(b.name||''),'sv-SE')).map(p=>p.id);}
 /* "Finns" confirms the registered amount. "Lite" never invents a number. "Slut" archives, never deletes. */
 function patch(answer,p,location,now){
  const base={updated_at:now};
  if(['Kyl','Frys','Skafferi'].includes(location)&&location!==p.location)base.location=location;
  if(answer==='finns')return {...base,needs_check:false};
  if(answer==='lite')return {...base,amount:'Lite kvar',quantity:null,unit:null,needs_check:false};
  if(answer==='slut')return {updated_at:now,archived:true};
  throw Error('Okänt svar');
 }
 const revert=(old,change,now)=>({...Object.fromEntries(Object.keys(change).map(k=>[k,old[k]===undefined?null:old[k]])),updated_at:now});
 const api={PLACES,place,active,recent,queue,patch,revert};root.PantryCheck=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
if(typeof document!=='undefined'){
 let check=null;
 const checkKey=()=>'matplan_pantry_check_'+(foodDemo?'demo':'real');
 function checkMarks(){try{return PantryCheck.recent(JSON.parse(localStorage.getItem(checkKey())||'{}'),Date.now())}catch{return {}}}
 function setCheckMark(id,on){const m=checkMarks();if(on)m[id]=Date.now();else delete m[id];try{localStorage.setItem(checkKey(),JSON.stringify(m))}catch{}}
 const checkAlive=c=>check===c&&c.mode===foodDemo&&unlocked;
 function checkButton(){const toolbar=document.getElementById('pantry-search-toolbar');if(!toolbar||document.getElementById('pantry-check-start'))return;const b=document.createElement('button');b.id='pantry-check-start';b.className='btn edit-only';b.type='button';b.innerHTML='🧊 Kolla kylen';b.onclick=startPantryCheck;toolbar.before(b);if(isReadOnly)b.style.display='none';}
 window.startPantryCheck=function(){if(!unlocked)return;check={mode:foodDemo,where:null,ids:[],at:0,log:[],busy:false,location:null};openDialog('<div id="pantry-check"></div>');renderCheck();};
 window.closePantryCheck=async function(){const changed=check?.log.length;check=null;closeEditor();if(changed&&unlocked)await loadPantry();};
 window.pickCheckPlace=function(where){if(!check)return;Object.assign(check,{where,ids:PantryCheck.queue(pantryItems,where,checkMarks()),at:0,log:check.log,location:null});renderCheck();};
 window.restartCheckPlace=function(where){for(const p of pantryItems)if(PantryCheck.place(p)===where)setCheckMark(p.id,false);pickCheckPlace(where);};
 window.backToCheckPlaces=function(){if(!check||check.busy)return;check.where=null;renderCheck();};
 window.pickCheckLocation=function(l){if(!check||check.busy)return;check.location=check.location===l?null:l;renderCheck();};
 window.skipCheck=function(){if(!check||check.busy)return;check.at++;check.location=null;renderCheck();};
 const checkHead=title=>`<div class="dialog-head"><h2>${h(title)}</h2><button class="btn-ghost" type="button" onclick="closePantryCheck()" aria-label="Stäng">✕</button></div>`;
 function renderCheck(message=''){
  const box=document.getElementById('pantry-check');if(!box||!check)return;
  const undo=check.log.length?`<button class="btn-ghost check-undo" type="button" onclick="undoCheck()">↶ Ångra: ${h(check.log.at(-1).old.name)}</button>`:'';
  const status=`<p id="check-feedback" class="note" role="status">${h(message)}</p>`;
  if(!check.where){const marks=checkMarks();box.innerHTML=checkHead('Var ska vi kolla?')+'<div class="check-places">'+PantryCheck.PLACES.map(([key,icon,label])=>{const all=PantryCheck.queue(pantryItems,key).length,left=PantryCheck.queue(pantryItems,key,marks).length;if(!all)return '';return `<button class="check-place" type="button" onclick="${left?'pickCheckPlace':'restartCheckPlace'}('${key}')"><span>${icon}</span><b>${label}</b><small>${left?`${left} ${left===1?'vara':'varor'} kvar att kolla`:'✓ Klart · kolla igen'}</small></button>`}).join('')+'</div>'+(PantryCheck.PLACES.some(([k])=>PantryCheck.queue(pantryItems,k).length)?'<p class="note">En vara i taget. Du kan sluta när du vill och fortsätta senare.</p>':'<div class="empty-state">Inga varor registrerade i Hemma.</div>')+undo+status;return;}
  while(check.at<check.ids.length&&!pantryItems.some(p=>p.id===check.ids[check.at]&&PantryCheck.active(p)))check.at++;
  const label=PantryCheck.PLACES.find(x=>x[0]===check.where)[2],p=pantryItems.find(x=>x.id===check.ids[check.at]);
  if(!p){renderCheckDone(box,label,undo+status);return;}
  box.innerHTML=checkHead(label)+`<div class="check-progress"><span style="width:${Math.round(check.at/check.ids.length*100)}%"></span></div><p class="check-count">${check.at+1} av ${check.ids.length}</p><div class="check-card"><span class="check-icon">${foodInfo(p.name).icon}</span><h3>${h(p.name)}</h3><p>${h(p.amount||'Mängd okänd')}</p>${p.use_first||p.is_opened?`<p class="note">${p.use_first?'⭐ Använd först ':''}${p.is_opened?'Öppnad'+(p.opened_on?' · '+h(shortDate(p.opened_on)):''):''}</p>`:''}</div>${check.where==='none'?`<div class="check-where" role="group" aria-label="Var finns den? Valfritt">${[['Kyl','🧊'],['Frys','❄️'],['Skafferi','🫙']].map(([l,i])=>`<button class="pill ${check.location===l?'active':''}" type="button" aria-pressed="${check.location===l}" onclick="pickCheckLocation('${l}')">${i} ${l}</button>`).join('')}</div>`:''}<div class="check-answers"><button type="button" class="check-yes" onclick="answerCheck('finns')"><b>Finns</b><small>mängden stämmer</small></button><button type="button" class="check-low" onclick="answerCheck('lite')"><b>Lite</b><small>snart slut</small></button><button type="button" class="check-no" onclick="answerCheck('slut')"><b>Slut</b><small>eller slängd</small></button></div><div class="check-foot">${undo}<button class="btn-ghost" type="button" onclick="skipCheck()">Hoppa över</button></div>${status}`;
 }
 function renderCheckDone(box,label,foot){
  const here=check.log.filter(x=>x.where===check.where),n=a=>here.filter(x=>x.answer===a).length,buy=check.log.filter(x=>x.answer!=='finns');
  box.innerHTML=checkHead(label+' · klart')+`<p class="check-sum">✅ ${n('finns')} finns · 🟡 ${n('lite')} lite · ⛔ ${n('slut')} slut</p>${buy.length?`<h3 class="check-buy-title">Ska något köpas?</h3><ul class="check-buy">${buy.map(x=>{const open=x.listed||shoppingItems.some(s=>!s.is_bought&&!s.archived&&!s.is_standard&&normalizeProduct(s.name)===normalizeProduct(x.old.name));return `<li><span>${foodInfo(x.old.name).icon} ${h(x.old.name)}</span>${open?'<small>✓ på listan</small>':`<button class="btn-ghost" type="button" onclick="buyChecked('${x.id}')">+ Handla</button>`}</li>`}).join('')}</ul>`:''}<div class="check-foot"><button class="btn" type="button" onclick="backToCheckPlaces()">Nästa plats</button><button class="btn-ghost" type="button" onclick="closePantryCheck()">Klar</button></div>${foot}`;
 }
 async function saveCheckRow(row,change){
  let q=db.from('pantry').update(change).eq('id',row.id);
  q=row.updated_at==null?q.is('updated_at',null):q.eq('updated_at',row.updated_at);
  const {data}=await runQuery(q.select());return data?.[0]||null;
 }
 const replaceRow=row=>{const i=pantryItems.findIndex(p=>p.id===row.id);if(i<0)pantryItems.push(row);else pantryItems[i]=row;};
 window.answerCheck=async function(answer){
  const c=check;if(!c||c.busy||!unlocked||c.mode!==foodDemo)return;
  const p=pantryItems.find(x=>x.id===c.ids[c.at]);if(!p)return;
  const old=JSON.parse(JSON.stringify(p)),change=PantryCheck.patch(answer,old,c.location,new Date().toISOString());
  c.busy=true;let message='';
  try{
   const row=await saveCheckRow(old,change);if(!checkAlive(c))return;
   if(!row){await loadPantry();if(!checkAlive(c))return;message='Varan ändrades på en annan enhet. Här är senaste versionen.';}
   else{replaceRow(row);setCheckMark(p.id,true);c.log.push({id:p.id,old,change,row,answer,where:c.where,at:c.at});c.at++;c.location=null;}
  }catch(e){message='Kunde inte spara. Försök igen.';}
  finally{c.busy=false;}
  if(checkAlive(c))renderCheck(message);
 };
 window.undoCheck=async function(){
  const c=check,last=c?.log.at(-1);if(!last||c.busy||!checkAlive(c))return;
  c.busy=true;let message='';
  try{
   const row=await saveCheckRow(last.row,PantryCheck.revert(last.old,last.change,new Date().toISOString()));if(!checkAlive(c))return;
   if(row){c.log.pop();replaceRow(row);setCheckMark(last.id,false);if(c.where!==last.where){c.where=last.where;c.ids=[last.id,...PantryCheck.queue(pantryItems,last.where,checkMarks()).filter(x=>x!==last.id)];c.at=0;}else{c.at=Math.max(0,c.ids.indexOf(last.id));}c.location=null;}
   else message='Varan har ändrats efteråt. Inget har ångrats.';
  }catch(e){message='Kunde inte ångra. Försök igen.';}
  finally{c.busy=false;}
  if(checkAlive(c))renderCheck(message);
 };
 window.buyChecked=async function(id){
  const c=check,item=c?.log.find(x=>x.id===id);if(!item||item.listed||c.busy||!checkAlive(c))return;
  c.busy=true;let message='';
  try{const info=foodInfo(item.old.name);await runQuery(db.from('shopping_list').insert({name:item.old.name,amount:'',category:info.category,storage_location:item.row.location||info.location,quantity:null,unit:null}));item.listed=true;await loadShopping();}
  catch(e){message='Kunde inte lägga till i Handla. Försök igen.';}
  finally{c.busy=false;}
  if(checkAlive(c))renderCheck(message);
 };
 const renderBeforeCheck=renderPantryStatus;renderPantryStatus=function(){renderBeforeCheck();checkButton();};
 const lockBeforeCheck=lockKitchen;lockKitchen=function(...args){check=null;return lockBeforeCheck(...args);};
 document.addEventListener('close',e=>{if(e.target.id==='editor-dialog'&&check&&!document.getElementById('editor-dialog').open){const changed=check.log.length;check=null;if(changed&&unlocked)loadPantry();}},true);
}
