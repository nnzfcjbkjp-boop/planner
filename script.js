const $=id=>document.getElementById(id);
const weekdays=['M','D','W','D','V','Z','Z'];
const dayLong=['Zondag','Maandag','Dinsdag','Woensdag','Donderdag','Vrijdag','Zaterdag'];
const iso=d=>{let y=d.getFullYear(),m=('0'+(d.getMonth()+1)).slice(-2),x=('0'+d.getDate()).slice(-2);return `${y}-${m}-${x}`};
const today=()=>iso(new Date());
let active='routine',editing=null;
let data=JSON.parse(localStorage.getItem('routine_ref_design_v1')||'null')||[
{id:'a',type:'routine',name:'Yoga class',icon:'🧘',days:[1,3,5],time:'08:00',done:[]},
{id:'b',type:'routine',name:'Write my journey',icon:'✏️',days:[1,2,3,4,5,6],time:'',done:[]},
{id:'c',type:'routine',name:'Clean my flat',icon:'🧹',days:[3,6],time:'',done:[]},
{id:'d',type:'routine',name:'Cook dinner',icon:'🍲',days:[5],time:'',done:[]}
];
const save=()=>localStorage.setItem('routine_ref_design_v1',JSON.stringify(data));
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){$('toast').textContent=s;$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',1900)}
function weekCount(t){let n=0;for(let i=1;i<=7;i++){let d=new Date();let monday=(d.getDay()+6)%7;d.setDate(d.getDate()-monday+i-1);let key=iso(d);if(t.days.includes(d.getDay())&&!t.done.includes(key))n++}return n}
function render(){
 document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===active));
 const title={routine:['Weekly','Routine'],todo:['Today','Todo'],event:['Upcoming','Event'],checklist:['My lists','Checklist'],more:['Settings','More']}[active];
 let html=`<div class="eyebrow">${title[0]}</div><h1>${title[1]}</h1><div class="rule"></div>`;
 if(active==='routine'){
  const list=data.filter(x=>x.type==='routine');
  html+=`<div class="items">${list.length?list.map(t=>routineCard(t)).join(''):'<div class="empty">Nog geen routines. Voeg je eerste routine toe met de plusknop.</div>'}</div><p class="note">Routines worden automatisch toegevoegd aan je dagelijkse todo’s op de dagen die je selecteert.</p>`;
 }else if(active==='todo'){
  let d=new Date(),todayKey=today(),idx=d.getDay();
  let list=data.filter(t=>t.type==='routine'&&t.days.includes(idx)||t.type!=='routine'&&t.date===todayKey);
  html+=`<p class="subheading">${dayLong[idx]} · ${d.toLocaleDateString('nl-NL',{day:'numeric',month:'long'})}</p>`;
  html+=list.length?list.map(t=>`<label class="todo-row ${t.done.includes(todayKey)?'done':''}"><input type="checkbox" data-done="${t.id}" ${t.done.includes(todayKey)?'checked':''}><span>${esc(t.icon||'•')} &nbsp;${esc(t.name)}</span></label>`).join(''):'<div class="empty">Geen taken voor vandaag.</div>';
 }else if(active==='event'||active==='checklist'){
  const list=data.filter(t=>t.type===active);
  html+=`<div class="items simple-list">${list.length?list.map(t=>`<div class="item"><div class="itemtop"><span class="emoji">${esc(t.icon||'•')}</span><strong class="name">${esc(t.name)}</strong><button class="mini" data-edit="${t.id}">Bewerk</button></div>${t.date?`<div class="subheading" style="margin:8px 0 0 35px">${esc(t.date)}</div>`:''}</div>`).join(''):'<div class="empty">Nog niets toegevoegd.</div>'}</div>`;
 }else{
  html+=`<div class="note">Een rustige plek voor je planning. Je routines en taken worden lokaal op dit apparaat opgeslagen.</div><div class="item"><button class="mini" id="clearData">Wis alle opgeslagen gegevens</button></div>`;
 }
 $('view').innerHTML=html;
 $('fab').style.display=active==='more'?'none':'grid';
}
function routineCard(t){
 const count=weekCount(t),total=t.days.length;
 return `<article class="item"><div class="itemtop"><span class="emoji">${esc(t.icon||'•')}</span><div class="name">${esc(t.name)}</div><span class="count">${total-count}/${total}</span><button class="mini" data-edit="${t.id}" aria-label="Bewerken">···</button></div><div class="days">${weekdays.map((d,i)=>{let day=(i+1)%7;return `<button class="day ${t.days.includes(day)?'on':''}" title="${dayLong[day]}" data-day="${t.id}:${day}">${d}</button>`}).join('')}</div>${t.time?`<div class="time"><span class="clock">◷</span>${esc(t.time)}</div>`:''}</article>`;
}
function openForm(item=null){
 editing=item?.id||null;
 const type=item?.type || (active==='routine'?'routine':active==='todo'?'todo':active);
 const days=item?.days||[];
 $('view').innerHTML=`<div class="formview"><div class="eyebrow">${item?'Edit':'New'}</div><h2>${item?'Edit item':'Add '+(type==='routine'?'routine':type)}</h2>
 <div class="field"><label>Name</label><input id="fName" maxlength="70" placeholder="e.g. Yoga class" value="${esc(item?.name||'')}"></div>
 <div class="field"><label>Icon (emoji)</label><input id="fIcon" maxlength="4" placeholder="e.g. 🧘" value="${esc(item?.icon||'')}"></div>
 ${type==='routine'?`<div class="field"><label>Repeat on</label><div class="daypick">${weekdays.map((d,i)=>{let day=(i+1)%7;return `<label><input type="checkbox" value="${day}" ${days.includes(day)?'checked':''}><span>${d}</span></label>`}).join('')}</div></div><div class="field"><label>Time (optional)</label><input type="time" id="fTime" value="${esc(item?.time||'')}"></div>`:`<div class="field"><label>Date</label><input type="date" id="fDate" value="${esc(item?.date||today())}"></div>`}
 <div class="actions"><button class="cancel" id="cancelForm">Cancel</button><button class="save" id="saveForm">Save</button></div>
 ${item?'<div class="actions"><button class="cancel" style="width:100%;color:#b54a55" id="deleteForm">Delete</button></div>':''}</div>`;
 $('fab').style.display='none';
 $('cancelForm').onclick=render;
 $('saveForm').onclick=()=>{
  const name=$('fName').value.trim();if(!name){toast('Vul een naam in');return}
  const obj={id:editing||String(Date.now()),type,name,icon:$('fIcon').value.trim()||'•',done:item?.done||[]};
  if(type==='routine'){obj.days=[...document.querySelectorAll('.daypick input:checked')].map(x=>Number(x.value));obj.time=$('fTime').value;if(!obj.days.length){toast('Kies minimaal één dag');return}}
  else obj.date=$('fDate').value;
  if(editing)data=data.map(x=>x.id===editing?obj:x);else data.push(obj);
  save();render();toast('Opgeslagen');
 };
 if(item)$('deleteForm').onclick=()=>{if(confirm('Dit onderdeel verwijderen?')){data=data.filter(x=>x.id!==item.id);save();render()}};
}
$('fab').onclick=()=>openForm();
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.tab;render()}));
document.body.addEventListener('click',e=>{
 const day=e.target.closest('[data-day]');if(day){let [id,ds]=day.dataset.day.split(':').map((v,i)=>i?Number(v):v);let t=data.find(x=>x.id===id);if(t){t.days=t.days.includes(ds)?t.days.filter(x=>x!==ds):[...t.days,ds].sort((a,b)=>a-b);save();render()}return}
 const edit=e.target.closest('[data-edit]');if(edit){const t=data.find(x=>x.id===edit.dataset.edit);if(t){active=t.type;openForm(t)}return}
 const done=e.target.closest('[data-done]');if(done){let t=data.find(x=>x.id===done.dataset.done),key=today();t.done=done.checked?[...new Set([...t.done,key])]:t.done.filter(x=>x!==key);save();render();return}
 if(e.target.id==='clearData'&&confirm('Alle routines en taken wissen?')){data=[];save();render()}
});
$('menuBtn').onclick=()=>toast('Kies een onderdeel via de gekleurde zijtabs.');
render();
