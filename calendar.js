/* Civil dates in Sweden. No UTC conversion of user-entered calendar dates.
 * Holidays: SFS 1989:253. Traditions: Nordiska museet, checked 2026-12-05.
 * Theme days are explicitly not classified as public holidays.
 */
(function(root){
 const date=s=>new Date(s+'T12:00:00');
 const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const add=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return key(d)};
 const days=(a,b)=>Math.round((date(b)-date(a))/86400000);
 const monday=s=>add(s,-((date(s).getDay()+6)%7));
 function week(s){const d=date(s);d.setDate(d.getDate()+3-(d.getDay()+6)%7);const y=d.getFullYear();return {year:y,week:1+Math.round((d-date(monday(`${y}-01-04`)))/604800000)}}
 function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1;return `${y}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`}
 function nextWeekday(s,n){return add(s,(n-date(s).getDay()+7)%7)}
 function holidays(y){
  const out=[];const put=(d,title,red=false,icon='✨')=>out.push({date:d,title,red,icon});const fixed=(m,d,t,r=false,i='✨')=>put(`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,t,r,i);
  fixed(1,1,'Nyårsdagen',true,'🎆');fixed(1,6,'Trettondedag jul',true,'⭐');fixed(5,1,'Första maj',true,'🌷');fixed(6,6,'Sveriges nationaldag',true,'🇸🇪');fixed(12,25,'Juldagen',true,'🎄');fixed(12,26,'Annandag jul',true,'🎁');
  const e=easter(y);put(add(e,-2),'Långfredagen',true,'🐣');put(e,'Påskdagen',true,'🐣');put(add(e,1),'Annandag påsk',true,'🐣');put(add(e,39),'Kristi himmelsfärdsdag',true,'🌤️');put(add(e,49),'Pingstdagen',true,'🌸');
  const mid=nextWeekday(`${y}-06-20`,6),saints=nextWeekday(`${y}-10-31`,6);put(mid,'Midsommardagen',true,'🌼');put(add(mid,-1),'Midsommarafton',false,'🌿');put(saints,'Alla helgons dag',true,'🕯️');
  fixed(1,13,'Tjugondag Knut',false,'🎄');fixed(2,6,'Samernas nationaldag',false,'☀️');fixed(2,14,'Alla hjärtans dag',false,'💛');fixed(2,24,'Sverigefinnarnas dag');fixed(3,8,'Internationella kvinnodagen',false,'🌷');fixed(3,25,'Våffeldagen',false,'🧇');fixed(4,30,'Valborgsmässoafton',false,'🔥');fixed(7,15,'Tornedalingarnas dag');fixed(10,4,'Kanelbullens dag',false,'🥐');fixed(10,31,'Halloween',false,'🎃');fixed(11,10,'Mårtensafton');fixed(12,13,'Lucia',false,'🕯️');fixed(12,24,'Julafton',false,'🎅');fixed(12,31,'Nyårsafton',false,'🎆');
  put(add(e,-47),'Fettisdagen',false,'🥯');put(add(e,-1),'Påskafton',false,'🐥');put(add(e,-3),'Skärtorsdagen',false,'🐥');
  const lastMay=`${y}-05-31`;put(add(lastMay,-date(lastMay).getDay()),'Mors dag',false,'💐');put(add(nextWeekday(`${y}-11-01`,0),7),'Fars dag',false,'💙');
  const christmas=`${y}-12-25`;const fourth=add(christmas,-(date(christmas).getDay()||7));['Första','Andra','Tredje','Fjärde'].forEach((n,i)=>put(add(fourth,-21+7*i),`${n} advent`,false,'🕯️'));
  return out.sort((a,b)=>a.date.localeCompare(b.date));
 }
 function occurs(event,day){
  if(day<event.start_date || (event.repeat_until && day>event.repeat_until))return false;
  if((event.excluded_dates||[]).includes(day))return false;
  const n=days(event.start_date,day),a=date(event.start_date),b=date(day);
  return event.repeat==='none'?day===event.start_date:event.repeat==='daily'?true:['weekly','biweekly'].includes(event.repeat)?((event.repeat_weekdays?.length?event.repeat_weekdays.includes(b.getDay()):n%7===0)&&(event.repeat!=='biweekly'||Math.floor(days(monday(event.start_date),monday(day))/7)%2===0)):event.repeat==='monthly'?a.getDate()===b.getDate():event.repeat==='yearly'?a.getMonth()===b.getMonth()&&a.getDate()===b.getDate():false;
 }
 function occurrences(events,from,to){const out=[];for(const e of events){const span=days(e.start_date,e.end_date);let begin=add(from,-span);if(begin<e.start_date)begin=e.start_date;for(let d=begin;d<=to;d=add(d,1)){if(occurs(e,d))out.push({...e,occurrence_date:d,occurrence_end:add(d,span)});}}return out.sort((a,b)=>a.occurrence_date.localeCompare(b.occurrence_date)||String(a.start_time||'').localeCompare(String(b.start_time||'')))}
 const api={date,key,add,days,monday,week,easter,holidays,occurs,occurrences};root.Calendar=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
