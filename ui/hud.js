// Transparent desktop-space fluid layer. Pinned film, ligament breakup and airborne beads.
function wetGlass(canvas){
 const ctx=canvas.getContext('2d'),pi=Math.PI,rand=Math.random
 let W,H,dpr,frame=0,prev=0,beads=[],pins=[],rings=[],edges=[],power=1,color='#db001c',enabled=true
 function resize(){
   W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio,2)
   canvas.width=W*dpr;canvas.height=H*dpr
   ctx.setTransform(dpr,0,0,dpr,0,0)
 }
 resize();addEventListener('resize',resize)
 function geometry(){
   edges=[...document.querySelectorAll('.panel,.hero,.tile,main .primary,footer,header')].map(el=>{
     let b=el.getBoundingClientRect()
     return {x:b.left,end:b.right,y:el.tagName=='HEADER'?b.bottom:b.top}
   }).filter(b=>b.y>48&&b.y<H)
 }
 const clamp=v=>Math.min(1,Math.max(0,v))
 function start(){if(!frame&&enabled){prev=performance.now();frame=requestAnimationFrame(draw)}}
 function bead(x,y,vx,vy,r,bounce=0){
   if(beads.length<140)beads.push({x,y,vx,vy,r,bounce,age:0})
 }
 function pin(x,y,r,hold=1,depth=0){
   if(pins.length>=36)return
   let near=pins.find(p=>Math.abs(p.x-x)<10&&Math.abs(p.y-y)<4&&!p.released)
   if(near){near.r=Math.min(9,Math.hypot(near.r,r));near.hold*=.83;return}
   pins.push({x,y,r,age:0,hold,depth,sway:rand()*6})
   start()
 }
 function spray(x,y,n,force,bounce=0){
   for(let i=0;i<n;i++){
     let a=pi*(.08+rand()*.84),speed=(65+rand()*230)*force
     bead(x+(rand()-.5)*10,y,Math.cos(a)*speed,-Math.sin(a)*speed,1.1+rand()**2*4.3,bounce)
   }
 }
 // A curved white reflection sits on a darker contact shadow and a translucent red rim.
 function lens(x,y,r,angle=0,stretch=1){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r/Math.sqrt(stretch),r*stretch)
   ctx.fillStyle='#06000688';ctx.beginPath();ctx.ellipse(.12,.22,1.08,1.03,0,0,pi*2);ctx.fill()
   let g=ctx.createRadialGradient(.14,-.28,.04,0,0,1.06)
   g.addColorStop(0,'#290007');g.addColorStop(.54,'#62000c');g.addColorStop(.85,color);g.addColorStop(1,'#42000b')
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,pi*2);ctx.fill()
   ctx.lineCap='round';ctx.lineWidth=.19;ctx.strokeStyle='#ffdfdcbf';ctx.beginPath();ctx.arc(-.07,-.04,.64,3.56,4.53);ctx.stroke()
   ctx.fillStyle='#ffcebfbb';ctx.beginPath();ctx.ellipse(.32,.69,.21,.08,-.44,0,pi*2);ctx.fill()
   ctx.restore()
 }
 function film(p){
   let {x,y,r,age,hold}=p
   let f=clamp(age/hold),shrink=clamp(1-(age-hold)*1.65)
   let radius=r*(.4+.6*clamp(age*8))*shrink
   let spread=radius*(2.6+Math.sin(f*pi)*1.2)
   let length=radius*(.54+f*f*2.7+f**10*2)
   let neck=radius*(.85-.74*f)
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(age*3+p.sway)*.045)
   let g=ctx.createLinearGradient(-radius,0,radius,0)
   g.addColorStop(0,'#70000b');g.addColorStop(.17,color);g.addColorStop(.4,'#820010');g.addColorStop(.79,'#310008');g.addColorStop(1,color)
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-spread,0)
   ctx.bezierCurveTo(-spread*.54,-radius*.48,spread*.36,-radius*.37,spread,0)
   ctx.bezierCurveTo(neck,1,neck,length*.2,neck,length)
   ctx.lineTo(-neck,length)
   ctx.bezierCurveTo(-neck,length*.48,-neck,1,-spread,0);ctx.fill()
   ctx.strokeStyle='#ffafa486';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-spread*.59,-.1);ctx.quadraticCurveTo(-neck,0,-neck*.72,length*.75);ctx.stroke()
   if(!p.released)lens(0,length,radius*(.45+.55*f),0,1.12)
   ctx.restore()
 }
 function draw(now){
   frame=0
   let dt=Math.min(.04,(now-prev)*.001);prev=now
   ctx.clearRect(0,0,W,H)
   if(!enabled)return
   for(let q of rings){
     q.t+=dt;let t=clamp(q.t/q.duration)
     let r=q.r*(1-(1-t)**3)
     ctx.save();ctx.translate(q.x,q.y);ctx.scale(1,.67)
     ctx.globalAlpha=(1-t)**2*.84
     let g=ctx.createRadialGradient(0,0,0,0,0,r+1)
     g.addColorStop(0,'#66000900');g.addColorStop(.7,'#76000011');g.addColorStop(.96,color);g.addColorStop(1,'#ffb1a155')
     ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,pi*2);ctx.fill();ctx.restore()
   }
   rings=rings.filter(q=>q.t<q.duration)
   for(let p of pins){
     p.age+=dt
     if(p.age>=p.hold&&!p.released){
       p.released=true
       bead(p.x,p.y+p.r*5.2,Math.sin(p.sway)*10,52,p.r,p.depth+1)
       bead(p.x,p.y+p.r*3.3,0,15,p.r*.32,2)
     }
     film(p)
   }
   pins=pins.filter(p=>p.age<p.hold+.58)
   for(let b of beads){
     b.age+=dt
     let old=b.y
     b.vy+=dt*710;b.vx*=Math.exp(-dt*1.1);b.x+=b.vx*dt;b.y+=b.vy*dt
     let hit=b.bounce<2&&b.vy>0&&edges.find(s=>old<s.y&&b.y>=s.y&&b.x>s.x+3&&b.x<s.end-3)
     if(hit&&b.r>2){
       pin(b.x,hit.y,b.r,.55+rand()*1.25,b.bounce)
       if(b.vy>250)spray(b.x,hit.y,3,.34,2)
       b.dead=true;continue
     }
     let speed=Math.hypot(b.vx,b.vy)
     lens(b.x,b.y,b.r,Math.atan2(-b.vx,b.vy),Math.min(2.55,1+speed*.0028))
   }
   beads=beads.filter(b=>!b.dead&&b.y<H+20&&b.x>-20&&b.x<W+20&&b.age<3)
   if(beads.length||pins.length||rings.length)frame=requestAnimationFrame(draw)
 }
 function burst(x,y,large=false,box=null){
   if(!enabled)return
   geometry()
   spray(x,y,Math.ceil((large?31:11)*power),large?1.68:1)
   rings.push({x,y,r:large?Math.hypot(W,H)*.8:115,t:0,duration:large?.94:.48})
   if(box){
     for(let i=0;i<(large?5:2);i++)pin(box.left+box.width*(.1+.8*rand()),box.bottom,2+rand()*4,.38+rand()*.9)
   }
   for(let i=0;i<(large?8:2);i++)pin(large?W*(.08+.84*rand()):Math.min(W-8,Math.max(8,x+(rand()-.5)*182)),54,2+rand()*4,.58+rand()*1.05)
   setTimeout(geometry,140);start()
 }
 addEventListener('click',e=>{
   let b=e.target.closest('button')
   if(!b||!enabled||b.closest('header'))return
   let box=b.getBoundingClientRect()
   let x=e.detail?e.clientX:box.left+box.width*.5,y=e.detail?e.clientY:box.top+box.height*.5
   burst(x,y,b.classList.contains('play'),box)
   b.animate([{scale:1},{scale:.93,filter:'brightness(1.42)'},{scale:1.04},{scale:1}],{duration:365,easing:'ease-out'})
 },true)
 let lastHover=0
 addEventListener('pointerover',e=>{
   let b=e.target.closest('button')
   if(!enabled||!b||b.closest('header')||performance.now()-lastHover<360)return
   lastHover=performance.now()
   let box=b.getBoundingClientRect()
   pin(box.left+box.width*.76,box.bottom,2.8,.78)
   if(b.classList.contains('play'))pin(box.left+box.width*.21,box.bottom,4.4,1.16)
 })
 addEventListener('scroll',()=>{geometry()},true)
 return {burst,configure(o){
   enabled=!o.still&&o.drops;power=o.splash;color=o.primary
   if(!enabled){beads=[];rings=[];pins=[];ctx.clearRect(0,0,W,H)}
 },state:()=>[beads.length,pins.length,rings.length]}
}
