function BloodFlow(canvas,testing=false){
 let gl,prog,N,field,pressure,source=[.67,.54,0,0],kick=1,t=0,last=0,lastRate=0,count=0,fps=0,ms=0,error='',cfg
 const api={capture:()=>canvas.toDataURL("image/jpeg",.9).split(",")[1],info:()=>({fps,ms,error,grid:N,backend:gl&&!error?'WebGL 2':'Static'}),pulse:(x=.65,y=.5)=>{source=[x,y,0,0];kick=1},apply:c=>{cfg=c}}
 try{
 gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:testing})
 if(!gl||!gl.getExtension('EXT_color_buffer_float')||!gl.getExtension('OES_texture_float_linear'))throw Error('Float textures unavailable')
 const shader=(type,src)=>{
   const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   return s
 }
 prog=gl.createProgram()
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,`
 out vec2 uv;
 void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`))
 gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv;out vec4 col;
 uniform sampler2D f,p;
 uniform int pass;
 uniform vec4 mouse,params,light,style;
 uniform vec3 a,b;
 uniform float h,time,shock,dt;
 #define F(q) texture(f,q)
 #define P(q) texture(p,q)
 // Distorted film thickness. Long coherent folds ride on the advected field.
 float fold(vec2 q){
   return sin(q.x+sin(q.y*1.3))+sin(q.y+.47*cos(q.x*1.8))*.65;
 }
 float merge(float a0,float b0){
   float h0=max(.046-abs(a0-b0),0.)/.046;
   return max(a0,b0)+h0*h0*.0115;
 }
 float bead(vec2 q,float count,float bias){
   vec2 cell=q*vec2(1.56,1.)*count;
   vec2 id=floor(cell);
   vec3 seed=fract(sin(vec3(dot(id,vec2(41.3,17.7)),dot(id,vec2(71.1,19.8)),dot(id,vec2(26.7,5.1))))*971.13);
   vec2 delta=fract(cell)-(.21+.58*seed.yz);
   float radius=.029+.115*pow(fract(seed.x*7.1),3.);
   return seed.x>bias ? .19*(1.-dot(delta,delta)/(radius*radius)) : -.32;
 }
 void main(){
 vec2 x=vec2(h,0),y=x.yx;
 vec4 c=F(uv),l=F(uv-x),r=F(uv+x),u=F(uv+y),d=F(uv-y);
 if(pass==0){
 vec2 v=uv-h*c.xy*dt;
 vec4 n=F(v);
 vec2 g=vec2(abs(r.w)-abs(l.w),abs(u.w)-abs(d.w));
 vec2 force=vec2(g.y,-g.x)*c.w/(length(g)+.001);
 n.xy=mix(n.xy,(l+r+u+d).xy*.25,params.x)*pow(.985,dt);
 n.xy+=dt*(.18*force+params.y*.035*vec2(sin(uv.y*18.+time),cos(uv.x*22.-time*.8)));
 vec2 q=uv-mouse.xy;q.x*=1.5;
 float k=exp(-dot(q,q)*340.);
 // Curvature and adhesion pull the film back together. Thick areas creep down the glass.
 float lap=l.z+r.z+u.z+d.z-4.*c.z;
 n.xy+=dt*(.14*lap*vec2(l.z-r.z,d.z-u.z)-vec2(0.,.009*min(c.z,1.)));
 n.xy*=1.-.032*params.x*min(c.z,1.);
 n.xy+=params.z*(mouse.zw*k+shock*q*exp(-dot(q,q)*55.)*29.);
 n.z=mix(n.z,(l.z+r.z+d.z+u.z)*.25,.035*params.x)*pow(params.w,dt)+k*(length(mouse.zw)*.24+shock)*light.x;
 float wave=.28+.14*sin(uv.x*6.+time*.19)+.055*sin(uv.x*11.-time*.15);
 float vein=exp(-abs(uv.y-wave)*18.);
 n.z+=.021*dt*vein*light.x;
 n.w=(r.y-l.y-u.x+d.x)*.5;
 col=clamp(n,vec4(-3,-3,0,-4),vec4(3,3,2,4));
 }else if(pass==1){
 col=vec4(0.,.5*(r.x-l.x+u.y-d.y),0,1);
 }else if(pass==2){
 col=vec4(.25*(P(uv-x).x+P(uv+x).x+P(uv-y).x+P(uv+y).x-P(uv).y),P(uv).y,0,1);
 }else if(pass==3){
 c.xy-=.5*vec2(P(uv+x).x-P(uv-x).x,P(uv+y).x-P(uv-y).x);
 if(min(uv.x,1.-uv.x)<h)c.x=0.;
 if(min(uv.y,1.-uv.y)<h)c.y=0.;
 col=c;
 }else{
 vec2 g=vec2(r.z-l.z,u.z-d.z);
 vec2 q=uv+style.y*.012*g+.012*c.xy;
 float phase=time*.14;
 float swirl=fold(q*vec2(8.,5.)+phase);
 float ridges=fold(q*vec2(21.,14.)+swirl*1.8-phase);
 float fine=fold(q*vec2(46.,29.)+ridges+phase);
 float surface=.22+.135*sin(6.*q.x+phase)+.075*sin(q.x*11.-phase)+.055*swirl+.022*ridges+.005*fine;
 float pool=surface-q.y;
 float z=F(uv+g*.018*style.y).z;
 float mass=pool*2.1+.39*z+.028*ridges;
 // Scattered satellite beads reside just above the moving wet edge.
 mass=merge(mass,.46*z-.19+.033*swirl);
 float drops=max(bead(q+swirl*.011,7.,.79),bead(q+swirl*.012,17.,.895));
 mass=merge(mass,drops);
 float wet=smoothstep(.001,.016,mass);
 float film=1.-exp(-max(0.,mass)*11.);
 float height=film*(.86+.074*swirl+.048*ridges+.013*fine+.1*z);
 vec2 slope=vec2(dFdx(height),dFdy(height))*vec2(1150.,760.);
 vec3 norm=normalize(vec3(-slope*style.x*.12,1.));
 vec3 ray=reflect(vec3(0,0,-1),norm);
 float fres=pow(1.-norm.z,2.);
 float strip=exp(-abs(ray.y-.66+.16*ray.x)*14.)*smoothstep(-.95,.45,ray.x);
 float pin=pow(max(0.,dot(ray,normalize(vec3(-.65,.55,.6)))),64.);
 float soft=pow(max(0.,dot(ray,normalize(vec3(.1,.9,.45)))),6.);
 float lightness=.52+.29*norm.y+.085*swirl+.055*ridges;
 vec3 deep=b*.24;
 vec3 red=mix(a*.65,deep,smoothstep(.01,1.16,film+.12*z));
 vec3 liquid=red*(.32+lightness*.78)+a*(.09+.08*swirl+.035*ridges+.09*fres+.12*length(c.xy));
 liquid+=light.z*(vec3(1.,.82,.79)*(.46*strip+.75*pin+.055*soft)+a*.22*soft);
 vec3 base=vec3(.026,.024,.036)+b*.12*exp(-abs(pool)*5.)+a*light.y*.16*exp(-abs(pool)*15.);
 col=vec4(mix(base,liquid,wet*light.w),1.);
 }
 }`))
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog)
 const loc={},U=n=>loc[n]??=gl.getUniformLocation(prog,n)
 const pair=()=>[0,1].map(()=>{
   let tex=gl.createTexture(),fb=gl.createFramebuffer()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,N,N,0,gl.RGBA,gl.HALF_FLOAT,null)
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!=gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable')
   return {tex,fb}
 })
 const draw=(mode,target)=>{
   gl.bindFramebuffer(gl.FRAMEBUFFER,target?target[1].fb:null)
   gl.viewport(0,0,target?N:canvas.width,target?N:canvas.height)
   for(let [i,buffer] of [field,pressure].entries()){
     gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,buffer[0].tex)
   }
   gl.uniform1i(U('pass'),mode);gl.drawArrays(gl.TRIANGLES,0,3)
   if(target)target.reverse()
 }
 gl.uniform1i(U('p'),1)
 const rgb=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
 addEventListener('pointermove',e=>{
   let k=e.buttons?.19:.08
   source=[e.clientX/innerWidth,1-e.clientY/innerHeight,Math.max(-4,Math.min(4,k*e.movementX)),Math.max(-4,Math.min(4,-k*e.movementY))]
 })
 addEventListener('pointerdown',e=>api.pulse(e.clientX/innerWidth,1-e.clientY/innerHeight))
 function frame(now){
   if(!cfg||cfg.still||document.hidden||now-last<1000/cfg.fps-1){requestAnimationFrame(frame);return}
   try{
   let start=performance.now(),dt=Math.min(1.5,(now-last)*.04)*cfg.speed;last=now;t+=dt*.022
   if(N!=cfg.grid){
     for(let obj of [...field||[],...pressure||[]]){gl.deleteFramebuffer(obj.fb);gl.deleteTexture(obj.tex)}
     N=cfg.grid;field=pair();pressure=pair()
   }
   if(canvas.width!=innerWidth||canvas.height!=innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
   for(let [key,val] of Object.entries({time:t,h:1/N,dt,shock:kick}))gl.uniform1f(U(key),val)
   gl.uniform4fv(U('mouse'),source)
   gl.uniform4f(U('params'),cfg.viscosity,cfg.turbulence,cfg.strength,cfg.decay)
   gl.uniform4f(U('light'),cfg.density,cfg.bloom,cfg.lighting,cfg.opacity)
   gl.uniform4f(U('style'),cfg.gloss,cfg.refraction,0,0)
   gl.uniform3fv(U('a'),rgb(cfg.primary));gl.uniform3fv(U('b'),rgb(cfg.secondary))
   draw(0,field);draw(1,pressure)
   for(let i=0;i<cfg.iterations;i++)draw(2,pressure)
   draw(3,field);draw(4)
   source[2]*=cfg.trail;source[3]*=cfg.trail;kick*=.55
   count++;ms=+(performance.now()-start).toFixed(2)
   if(now-lastRate>=1000){fps=Math.round(count*1000/(now-lastRate));lastRate=now;count=0}
   requestAnimationFrame(frame)
   }catch(e){error=String(e);canvas.hidden=true}
 }
 canvas.onwebglcontextlost=()=>{error='Context lost';canvas.hidden=true}
 requestAnimationFrame(frame)
 }catch(e){error=String(e);canvas.hidden=true}
 return api
}
