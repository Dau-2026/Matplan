const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8'),url=html.match(/const SUPABASE_URL = "(.*?)"/)[1],key=html.match(/const SUPABASE_KEY = "(.*?)"/)[1],code=fs.readFileSync(process.env.MATPLAN_CODE_FILE,'utf8').trim();
const prefix='Flödestest '+Date.now(),ids={};
async function api(table,method='GET',body,query='',family=code){const r=await fetch(url+'/rest/v1/'+table+query,{method,headers:{apikey:key,'x-family-code':family,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});const t=await r.text();return{status:r.status,data:t?JSON.parse(t):null};}
async function ok(table,method,body,query){const r=await api(table,method,body,query);assert.ok(r.status<300,JSON.stringify(r));return r.data;}
(async()=>{try{
 for(const table of ['cooking_runs','ready_food','calendar_events']){assert.deepEqual((await api(table,'GET',undefined,'','')).data,[])}
 const shop=(await ok('shopping_list','POST',{name:prefix+' potatis',amount:'≈ 1 kg',quantity:1000,unit:'g',storage_location:'Skafferi',is_demo:true}))[0];ids.shop=shop.id;
 await ok('shopping_list','PATCH',{is_bought:true},'?id=eq.'+shop.id);await ok('shopping_list','PATCH',{is_bought:true},'?id=eq.'+shop.id);
 let pantry=await ok('pantry','GET',undefined,'?source_shopping_id=eq.'+shop.id);assert.equal(pantry.length,1);assert.equal(pantry[0].location,'Skafferi');assert.equal(pantry[0].is_demo,true);
 await ok('shopping_list','PATCH',{is_bought:false},'?id=eq.'+shop.id);assert.equal((await ok('pantry','GET',undefined,'?source_shopping_id=eq.'+shop.id)).length,0);
 await ok('shopping_list','PATCH',{is_bought:true},'?id=eq.'+shop.id);pantry=await ok('pantry','GET',undefined,'?source_shopping_id=eq.'+shop.id);ids.pantry=pantry[0].id;
 console.log('PASS: purchase/undo/repeat is atomic, no duplicated stock, correct storage');
 const recipe=(await ok('recipes','POST',{title:prefix,portions:2,planned_portions:5,is_demo:true,ingredients:[{name:prefix+' potatis',amount:'400 g'}]}))[0];ids.recipe=recipe.id;
 const args={p_recipe:recipe.id,p_actor:'Irina',p_enough:null,p_boxes:[{owner:'Irina',location:'Kyl',quantity:1},{owner:'Patrik',location:'Kyl',quantity:2}],p_usage:[{id:ids.pantry,quantity:400,unit:'g'}]};
 const run=await ok('rpc/finish_cooking','POST',args);ids.run=run;assert.equal((await ok('cooking_runs','GET',undefined,'?id=eq.'+run))[0].is_demo,true);
 assert.equal(await ok('rpc/finish_cooking','POST',args),run);
 assert.equal((await ok('pantry','GET',undefined,'?id=eq.'+ids.pantry))[0].quantity,600);
 let boxes=await ok('ready_food','GET',undefined,'?run_id=eq.'+run);assert.equal(boxes.length,2);assert.ok(boxes.every(b=>b.is_demo));assert.equal(boxes.reduce((n,x)=>n+x.quantity,0),3);
 const irina=boxes.find(x=>x.owner==='Irina');await ok('rpc/change_ready_food','POST',{p_id:irina.id,p_quantity:1,p_location:'Kyl',p_action:'move'});
 boxes=await ok('ready_food','GET',undefined,'?run_id=eq.'+run);assert.equal(boxes.reduce((n,x)=>n+x.quantity,0),3);
 const frozen=boxes.find(x=>x.owner==='Irina'&&x.location==='Frys');await ok('rpc/change_ready_food','POST',{p_id:frozen.id,p_quantity:1,p_location:'Frys',p_action:'move'});
 const patrik=boxes.find(x=>x.owner==='Patrik');await ok('rpc/change_ready_food','POST',{p_id:patrik.id,p_quantity:2,p_location:'Kyl',p_action:'eat'});
 assert.ok((await api('rpc/change_ready_food','POST',{p_id:patrik.id,p_quantity:2,p_location:'Kyl',p_action:'eat'})).status>=400);
 console.log('PASS: cooking saved once, stock decremented once, owner boxes, freeze/thaw conserves portions, stale update rejected');
 const event=(await ok('calendar_events','POST',{title:prefix,owner:'Patrik',start_date:'2026-12-07',end_date:'2026-12-07',all_day:false,start_time:'09:00',end_time:'10:00',repeat:'weekly',repeat_weekdays:[2,4,5]}))[0];ids.event=event.id;
 const replacement={title:prefix+' flyttat',owner:'Patrik',start_date:'2026-12-15',end_date:'2026-12-15',all_day:false,start_time:'11:00',end_time:'12:00',note:'Test'};
 const exception=await ok('rpc/replace_calendar_occurrence','POST',{p_event:event.id,p_version:event.updated_at,p_day:'2026-12-14',p_replacement:replacement});ids.exception=exception;
 const changed=(await ok('calendar_events','GET',undefined,'?id=eq.'+event.id))[0];assert.deepEqual(changed.repeat_weekdays,[2,4,5]);assert.ok(changed.excluded_dates.includes('2026-12-14'));assert.ok(changed.updated_at!==event.updated_at);
 assert.ok((await api('rpc/replace_calendar_occurrence','POST',{p_event:event.id,p_version:event.updated_at,p_day:'2026-12-21',p_replacement:replacement})).status>=400);
 console.log('PASS: recurring calendar save, one-occurrence edit atomic, parallel-edit conflict rejected');
 }finally{
  if(ids.exception)await ok('calendar_events','DELETE',undefined,'?id=eq.'+ids.exception);
  if(ids.event)await ok('calendar_events','DELETE',undefined,'?id=eq.'+ids.event);
  if(ids.run)await ok('cooking_runs','DELETE',undefined,'?id=eq.'+ids.run);
  if(ids.recipe)await ok('recipes','DELETE',undefined,'?id=eq.'+ids.recipe);
  if(ids.pantry)await ok('pantry','DELETE',undefined,'?id=eq.'+ids.pantry);
  if(ids.shop)await ok('shopping_list','DELETE',undefined,'?id=eq.'+ids.shop);
  console.log('Workflow test data removed.');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
