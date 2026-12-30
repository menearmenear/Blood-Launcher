const $=s=>document.querySelector(s),main=$('main'),flow=BloodFlow($('#fluid'),!!window.testing)
const hud=wetGlass($("#wet"))
let api,data,page='Home',busy=false,theme,stats={},ver=[],generation=0
const icons={
 Home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
 Instances:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22',
 Modpacks:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 Mods:'M3 4H10V2H14V4H21V10H17V14H21V21H14V18H10V21H3Z',
 'Resource Packs':'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 Shaders:'M12 2V22M2 12H22M5 5L19 19M19 5L5 19M12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6',
 Screenshots:'M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M16 8H17',
 Downloads:'M12 3V16M6 10L12 16L18 10M3 16V21H21V16',
 Performance:'M2 13H7L10 4L14 20L17 13H22',
 'Blood Studio':'M5 3V8M5 12V21M3 8H7V12H3ZM12 3V14M10 14H14V18H10ZM12 18V21M19 3V6M17 6H21V10H17ZM19 10V21',
 Accounts:'M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3M4 21Q4 14 12 14T20 21',
 Settings:'M12 2L21 7V17L12 22L3 17V7ZM12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8'}
const presets={'Pure Blood':['#d5091a','#490008'],'Blood Moon':['#ff5959','#44030c'],'Liquid Obsidian':['#888998','#1a1b26'],Hellfire:['#ff8622','#b71603'],Void:['#9343ff','#240443'],Arctic:['#72faff','#004687'],Toxic:['#92ff36','#026a38'],'Liquid Gold':['#ffdf81','#975205'],Galaxy:['#fd5ac4','#3022a1'],Minimal:['#995666','#381423']}
const defaults={schema:1,drops:true,splash:1,primary:'#d5091a',secondary:'#490008',accent:'#d90429',grid:128,fps:60,iterations:10,viscosity:.58,turbulence:.54,strength:1,decay:.977,density:1,bloom:.18,lighting:1,opacity:1,speed:1,gloss:1,refraction:1,trail:.78,round:16,glass:.78,size:14,compact:false,still:false}
const ranges={splash:[.25,2],grid:[64,320,32],fps:[15,144,1],iterations:[2,32,1],viscosity:[0,1],turbulence:[0,4],strength:[0,3],decay:[.9,.999,.001],density:[0,3],bloom:[0,2],lighting:[0,3],opacity:[0,1],speed:[.1,2],gloss:[0,3],refraction:[0,4],trail:[0,.95],round:[0,30,1],glass:[.15,1],size:[12,18,1]}
function apply(raw){
 let o={...defaults}
 if(raw?.schema===1)for(let k in o){
   let v=raw[k],r=ranges[k]
   if(r&&Number.isFinite(v)&&v>=r[0]&&v<=r[1])o[k]=v
   if(typeof o[k]=='string'&&/^#[0-9a-f]{6}$/i.test(v))o[k]=v
   if(typeof o[k]=='boolean'&&typeof v=='boolean')o[k]=v
 }
 theme=o;flow.apply(o);hud.configure(o)
 let s=document.documentElement.style
 s.setProperty('--accent',o.accent);s.setProperty('--round',o.round+'px');s.setProperty('--glass',o.glass);s.fontSize=o.size+'px'
 document.body.className=(o.still?'still ':'')+(o.compact?'compact':'')
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const btn=(label,code,cls='')=>`<button class="${cls}" onclick="${esc(code)}">${label}</button>`
const field=(id,title,v='',extra='')=>`<label>${title}<input id="${id}" value="${esc(v)}" ${extra}></label>`
const row=s=>'<div class="row">'+s+'</div>',grid=s=>'<div class="grid">'+s+'</div>',box=s=>'<div class="panel stack">'+s+'</div>'
const current=()=>data.instances[0],sub=p=>esc(p.version)+' &nbsp;·&nbsp; '+esc(p.loader.toUpperCase())
const folder=(k,title)=>btn(title+' ↗',`api.folder('${k}')`)
const duration=s=>Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m'
function closeApp(){if(busy)alert('Wait for the current task or game to finish. You can minimize this window.');else api.window('close')}
async function act(op,x=null,dest=page){
 if(busy)return
 busy=true;flow.pulse(.35,.44)
 let old=page
 try{
  let err=await api.action(op,x)
  data=await api.state()
  if(err)alert(err)
  else if(page==old)go(dest)
 }finally{busy=false;tick()}
}
function art(){
 const c=$('#land'),g=c.getContext('2d'),w=c.width=480,h=c.height=190
 let seed=92,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function rect(color,x,y,a,b){g.fillStyle=color;g.fillRect(x|0,y|0,a,b)}
 let sky=g.createLinearGradient(0,0,0,140)
 ;['#24152f','#892343','#fd4946','#ffad70'].forEach((s,i)=>sky.addColorStop(i/3,s))
 rect(sky,0,0,w,h)
 for(let i=0;i<110;i++)rect('#ffc6bc88',rand()*w,rand()*55,1,1)
 let sun=g.createRadialGradient(336,72,12,336,72,70)
 sun.addColorStop(0,'#ffdc8c');sun.addColorStop(1,'#ff493000');rect(sun,250,0,175,160)
 rect('#fff1bd',316,52,40,40)
 for(let i=0;i<30;i++)rect('#ffac992c',rand()*w,rand()*85,rand()*60+10,rand()*4+1)
 for(let j=0;j<4;j++){
  let color=['#ad3846','#74243b','#36172c','#130f1e'][j]
  for(let x=0;x<w;x+=4){
   let y=4*Math.floor((76+j*25+18*Math.sin(x/37+j*2)+9*Math.sin(x/14+j)+rand()*6-42*Math.max(0,1-Math.abs(x-420)/65))/4)
   rect(color,x,y,4,200)
   rect(['#e45b53','#a13447','#5a1d35','#331329'][j],x,y,4,2)
   if(j>=2&&rand()<.21){
    let a=3+Math.floor(rand()*5)
    rect(color,x,y-a*4,2,a*5)
    for(let l=0;l<a;l++)rect(color,x-l-1,y-a*5+l*4,l*2+4,5)
   }
  }
  if(j==2){rect('#8f3045',0,134,w,55);for(let i=0;i<250;i++)rect('#ff846866',rand()*w,134+rand()*38,rand()*16,1)}
 }
}
function cards(){return grid(data.instances.map((p,i)=>btn('<small class="hot">'+(i?'Select':'Selected')+'</small><strong>'+esc(p.name)+'</strong><span class="muted">'+sub(p)+'</span>',`act('select','${p.id}')`,'tile '+(i?'':'selected'))).join(''))}
function editor(p,fresh){
 return box('<h2>'+(fresh?'Create instance':'Instance settings')+'</h2>'+grid(field('name','Name',fresh?'New world':p.name)+field('version','Minecraft version',p.version,'list="versions"')+'<datalist id="versions"></datalist><label>Mod loader<select id="loader">'+['vanilla','fabric','quilt','forge','neoforge'].map(k=>'<option '+(k==p.loader?'selected':'')+'>'+k+'</option>').join('')+'</select></label>'+field('build','Loader build · empty for latest',p.build)+field('memory','RAM in MiB',p.memory,'type="number"')+field('java','Java path · empty for managed',p.java)+field('width','Width',p.width)+field('height','Height',p.height))+row(btn('Save instance',`saveInstance('${fresh?'new':'edit'}')`,'primary')+btn('Load official versions','versions()')+btn('Cancel',"go('Instances')"))+'<div id="catalog"></div>')
}
async function versions(){
 let el=$('#catalog');el.textContent='Retrieving manifest…'
 try{
 ver=await api.versions()
 if(!el.isConnected)return
 $('#versions').innerHTML=ver.map(([id,t])=>`<option value="${esc(id)}">${esc(t)}</option>`).join('')
 el.innerHTML='<select onchange="document.querySelector(\'#version\').value=this.value"><option disabled selected>Select release, snapshot or historical build</option>'+ver.map(([id,t])=>`<option value="${esc(id)}">${esc(id)} · ${esc(t)}</option>`).join('')+'</select>'
 }catch{el.textContent='Manifest unavailable. Check your connection.'}
}
function saveInstance(op){
 let x={}
 for(let k of ['name','version','loader','build','java','memory','width','height'])x[k]=['memory','width','height'].includes(k)?Number($('#'+k).value):$('#'+k).value.trim()
 act(op,x,'Instances')
}
const kinds={Mods:'mod',Modpacks:'modpack','Resource Packs':'resourcepack',Shaders:'shader'}
async function search(){
 let el=$('#results'),kind=kinds[page]
 el.textContent='Searching Modrinth…'
 try{
 let hits=await api.search($('#query').value,kind)
 el.innerHTML=hits.map(i=>box('<h3>'+esc(i.title)+'</h3><p>'+esc(i.text)+'</p>'+row('<small>'+Number(i.count).toLocaleString()+' downloads</small>'+btn('Install',`install('${encodeURIComponent(i.id).replaceAll("'","")}','${kind}')`)))).join('')||'No matching projects.'
 }catch{el.textContent='Modrinth search failed.'}
}
function install(id,kind){if(confirm('Install this project and required mod dependencies? Mods can run code on your computer. Only install projects you trust.'))act('install',{id,kind})}
function preview(){
 document.body.classList.toggle('preview')
 flow.pulse(.6,.45)
}
function studio(){
 let inputs=''
 for(let [k,v] of Object.entries(theme)){
 if(k=='schema')continue
 let r=ranges[k],type=r?'range':typeof v=='boolean'?'checkbox':'color'
 inputs+=`<label>${({drops:'HUD droplets',splash:'Splash intensity',still:'Reduced motion',compact:'Compact sidebar',grid:'Resolution',fps:'Frame cap',decay:'Density retention',size:'Font size',round:'Corner radius',glass:'Panel opacity'}[k]||k[0].toUpperCase()+k.slice(1))} <output>${r?v:''}</output><input type="${type}" ${r?'min="'+r[0]+'" max="'+r[1]+'" step="'+(r[2]||.01)+'"':''} value="${v}" ${v===true?'checked':''} oninput="tune(this,'${k}')"></label>`
 }
 return row(btn('Preview fluid','preview()')+btn('Save theme',"act('theme',theme)",'primary')+btn('Export JSON',"exportPreset()")+'<label>Import JSON <input type="file" accept=".json" onchange="importPreset(this)"></label>'+btn('Reset',"apply(defaults);go(page)"))+row(Object.keys(presets).map((k,i)=>btn('<span style="color:'+presets[k][0]+'">●</span>'+k,'preset('+i+')')).join(''))+box(grid(inputs))
}
function tune(el,k){let v=el.type=='checkbox'?el.checked:el.type=='range'?+el.value:el.value;apply({...theme,[k]:v});if(ranges[k])el.previousElementSibling.value=v}
function preset(i){let [primary,secondary]=Object.values(presets)[i];apply({...theme,primary,secondary,accent:primary,turbulence:i==3?3:i==9?.1:1,opacity:i==9?.3:.84,viscosity:i==0?.55:.18});go(page)}
async function exportPreset(){await act('theme',theme);await api.export_theme()}
async function importPreset(el){try{let f=el.files[0];if(f.size>4000)throw Error();let o=JSON.parse(await f.text());if(o.schema!==1)throw Error();apply(o);go(page)}catch{alert('Invalid theme file.')}}
function go(name,mode){
 page=name;generation++;flow.pulse()
 let p=current(),s='',title=name
 $('nav').innerHTML=Object.entries(icons).map(([k,d],i)=>(i==2?'<small>Library</small>':i==7?'<small>System</small>':'')+btn(`<svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${k}</span>`,`go('${k}')`,name==k?'active':'')).join('')
 $('#user').innerHTML='◉ <span>'+esc(data.user||'Sign in')+'</span>'
 if(name=='Home'){
 title='Dashboard'
 s=`<div class="hero"><canvas id="land"></canvas><div><small class="hot">Minecraft &nbsp; / &nbsp; Java Edition</small><h1>${esc(p.name)}</h1><p>${sub(p)} &nbsp; · &nbsp; ${p.memory} MiB</p>${row(btn('▶ &nbsp; Play',data.user?"act('play',null,'Downloads')":"go('Accounts')",'primary play')+btn('Configure',"go('Instances','edit')"))}</div></div>`+
 grid([['Playtime',duration(p.seconds)],['Instances',data.instances.length],['Local mods',data.mods.filter(x=>x.endsWith('.jar')).length]].map(([k,v])=>box('<small class="muted">'+k+'</small><h2>'+v+'</h2>')).join(''))+
 '<div class="row spread"><h2>Your instances</h2>'+btn('+ New instance',"go('Instances','new')")+'</div>'+cards()
 }else if(name=='Instances'){
 s=mode?editor(p,mode=='new'):row(btn('+ New instance',"go(page,'new')",'primary')+btn('Edit',"go(page,'edit')")+btn('Duplicate',"act('duplicate')")+folder('','Open folder')+folder('saves','Worlds'))+cards()+box('<h2>'+esc(p.name)+'</h2>'+row(btn('Install / repair',"act('prepare',null,'Downloads')")+btn('Back up files',"if(!data.backup||confirm('Replace existing backup?'))act('backup')")+(data.backup?btn('Restore as copy',"act('restore')"):'')+folder('backups','Backups')))
 }else if(kinds[name]){
 let key={Mods:'mods',Shaders:'shaderpacks','Resource Packs':'resourcepacks',Modpacks:''}[name]
 s=row('<input class="grow" id="query" placeholder="Search Modrinth" onkeydown="if(event.key===\'Enter\')search()">'+btn('Search','search()','primary')+folder(key,'Folder'))+'<p>'+esc(p.name)+' · '+sub(p)+(name=='Mods'&&p.loader=='vanilla'?' · Select a mod loader first.':'')+'</p><div class="grid" id="results"></div>'
 if(name=='Mods')s+=data.mods.map((m,i)=>row('<strong class="grow">'+esc(m)+'</strong>'+btn(m.endsWith('.disabled')?'Enable':'Disable',`act('toggle',data.mods[${i}])`))).join('')
 }else if(name=='Screenshots'){
 s=folder('screenshots','Screenshots')+'<div class="grid" id="pics"></div>'
 api.pictures().then(a=>{if($('#pics'))$('#pics').innerHTML=a.map(x=>'<img src="data:image/png;base64,'+x+'">').join('')||'No screenshots yet.'})
 }else if(name=='Accounts'){
 s=box('<h2>'+esc(data.user||'Microsoft sign-in')+'</h2><p>Use an approved Minecraft Java public client ID with the desktop redirect http://localhost:48731/. You’ll sign in through Microsoft in your browser. Never enter a password here.</p>'+field('client','Application (client) ID',data.client)+row(btn('Sign in with Microsoft',"act('signin',$('#client').value.trim(),'Home')",'primary')+(data.user?btn('Sign out',"act('logout')"):'')))
 }else if(name=='Performance'){
 s='<div class="grid" id="metrics"></div>'+box('<h2>BloodFlow profiles</h2>'+row(['Potato PC','Balanced','High Performance','Maximum FPS','Cinematic'].map((k,i)=>btn(k,`apply({...theme,grid:data.grids[${i}],fps:[24,60,90,144,60][${i}],iterations:[4,10,14,6,20][${i}]});act('theme',theme)`)).join(''))+'<p>Recommended game memory · '+data.ram+' MiB. Render time measures CPU submission. Frame caps depend on the display.</p>')
 }else if(name=='Downloads'){
 s=row(btn('Install / repair',"act('prepare')",'primary')+folder('crash-reports','Crash reports'))+'<pre id="log"></pre>'
 }else if(name=='Blood Studio')s=studio()
 else s=box('<h2>Blood Launcher &nbsp; 0.1.0</h2><p>Power in every drop.</p>'+row(btn('Toggle sidebar',"apply({...theme,compact:!theme.compact});act('theme',theme)")+btn('Toggle fullscreen',"api.window('full')")+btn('Reduced motion · '+(theme.still?'on':'off'),"apply({...theme,still:!theme.still});act('theme',theme)"))+'<p>Ctrl + B toggles the sidebar. F11 toggles fullscreen. Escape returns to Home.</p>')
 main.innerHTML='<section class="stack"><div class="row spread"><h1>'+title+'</h1><small class="muted">Blood &nbsp; / &nbsp; 0.1</small></div>'+s+'</section>'
 main.scrollTop=0;if($('#land'))art();renderStats()
}
function renderStats(){
 let i=flow.info(),s=stats
 if($('#metrics'))$('#metrics').innerHTML=Object.entries({'System CPU':s.cpu+'%','Memory':s.memory+'%','Disk free':s.free+' GiB','Java RAM':s.java+' MiB','Session':duration(s.elapsed||0),'Renderer':i.backend,'Fluid FPS':theme.still?'Off':i.fps,'Submit':i.ms+' ms'}).map(([k,v])=>box('<small>'+k+'</small><h2>'+v+'</h2>')).join('')
 if($('#log')){$('#log').textContent=(s.log||[]).join('\n')||'No tasks yet.';$('#log').scrollTop=$('#log').scrollHeight}
 let play=$('.play');if(play){play.disabled=busy;play.textContent=busy?'Working…':'▶  Play'}
}
async function tick(){
 stats=await api.tick()
 $('#status').textContent=stats.status
 let bar=$('progress');bar.hidden=!stats.busy
 if(stats.maximum){bar.max=stats.maximum;bar.value=stats.progress}else bar.removeAttribute('value')
 renderStats()
}
function smokePages(){let a=[];for(let k of Object.keys(icons)){go(k);a.push([k,main.scrollWidth<=main.clientWidth])}go('Instances','edit');go('Home');return a}
addEventListener('keydown',e=>{if(e.key=='Escape'){if(document.body.classList.contains('preview'))preview();else go('Home')};if(e.key=='F11'){e.preventDefault();api.window('full')}if(e.ctrlKey&&e.key=='b'){apply({...theme,compact:!theme.compact});act('theme',theme)}})
addEventListener('pywebviewready',async()=>{api=pywebview.api;data=await api.state();apply(data.theme);go('Home');await tick();setInterval(tick,1000);window.ready=true;hud.burst(38,48,false)})
