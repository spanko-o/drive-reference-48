'use strict';
const $=id=>document.getElementById(id);
const film=$('film'), tabs=$('groups'), grid=$('clips'), query=$('find');
const groupNames=['全部',...new Set(cases.map(x=>x.group))];
let group='全部',items=cases,selected,changeTimer;
function make(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
const viewer=$('viewer');
let refIndex=0,resumeKey=null;
function showImage(n){
 const refs=selected.refs;
 refIndex=(n+refs.length)%refs.length;
 const r=refs[refIndex];
 $('imageTitle').textContent=selected.key+' · '+r.label+'参考图';
 $('imageFull').src=r.src;$('imageFull').alt=selected.name+'，'+r.label;
 $('imagePos').textContent=(refIndex+1)+' / '+refs.length;
 $('imagePrev').disabled=$('imageNext').disabled=refs.length===1;
 $('imageSave').href=r.src;
 $('imageSave').download='XIZHEAI-'+r.src.split('/').pop();
 if(!viewer.open){
   resumeKey=film.paused?null:selected.key;
   film.pause();viewer.showModal()
 }
}
function drawRefs(item){
 if(!item.refs){$('refCount').textContent='请刷新页面加载参考图';$('refHint').textContent='';$('thumbs').replaceChildren();return}
 const refs=item.refs,thumbs=$('thumbs');
 thumbs.replaceChildren();thumbs.style.setProperty('--cols',String(refs.length||1));
 $('refCount').textContent=refs.length?String(refs.length):'本片未使用参考图';
 $('refHint').textContent=!refs.length?'':item.key==='A01'?'原图 · 推理时另作前景处理':'点击放大';
 refs.forEach((r,i)=>{
   const b=make('button',''),pic=new Image();
   b.type='button';b.setAttribute('aria-label','放大'+item.key+' '+r.label+'参考图');
   b.setAttribute('aria-haspopup','dialog');
   pic.src=r.src;pic.alt=item.name+'，'+r.label;
   b.append(pic,make('span',r.label));b.onclick=()=>showImage(i);thumbs.append(b);
 });
}
$('imagePrev').onclick=()=>showImage(refIndex-1);
$('imageNext').onclick=()=>showImage(refIndex+1);
$('closeImage').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
viewer.onclose=()=>{
 if(selected.key===resumeKey)film.play().catch(()=>{});
 resumeKey=null;
};
function load(item,user=false){
 if(viewer.open){resumeKey=null;viewer.close()}
 selected=item;
 drawRefs(item);
 for(const id of ['ident','type','name'])$(id).textContent=item[{ident:'key',type:'group',name:'name'}[id]];
 const src='clips/'+item.key+'.mp4',fallback='compat/'+item.key+'.webm';
 $('download').href=src;$('download').download='XIZHEAI-'+item.key+'.mp4';
 $('error').hidden=true;film.poster='poster/'+item.key+'.jpg';
 film.setAttribute('aria-label',item.name);
 const useMp4=!!film.canPlayType('video/mp4; codecs="avc1.64001f"');
 let retry=true;
 film.onerror=()=>{
   if(retry){retry=false;film.src=useMp4?fallback:src;film.play().catch(()=>{});return}
   $('error').hidden=false;
 };
 film.src=useMp4?src:fallback;
 film.play().catch(()=>{});
 if(location.hash!=='#'+item.key)history.replaceState(null,'','#'+item.key);
 highlight(true);
 if(user&&matchMedia('(max-width:960px)').matches)$('stage').scrollIntoView({block:'start',behavior:'smooth'});
}
function highlight(reveal=false){
 const idx=items.indexOf(selected);
 $('pos').textContent=(idx<0?'—':String(idx+1).padStart(2,'0'))+' / '+items.length;
 $('next').disabled=$('prev').disabled=items.length<2;
 for(const btn of grid.querySelectorAll('button')){
   const chosen=btn.dataset.key===selected.key;
   btn.setAttribute('aria-current',String(chosen));
   if(chosen&&reveal&&grid.scrollHeight>grid.clientHeight){
     const top=btn.getBoundingClientRect().top-grid.getBoundingClientRect().top;
     if(top<0||top+btn.offsetHeight>grid.clientHeight)grid.scrollTop+=top-(grid.clientHeight-btn.offsetHeight)/2;
   }
 }
}
function list(chooseFirst){
 for(const el of tabs.children)el.setAttribute('aria-pressed',String(group===el.dataset.group));
 const q=query.value.trim().toLowerCase().split(/\s+/);
 items=cases.filter(x=>(group==='全部'||group===x.group)&&q.every(t=>(x.key+' '+x.group+' '+x.name).toLowerCase().includes(t)));
 $('count').textContent=items.length;grid.replaceChildren();
 for(const x of items){
   const btn=make('button','');btn.dataset.key=x.key;
   const pic=new Image();pic.alt='';pic.src='poster/'+x.key+'.jpg';pic.loading='lazy';
   const box=make('span',''),meta=make('small',x.group);meta.prepend(make('code',x.key));
   box.append(meta,make('b',x.name));btn.append(pic,box);btn.onclick=()=>load(x,true);grid.append(btn)
 }
 if(!items.length)grid.append(make('p','没有匹配的片段，请换个关键词。'));
 grid.scrollTop=0;
 if(chooseFirst&&items.length&&items.indexOf(selected)<0)load(items[0]);
 else if(selected)highlight();
}
for(const g of groupNames){
 const b=make('button',g);b.dataset.group=g;b.append(make('span',cases.filter(x=>x.group===g||g==='全部').length));
 b.onclick=()=>{query.value='';group=g;list(true)};tabs.append(b);
}
function openHash(){
 const clip=cases.find(x=>x.key===location.hash.slice(1).toUpperCase())||cases[0];
 if(!items.includes(clip)){group='全部';query.value=''}
 list(false);load(clip)
}
function move(n){
 if(!items.length)return;
 const idx=items.indexOf(selected);
 load(items[idx<0?0:(idx+n+items.length)%items.length]);
}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('auto').onclick=()=>{film.loop=!film.loop;$('auto').setAttribute('aria-checked',String(!film.loop))};
film.onended=()=>{if(!film.loop)move(1)};
query.oninput=()=>list(true);
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);$('copy').lastElementChild.textContent='已复制'}
 catch{window.prompt('复制视频链接',location.href);return}
 clearTimeout(changeTimer);changeTimer=setTimeout(()=>$('copy').lastElementChild.textContent='复制链接',1400);
};
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,video,textarea'))return;
 if(viewer.open){
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showImage(refIndex+(e.key==='ArrowRight'?1:-1))}
   return
 }
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 if(e.key===' '&&!e.target.closest('button,a')){e.preventDefault();film.paused?film.play().catch(()=>{}):film.pause()}
});
window.addEventListener('hashchange',openHash);openHash();
