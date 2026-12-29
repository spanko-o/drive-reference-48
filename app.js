'use strict'
const $ = id=>document.getElementById(id)
const glyph={
 pair:'M3 5h7v14H3z M14 5h7v14h-7z',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
 play:'M6 4v16l13-8Z',pause:'M6 5h4v14H6z M14 5h4v14h-4z',
 back:'M5 5v14m13-14L8 12l10 7Z',forward:'M19 5v14M6 5l10 7-10 7Z',
 repeat:'m16 2 4 4-4 4 M20 6H8Q3 6 3 11 M8 22l-4-4 4-4 M4 18h12q5 0 5-5',
 expand:'M3 9V4h6 M15 4h6v5 M21 15v5h-6 M9 20H3v-5',
 eye:'M1 12C7 2 17 2 23 12 17 22 7 22 1 12Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 pic:'M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M16.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 layers:'M2 7l10-5 10 5-10 5Z M2 12l10 5 10-5 M2 17l10 5 10-5',
 close:'M6 6l12 12 M6 18 18 6',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v8M8 12h8'
}
function icon(k){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true')
 s.innerHTML='<path d="'+glyph[k]+'" stroke="currentColor" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
 return s
}
document.querySelectorAll('[data-icon]').forEach(x=>x.replaceWith(icon(x.dataset.icon)))
function el(type,text,cl){const a=document.createElement(type);if(text!=null)a.textContent=text;if(cl)a.className=cl;return a}
function press(text,action,cl){const b=el('button',text,cl);b.onclick=action;return b}
function image(src,alt,lazy=false){const z=el('img');if(lazy) z.loading='lazy';z.alt=alt;z.src=src;return z}
function poster(id,n){return 'frame/'+id+'/'+n+'.webp'}
async function get(url,opts={}){const r=await fetch(url,opts);if(!r.ok)throw Error('无法载入 '+url);return r}
let catalog=[],pairs=[],selected,mode='compare',filter='全部',category='全部',variant,visible=[],active=[],task,loading,playing=false,loop=true,timer,pos=0,t0=0,start=0
const labels={'密集行人过街':'行人','动物横穿':'动物'}
const chooseLabel=c=>c.kind==='换底'?'换底':labels[c.group]
const variantMap={sign:[['gray','灰底 + 掩码'],['white','白底 + 掩码']],drum:[['g','仅换灰底'],['w','仅换白底'],['gray','灰底 + 掩码'],['white','白底 + 掩码']]}
const loaded=new Map()
async function decodeClip(id,signal){
 if(loaded.has(id)){const previous=loaded.get(id);loaded.delete(id);loaded.set(id,previous);return previous}
 const buffer=await (await get('pack/'+id+'.bin',{signal})).arrayBuffer()
 const dv=new DataView(buffer);let cursor=0
 const frames=[]
 try{
  while(cursor<dv.byteLength){
   if(signal.aborted)throw new DOMException('cancelled','AbortError')
   const size=dv.getUint32(cursor+4,true)+8
   if(size<20||cursor+size>buffer.byteLength)throw Error('预览帧不完整')
   const blob=new Blob([new Uint8Array(buffer,cursor,size)],{type:'image/webp'})
   frames.push(await createImageBitmap(blob));cursor+=size
  }
  if(frames.length!==57||signal.aborted)throw Error('帧数不匹配')
 }catch(e){frames.forEach(x=>x.close());throw e}
 loaded.set(id,frames)
 for(const [key,cache] of loaded){
  if(loaded.size<=3)break
  if(active.some(z=>z.id===key))continue
  loaded.delete(key);cache.forEach(b=>b.close())
 }
 return frames
}
function update(n){
 pos=n;$('seek').value=n;$('seek').style.setProperty('--pct',(n/56*100)+'%')
 $('time').textContent=(n/8).toFixed(2)+' s'
 $('frameNo').textContent='第 '+(n+1)+' / 57 帧'
}
function draw(n){
 update(n)
 for(const z of active)if(z.frames)z.ctx.drawImage(z.frames[n],0,0)
}
function waitState(text){
 $('wait').hidden=!text;$('wait').textContent=text||''
}
function stop(){
 cancelAnimationFrame(timer);playing=false
 $('play').replaceChildren(icon('play'));$('play').setAttribute('aria-label','播放')
}
function resetClock(){start=pos;t0=performance.now()}
function animate(t){
 if(!playing)return
 const f=start+Math.floor((Math.max(t-t0,0))*0.008*Number($('rate').value))
 if(!loop&&f>56){draw(56);stop();return}
 if(f%57!==pos)draw(f%57)
 timer=requestAnimationFrame(animate)
}
function play(){
 if(playing){stop();return}
 if(!active.length)return
 if(task.failed){showStage();return}
 if(pos===56)draw(0)
 playing=true;$('play').replaceChildren(icon('pause'));$('play').setAttribute('aria-label','暂停')
 const t=task
 if(!task.ready)waitState('正在准备同步回放…')
 loading.then(()=>{
  if(t!==task||!playing||!t.ready)return
  cancelAnimationFrame(timer);resetClock();timer=requestAnimationFrame(animate)
 })
}
function seek(n){
 stop();draw(Math.min(56,Math.max(0,n)))
 if(!task.ready&&!task.failed)waitState('正在读取画面…')
}
function pane(id,tag,label,accent){
 const box=el('div',null,'pane'),top=el('div',null,'vhead'+(accent?' accent':'')),link=el('a')
 link.href='media/'+id+'.mp4';link.download='drive-'+id+'.mp4';link.setAttribute('aria-label','下载'+tag+'视频');link.title='下载原始 MP4'
 link.append(icon('download'),'下载')
 top.append(el('b',tag),el('span',label),link)
 const screen=press('',play,'screen'),canvas=el('canvas')
 screen.setAttribute('aria-label','播放或暂停 '+tag);canvas.width=832;canvas.height=480
 screen.append(canvas);box.append(top,screen);$('players').append(box)
 active.push({id,ctx:canvas.getContext('2d',{alpha:false})})
}
function dispose(){stop();if(task)task.ctrl.abort();task=null;active=[]}
function showStage(){
 dispose();const t=task={ctrl:new AbortController(),ready:false,failed:false}
 const c=selected
 $('players').replaceChildren();$('stage').classList.toggle('single',!c.paired)
 waitState('');update(c.focus)
 if(c.kind==='换底'){
   pane(c.id+'-orig','优化前','原背景',false)
   pane(c.id+'-'+variant,'处理后',variantMap[c.id].find(x=>x[0]===variant)[1],true)
 }else if(c.paired){
   pane(c.id,'优化前','仅对象文本',false)
   pane(c.video,'优化后','对象文本 + '+c.refs.length+' 张参考图',true)
 }else pane(c.id,'原始成片',c.refs.length?'对象文本 + 参考图':'仅对象文本',true)
 const visibleNow=active
 for(const slot of visibleNow){
  const preview=image(poster(slot.id,c.focus),'')
  preview.decode().then(()=>{if(task===t&&!t.ready&&pos===c.focus)slot.ctx.drawImage(preview,0,0)}).catch(()=>{})
 }
 loading=Promise.all(visibleNow.map(x=>decodeClip(x.id,t.ctrl.signal))).then(all=>{
  if(task!==t)return
  visibleNow.forEach((z,i)=>z.frames=all[i]);t.ready=true;draw(pos);waitState('')
 }).catch(err=>{
  if(t!==task)return
  console.error(err);stop();t.failed=true;waitState('预览未载入，请点播放重试')
 })
}
function zoom(v){
 stop();$('big').src='media/'+v.src;$('zlabel').textContent=v.id+' · '+v.label
 $('saveImg').href='media/'+v.src;$('saveImg').download=v.src
 $('zoom').showModal()
}
function heading(text){const a=el('span',text);return a}
function describe(c){
 const bg=c.kind==='换底',isSign=c.id==='sign',isGray=['g','gray'].includes(variant),useMask=['gray','white'].includes(variant)
 $('variants').hidden=!bg
 $('variants').replaceChildren(...(bg?variantMap[c.id].map(([k,label])=>press(label,()=>{if(variant===k)return;variant=k;describe(c);showStage()},k===variant?'active':'')):[]))
 let explanation,see=c.remark,label=c.tag,refs=c.refs
 if(bg){
   refs=[c.refs[0],c.refs[isGray?1:2]]
   if(isSign){
    explanation='只处理导向牌和拖架的参考图，替换原背景并对前景加权。后方平地机的参考图、锥桶和交通轨迹保持不变。'
    see='原片右侧出现粉橙色天空。处理后这片偏色明显减轻，仍能看清左向灯阵与拖架。约 4 秒自车驶过时，支脚有轻微拖影。'
    label='天空偏色与牌面细节'
   }else{
    explanation=useMask?'在换底的同时，用掩码筛选参考图 token，并对粘贴区域做前景加权。切换到相同底色的「仅换底」可比较掩码的影响。':'保留压路机轮廓、主体像素和原图尺寸，只替换车外背景。参考图 token 与粘贴逻辑保持不变。'
    label='前钢轮和车尾'
    see=useMask?(isGray?'前钢轮看起来更像带轮毂的普通轮胎。约 4 至 6 秒，车尾出现拖挂状黑色结构。':'白底版保留了钢轮，但上方的罩壳变高。约 4 至 6 秒，车尾也能看到拖挂状结构。'):'原片中驾驶室边缘有重影，车轮下方有随车移动的碎石。只换底后这些干扰减轻，前钢轮得以保留。可以再切换掩码版查看车尾。'
   }
 }else if(c.paired){
   const who=refs.map(x=>x.id).join('、')
   explanation=c.group==='密集行人过街'?'给 '+who+' 分别绑定不同的全身行走照，其他行人沿用对象文本。观察相遇前后能否分清每个人。':'给目标动物绑定一张同物种、朝向与轨迹一致的侧身照。对比体态、行走方向和背景变化。'
 }else{
   explanation=c.text
   if(c.group==='鬼探头')see='从行人露出后开始观察，检查步态、与遮挡车的前后关系，以及后续动作有没有按要求发生。'
 }
 $('short').textContent=explanation
 $('observe').textContent=label;$('insight').textContent=see
 $('jump').replaceChildren(icon('target'),'定位 '+(c.focus/8).toFixed(2)+' s')
 $('refLabel').textContent=bg?'参考图处理前后':c.paired?'新增参考图':'参考条件'
 $('refHelp').hidden=!refs.length;$('refs').classList.toggle('wide',bg||refs.length===1)
 $('refs').replaceChildren(...refs.map(v=>{
  const b=press('',()=>zoom(v)),text=el('span')
  if(bg)text.append(el('b',v.label),'对象 '+v.id)
  else text.append(el('b','对象 '+v.id),v.label)
  b.append(image('media/'+v.src,v.label),text);return b
 }))
 if(!refs.length)$('refs').append(el('p','本条用对象文本描述外观与动作，没有绑定参考图。'))
 $('limit').textContent=bg?(isSign?'独立换底实验 · 换底和前景掩码同时改变，不能单独归因于底色。':'独立换底实验 · 原片和四版处理共用同一场景。选择不同版本，逐项观察主体轮廓与背景干扰。'):c.paired?'两版使用相同道路、轨迹、文本、权重和种子，运行硬件实例不同。观察来自抽帧复核，单例不能代表整体提升幅度。':'此场景只生成了一个版本，供查看成片与输入条件。'
 const rows=[['场景要求',c.text],['全局文本',c.scene],...c.objects.map(o=>['对象 '+o.id,o.text]),['视频规格','832 × 480 · 57 帧 · 8 fps'],['回放方式','网页同步显示同一时刻的 WebP 预览帧。下载可获取原始 MP4。']]
 $('details').replaceChildren(...rows.map(([title,txt])=>{const line=el('div');line.append(el('b',title),el('span',txt));return line}))
 $('conditionHint').textContent='480p　·　57 帧'
}
const groups=['密集行人过街','动物横穿','道路施工','异型工程车','车载异物掉落','鬼探头']
function route(c,newMode=mode){return '#'+newMode+'/'+c.id}
function setRoute(hash){if(location.hash===hash)render();else location.hash=hash}
function gallery(){
 const term=$('query').value.trim().toLowerCase()
 $('cats').replaceChildren(...['全部',...groups].map(g=>press(g,()=>{category=g;gallery()},category===g?'active':'')))
 const found=catalog.filter(c=>(category==='全部'||c.group===category)&&[c.no,c.group,c.text,c.title].join(' ').toLowerCase().includes(term))
 $('empty').hidden=found.length!==0
 $('grid').replaceChildren(...found.map(c=>{
   const card=el('a',null,'tile'),thumb=el('div',null,'thumb')
   card.href=route(c,'case')
   thumb.append(image(poster(c.video,c.focus),c.title,true),el('span',c.no),icon('play'))
   const caption=el('p'),meta=el('small');meta.append(c.group,el('span',c.paired?'前后对比':c.refs.length?'图文控制':'文本控制',c.paired?'tag':''))
   caption.append(meta,c.title);card.append(thumb,caption);return card
 }))
}
function drawList(){
 const rail=$('rail'),ab=mode==='compare'
 $('railTitle').textContent=ab?'对照案例':'场景列表'
 const opts=ab?['全部','行人','动物','换底']:[]
 $('filters').hidden=!ab
 $('filters').replaceChildren(...opts.map(k=>press(k,()=>{
   if(k===filter)return
   filter=k
   const first=pairs.find(c=>filter==='全部'||chooseLabel(c)===k)
   if(k==='全部'||chooseLabel(selected)===k)drawList()
   else setRoute(route(first))
 },filter===k?'active':'')))
 const items=ab?pairs.filter(c=>filter==='全部'||chooseLabel(c)===filter):groups.flatMap(g=>catalog.filter(c=>c.group===g))
 visible=items
 $('counter').textContent=(items.indexOf(selected)+1)+' / '+items.length
 rail.replaceChildren()
 if(!ab){
   const toGrid=press('返回全部场景',()=>setRoute('#gallery'),'toGrid')
   toGrid.prepend(icon('grid'));rail.append(toGrid)
 }
 let group=''
 for(const c of items){
  const g=c.kind==='换底'?'背景处理':c.group
  if(group!==g){group=g;const h=el('h3',g);h.append(el('span',items.filter(t=>(t.kind==='换底'?'背景处理':t.group)===g).length));rail.append(h)}
  const btn=press('',()=>setRoute(route(c)),'case'+(c===selected?' selected':''))
  const meta=el('div',null,'meta')
  meta.append(el('small',c.kind==='换底'?'独立实验 '+c.no:'NO. '+c.no),el('b',c.title))
  btn.id='row'+c.id;btn.append(image(poster(c.video,c.focus),c.title,true),meta)
  if(c===selected)btn.setAttribute('aria-current','true')
  rail.append(btn)
 }
 const item=$('row'+selected.id)
 if(rail.scrollHeight>rail.clientHeight){
  const y=item.getBoundingClientRect().top-rail.getBoundingClientRect().top
  if(y<0||y+item.offsetHeight>rail.clientHeight)rail.scrollTop+=y-rail.clientHeight*.42
 }
}
function render(){
 const [page,id]=location.hash.slice(1).split('/')
 mode=['case','gallery'].includes(page)?page:'compare'
 const full=mode==='gallery'
 $('library').classList.toggle('active',mode!=='compare')
 $('comparison').classList.toggle('active',mode==='compare')
 $('catalog').hidden=!full;$('viewer').hidden=full
 if(full){dispose();gallery();window.scrollTo(0,0);return}
 const ab=mode==='compare'
 selected=(ab?pairs:catalog).find(x=>x.id===id)||(ab?pairs[0]:catalog[0])
 if(filter!=='全部'&&chooseLabel(selected)!==filter)filter='全部'
 if(ab)$('comparison').href=route(selected)
 variant=variantMap[selected.id]?.[0]?.[0]
 $('title').textContent=selected.title
 const label=selected.kind==='换底'?'独立实验 '+selected.no:'NO. '+selected.no
 $('crumb').replaceChildren(label,el('span'),selected.group,el('span'),el('em',selected.kind==='换底'?'背景处理':selected.paired?'补充参考图':'单版成片'))
 $('inputs').open=false
 drawList();describe(selected);showStage();window.scrollTo(0,0)
}
function move(by){
 const idx=(visible.indexOf(selected)+by+visible.length)%visible.length
 setRoute(route(visible[idx]))
}
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1)
$('query').oninput=gallery
$('play').onclick=play
$('back').onclick=()=>seek(pos-1);$('forward').onclick=()=>seek(pos+1)
$('jump').onclick=()=>seek(selected.focus)
$('seek').oninput=e=>seek(+e.target.value)
$('rate').onchange=resetClock
$('repeat').onclick=()=>{loop=!loop;$('repeat').classList.toggle('on',loop);$('repeat').setAttribute('aria-pressed',String(loop))}
$('explain').onclick=()=>{stop();$('methods').showModal()}
$('full').onclick=async()=>{
 const x=$('stage')
 if(document.fullscreenElement){await document.exitFullscreen();return}
 if(x.classList.contains('expanded')){x.classList.remove('expanded');return}
 try{await x.requestFullscreen()}catch(e){x.classList.add('expanded')}
}
document.querySelectorAll('[data-close],#methods a').forEach(b=>b.onclick=()=>b.closest('dialog').close())
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{
 if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}
}))
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('stage').classList.remove('expanded')
 if(!task||document.querySelector('dialog[open]')||['INPUT','SELECT','SUMMARY'].includes(e.target.tagName)||e.altKey||e.metaKey||e.ctrlKey)return
 if(e.code==='Space'&&!e.repeat){e.preventDefault();play()}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(pos+(e.key==='ArrowRight'?1:-1))}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
get('data.json').then(r=>r.json()).then(data=>{
 catalog=data.cases
 pairs=[...groups.slice(0,2).flatMap(g=>catalog.filter(c=>c.group===g&&c.paired)),...data.background]
 window.addEventListener('hashchange',render);render()
}).catch(e=>{console.error(e);$('failure').hidden=false})
