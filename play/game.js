/* Dirt Crew, realistic look. boot.js calls this with an abort signal; everything stops when it fires. */
window.DIRT_NEW=async function(ctx){
const addEventListener=(t,f,o)=>window.addEventListener(t,f,{signal:ctx.signal,capture:o===true});
const $=i=>document.getElementById(i),R=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,PI=Math.PI;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('dirtcrew2.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('dirtcrew2.'+k,JSON.stringify(v))}catch{}}};
const CP=ctx.look==='capy';/* CP: the Capy Kart look. Otherwise: realistic. */
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,phone=matchMedia('(pointer:coarse)').matches;
const srand=s=>()=>(s=s*16807%2147483647)/2147483647;

/* ---------- the site: a grid of dirt columns ---------- */
const N=48,HALF=24,STEP=.5,LO=-4,HI=8,C=N*N;
const H=new Int8Array(C),T=new Int8Array(C),vis=new Float32Array(C),surf=new Uint8Array(C),item=new Uint8Array(C),editAt=new Float64Array(C),lock=new Uint8Array(C);
const cx=k=>k%N-HALF+.5,cz=k=>(k/N|0)-HALF+.5;
const cellAt=(x,z)=>{const i=Math.floor(x+HALF),j=Math.floor(z+HALF);if(i<1||j<1||i>N-2||j>N-2)return -1;const k=j*N+i;return lock[k]?-1:k};
let PILES=[],BOUND=23.4;

/* ---------- plans ---------- */
const m2=(x,z)=>Math.max(Math.abs(x),Math.abs(z)),hy=Math.hypot;
const track=(x,z)=>{const a=Math.atan2(z/8,x/13),r=hy(x/13,z/8);return[Math.abs(r-1)*hy(13*Math.cos(a),8*Math.sin(a))*(.5+.5*Math.min(1,8/13+.3)),a]};
const peak=(x,z,a,b,h,s)=>Math.max(0,Math.ceil(h-hy(x-a,z-b)*s-.3));
const LEVELS=[
 {n:'Heart garden',f:(x,z)=>{const X=x/3.9,Y=-z/3.9+.2;return (X*X+Y*Y-1)**3-X*X*Y**3<0?1:0}},
 {n:'Capy hot spring',water:1,f:(x,z)=>x*x/9+z*z/4<1?-2:x*x/25+z*z/12<1?-1:0},
 {n:'Sledding hill',f:(x,z)=>{const r=hy(x,z);return r<1.2?4:r<2.2?3:r<3.2?2:r<4.3?1:0}},
 {n:'Winding river',water:1,f:(x,z)=>Math.abs(x)<10&&Math.abs(z-2.6*Math.sin(x/2.8))<1.35?-2:0},
 {n:'Smiley face',f:(x,z)=>{const r=hy(x,z);if(r>5.7&&r<6.8)return 1;if(Math.abs(Math.abs(x)-2)<1&&z<-1&&z>-3)return 2;return r>2.9&&r<4.3&&z>1?2:0}},
 {n:'Castle and moat',water:1,f:(x,z)=>{const m=m2(x,z),g=Math.abs(x)<1&&z>0;if(m===6.5)return g?0:-1;if(m===4.5)return Math.abs(x)===Math.abs(z)?4:g?0:2;return 0}},
 {n:'Giant pyramid',f:(x,z)=>Math.max(0,5-Math.floor(m2(x,z)))},
 {n:'Volcano',f:(x,z)=>{const r=hy(x,z);return r<1.5?2:r<2.6?5:r<3.6?3:r<4.6?2:r<5.6?1:0}},
 {n:'Water park',big:1,water:1,f:(x,z)=>Math.abs(x+8)<4&&Math.abs(z)<5?-2:hy(x-6,z-6)<3.5?-1:peak(x,z,7,-5,5,1)},
 {n:'Race track',big:1,f:(x,z)=>{const[d,a]=track(x,z);return d>1.45?0:Math.abs(Math.abs(a)-PI/2)<.1?3:Math.abs(Math.abs(a)-PI/2)<.24?2:1}},
 {n:'Island lake',big:1,water:1,f:(x,z)=>{const r=hy(x,z*1.15);return r<1.6?3:r<3?1:r<8.6?-2:r<9.6?-1:0}},
 {n:'Mountain range',big:1,f:(x,z)=>Math.max(peak(x,z,-8,1,6,1.05),peak(x,z,0,-2,8,1.35),peak(x,z,8,2,5,1))},
 {n:'Playground',f:(x,z)=>{const r=hy(x,z);return r<5.7?-1:r<6.7?1:peak(x,z,8.4,-6.6,4,1.1)}}];
LEVELS.forEach(l=>{l.t=new Int8Array(C);for(let k=0;k<C;k++)l.t[k]=l.f(cx(k),cz(k));l.work=l.t.reduce((s,v)=>s+Math.abs(v),0);l.up=l.t.reduce((s,v)=>s+v,0)>0});
const limit=(l,n)=>Math.round((45+l.work*.95)*[1,1,.72,.58,.5][n]/5)*5;

/* ---------- renderer, textures ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=CP?1.05:1.22;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#cfe0ea',.006);
const cam=new THREE.PerspectiveCamera(42,1,.06,700);scene.add(cam);
const TL=new THREE.TextureLoader(),aniso=Math.min(phone?4:8,renderer.capabilities.getMaxAnisotropy());
const tex=(n,srgb=1)=>new Promise(r=>{if(CP)return r(canvasTex(4,(x,s)=>{x.fillStyle='#fff';x.fillRect(0,0,s,s)}));const f=t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;r(t)};TL.load('tex/'+n+'.jpg',f,undefined,()=>f(canvasTex(4,(x,s)=>{x.fillStyle=srgb?'#7a5c40':'#8080ff';x.fillRect(0,0,s,s)})))});
function canvasTex(s,f,srgb=1,h=s){const c=document.createElement('canvas');c.width=s;c.height=h;f(c.getContext('2d'),s,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
const[tDirt,tDirtN,tGrass,tGrassN,tPave,tRock,tWood]=await Promise.all([tex('dirt'),tex('dirt-n',0),tex('grass'),tex('grass-n',0),tex('paving'),tex('rock'),tex('wood')]);
if(ctx.signal.aborted)return;

/* tyre and track marks, drawn as the machines drive */
const TS=phone?1024:1536,trkC=document.createElement('canvas');trkC.width=trkC.height=TS;const trk=trkC.getContext('2d');trk.fillStyle='#000';trk.fillRect(0,0,TS,TS);
const tTrk=new THREE.CanvasTexture(trkC);tTrk.flipY=false;tTrk.generateMipmaps=false;tTrk.minFilter=THREE.LinearFilter;let trkDirty=0,trkT=0;
const clearTrk=()=>{trk.globalAlpha=1;trk.fillStyle='#000';trk.fillRect(0,0,TS,TS);trkDirty=1};
function mark2(p){const u=TS/N,s=Math.sin(p.d),c=Math.cos(p.d);trk.save();trk.translate((p.x+HALF)*u,(p.z+HALF)*u);trk.rotate(-p.d);trk.globalAlpha=.55;trk.fillStyle='#fff';const w=p.v===1?.3:.2,o=p.v===1?.55:.5;for(const x of[-o,o]){trk.globalAlpha=.3;trk.fillRect((x-w/2)*u,-.12*u,w*u,.2*u);trk.globalAlpha=.6;trk.fillRect((x-w/2)*u,-.06*u,w*u,Math.max(1,.05*u))}trk.restore();trkDirty=1}

/* ground shader: photo dirt, grass, asphalt, sand and snow, blended with ragged edges */
const U={tDirt:{value:tDirt},tDirtN:{value:tDirtN},tGrass:{value:tGrass},tGrassN:{value:tGrassN},tTrk:{value:tTrk},uTone:{value:new THREE.Color(1,1,1)},uSand:{value:new THREE.Color('#d9bd8c')},uWet:{value:0},uGrass:{value:new THREE.Color('#74c95a')}};
const capyGround=()=>{const m=new THREE.MeshStandardMaterial({roughness:.85,flatShading:true});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
 s.vertexShader='attribute vec4 aS;attribute float aO;varying vec4 vS;varying float vO;varying vec3 vW;varying vec3 vNw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;vO=aO;vW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(mat3(modelMatrix)*normal);');
 s.fragmentShader=`varying vec4 vS;varying float vO;varying vec3 vW;varying vec3 vNw;uniform sampler2D tTrk;uniform vec3 uTone,uSand,uGrass;uniform float uWet;
 float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace('#include <map_fragment>',`vec2 p=vW.xz;float a=nn(p*.55),b=nn(p*2.6+9.);float up=normalize(vNw).y;
  vec4 g=smoothstep(.44,.56,vS+(b-.5)*.22*clamp(1.-fwidth(p.x)*2.5,0.,1.)*step(.01,vS)*step(vS,vec4(.99)));float sp=step(.8,nn(p*7.));
  vec3 col=uTone*(.9+.2*a)*mix(1.,.86,sp)*mix(.72,1.,smoothstep(.45,.95,up));
  col=mix(col,uGrass*(.92+.16*a)*mix(1.,.93,sp),g.x);col=mix(col,vec3(.105,.1,.125)*(.9+.25*a)*mix(1.,1.5,step(.82,nn(p*9.))),g.y);col=mix(col,uSand*(.94+.12*a)*mix(1.,.95,sp),g.z);col=mix(col,vec3(.86,.91,1.)*(.97+.05*a),g.w);
  vec2 q=(p+24.)/48.;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)col*=1.-.24*texture2D(tTrk,q).r*(1.-g.y);
  float pud=uWet*smoothstep(.62,.7,nn(p*.35+4.)*.8+a*.2)*smoothstep(.9,.98,up)*(1.-g.w);col*=1.-.22*uWet*(1.-g.w);col=mix(col,vec3(.2,.3,.38),pud*.65);
  diffuseColor.rgb=col*mix(1.,vO,.55);`)};return m};
function groundMat(){if(CP)return capyGround();const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
  s.vertexShader='attribute vec4 aS;attribute float aO;varying vec4 vS;varying float vO;varying vec3 vW;varying vec3 vNw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;vO=aO;vW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(mat3(modelMatrix)*normal);');
  s.fragmentShader=`varying vec4 vS;varying float vO;varying vec3 vW;varying vec3 vNw;uniform sampler2D tDirt,tDirtN,tGrass,tGrassN,tTrk;uniform vec3 uTone,uSand;uniform float uWet;float gRough;vec4 gS;vec3 gB;float gPud;
`+s.fragmentShader.replace('#include <map_fragment>',`
  gB=pow(abs(normalize(vNw)),vec3(5.));gB/=gB.x+gB.y+gB.z;vec2 p=vW.xz;
  float mac=texture2D(tDirt,p*.031+.3).g*2.6,mid=texture2D(tDirt,p*.11).g*2.6;
  vec3 dy=texture2D(tDirt,p*.27).rgb,dx=texture2D(tDirt,vW.zy*.27).rgb,dz=texture2D(tDirt,vW.xy*.27).rgb;
  vec3 dirt=(dx*gB.x+dy*gB.y+dz*gB.z)*uTone*(.62+.46*mac+.34*mid);float lum=dot(dirt/max(uTone,.05),vec3(.6))*3.;
  float n=(mid-.5)*.7+(lum-.5)*.35;gS=smoothstep(.38,.62,vS+n*.35*step(.01,vS)*step(vS,vec4(.99)));
  vec3 gr=mix(texture2D(tGrass,p*.3).rgb,texture2D(tGrass,p*.083+.4).rgb,.45)*(.65+.65*mac)*vec3(1.12,1.05,.8);
  float grit=texture2D(tDirt,p*.9).g;vec3 road=vec3(.075,.078,.082)*(.6+grit*2.2)*(.8+.3*mac);
  vec3 sand=uSand*(.72+.22*mac+.35*(texture2D(tDirt,p*.6).g-.15))*vec3(1.,.97,.93);
  vec3 snow=vec3(.86,.9,.96)*(.9+.12*mac);
  float tk=0.;vec2 q=(p+24.)/48.;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)tk=texture2D(tTrk,q).r;
  vec3 col=dirt*(1.-.42*tk);col=mix(col,gr*(1.-.35*tk),gS.x);col=mix(col,road,gS.y);col=mix(col,sand*(1.-.22*tk),gS.z);col=mix(col,snow*(1.-.18*tk),gS.w);
  gPud=uWet*smoothstep(0.1328,0.1201,mid*.5+mac*.25)*gB.y*(1.-gS.w)*(1.-gS.x*.7);
  col*=mix(1.,.55,uWet*(1.-gS.w));col=mix(col,col*.55,gPud);
  gRough=mix(mix(mix(.96,.8,gS.y),.6,gS.w*.5),mix(.55,.38,gS.y),uWet*(1.-gS.w));gRough=mix(gRough,.06,gPud);
  diffuseColor.rgb=col*vO;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
  .replace('#include <normal_fragment_maps>',`
  {vec3 w=normalize(vNw);vec3 a=texture2D(tDirtN,vW.xz*.27).xyz*2.-1.,b=texture2D(tDirtN,vW.zy*.27).xyz*2.-1.,c=texture2D(tDirtN,vW.xy*.27).xyz*2.-1.,g=texture2D(tGrassN,vW.xz*.3).xyz*2.-1.;
  float k=(1.-gS.x)*(1.-gS.y*.75)*(1.-gS.z*.55)*(1.-gS.w*.6)*(1.-gPud);
  vec3 o=vec3(a.x,0.,a.y)*gB.y+vec3(0.,b.y,b.x)*gB.x+vec3(c.x,c.y,0.)*gB.z;
  w=normalize(w+o*.95*k+vec3(g.x,0.,g.y)*.8*gS.x);normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`)};
 return m}
const gMat=groundMat();

/* terrain mesh, 3 points per cell so slopes sit like loose dirt */
const V=3*N+1,VV=V*V,hv=new Float32Array(VV),pos=new Float32Array(VV*3),nor=new Float32Array(VV*3),aS=new Float32Array(VV*4),aO=new Float32Array(VV),jit=new Float32Array(VV),tg=new THREE.BufferGeometry();
{const r=srand(9),g=[...Array(400)].map(r),vn=(x,y)=>{const i=x|0,j=y|0,f=x-i,h=y-j,s=t=>t*t*(3-2*t),q=(a,b)=>g[(a*7+b*131)%400];return lerp(lerp(q(i,j),q(i+1,j),s(f)),lerp(q(i,j+1),q(i+1,j+1),s(f)),s(h))-.5},ix=new Uint32Array((V-1)*(V-1)*6);let n=0;
 for(let b=0;b<V;b++)for(let a=0;a<V;a++){const p=b*V+a;pos[p*3]=a/3-HALF;pos[p*3+2]=b/3-HALF;const e=Math.min(a,b,V-1-a,V-1-b);jit[p]=(vn(a*.9,b*.9)*.1+vn(a*.31+50,b*.31)*.2+(r()-.5)*.05)*clamp((e-3)/4,0,1);
  if(a<V-1&&b<V-1){(a+b)%2?ix.set([p,p+V,p+1,p+1,p+V,p+V+1],n):ix.set([p,p+V,p+V+1,p,p+V+1,p+1],n);n+=6}}
 tg.setIndex(new THREE.BufferAttribute(ix,1));for(const[k,a,s]of[['position',pos,3],['normal',nor,3],['aS',aS,4],['aO',aO,1]]){const b=new THREE.BufferAttribute(a,s);b.setUsage(THREE.DynamicDrawUsage);tg.setAttribute(k,b)}}
const terrain=new THREE.Mesh(tg,gMat);terrain.castShadow=terrain.receiveShadow=true;terrain.frustumCulled=false;scene.add(terrain);
let base=1;const seen=new Uint8Array(C),visP=new Float32Array(C).fill(99);
const cs=k=>{const i=k%N,j=k/N|0;return i<1||j<1||i>N-2||j>N-2?base:surf[k]};
function paint(all){let i0=N,i1=-1,j0=N,j1=-1;for(let k=0;k<C;k++){const s=cs(k);if(all||seen[k]!==s||Math.abs(visP[k]-vis[k])>.002){visP[k]=vis[k];seen[k]=s;const i=k%N,j=k/N|0;if(i<i0)i0=i;if(i>i1)i1=i;if(j<j0)j0=j;if(j>j1)j1=j}}
 if(i1<0)return;const a0=Math.max(0,i0*3-2),a1=Math.min(V-1,i1*3+5),b0=Math.max(0,j0*3-2),b1=Math.min(V-1,j1*3+5);
 for(let b=b0;b<=b1;b++){const y1=Math.min(N-1,b/3|0),y0=b%3?y1:Math.max(0,y1-1+(b===V-1?1:0));
  for(let a=a0;a<=a1;a++){const x1=Math.min(N-1,a/3|0),x0=a%3?x1:Math.max(0,x1-1+(a===V-1?1:0)),p=b*V+a,ks=[y0*N+x0,y0*N+x1,y1*N+x0,y1*N+x1];
   let h=0;aS[p*4]=aS[p*4+1]=aS[p*4+2]=aS[p*4+3]=0;let road=0;for(const k of ks){h+=vis[k]*.25;const s=seen[k];if(s)aS[p*4+s-1]+=.25;if(s===2)road+=.25}
   pos[p*3+1]=hv[p]=h*STEP+jit[p]*(1-road*.9)}}
 const g=(a,b)=>hv[clamp(b,0,V-1)*V+clamp(a,0,V-1)];
 for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){const p=b*V+a,h=hv[p],l=g(a-1,b),r=g(a+1,b),u=g(a,b-1),d=g(a,b+1);let x=(l-r)*1.5,z=(u-d)*1.5,q=1/Math.sqrt(x*x+z*z+1);nor[p*3]=x*q;nor[p*3+1]=q;nor[p*3+2]=z*q;
  const o=(g(a-3,b)+g(a+3,b)+g(a,b-3)+g(a,b+3)+g(a-2,b-2)+g(a+2,b+2)+g(a+2,b-2)+g(a-2,b+2))/8-h;aO[p]=clamp(1-o*.55,.42,1.08)}
 for(const k of['position','normal','aS','aO'])tg.attributes[k].needsUpdate=true}
function groundY(x,z){const u=(x+HALF)*3,v=(z+HALF)*3;if(u<0||v<0||u>=V-1||v>=V-1)return 0;const i=u|0,j=v|0,a=u-i,b=v-j,p=j*V+i;return(hv[p]*(1-a)+hv[p+1]*a)*(1-b)+(hv[p+V]*(1-a)+hv[p+V+1]*a)*b}

/* ---------- geometry kit ---------- */
const G={},geo=(k,f)=>G[k]??=f(),MX=new THREE.Matrix4(),QT=new THREE.Quaternion(),EU=new THREE.Euler(),V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),tc=new THREE.Color();
const rbox=(w,h,d,b=.025)=>geo(`r${w},${h},${d},${b}`,()=>{b=Math.min(b,w/2.1,h/2.1,d/2.1);const x=w/2-b,y=h/2-b,s=new THREE.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelThickness:b,bevelSize:b,bevelSegments:CP?1:2,steps:1});g.translate(0,0,-d/2+b);return g});
/* side view outline [z,y], given a width across x */
const prof=(k,pts,w,b=.02)=>geo('p'+k,()=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))),{depth:w-2*b,bevelThickness:b,bevelSize:b,bevelSegments:2,steps:1});g.translate(0,0,-w/2+b);g.rotateY(-PI/2);return g});
const cylg=(a,b,h,n=14)=>(n=CP?Math.min(n,a+b>.5?12:8):n,geo(`c${a},${b},${h},${n}`,()=>new THREE.CylinderGeometry(a,b,h,n))),sph=(r,n=12)=>geo(`s${r},${n}`,()=>CP?new THREE.IcosahedronGeometry(r,1):new THREE.SphereGeometry(r,n,n*.7|0)),tor=(r,t)=>geo(`t${r},${t}`,()=>new THREE.TorusGeometry(r,t,10,30));
function merge(list){let n=0,m=0;list=list.map(([g,mx,c])=>{g=g.index?g.toNonIndexed():g.clone();g.applyMatrix4(mx);n+=g.attributes.position.count;return[g,c]});const P=new Float32Array(n*3),Q=new Float32Array(n*3),W=new Float32Array(n*2),K=new Float32Array(n*3);
 for(const[g,c]of list){const a=g.attributes,q=a.position.count;P.set(a.position.array,m*3);Q.set(a.normal.array,m*3);a.uv&&W.set(a.uv.array,m*2);tc.set(c||'#fff');for(let i=0;i<q;i++)K.set([tc.r,tc.g,tc.b],(m+i)*3);m+=q;g.dispose()}
 const o=new THREE.BufferGeometry();for(const[k,a,s]of[['position',P,3],['normal',Q,3],['uv',W,2],['color',K,3]])o.setAttribute(k,new THREE.BufferAttribute(a,s));return o}
const tGrime=canvasTex(256,(x,s)=>{x.fillStyle='#fff';x.fillRect(0,0,s,s);const r=srand(5);for(let i=0;i<70;i++){x.globalAlpha=.035;x.fillStyle='#8a7258';x.beginPath();x.arc(r()*s,r()*s,20+r()*50,0,7);x.fill()}for(let i=0;i<2600;i++){x.globalAlpha=r()*.28;x.fillStyle=r()<.7?'#6d5640':'#4d4036';const q=r()*r()*r()*3+.35;x.beginPath();x.ellipse(r()*s,r()*s,q,q*(.3+r()),r()*3,0,7);x.fill()}for(let i=0;i<60;i++){x.globalAlpha=.05;x.fillStyle='#5b4028';x.fillRect(r()*s,r()*s,1+r()*2,20+r()*60)}});
const SM=o=>{if(CP){delete o.map;o.metalness=0;o.roughness=.72;o.flatShading=true}return new THREE.MeshStandardMaterial({vertexColors:true,...o})};
const M={paint:SM({map:tGrime,roughness:.42,metalness:.12}),dark:SM({map:tGrime,roughness:.85,metalness:.1}),steel:SM({map:tGrime,roughness:.36,metalness:.85}),rub:SM({map:tGrime,roughness:.95}),glass:new THREE.MeshStandardMaterial({color:'#16242b',roughness:.05,metalness:.6,transparent:true,opacity:.34}),lamp:SM({roughness:.2,emissive:'#fff0c8',emissiveIntensity:.5}),amber:SM({roughness:.3,emissive:'#ff8a00',emissiveIntensity:.9}),
 matte:SM({roughness:.9}),gloss:SM({roughness:.3,metalness:.05}),wood:SM({map:tWood,roughness:.85}),rock:SM({map:tRock,roughness:.95}),dirt:new THREE.MeshStandardMaterial(CP?{roughness:.85,flatShading:true}:{map:tDirt,normalMap:tDirtN,roughness:1})};if(CP){M.glass.color.set('#c9f0ff');M.glass.metalness=0;M.glass.opacity=.22;M.glass.roughness=.2}
/* Parts are collected by material, then baked into one mesh per material. */
const Kit=()=>{const P={};return{a(mt,g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx){(P[mt]??=[]).push([g,new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V3(sx,sy,sz)),c]);return this},
 geos(){return Object.entries(P).map(([m,l])=>[m,merge(l)])},mesh(){return meshOf(this.geos())}}};
const meshOf=gs=>{const g=new THREE.Group();for(const[m,q]of gs){const o=new THREE.Mesh(q,M[m]);o.castShadow=m!=='glass';o.receiveShadow=true;g.add(o)}return g};
const baked={},bake=(k,f)=>meshOf(baked[k]??=(()=>{const q=Kit();f(q);return q.geos()})());
const put=(g,q,c,x=0,y=0,z=0,m='gloss')=>{const o=new THREE.Mesh(geo('m'+q.uuid+c,()=>merge([[q,new THREE.Matrix4(),c]])),M[m]);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
const box=(g,w,h,d,c,x,y,z,m)=>put(g,rbox(w,h,d,.02),c,x,y,z,m),cyl=(g,a,b,h,c,x,y,z,n=16,m)=>put(g,cylg(a,b,h,n),c,x,y,z,m),ball=(g,r,c,x,y,z,m)=>put(g,sph(r,14),c,x,y,z,m);

/* ---------- plants and props ---------- */
const leafTex=canvasTex(256,(x,s)=>{const r=srand(3);for(let i=0;i<420;i++){const a=r()*6.28,d=Math.sqrt(r())*s*.45,l=r();x.save();x.translate(s/2+Math.cos(a)*d,s/2+Math.sin(a)*d);x.rotate(r()*6.28);x.fillStyle=`hsl(${78+r()*28},${38+r()*22}%,${15+l*22}%)`;x.beginPath();x.ellipse(0,0,s*.036*(.6+r()*.6),s*.017,0,0,7);x.fill();x.restore()}});
const firTex=canvasTex(256,(x,s)=>{const r=srand(8);x.strokeStyle='#3a2a1c';x.lineWidth=4;x.beginPath();x.moveTo(s/2,s);x.lineTo(s/2,8);x.stroke();x.lineWidth=2.4;for(let y=s;y>6;y-=2){const w=(s*.44)*Math.pow(y/s,.75)*(.72+r()*.3);for(const d of[-1,1]){x.strokeStyle=`hsl(${115+r()*30},${24+r()*18}%,${11+r()*15}%)`;x.beginPath();x.moveTo(s/2,y);x.quadraticCurveTo(s/2+d*w*.5,y-14,s/2+d*w,y-26+r()*16);x.stroke()}}});
const palmTex=canvasTex(256,(x,s)=>{const r=srand(8);x.strokeStyle='#7c8a3c';x.lineWidth=5;x.beginPath();x.moveTo(s/2,s);x.lineTo(s/2,4);x.stroke();x.lineWidth=5;for(let y=s-10;y>4;y-=6){const w=s*.42*Math.sin(Math.min(1,(y/s)*1.05)*2.6+.35);for(const d of[-1,1]){x.strokeStyle=`hsl(${84+r()*20},45%,${20+r()*16}%)`;x.beginPath();x.moveTo(s/2,y);x.lineTo(s/2+d*w,y-34);x.stroke()}}},1);
const tuftTex=canvasTex(128,(x,s)=>{const r=srand(2);x.lineWidth=2.5;for(let i=0;i<60;i++){const a=s*(.15+r()*.7);x.strokeStyle=`hsl(${68+r()*26},${40+r()*15}%,${18+r()*22}%)`;x.beginPath();x.moveTo(a,s);x.quadraticCurveTo(a,s*.5,a+(r()-.5)*50,s*(.1+r()*.5));x.stroke()}});
const card=(t,o={})=>new THREE.MeshStandardMaterial({map:t,alphaTest:.4,side:2,roughness:.8,vertexColors:true,...o});
const edge=m=>{m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=1.35/max(diffuseColor.a,.35);')};return m};M.leaf=edge(card(leafTex));M.fir=edge(card(firTex));M.palm=edge(card(palmTex));M.tuft=edge(card(tuftTex));
M.firsnow=card(firTex);M.firsnow.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=1.2/max(diffuseColor.a,.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.9,.97),smoothstep(.12,.2,diffuseColor.g*1.5+vMapUv.y*.12));')};
const outN=(g,cy,flat=0)=>{const p=g.attributes.position,n=g.attributes.normal,v=V3();for(let i=0;i<p.count;i++){v.set(p.getX(i),(p.getY(i)-cy)*.8+.25,p.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z)}return g};
const ico=r=>geo('ic'+r,()=>new THREE.IcosahedronGeometry(r,0));
/* The Capy games' own tree shapes (capykart src/render/trees.ts), at this game's scale. */
function capyTree(sd){const k=Kit(),L=sd===2?['#5cb84a','#4aa53e','#6cc957']:['#3f9a45','#52b04c','#358a3e'];k.a('matte',cylg(.09,.15,.95,6),'#7a4f2e',0,.47,0);[[0,1.45,0,.58],[.38,1.18,.12,.42],[-.34,1.24,-.18,.4],[.1,1.2,.38,.38]].forEach(([x,y,z,q],i)=>k.a('matte',ico(1),L[i%3],x,y,z,i,i*2,0,q));return k.geos()}
function capyPine(snow){const k=Kit();k.a('matte',cylg(.09,.12,.5,6),'#6b4a2a',0,.25,0);for(let i=0;i<3;i++){const q=.78-i*.2,c=(r,h)=>geo('cn'+r+h,()=>new THREE.ConeGeometry(r,h,7));k.a('matte',c(q,.85),i%2?'#2f7a44':'#3a8a50',0,.78+i*.52,0,0,i,0);if(snow)k.a('matte',c(q*.6,.38),'#ffffff',0,1.04+i*.52,0,0,i,0)}return k.geos()}
function capyPalm(){const k=Kit();for(let i=0;i<7;i++)k.a('matte',cylg(.075,.1,.34,7),i%2?'#7d5532':'#9a6b3f',(i/7)**2*.34,.16+i*.31,0,0,0,-i*.05);for(let f=0;f<7;f++){k.a('matte',geo('cpl',()=>{const g=new THREE.PlaneGeometry(.36,1.35,1,4),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getY(i)+.675,x=p.getX(i);p.setXYZ(i,x*(1.15-a/1.5),.12*a-.42*a*a+Math.abs(x)*.35,a)}const b=g.clone();const I=b.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}g.computeVertexNormals();b.computeVertexNormals();return merge([[g,new THREE.Matrix4()],[b,new THREE.Matrix4()]])}),f%2?'#3fae4a':'#57c35a',.34,2.24,0,0,f/7*6.283,0)}for(let i=0;i<3;i++)k.a('matte',ico(.09),'#6b4a2a',.34+Math.cos(i*2.1)*.1,2.12,Math.sin(i*2.1)*.1);return k.geos()}
function treeGeos(seed=1){if(CP)return capyTree(seed);const r=srand(seed*97+11),t=Kit(),l=Kit();t.a('wood',cylg(.055,.11,1.1,9),'#8a7560',0,.5,0);for(let i=0;i<5;i++){const a=i*1.3+r();t.a('wood',cylg(.018,.045,.7,6),'#8a7560',Math.cos(a)*.18,1.1+i*.06,Math.sin(a)*.18,Math.sin(a)*.6,0,-Math.cos(a)*.6)}
 for(let i=0;i<46;i++){const u=r()*2-1,a=r()*6.28,q=Math.sqrt(1-u*u),d=.38+r()*.3,c=.62+Math.max(0,u)*.3+r()*.25;l.a('leaf',geo('pl',()=>new THREE.PlaneGeometry(.78,.78)),tc.setRGB(c,c,c*.9).clone(),q*Math.cos(a)*d*1.05,1.55+u*d*.85,q*Math.sin(a)*d*1.05,r()*6,r()*6,r()*6)}
 const L=l.geos();outN(L[0][1],1.5);return[...t.geos(),...L]}
function pineGeos(m='fir'){if(CP)return capyPine(m!=='fir');const r=srand(41),t=Kit(),l=Kit();t.a('wood',cylg(.02,.08,2.2,8),'#6b5644',0,1.05,0);const pg=geo('pn',()=>{const g=new THREE.PlaneGeometry(.62,1,1,3);g.translate(0,.5,0);g.rotateX(PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,-(p.getZ(i)**2)*.3);return g});
 for(let k=0;k<11;k++){const f=1-k/11,n=6+f*3|0;for(let i=0;i<n;i++){const s=.2+f*.72,c=.75+r()*.35+(1-f)*.15;l.a(m,pg,tc.setRGB(c,c,c).clone(),0,.4+k*.175,0,.12+r()*.16-(1-f)*.35,i/n*6.28+k*.7+r()*.3,0,s*1.1,s,s)}}const L=l.geos();outN(L[0][1],.7);return[...t.geos(),...L]}
function palmGeos(){if(CP)return capyPalm();const r=srand(6),t=Kit(),l=Kit();for(let i=0;i<9;i++)t.a('wood',cylg(.075-i*.003,.085-i*.003,.26,9),'#a08a6c',Math.sin(i*.12)*.28,i*.24+.1,0,0,0,-.1);const pg=geo('pp',()=>{const g=new THREE.PlaneGeometry(.55,1.5,1,6);g.translate(0,.75,0);g.rotateX(PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);p.setY(i,z*.35-z*z*.5-Math.abs(p.getX(i))*.25)}return g});
 for(let i=0;i<13;i++)l.a('palm',pg,'#ffffff',.27,2.22,0,-.25+r()*.55-(i%2)*.3,i/13*6.28,0,.95);const L=l.geos();L[0][1].computeVertexNormals();outN(L[0][1],1.6);return[...t.geos(),...L]}
const rockGeo=s=>geo('rk'+s,()=>{const g=new THREE.IcosahedronGeometry(1,CP?1:3),p=g.attributes.position,v=V3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=Math.sin(v.x*3+s)*Math.cos(v.y*2.6+s*2)*.16+Math.sin(v.z*5+v.x*4+s)*.08+Math.abs(Math.sin(v.y*7+v.x*3+s))*.06;v.multiplyScalar(.88+n);v.y=Math.max(v.y,-.45);p.setXYZ(i,v.x,v.y*.78,v.z);g.attributes.uv.setXY(i,v.x*.6+v.y*.3,v.z*.6+v.y*.5)}g.computeVertexNormals();return g});
const MODELS=[null,
 ()=>meshOf(baked.tree??=treeGeos(1)),()=>meshOf(baked.pine??=pineGeos()),
 ()=>bake('flowers',k=>{const r=srand(4);if(!CP){k.a('tuft',geo('tf',()=>new THREE.PlaneGeometry(.8,.4)),'#fff',0,.18,0);k.a('tuft',geo('tf'),'#fff',0,.18,0,0,1.57)}for(let i=0;i<11;i++){const x=(r()-.5)*.8,z=(r()-.5)*.8,h=.2+r()*.18,c=['#d6336c','#f2b705','#f5f0e6','#8e44c9','#e0482f'][i%5];k.a('matte',cylg(.008,.008,h,4),'#4a6b2a',x,h/2,z);for(let j=0;j<5;j++)k.a('matte',sph(.052,6),c,x+Math.cos(j*1.257)*.06,h,z+Math.sin(j*1.257)*.06,0,0,0,1,.45,1);k.a('matte',sph(.022,6),'#c98a12',x,h+.014,z)}}),
 ()=>bake('house',k=>{k.a('matte',rbox(.84,.56,.74,.01),'#e8e2d4',0,.3,0);k.a('matte',rbox(.88,.07,.78,.01),'#8b8378',0,.035,0);for(let i=0;i<9;i++)for(const s of[-1,1])k.a('matte',rbox(.96,.02,.085,.006),i%2?'#5a3a30':'#66443a',0,.6+.032*i,s*(.45-i*.052),s*.55);k.a('matte',prof('gab',[[-.37,0],[.37,0],[0,.3]],.82,.005),'#e8e2d4',0,.56,0);k.a('matte',rbox(.1,.3,.1,.01),'#8a4b3a',.25,.88,-.12);k.a('wood',rbox(.16,.32,.03,.008),'#8a4f2c',0,.2,.375);for(const x of[-.27,.27]){k.a('matte',rbox(.2,.22,.03,.006),'#fff',x,.34,.372);k.a('glass',rbox(.16,.18,.035,.004),'#fff',x,.34,.375)}for(const s of[-1,1]){k.a('matte',rbox(.03,.22,.24,.006),'#fff',s*.422,.34,0);k.a('glass',rbox(.035,.18,.2,.004),'#fff',s*.424,.34,0)}}),
 ()=>{const g=bake('pole',k=>{k.a('steel',cylg(.022,.03,1.6,10),'#dfe3e6',0,.8,0);k.a('gloss',sph(.045,10),'#d9b23c',0,1.62,0)});const f=new THREE.Mesh(geo('flag',()=>{const q=new THREE.PlaneGeometry(.7,.42,12,1);q.translate(.36,1.36,0);return q}),flagM);f.castShadow=true;g.add(f);return g},
 ()=>bake('fence',k=>{for(const y of[.24,.48])k.a('wood',rbox(1,.1,.035,.008),'#cdb394',0,y,0);for(const x of[-.35,.35])k.a('wood',rbox(.09,.66,.09,.01),'#b89b7a',x,.31,0)}),
 ()=>bake('rock',k=>{k.a('rock',rockGeo(1),'#d8d2c8',0,.16,0,0,0,0,.42);k.a('rock',rockGeo(4),'#c9c3b8',.34,.08,.22,0,1,0,.19);k.a('rock',rockGeo(7),'#d8d2c8',-.32,.06,.27,0,2,0,.13)}),
 ()=>bake('tower',k=>{k.a('rock',rbox(.86,.86,.86,.015),'#cfcac0',0,.42,0);k.a('rock',rbox(.98,.1,.98,.015),'#bdb7ac',0,.86,0);for(const x of[-.38,0,.38])for(const z of[-.38,0,.38])if(x||z)k.a('rock',rbox(.2,.2,.2,.012),'#cfcac0',x,1,z);k.a('wood',rbox(.26,.42,.03,.01),'#7a5233',0,.22,.43);k.a('dark',rbox(.07,.2,.02,.004),'#111',.27,.56,.43);k.a('dark',rbox(.07,.2,.02,.004),'#111',-.27,.56,.43);let r=srand(3);for(let i=0;i<40;i++)k.a('rock',rbox(.18,.085,.02,.008),['#c2bcb0','#aaa498','#d9d4ca'][i%3],(r()-.5)*.68,.06+(i%9)*.09,(i%2?1:-1)*.432)})];
const tuftKit=()=>{const k=Kit();if(CP){for(let i=0;i<5;i++)k.a('matte',geo('gt',()=>new THREE.ConeGeometry(.07,.42,3)),i%2?'#5fb548':'#7fd65f',Math.cos(i*1.26)*.13,.16,Math.sin(i*1.26)*.13,Math.sin(i*1.26)*.35,0,-Math.cos(i*1.26)*.35);return k.geos()}const q=new THREE.PlaneGeometry(.9,.5);k.a('tuft',q,'#fff',0,.22,0).a('tuft',q,'#fff',0,.22,0,0,1.57);return[['tuft',outN(k.geos()[0][1],-1)]]};
const uT={value:0},flagM=new THREE.MeshStandardMaterial({color:'#c62d22',side:2,roughness:.7});flagM.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=sin(position.x*9.-uT*7.)*.07*position.x*1.6;')};
/* ---------- the capys: the same model as Capy Kart and Capy Fish (capy3d.js), in a hard hat and vest ---------- */
const FUR=['#a8693d','#c48a55','#7a4a2a','#d2a06a'];
function capyGeos(o={}){const look={...CAPY3D.DEFAULT_CAPY,hat:'none',glasses:'none',outfit:'tee',outfitColor:'#ff7a1a',mouth:'grin',eyes:'relaxed',nose:'#5f3a26',...o},c=CAPY3D.buildCapybara(look,!o.stand),k={},g=c.group;
 const add=(p,q,col,x,y,z,sx=1,sy=1,sz=1,rx=0,rz=0)=>{const m=new THREE.Mesh(q,new THREE.MeshStandardMaterial({color:col}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,0,rz);p.add(m)};
if(o.shades){const h=c.head,B=geo('hrd',()=>new THREE.BoxGeometry(1,1,1));add(h,B,'#15121a',.4,.13,0,.16,.15,.7);for(const z of[-1,1]){add(h,B,'#15121a',.16,.16,z*.335,.4,.06,.04);add(h,B,'#ffffff',.4,.15,z*.352,.05,.09,.012,0,-.5)}}
 if(o.hard){const h=c.head,y=.23;add(h,geo('hdm',()=>new THREE.SphereGeometry(1,12,5,0,6.2832,0,PI/2)),o.hard,.05,y,0,.57,.48,.55);add(h,geo('hbr',()=>new THREE.CylinderGeometry(1,1,1,14)),o.hard,.13,y,0,.67,.05,.6);add(h,geo('hrd',()=>new THREE.BoxGeometry(1,1,1)),o.hard,.05,y+.36,0,.78,.25,.14);add(h,geo('hrd'),'#6b3d20',.545,y+.17,0,.12,.14,.2)}
 if(o.vest){const w=.86*(1+look.chub*.35),B=geo('hrd',()=>new THREE.BoxGeometry(1,1,1)),v=o.vest,S='#e6ebf0';add(g,B,v,-.12,.44,0,.72,.74,w+.03);add(g,B,S,-.12,.3,0,.74,.1,w+.05);for(const z of[-.24,.24])add(g,B,S,-.12,.62,z,.74,.4,.1);
  for(const q of[-1,1]){const z=q*(w/2-.13);add(g,B,v,.17,.38,z,.68,.6,.3);add(g,B,S,.17,.28,z,.7,.1,.31);add(g,B,look.outfitColor,.2,.6,q*.37*(1+look.chub*.35),.28,.23,.24,0,-.35)}
  add(g,B,look.outfitColor,.19,.4,0,.655,.6,w-.5);if(o.flowers)for(const[y,z,q]of[[.56,.1,.1],[.36,-.1,.12],[.2,.09,.1]])add(g,B,'#ffffff',.5,y,z,.05,q,q,.78)}
 g.updateMatrixWorld(true);const L=[],R0=new THREE.Matrix4().makeRotationY(-PI/2);g.traverse(m=>{if(!m.isMesh)return;L.push([m.geometry,new THREE.Matrix4().multiplyMatrices(R0,m.matrixWorld),m.material.map?look.outfitColor:'#'+m.material.color.getHexString()])});return[['matte',merge(L)]]}
const capy=(key,o)=>meshOf(baked['capy'+key]??=capyGeos(o));
const CREW=[{},{species:'otter',fur:'#7a5236'},{species:'redpanda',fur:'#c8552a'},{species:'axolotl',fur:'#ffb3c9'},{species:'koala',fur:'#9aa0a8'},{species:'frog',fur:'#5fbf4a'},{species:'penguin',fur:'#2b2d42'},{species:'duck',fur:'#ffd23f'}];
/* As in the key art: the boss in shades and a red island shirt under an orange vest, the crew in lime vests. */
const worker=(i,hat='#ffc928')=>{const boss=i%8===0&&(hat==='#ffc928'||hat===COL[0]);return capy('w'+i+hat,{...CREW[i%8],hard:hat,vest:boss?'#ff7a1a':'#dff02c',shades:boss,outfitColor:boss?'#d9202e':({'#2a8ff0':'#3f9ae0','#ff6fae':'#ff6fae','#3cb862':'#2f9a55'})[hat]||'#3f9ae0',flowers:boss,fur:CREW[i%8].fur||'#b8743f'})};
const bather=i=>capy('b'+i,{fur:FUR[i%4],hat:i%2?'none':'orange',eyes:'sleepy',mouth:'content',outfitColor:FUR[i%4]});
MODELS.push(()=>{const g=worker(0);g.scale.setScalar(.62);const o=new THREE.Group();o.add(g);return o});
const model=k=>MODELS[k]();

/* ---------- places ---------- */
const PLACES=[{n:'Open land',base:1,tone:[1,1,1],fog:'#c3d5df'},{n:'City',base:2,tone:[.82,.84,.88],fog:'#c2ccd4'},{n:'Desert',base:3,tone:[1.38,1.0,.74],sand:'#cf8f5c',fog:'#e3cdb2'},{n:'Snow',base:4,tone:[.8,.8,.86],fog:'#d5e1ec'},{n:'Beach',base:3,tone:[1.3,1.2,1.05],sand:'#e2cb9d',fog:'#bfdcea'}];
const SKIES=[{n:'Sunny',top:'#1d5fae',mid:'#8fc0e4',sun:'#fff3dc',si:3.3,dir:[-.52,.74,.42],cloud:.42,env:.62},{n:'Sunset',top:'#2c3f74',mid:'#f0a36a',sun:'#ffac62',si:3.6,dir:[-.8,.36,-.28],cloud:.55,env:1.05,fog:'#dba67f'},{n:'Rain',top:'#5c6873',mid:'#a3adb4',sun:'#dfe9f2',si:.7,dir:[-.3,.9,.3],cloud:1.2,env:.95,fog:'#9aa6ad',wet:1}];
if(CP){Object.assign(PLACES[0],{hex:'#b8663a',fog:'#b9e8ff'});Object.assign(PLACES[1],{hex:'#94785f',fog:'#e0eefa'});Object.assign(PLACES[2],{hex:'#cf7f42',sand:'#f0c684',fog:'#ffe4c0'});Object.assign(PLACES[3],{hex:'#8f6a50',fog:'#eef4fc'});Object.assign(PLACES[4],{hex:'#c8603a',sand:'#f6dfa4',fog:'#b4e6ff'});
 Object.assign(SKIES[0],{top:'#1f8ff0',mid:'#a4e0ff',sun:'#fff1d6',si:2.4,cloud:-9,env:.18});Object.assign(SKIES[1],{top:'#5a3f9a',mid:'#ffb27a',sun:'#ffae6a',si:2.5,cloud:-9,env:.3,fog:'#f2a07c'});Object.assign(SKIES[2],{top:'#4c5866',mid:'#aab4be',sun:'#dfe6ee',si:1.1,cloud:-9,env:.3,fog:'#9eaab6'})}
let place=store.get('place',0),sky=store.get('sky',0);if(!PLACES[place])place=0;if(!SKIES[sky])sky=0;
const skyU={uTop:{value:new THREE.Color()},uMid:{value:new THREE.Color()},uSun:{value:new THREE.Color()},uDir:{value:V3()},uCl:{value:.4},uT};
const skyM=new THREE.ShaderMaterial({side:1,depthWrite:false,fog:false,uniforms:skyU,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',fragmentShader:`varying vec3 d;uniform vec3 uTop,uMid,uSun,uDir;uniform float uCl,uT;
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+17.1;a*=.5;}return s;}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(uMid,uTop,pow(y,.48));float s=max(dot(v,uDir),0.);c+=uSun*(pow(s,6.)*.14+pow(s,60.)*.35)*step(uCl,1.);
 if(y>.01){vec2 p=v.xz/(y+.12)*1.15+uT*.004;float a=fb(p),b=fb(p+uDir.xz*.16);float k=uCl<0.?0.:smoothstep(.62-uCl*.26,.86-uCl*.2,a);float l=clamp(.62+(a-b)*2.6,.2,1.25);vec3 w=mix(uMid*.62+.06,uSun*1.15,l)*mix(1.,.72,step(1.,uCl));c=mix(c,w,k*smoothstep(.01,.2,y)*.94);}
 c+=uSun*smoothstep(.9994,.9997,s)*9.*step(uCl,1.);gl_FragColor=vec4(c,1.);
 ${CP?'':'#include <tonemapping_fragment>'}
 #include <colorspace_fragment>
 }`});
const dome=new THREE.Mesh(new THREE.SphereGeometry(500,32,20),skyM);dome.frustumCulled=false;dome.renderOrder=-1;scene.add(dome);
const sun=new THREE.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.mapSize.set(phone?1536:2048,phone?1536:2048);Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:110});sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight('#cfe4ff','#8a6a48',.35);scene.add(hemi);
const pm=new THREE.PMREMGenerator(renderer);let envRT;
const waterN=canvasTex(256,(x,s)=>{const d=x.createImageData(s,s),w=[[1,2,.6],[3,-1,.5],[-2,4,.4],[5,3,.25],[-4,-6,.2],[7,-5,.15],[9,8,.1]],r=srand(4),ph=w.map(()=>r()*6);for(let j=0;j<s;j++)for(let i=0;i<s;i++){let a=0,b=0;w.forEach(([u,v,m],q)=>{const c=Math.cos((u*i+v*j)/s*6.283+ph[q])*m;a+=c*u*.09;b+=c*v*.09});d.data.set([128+a*110,128+b*110,235,255],(j*s+i)*4)}x.putImageData(d,0,0)},0);
const waterMat=new THREE.MeshStandardMaterial({color:'#1f5a66',roughness:.07,metalness:.1,normalMap:waterN,normalScale:new THREE.Vector2(.45,.45),transparent:true,opacity:.84});
if(CP){waterMat.color.set('#0fa8ea');waterMat.emissive.set('#0a5f8a');waterMat.emissiveIntensity=.35;waterMat.normalMap=null;waterMat.roughness=.3;waterMat.metalness=0;waterMat.opacity=.8}
const water=new THREE.Mesh(geo('wat',()=>{const g=new THREE.PlaneGeometry(N-1,N-1);g.rotateX(-PI/2);const u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u.getX(i)*9,u.getY(i)*9);return g}),waterMat);water.position.y=-.2;water.visible=false;water.receiveShadow=true;scene.add(water);
const world=new THREE.Group();scene.add(world);
const inst=(gs,list)=>{for(const[m,g]of gs){const o=new THREE.InstancedMesh(g,M[m],list.length);list.forEach(([x,y,z,s,r],i)=>o.setMatrixAt(i,MX.compose(V3(x,y,z),QT.setFromEuler(EU.set(0,r,0)),V3(s,s,s))));o.castShadow=o.receiveShadow=true;o.frustumCulled=false;world.add(o)}};
const fillA=(g,s)=>{const n=g.attributes.position.count,a=new Float32Array(n*4),o=new Float32Array(n).fill(1);for(let i=0;i<n;i++){const v=typeof s==='function'?s(i):s;if(v)a[i*4+v-1]=1}g.setAttribute('aS',new THREE.BufferAttribute(a,4));g.setAttribute('aO',new THREE.BufferAttribute(o,1));return g};
const n2=(x,z)=>Math.sin(x*.021+1)*Math.cos(z*.017+2)+Math.sin(x*.05+z*.03)*.4+Math.cos(z*.061-x*.04)*.3;
const far=(x,z)=>Math.max(Math.abs(x),Math.abs(z));
const LIE=[(x,z)=>Math.max(0,far(x,z)-34)*.05*(n2(x,z)+.8)*Math.min(1.6,far(x,z)/90),()=>0,(x,z)=>Math.max(0,far(x,z)-36)*.03*(n2(x*1.6,z*1.3)+.7),(x,z)=>Math.max(0,far(x,z)-32)*.07*(n2(x,z)+.9),(x,z)=>z<-34?-Math.min(5,(-34-z)*.14):Math.max(0,far(x,z)-40)*.03*(n2(x,z)+1)];
const facade=(wall,gl,bay)=>{const lit=srand(bay*7),mk=(m)=>canvasTex(256,(x,s)=>{const r=srand(bay),q=s/4;x.fillStyle=m===0?wall:m===1?'#0d0':'#000';if(m===1)x.fillStyle='rgb(0,215,0)';x.fillRect(0,0,s,s);if(m===0)for(let i=0;i<900;i++){x.globalAlpha=.06;x.fillStyle=r()<.5?'#000':'#fff';x.fillRect(r()*s,r()*s,r()*14,2)}x.globalAlpha=1;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const g=bay===3?2:9,X=i*q+g,Y=j*q+(bay===3?3:12),w=q-g*2,h=q-(bay===3?8:22);if(m===0){const t=x.createLinearGradient(0,Y,0,Y+h);t.addColorStop(0,gl[0]);t.addColorStop(1,gl[1]);x.fillStyle=t;x.fillRect(X,Y,w,h);if(r()<.45){x.fillStyle='#d9d2c255';x.fillRect(X,Y,w,h*(.2+r()*.5))}x.strokeStyle='#22282c';x.lineWidth=2;x.strokeRect(X,Y,w,h);x.beginPath();x.moveTo(X+w/2,Y);x.lineTo(X+w/2,Y+h);x.stroke()}else if(m===1){x.fillStyle='rgb(0,22,150)';x.fillRect(X,Y,w,h)}else if(lit()<.42){x.fillStyle=lit()<.6?'#ffcf8a':'#ffe9c4';x.fillRect(X,Y,w,h)}}},m!==1);
 const rm=CP?null:mk(1);if(CP)return new THREE.MeshStandardMaterial({map:mk(0),flatShading:true,roughness:.8,emissiveMap:mk(2),emissive:'#fff',emissiveIntensity:0});return new THREE.MeshStandardMaterial({map:mk(0),roughnessMap:rm,metalnessMap:rm,roughness:1,metalness:1,emissiveMap:mk(2),emissive:'#fff',emissiveIntensity:0})};
let facs;
function bldg(w,h,d){const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv;for(let i=0;i<24;i++){const f=i>>2,k=f<2?d:w;if(f===2||f===3)u.setXY(i,.005,.005);else u.setXY(i,u.getX(i)*Math.round(k/5)/2,u.getY(i)*Math.round(h/3)/4)}return g}
const carGeos=c=>{const k=Kit();k.a('paint',prof('car',[[-1.1,.16],[1.1,.16],[1.14,.4],[.98,.5],[.5,.55],[.14,.83],[-.62,.84],[-.98,.56],[-1.14,.5]],.94,.05),c);k.a('dark',prof('carg',[[.42,.55],[.12,.79],[-.6,.8],[-.88,.57]],.96,.03),'#11181c');for(const x of[-.44,.44])for(const z of[-.68,.7]){k.a('rub',cylg(.19,.19,.16,18),'#1b1b1b',x,.19,z,0,0,PI/2);k.a('steel',cylg(.11,.11,.17,12),'#c9ccd0',x,.19,z,0,0,PI/2)}for(const x of[-.33,.33]){k.a('lamp',rbox(.2,.08,.04),'#fff',x,.42,1.12);k.a('gloss',rbox(.2,.08,.04),'#b3150f',x,.46,-1.12)}return k.geos()};
function setPlace(p,s){place=p;sky=s;store.set('place',p);store.set('sky',s);const P=PLACES[p],K=SKIES[s];base=P.base;
 skyU.uTop.value.set(K.top);skyU.uMid.value.set(K.mid);skyU.uSun.value.set(K.sun);skyU.uDir.value.set(...K.dir).normalize();skyU.uCl.value=K.cloud;
 sun.color.set(K.sun);sun.intensity=K.si;hemi.intensity=CP?(K.wet?1.05:1.2):K.wet?.5:s?.75:.35;if(CP){hemi.color.set(s===1?'#ffd0b0':K.wet?'#c8d2dc':'#d8f2ff');hemi.groundColor.set('#d8b888')}scene.fog.color.set(K.fog||P.fog);scene.fog.density=(K.wet?.012:p===1?.0058:.0042)*(CP?.62:1);
 if(CP){U.uTone.value.set(P.hex);M.dirt.color.set(P.hex)}else{U.uTone.value.setRGB(...P.tone);M.dirt.color.setRGB(...P.tone).multiplyScalar(K.wet?.7:1.15)}U.uSand.value.set(P.sand||'#d9bd8c');U.uWet.value=K.wet||0;M.lamp.emissiveIntensity=s?4:.6;rain.visible=!!K.wet;
 world.traverse(o=>{if(o.geometry?.userData.own)o.geometry.dispose();o.isInstancedMesh&&o.dispose()});world.clear();
 const own=(g,m,sh=1)=>{g.userData.own=1;const o=new THREE.Mesh(g,m);o.receiveShadow=true;o.castShadow=!!sh;world.add(o);return o},rnd=srand(p*31+7);
 /* the land around the site, with the site cut out */
 {const D=8,E=30,g=new THREE.PlaneGeometry(D*E*2,D*E*2,E*2,E*2);g.rotateX(-PI/2);const q=g.attributes.position,L=LIE[p];for(let i=0;i<q.count;i++)q.setY(i,far(q.getX(i),q.getZ(i))<33?0:L(q.getX(i),q.getZ(i)));const I=g.index.array,o=[];for(let i=0;i<I.length;i+=3){const x=(q.getX(I[i])+q.getX(I[i+1])+q.getX(I[i+2]))/3,z=(q.getZ(I[i])+q.getZ(I[i+1])+q.getZ(I[i+2]))/3;if(far(x,z)>HALF)o.push(I[i],I[i+1],I[i+2])}g.setIndex(o);g.computeVertexNormals();own(fillA(g,p===1?2:P.base),gMat,0)}
 const Y=(x,z)=>far(x,z)<33?0:LIE[p](x,z)-.12,spots=(n,a,b,s0,s1,ok=()=>1)=>{const o=[];let t=0;while(o.length<n&&t++<n*20){const an=rnd()*6.28,d=a+(b-a)*Math.sqrt(rnd()),x=Math.cos(an)*d,z=Math.sin(an)*d;if(far(x,z)<27||(z>25&&Math.abs(x)<44&&z<62)||!ok(x,z))continue;o.push([x,Y(x,z),z,s0+rnd()*(s1-s0),rnd()*6])}return o};
 const ridge=(r,h,s,snow,seed,rock)=>{const A=CP?46:140,B=CP?4:9,g=new THREE.PlaneGeometry(1,1,A,B),q=g.attributes.position;for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const a=i/A*2*PI,t=j/B,n=Math.abs(Math.sin(a*3+seed)*.5+Math.sin(a*7+seed*2)*.3+Math.sin(a*17+seed)*.14+Math.sin(a*37)*.07),e=t*(1.25-t*.25)*h*(.3+n)*(1+Math.sin(a*61+j*2)*.05*(1-t)),d=r+t*s+Math.sin(a*29+j)*4;q.setXYZ(j*(A+1)+i,Math.cos(a)*d,e-3,Math.sin(a)*d)}g.computeVertexNormals();const nr=g.attributes.normal;fillA(g,CP?(i=>p===3?(q.getY(i)>16?4:0):p===2?0:1):(i=>q.getY(i)>snow*(.8+rnd()*.35)?4:nr.getY(i)>.5&&!rock?P.base:0));const o=own(g,gMat,0);o.material.side=2;return o};
 M.leaf.color.set('#fff');
 if(CP&&!K.wet){const k=Kit();[[0,1.4,0,1.8],[1.6,1,.3,1.3],[-1.5,1.1,-.2,1.4],[.3,2.4,.2,1.2]].forEach(([x,y,z,q])=>k.a('matte',ico(1),'#ffffff',x,y,z,0,x,0,q));const l=[];for(let i=0;i<16;i++){const a=i/16*6.28+rnd()*.3,d=130+rnd()*90;l.push([Math.cos(a)*d,34+rnd()*38,Math.sin(a)*d,3+rnd()*4,rnd()*6])}inst(baked.cloud??=k.geos(),l)}
 if(p===0){baked.t2??=treeGeos(2);inst(baked.tree??=treeGeos(1),spots(70,40,190,2.6,4.6));inst(baked.t2,spots(60,36,170,2.4,4.4));inst(baked.pine??=pineGeos(),spots(50,60,200,2.6,4.6));inst(baked.tuft??=tuftKit(),spots(CP?500:phone?900:1800,24,60,.7,1.5));MODELS[7]();inst(baked.rock,spots(24,30,90,1.2,3.4));
  const f=[];for(let i=-26;i<=26;i+=1){f.push([i,0,-26.5,1,0]);f.push([-26.5,0,i,1,PI/2],[26.5,0,i,1,PI/2])}MODELS[6]();inst(baked.fence,f);ridge(185,46,90,60,1)}
 if(p===1){facs??=CP?[facade('#c8ccd6',['#2b2f45','#3a4264'],5),facade('#ff9a6a',['#3a2b45','#54405e'],11),facade('#7fb2e8',['#24406a','#3a62a0'],19),facade('#ffe0a0',['#4a3a30','#6a5444'],17)]:[facade('#8d8277',['#2b3b47','#5f7788'],5),facade('#a3543c',['#26323a','#526876'],11),facade('#3c4a55',['#27485e','#87abc4'],3),facade('#c9c2b4',['#2a3a44','#6b8190'],17)];facs.forEach(m=>m.emissiveIntensity=s===1?1.1:s===2?.55:0);
  const L=facs.map(()=>[]),k=Kit(),I=new THREE.Matrix4();const add=(x,z,w,d,h)=>{const t=rnd()*4|0;L[t].push([bldg(w,h,d),new THREE.Matrix4().makeTranslation(x,h/2,z),'#fff']);k.a('matte',rbox(w+.3,.7,d+.3,.05),'#77736c',x,h+.2,z);k.a('steel',rbox(2,1.2,1.6,.05),'#9aa0a4',x+w*.2,h+1,z-d*.1);k.a('matte',rbox(w+.2,3.4,d+.2,.05),'#4b4a48',x,1.7,z)};
  for(let ring=0;ring<4;ring++){const r=46+ring*21;for(let a=-r;a<=r;a+=13.5){for(const[x,z]of[[a,-r],[-r,a],[r,a],[a,r]]){if(z>26&&Math.abs(x)<46&&z<72)continue;add(x+rnd(),z+rnd(),10+rnd()*2,10+rnd()*2,9+rnd()*(16+ring*17))}}}
  L.forEach((l,i)=>l.length&&own(merge(l),facs[i]));
  const pave=Kit();for(const[x,z,w,d]of[[0,-26,56,4],[0,26,56,4],[-26,0,4,48],[26,0,4,48],[0,-38.6,200,4],[-38.6,0,4,73],[38.6,0,4,73]]){const g=new THREE.BoxGeometry(w,.24,d),u=g.attributes.uv;for(let i=8;i<12;i++)u.setXY(i,u.getX(i)*w*.28,u.getY(i)*d*.28);pave.a('pave',g,'#fff',x,.1,z)}M.pave??=SM({map:tPave,roughness:.9});if(CP)M.pave.color.set('#c9ced8');pave.geos().forEach(([m,g])=>own(g,M[m],0));
  for(let i=-48;i<50;i+=4)for(const[x,z,r]of[[i,-32.3,0],[-32.3,i,1],[32.3,i,1]])k.a('matte',geo('ln',()=>new THREE.BoxGeometry(2,.02,.14)),'#e9e6da',x,.02,z,0,r?PI/2:0);
  for(let i=-24;i<=24;i+=12)for(const[x,z,r]of[[i,-28.2,0],[-28.2,i,PI/2],[28.2,i,-PI/2]]){k.a('steel',cylg(.06,.1,6,8),'#596066',x,3,z);k.a('steel',rbox(.08,.08,1.6),'#596066',x-Math.sin(r)*.7,6,z-Math.cos(r)*.7,0,r);k.a('lamp',rbox(.24,.08,.5),'#fff',x-Math.sin(r)*1.4,5.95,z-Math.cos(r)*1.4,0,r)}
  /* a tower crane over the next lot */
  {const X=-36,Z=-46;for(let y=0;y<44;y+=2){for(const a of[-1,1])for(const b of[-1,1])k.a('paint',rbox(.14,2,.14),'#e2a812',X+a*.7,y+1,Z+b*.7);k.a('paint',rbox(.1,2.4,.1),'#e2a812',X,y+1,Z+.7,0,0,.62);k.a('paint',rbox(.1,2.4,.1),'#e2a812',X+.7,y+1,Z,.62)}k.a('paint',rbox(44,.18,.18),'#e2a812',X+14,44,Z+.5);k.a('paint',rbox(44,.18,.18),'#e2a812',X+14,44,Z-.5);k.a('paint',rbox(44,.18,.18),'#e2a812',X+14,45.4,Z);for(let i=0;i<22;i++)k.a('paint',rbox(.1,1.9,.1),'#e2a812',X-7+i*2,44.7,Z+.25,0,0,i%2?.6:-.6);k.a('matte',rbox(3,2.4,1.6),'#8d8a84',X-6.4,43,Z);k.a('dark',cylg(.03,.03,20,5),'#222',X+24,34,Z)}
  k.geos().forEach(([m,g])=>own(g,M[m]));const cols=['#8c1d18','#d8dadb','#1f2a38','#5d6a73','#c7a13a','#27503c'];cols.forEach((c,i)=>{const l=[];for(let j=0;j<5;j++){const a=-40+((i*13+j*29)%84);l.push(j<2?[a,0,j?-30.2:-34.4,1.75,j?PI/2:-PI/2]:j===2?[-30.2,0,a*.8,1.75,0]:j===3?[30.2,0,a*.8,1.75,PI]:[34.4,0,a*.7,1.75,0])}inst(baked['car'+c]??=carGeos(c),l)});inst(baked.tree??=treeGeos(1),[-20,-8,4,16].flatMap(i=>[[i,0,-26,2,i],[-26,0,i,2,i],[26,0,i,2,i]]))}
 if(p===2){const mesa=(x,z,r,h,sd)=>{const g=new THREE.CylinderGeometry(r*.78,r*1.25,h,CP?11:40,CP?5:12),q=g.attributes.position;for(let i=0;i<q.count;i++){const X=q.getX(i),Z=q.getZ(i),y=q.getY(i)/h+.5,a=Math.atan2(Z,X),f=1+Math.sin(a*4+sd)*.13+Math.sin(a*11+sd*3)*.06+(Math.sin(y*26+sd)>0?.035:0)-(y>.35&&y<.98?.12:0);q.setX(i,X*f);q.setZ(i,Z*f)}g.computeVertexNormals();const n=g.attributes.normal;own(fillA(g,i=>n.getY(i)>.75&&q.getY(i)<h*.4?3:0),gMat).position.set(x,h/2-1.5,z)};
  [[-70,-90,22,30,1],[20,-120,34,40,2],[95,-80,20,34,3],[-120,-10,26,36,4],[125,20,24,28,5],[-60,-140,18,48,6],[70,-150,26,44,7]].forEach(a=>mesa(...a));ridge(210,34,60,999,3,1);
  const c=baked.cact??=(()=>{const k=Kit(),L=(x,y,h,r)=>{const g1=CP?'#4f9a4a':'#56703f';k.a('matte',cylg(r,r,h,12),g1,x,y+h/2,0);k.a('matte',sph(r,12),CP?g1:'#5f7a46',x,y+h,0);for(let i=0;i<(CP?0:10);i++)k.a('matte',rbox(.012,h,.012,.004),'#8b9a66',x+Math.cos(i*.628)*r,y+h/2,Math.sin(i*.628)*r)};L(0,0,1.7,.13);L(.36,.8,.6,.085);L(-.33,.6,.55,.08);k.a('matte',cylg(.08,.08,.36,10),'#56703f',.2,.8,0,0,0,PI/2).a('matte',cylg(.075,.075,.33,10),'#56703f',-.18,.6,0,0,0,PI/2);return k.geos()})();inst(c,spots(46,28,120,1.4,2.8));MODELS[7]();inst(baked.rock,spots(120,26,120,.8,5));
  M.leaf.color.set('#d9c79a');inst(baked.tuft??=tuftKit(),spots(260,25,80,.7,1.4))}
 if(p===3){inst(baked.pineS??=pineGeos('firsnow'),spots(210,30,190,2.6,5.4));MODELS[7]();inst(baked.rock,spots(26,28,100,1,3.6));ridge(150,95,110,26,5)}
 if(p===4){const g=new THREE.PlaneGeometry(900,500);g.rotateX(-PI/2);const u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u.getX(i)*70,u.getY(i)*40);const o=own(g,M.sea??=new THREE.MeshStandardMaterial({...(CP?{color:'#0fa8d8',roughness:.35,emissive:'#07607a',emissiveIntensity:.35}:{color:'#12616e',roughness:.1,normalMap:waterN}),transparent:true,opacity:.93}),0);o.position.set(0,-.62,-288);
  const fo=own(new THREE.PlaneGeometry(500,3.2,120,1),M.foam??=new THREE.MeshStandardMaterial({color:'#fff',transparent:true,opacity:.6,roughness:1,alphaMap:tDirt}),0);fo.rotation.x=-PI/2;fo.position.set(0,-.58,-39);inst(baked.palm??=palmGeos(),spots(CP?110:56,30,130,2.2,3.8,(x,z)=>z>-31));inst(baked.tree??=treeGeos(1),spots(50,70,170,2.2,4,(x,z)=>z>-10));MODELS[7]();inst(baked.rock,spots(30,30,90,.7,2.6));
  const h=ridge(260,40,60,999,2);h.position.z=170}
 /* light the scene from its own sky */
 const es=new THREE.Scene(),dm=dome.clone(),gd=new THREE.Mesh(new THREE.CircleGeometry(480,24),new THREE.MeshBasicMaterial({color:['#4b5a2c','#4a4a4a','#a06f49','#c5ced8','#a8946c'][p]}));dm.position.set(0,0,0);gd.rotation.x=-PI/2;gd.position.y=-6;es.add(dm,gd);const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;envRT?.dispose();envRT=pm.fromScene(es,.02,.1,1000);renderer.toneMapping=tm;gd.geometry.dispose();scene.environment=envRT.texture;
 for(const m of[...Object.values(M),gMat,waterMat,flagM,...(facs||[])])m.envMapIntensity=K.env*(m===waterMat||m===M.glass?1.5:1);visP.fill(99);paint(1)}

/* rain falls in a box around the camera */
const rain=(()=>{const n=phone?700:1300,p=new Float32Array(n*6);for(let i=0;i<n;i++){const x=R()*24,y=R()*14,z=R()*24;p.set([x,y,z,x+.02,y+.42,z],i*6)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT},vertexShader:'uniform float uT;void main(){vec3 p=position;float top=step(.5,float(gl_VertexID%2));p.y-=top*.42;p.x-=top*.02;vec3 o=cameraPosition;p.y-=uT*15.;p=mod(p-o,vec3(24.,14.,24.))-vec3(12.,7.,12.)+o;p.y+=top*.42;p.x+=top*.02;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(.86,.91,.96,.42);}'});const o=new THREE.LineSegments(g,m);o.frustumCulled=false;o.visible=false;scene.add(o);return o})();

/* dirt piles */
const moundGeo=(sd,flat)=>geo('md'+sd+flat,()=>{const g=new THREE.SphereGeometry(1,CP?13:40,CP?7:22,0,2*PI,0,PI/2),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const r=hy(x,z),n=Math.sin(x*7+sd)*Math.cos(z*6+sd)*.06+Math.sin(x*17+z*13+sd)*.028;y=flat?y*(.9+n*2):Math.max(0,(1-Math.pow(r,1.15)))*(1+n)+n*.5*(1-r);p.setXYZ(i,x*(1+n*1.2),y,z*(1+n*1.2));u.setXY(i,x*.8,z*.8+y*.7)}g.computeVertexNormals();return g});
const pileM=[0,1].map(i=>{const m=new THREE.Mesh(fillA(moundGeo(i+1,0).clone(),0),gMat);m.scale.set(2.5,2.3,2.5);m.castShadow=m.receiveShadow=true;scene.add(m);const s=new THREE.Group();const b=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.62),new THREE.MeshStandardMaterial({roughness:.6,side:2,map:canvasTex(256,(x,w,h)=>{x.fillStyle='#e8a412';x.fillRect(0,0,w,h);x.strokeStyle='#17130d';x.lineWidth=9;x.strokeRect(9,9,w-18,h-18);x.fillStyle='#17130d';x.font='900 62px Arial,sans-serif';x.textAlign='center';x.fillText('DIRT',w/2,76)},1,106)}));b.position.y=1.3;b.castShadow=true;s.add(b,bake('spost',k=>{for(const x of[-.55,.55])k.a('steel',cylg(.03,.03,1.6,8),'#9aa0a4',x,.8,-.03)}));m.userData.s=s;const f=worker(i?1:0);f.scale.setScalar(.85);f.position.set(i?-1.35:1.35,0,.15);f.rotation.y=i?-.25:.25;s.add(f);m.userData.f=f;scene.add(s);return m});
function setPiles(l){PILES=l;lock.fill(0);l.forEach(([x,z],i)=>{pileM[i].position.set(x,-.02,z);pileM[i].userData.s.position.set(x,0,z+2.75);for(let k=0;k<C;k++)if(hy(cx(k)-x,cz(k)-z)<2.75)lock[k]=1})}

/* ---------- machines, facing +z ---------- */
const COL=CP?['#ffb30a','#2a8ff0','#3cb862','#ff6fae']:['#e0a012','#b3261c','#1d5796','#2b7a3c'],CN=['Yellow','Red','Blue','Green'];
const VEH=[{n:'Digger',cap:12,sp:6,rate:.19,eye:[0,1.5,.02]},{n:'Bulldozer',cap:24,sp:5.2,rate:.3,wide:3,eye:[0,1.62,-.3]},{n:'Dump truck',cap:40,sp:6.8,rate:.12,eye:[0,1.34,.58]},{n:'Excavator',cap:16,sp:4.4,rate:.22,eye:[.33,1.5,.3],reach:2.35},{n:'Crane',cap:30,sp:3.2,rate:.42,eye:[.36,1.95,.42],reach:5.2,wide:4}];
const tyre=(r,w)=>bake(`ty${r}`,k=>{const L=geo('ly'+r,()=>{const g=new THREE.LatheGeometry([[.55,-.5],[.86,-.52],[.97,-.4],[1,-.2],[1,.2],[.97,.4],[.86,.52],[.55,.5]].map(([a,b])=>new THREE.Vector2(a*r,b*w)),CP?12:30);g.rotateZ(PI/2);return g});k.a('rub',L,'#232120');const nl=CP?11:22;for(let i=0;i<nl;i++)for(const s of[-1,1]){const a=(i+(s>0?.5:0))/nl*2*PI;k.a('rub',rbox(w*.52,r*(CP?.13:.09),r*(CP?.24:.12),.008),'#1b1a19',s*w*.25,Math.cos(a)*r*1.01,Math.sin(a)*r*1.01,a,0,0)}k.a('steel',cylg(r*.56,r*.56,w*.7,22),CP?'#ffd23f':'#b9b4a6',0,0,0,0,0,PI/2);k.a('dark',cylg(r*.44,r*.44,w*.76,22),'#3a3630',0,0,0,0,0,PI/2);k.a('steel',cylg(r*.2,r*.2,w*.98,12),'#a8a294',0,0,0,0,0,PI/2);for(let i=0;i<8;i++)k.a('steel',cylg(.012,.012,w*.86,6),'#ddd',0,Math.cos(i*.785)*r*.32,Math.sin(i*.785)*r*.32,0,0,PI/2)});
const ram=(k,x,y,z,l,rx)=>{k.a('dark',cylg(.036,.036,l*.6,10),'#2b2b2b',x,y-Math.cos(rx)*0,z,rx);k.a('steel',cylg(.02,.02,l,10),'#f2f4f5',x,y+Math.cos(rx)*l*.3,z+Math.sin(rx)*l*.3,rx)};
const cabParts=(k,P,x,z0,z1,y0,y1)=>{if(CP){y1+=.16;x+=.05;z1+=.05;z0-=.05}for(const s of[-1,1])for(const[z,t]of[[z0,0],[z1,.06]])k.a('dark',rbox(.05,y1-y0,.05,.01),'#1d1c1b',s*x,(y0+y1)/2,z-t/2,t);k.a('paint',rbox(x*2+.14,.07,z1-z0+.2,.03),P,0,y1+.02,(z0+z1)/2);k.a('glass',rbox(x*2-.03,y1-y0-.04,.012,.004),'#fff',0,(y0+y1)/2,z1);for(const s of[-1,1])k.a('glass',rbox(.012,y1-y0-.04,z1-z0-.04,.004),'#fff',s*x,(y0+y1)/2,(z0+z1)/2);k.a('amber',cylg(.045,.055,.09,12),'#ff9a1a',-x*.6,y1+.1,z0+.1);for(const s of[-.7,.7])k.a('lamp',rbox(.13,.07,.05,.015),'#fff',s*x,y1+.02,z1+.12);
};
/* the driver sits in the cab */
const SEAT=[[0,.86,-.06],[0,.98,-.42],[0,.88,.56],[.27,.86,.12],[.38,1.28,.32]];
function machine(v,c){const g=new THREE.Group(),P=COL[c],D=CP?'#4a434c':'#262422',CB=CP&&c===0?'#1fb8a8':P;const body=bake(`b${v}${c}`,k=>{
  if(v===0){k.a('paint',prof('ld1',[[-.95,.5],[-.95,.92],[-.86,1],[-.28,1.02],[-.24,.5]],.76,.04),P);k.a('dark',rbox(.84,.3,.12,.03),D,0,.5,-.98);k.a('dark',rbox(.3,.22,1.5,.03),D,0,.4,0);for(let i=0;i<6;i++)for(const s of[-1,1])k.a('dark',rbox(.012,.025,.34,.004),'#111',s*.385,.66+i*.045,-.62);for(let i=0;i<6;i++)k.a('dark',rbox(.5,.024,.02,.004),'#111',0,.62+i*.05,-.955);k.a('steel',cylg(.035,.035,.42,10),'#55504a',.2,1.2,-.7);k.a('steel',cylg(.045,.035,.05,10),'#55504a',.2,1.42,-.7);k.a('paint',rbox(.3,.42,.42,.03),P,0,.6,.42);for(const s of[-1,1]){k.a('paint',prof('fnd',[[-.34,0],[-.24,.13],[.24,.13],[.34,0],[.3,0],[.22,.09],[-.22,.09],[-.3,0]],.3,.008),P,s*.5,.76,-.5);k.a('steel',rbox(.02,.34,.02),'#ddd',s*.43,.85,-.16);k.a('lamp',cylg(.045,.045,.03,14),'#fff',s*.2,.86,.63,PI/2)}cabParts(k,P,.33,-.26,.24,.86,1.58);k.a('dark',rbox(.7,.2,.56,.03),D,0,.8,0)}
  if(v===1||v>2)for(const s of[-1,1]){k.a('dark',prof('trk',[[-.72,.05],[.62,.05],[.76,.22],[.66,.42],[-.7,.46],[-.86,.26]],.3,.03),'#2c2927',s*.55,0,-.06);const pt=[];for(let i=0;i<17;i++)pt.push([-.68+i*.08,.035,0]);for(let i=0;i<17;i++)pt.push([-.68+i*.08,.48,0]);[[.72,.13,.9],[.78,.25,1.57],[.73,.37,2.1],[-.82,.13,-.9],[-.92,.27,-1.57],[-.84,.4,-2.2]].forEach(a=>pt.push(a));pt.forEach(([z,y,r])=>k.a('steel',rbox(.34,.028,.06,.006),'#6d675e',s*.55,y,z-.06,r));for(let i=0;i<5;i++)k.a('steel',cylg(.085,.085,.33,14),'#847d70',s*.55,.15,-.55+i*.24,0,0,PI/2);for(const[z,y,r]of[[-.7,.27,.17],[.52,.23,.15]]){k.a('steel',cylg(r,r,.33,18),'#5c564d',s*.55,y,z,0,0,PI/2);k.a('paint',cylg(r*.6,r*.6,.35,14),P,s*.55,y,z,0,0,PI/2)}k.a('paint',rbox(.36,.03,1.35,.01),P,s*.55,.54,-.12)}
  if(v===1){k.a('dark',rbox(.74,.4,1.4,.03),D,0,.5,-.06);cabParts(k,P,.33,-.66,-.1,.98,1.72);k.a('paint',rbox(.74,.36,.68,.04),P,0,.82,-.4);k.a('dark',rbox(.5,.3,.14,.03),D,0,.62,-.86);for(const s of[-.22,0,.22])k.a('steel',prof('rip',[[0,0],[-.1,.36],[-.02,.36],[.06,.04]],.06,.008),'#6d675e',s,.2,-.98)}
  if(v===2){k.a('dark',rbox(.62,.16,2.05,.03),D,0,.48,-.08);k.a('paint',prof('cab2',[[.42,.42],[.42,.98],[1.0,.98],[1.12,.78],[1.12,.42]],.98,.05),CB);cabParts(k,CB,.36,.36,.88,.94,1.44);k.a('dark',rbox(.62,.24,.03,.01),'#151515',0,.66,1.135);for(let i=0;i<5;i++)k.a('steel',rbox(.58,.018,.02,.004),'#8b8f92',0,.58+i*.045,1.155);k.a('dark',rbox(1.02,.14,.12,.03),D,0,.42,1.12);for(const s of[-1,1]){k.a('lamp',rbox(.15,.1,.04,.015),'#fff',s*.4,.68,1.13);k.a('steel',cylg(.012,.012,.36,6),'#222',s*.52,1.08,.95,0,0,s*.5);k.a('dark',rbox(.09,.17,.05,.015),D,s*.6,1.18,.95);k.a('paint',prof('fn2',[[-.36,0],[-.27,.12],[.27,.12],[.36,0],[.32,0],[.24,.08],[-.24,.08],[-.32,0]],.26,.008),CB,s*.48,.64,.68);k.a('dark',cylg(.13,.13,.4,14),'#4a4540',s*.4,.5,.12,PI/2)}k.a('steel',cylg(.035,.035,.7,10),'#777',.36,1.1,.24)}
  if(v===3){k.a('dark',cylg(.36,.4,.14,24),D,0,.56,-.06);k.a('paint',prof('exh',[[-.98,.66],[-1.02,.92],[-.9,1.14],[-.3,1.14],[-.26,.66]],1.06,.05),P);k.a('dark',rbox(1.04,.08,1.25,.02),D,0,.66,-.05);k.a('paint',rbox(.2,.34,.66,.03),P,-.44,.85,.1);for(let i=0;i<6;i++)for(const s of[-1,1])k.a('dark',rbox(.012,.022,.36,.004),'#111',s*.535,.78+i*.045,-.62);k.a('steel',cylg(.035,.035,.26,10),'#4c4741',-.3,1.26,-.6);for(const s of[-1,1])k.a('steel',cylg(.012,.012,.6,6),'#d9b23c',s*.5,1.32,-.58,PI/2);k.a('lamp',rbox(.12,.07,.05),'#fff',-.36,1.1,.45)}
  if(v===4){k.a('dark',cylg(.4,.44,.16,24),D,0,.58,-.06);k.a('paint',rbox(1.08,.7,1.3,.05),P,0,1.04,-.42);k.a('dark',rbox(1.12,.5,.3,.04),'#3b3733',0,.95,-1.16);for(let i=0;i<7;i++)for(const s of[-1,1])k.a('dark',rbox(.012,.024,.7,.004),'#111',s*.545,.86+i*.06,-.5);k.a('steel',cylg(.13,.13,.5,18),'#777',-.1,1.46,-.5,0,0,PI/2);k.a('steel',cylg(.035,.035,.3,10),'#4c4741',-.4,1.5,-.8);
   const A=[1.05,.2],B=[6.1,4.75],n=20,L=Math.hypot(B[0]-A[0],B[1]-A[1]),q=Math.atan2(B[1]-A[1],B[0]-A[0]);for(const x of[-1,1])for(const y of[-1,1])k.a('paint',cylg(.018,.026,L,6),P,x*.13-.12,(A[0]+B[0])/2+y*.11*Math.sin(q),(A[1]+B[1])/2-y*.11*Math.cos(q),q);for(let i=0;i<n;i++){const t=(i+.5)/n,y=lerp(A[0],B[0],t),z=lerp(A[1],B[1],t);for(const x of[-1,1])k.a('paint',cylg(.01,.01,.36,5),P,x*.13-.12,y,z,q+(i%2?.7:-.7));k.a('paint',cylg(.01,.01,.36,5),P,-.12,y+.11*Math.sin(q),z-.11*Math.cos(q),q,0,i%2?.75:-.75)}
   k.a('steel',cylg(.14,.14,.1,18),'#666',-.12,6.05,4.85,0,0,PI/2);k.a('steel',cylg(.008,.008,5.9,5),'#333',-.12,3.75,1.95,Math.atan2(5.3,4.6))}});

 const nose=new THREE.Group(),arm=new THREE.Group(),w=[];g.add(body,nose,arm);
 const wh=(x,z,r,q=.24)=>{const t=tyre(r,q);t.position.set(x,r,z);g.add(t);w.push(t)};
 const ld=new THREE.Mesh(moundGeo(3,1),M.dirt);ld.castShadow=ld.receiveShadow=true;
 if(v===0){for(const x of[-.5,.5]){wh(x,.42,.34);wh(x,-.5,.34)}arm.position.set(0,.8,.22);
  arm.add(bake('a0'+c,k=>{for(const s of[-1,1]){k.a('paint',prof('la',[[0,-.05],[0,.07],[.42,.03],[.86,-.3],[.9,-.42],[.8,-.42],[.4,-.1]],.07,.012),P,s*.3,0,0);ram(k,s*.18,-.12,.22,.5,1.35);k.a('steel',cylg(.035,.035,.09,10),'#ddd',s*.3,0,.02,0,0,PI/2);k.a('steel',cylg(.03,.03,.09,10),'#ddd',s*.3,-.36,.85,0,0,PI/2)}k.a('paint',cylg(.045,.045,.6,12),P,0,-.08,.44,0,0,PI/2);k.a('paint',rbox(.07,.34,.08,.015),P,0,.02,.5,.4);ram(k,0,.12,.55,.5,1.75);
   k.a('steel',prof('bk',[[0,-.04],[-.02,.28],[.06,.42],[.09,.4],[.03,.26],[.06,0],[.5,-.02],[.5,-.05]],1.16,.006),'#8f8a80',0,-.6,.84);for(const s of[-1,1])k.a('steel',prof('bks',[[0,0],[0,.3],[.08,.42],[.5,-.02],[.46,-.04]],.03,.005),'#7d786f',s*.58,-.6,.84);for(let i=0;i<8;i++)k.a('steel',prof('bt',[[0,-.025],[0,.025],[.12,-.01]],.055,.004),'#c4beb2',-.5+i*.143,-.63,1.33)}));ld.userData.s=[.5,.34,.24];ld.position.set(0,-.54,1.08);arm.add(ld)}
 if(v===1){nose.add(bake('n1'+c,k=>{k.a('paint',prof('hd',[[-.12,.6],[-.12,1.06],[.5,1.0],[.58,.92],[.58,.5],[.2,.5]],.6,.04),P);for(let i=0;i<7;i++)for(const s of[-1,1])k.a('dark',rbox(.012,.02,.36,.004),'#111',s*.305,.64+i*.04,.22);k.a('dark',rbox(.44,.36,.03,.01),'#1a1a1a',0,.72,.6);for(let i=0;i<6;i++)k.a('steel',rbox(.42,.014,.02,.004),'#777',0,.58+i*.055,.612);k.a('steel',cylg(.035,.035,.36,10),'#4c4741',-.17,1.18,.25);k.a('steel',cylg(.055,.055,.16,12),'#4c4741',.17,1.1,.2);for(const s of[-1,1])k.a('lamp',cylg(.04,.04,.04,12),'#fff',s*.2,1.03,.5,PI/2)}));arm.position.set(0,.36,.35);
  arm.add(bake('a1'+c,k=>{for(const s of[-1,1]){k.a('paint',rbox(.09,.12,.9,.02),P,s*.78,-.14,.1);ram(k,s*.24,.12,.32,.5,1.3)}k.a('steel',geo('bld',()=>{const pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push([Math.cos(t*2.2-1.1)*-.13+.13,-.32+t*.66])}for(let i=8;i>=0;i--){const q=pts[i];pts.push([q[0]-.045,q[1]])}return prof('blp',pts,1.95,.006)}),'#97917f',0,0,.56);k.a('steel',rbox(1.98,.07,.03,.006),'#cfc9bc',0,-.32,.66);for(const s of[-1,1])k.a('steel',rbox(.03,.66,.22,.008),'#7d786f',s*.98,0,.66);k.a('dark',rbox(1.2,.1,.08,.01),D,0,.02,.5)}));ld.userData.s=[.9,.42,.3];ld.position.set(0,-.3,.82);arm.add(ld)}
 if(v===2){for(const x of[-.5,.5]){wh(x,.68,.3);wh(x,-.34,.3);wh(x,-.88,.3)}arm.position.set(0,.6,-1.12);
  arm.add(bake('a2'+c,k=>{k.a('paint',prof('bed',[[-.06,.12],[.1,0],[1.32,.02],[1.4,.62],[1.78,.7],[1.78,.74],[1.34,.68],[1.27,.09],[.12,.07],[-.03,.17]],1.1,.01),P);for(const s of[-1,1]){k.a('paint',prof('bds',[[-.06,.12],[.1,0],[1.32,.02],[1.4,.62],[.06,.52]],.05,.01),P,s*.53,0,0);k.a('paint',rbox(.08,.06,1.36,.02),P,s*.56,.57,.72,-.075);for(let i=0;i<5;i++)k.a('paint',rbox(.045,.46,.05,.01),P,s*.57,.28,.2+i*.27)}for(const s of[-.2,.2])k.a('dark',rbox(.08,.1,1.2,.01),D,s,-.05,.65)}));ld.userData.s=[.48,.52,.62];ld.position.set(0,.14,.68);arm.add(ld)}
 if(v>2){const cb=bake('cb'+c,k=>cabParts(k,P,.24,-.26,.26,.86,1.66));cb.position.set(v===3?.27:.38,v===3?0:.42,v===3?.16:.36);body.add(cb)}
 if(v===3){arm.position.set(-.2,.92,.2);arm.add(bake('a3'+c,k=>{k.a('paint',prof('bm',[[-.04,-.1],[-.08,.1],[.62,1.02],[.86,1.06],[1.52,.86],[1.52,.74],[.9,.84],[.72,.78],[.1,-.08]],.17,.02),P);for(const s of[-1,1])ram(k,s*.15,.4,.42,.75,.75);ram(k,0,1.12,1.05,.7,1.75);k.a('paint',prof('stk',[[1.36,1.0],[1.5,1.02],[2.08,-.34],[2.0,-.42],[1.9,-.38],[1.44,.7]],.13,.018),P);ram(k,0,.55,1.86,.62,2.72);for(const[y,z]of[[.8,1.48],[-.36,2.0],[0,0]])k.a('steel',cylg(.045,.045,.24,12),'#ccc',0,y,z,0,0,PI/2)}));
  const b=new THREE.Group();b.position.set(0,-.38,2);b.add(bake('ebk',k=>{k.a('steel',prof('ebp',[[-.05,.06],[.1,.08],[.24,-.1],[.22,-.36],[.02,-.52],[-.24,-.5],[-.22,-.46],[0,-.47],[.18,-.34],[.19,-.12],[.08,.03]],.56,.006),'#8f8a80');for(const s of[-1,1])k.a('steel',prof('ebs',[[-.05,.06],[.1,.08],[.24,-.1],[.22,-.36],[.02,-.52],[-.24,-.5]],.025,.005),'#7d786f',s*.28);for(let i=0;i<5;i++)k.a('steel',prof('ebt',[[-.22,-.51],[-.22,-.46],[-.36,-.47]],.05,.004),'#c4beb2',-.22+i*.11)}));ld.userData.s=[.27,.24,.22];ld.position.set(0,-.4,0);b.add(ld);arm.add(b);g.userData.bk=b}
 if(v===4){arm.position.set(-.12,1.5,4.98);const sh=new THREE.Group();const half=bake('clam',k=>{k.a('steel',prof('clp',[[0,.1],[.1,.12],[.5,-.12],[.42,-.42],[0,-.6],[0,-.55],[.38,-.38],[.44,-.12],[.1,.06]],.8,.006),'#8f8a80');for(const s of[-1,1])k.a('steel',prof('cls',[[0,.1],[.1,.12],[.5,-.12],[.42,-.42],[0,-.6]],.03,.005),'#6f6a62',s*.4);for(let i=0;i<5;i++)k.a('steel',rbox(.05,.12,.03,.005),'#c4beb2',-.3+i*.15,-.62,.01)}),h2=half.clone();h2.rotation.y=PI;const hh=new THREE.Group();hh.add(h2);sh.add(half,hh);sh.add(bake('clt'+c,k=>{k.a('paint',rbox(.5,.16,.26,.03),P,0,.52,0);for(const x of[-1,1])for(const z of[-1,1])k.a('steel',cylg(.016,.016,.52,6),'#999',x*.22,.28,z*.2,z*.5);k.a('steel',cylg(.09,.09,.08,14),'#555',0,.64,0,0,0,PI/2)}));arm.add(sh);ld.userData.s=[.38,.3,.42];ld.position.set(0,-.3,0);sh.add(ld);const rope=new THREE.Mesh(cylg(.012,.012,1,6),M.dark);rope.geometry=geo('rope',()=>{const q=merge([[cylg(.012,.012,1,6),new THREE.Matrix4(),'#222']]);q.translate(0,.5,0);return q});arm.add(rope);rope.position.y=.68;g.userData.rope=rope;g.userData.clam=[half,hh]}
 const mk=new THREE.Mesh(geo('mk',()=>{const q=new THREE.ConeGeometry(.16,.28,4);q.rotateX(PI);return q}),new THREE.MeshStandardMaterial({color:P,emissive:P,emissiveIntensity:.6}));mk.position.y=2.2;g.add(mk);const dr=worker(0,P);dr.scale.setScalar(CP?.47:.4);if(CP)dr.children[0].geometry;dr.position.set(...SEAT[v]);body.add(dr);Object.assign(g.userData,{w,arm,ld,body,nose,mk,dr});return g}

/* ---------- the driver's seat ---------- */
function interior(v){const joy=v!==2;const g=new THREE.Group();g.add(bake('int'+joy,k=>{const D='#2c2c2e';if(!joy){k.a('dark',prof('dsh',[[.2,-.7],[.2,-.42],[.3,-.36],[.52,-.35],[.56,-.7]],1.1,.02),D);k.a('dark',rbox(1.12,.03,.24,.012),'#363638',0,-.35,.42)}else{k.a('dark',rbox(1.12,.05,.07,.02),D,0,-.74,.52);k.a('dark',rbox(1.1,.03,.6,.01),'#232325',0,-.8,.2);k.a('dark',rbox(.05,.34,.05,.012),D,.42,-.5,.36)}
  for(const s of[-1,1]){k.a('dark',rbox(.055,1.05,.06,.015),D,s*.5,.12,.5,-.12,0,s*.05);k.a('dark',rbox(.05,1.1,.05,.015),D,s*.56,.12,-.3);k.a('dark',rbox(.05,.05,.9,.015),D,s*.55,-.3,.1);k.a('dark',rbox(.05,.06,.9,.015),D,s*.53,.5,.1);k.a('gloss',rbox(.03,.2,.13,.02),'#151515',s*.62,.12,.6,0,s*.3);k.a('glass',rbox(.005,.17,.1,.002),'#fff',s*.6,.12,.595,0,s*.3)}
  k.a('dark',rbox(1.12,.12,.12,.03),D,0,.5,.46);k.a('dark',rbox(.24,.05,.02,.01),'#0c0c0c',0,.4,.47);if(!joy){k.a('dark',cylg(.012,.018,.24,8),'#111',-.3,-.4,.14,.1);k.a('gloss',sph(.028,12),'#111',-.3,-.27,.13);k.a('dark',cylg(.028,.034,.24,12),'#151515',0,-.36,.32,-.95);for(let i=0;i<5;i++)k.a('gloss',rbox(.03,.02,.02,.005),['#ddd','#e7a312','#4db15a','#ddd','#c22117'][i],-.4+i*.045,-.335,.34)}}));
 const wheel=new THREE.Group();wheel.position.set(0,-.25,.24);wheel.rotation.x=-.62;const spin=new THREE.Group();spin.add(bake('swh',k=>{k.a('dark',tor(.128,.0145),'#1a1a1b');k.a('gloss',geo('ylm',()=>new THREE.TorusGeometry(.128,.0155,10,6,.28)),'#e8a512',0,0,0,0,0,PI/2-.14);k.a('steel',cylg(.034,.034,.03,16),'#2b2b2c',0,0,0,PI/2);for(let i=0;i<3;i++)k.a('steel',rbox(.022,.11,.008,.003),'#8d9194',Math.cos(i*2.094+PI/2+PI)*.07,Math.sin(i*2.094+PI/2+PI)*.07,0,0,0,i*2.094+PI)}));wheel.add(spin);g.add(wheel);wheel.visible=!joy;
 const sticks=joy?[-1,1].map(s=>{const j=new THREE.Group();j.position.set(s*.2,-.42,.2);j.add(bake('jst',k=>{k.a('dark',cylg(.03,.045,.05,14),'#101010',0,.02,0);k.a('steel',cylg(.008,.008,.1,8),'#888',0,.08,0);k.a('dark',cylg(.019,.015,.1,14),'#141414',0,.16,0,.12);k.a('dark',sph(.021,12),'#141414',0,.21,.006,0,0,0,1,.7,1);k.a('gloss',cylg(.006,.006,.012,8),'#d02a1c',.007,.226,.002);k.a('gloss',cylg(.006,.006,.012,8),'#e8a512',-.008,.226,.002)}));g.add(j);return j}):null;
 if(joy)g.add(bake('pods',k=>{for(const s of[-1,1]){k.a('dark',rbox(.13,.1,.34,.03),'#202022',s*.2,-.47,.12);for(let i=0;i<4;i++)k.a('gloss',cylg(.006,.006,.02,8),['#ddd','#4db15a','#e7a312','#c22'][i],s*.2+(i-1.5)*.022,-.415,.06)}for(const s of[-.05,.05]){k.a('dark',cylg(.008,.008,.24,8),'#666',s,-.42,.36,-.3);k.a('dark',rbox(.06,.012,.09,.004),'#222',s,-.52,.33,-.4)}}));
 const bob=worker(0);bob.scale.setScalar(.06);bob.position.set(.41,-.21,.345);bob.rotation.y=PI;g.add(bob);
 const cv=document.createElement('canvas');cv.width=256;cv.height=128;const ct=new THREE.CanvasTexture(cv);ct.colorSpace=THREE.SRGBColorSpace;const sc=new THREE.Mesh(new THREE.PlaneGeometry(.19,.095),new THREE.MeshBasicMaterial({map:ct,toneMapped:false}));sc.position.set(.37,-.27,.33);sc.rotation.set(-.35,PI,0,'YXZ');const scb=new THREE.Mesh(rbox(.215,.12,.02,.01),M.dark);scb.position.set(.37,-.27,.345);scb.rotation.x=.35;g.add(sc,scb);
 /* rain on the glass, cleared by the wiper */
 const gv=document.createElement('canvas');gv.width=gv.height=256;const gt=new THREE.CanvasTexture(gv);gt.colorSpace=THREE.SRGBColorSpace;const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.02,.76),new THREE.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false}));gl.position.set(0,.1,.5);gl.rotation.y=PI;g.add(gl);
 const wip=new THREE.Group();wip.add(bake('wip',k=>{k.a('dark',rbox(.014,.62,.012,.004),'#0b0b0b',0,.31,0);k.a('dark',rbox(.02,.46,.02,.004),'#0b0b0b',.012,.4,.004)}));wip.position.set(0,-.29,.51);g.add(wip);
 g.traverse(o=>{if(o.isMesh)o.castShadow=false});g.visible=false;scene.add(g);const x=gv.getContext('2d'),s=cv.getContext('2d');let last='',rt=0;
 return{g,tick(p,dt,t,wet){spin.rotation.z=(p.steer||0)*1.5;if(joy){sticks[0].rotation.set((p.fwd||0)*.32,0,(p.steer||0)*.36);sticks[1].rotation.set(clamp(p.anim,-1,1)*-.4,0,Math.sin(t*9)*p.anim*.12)}bob.rotation.z=Math.sin(t*11)*.05*(1+Math.abs(p.moving||0)*.3);bob.rotation.x=Math.sin(t*9)*.08*(p.moving?1:.3)+(p.sw||0)*.2;
  const cap=VEH[p.v].cap,k=p.load+'|'+p.v+'|'+Math.round((p.moving||0)*2);if(k!==last){last=k;s.fillStyle='#07100f';s.fillRect(0,0,256,128);s.fillStyle='#eaf6ee';s.font='900 60px Arial,sans-serif';s.fillText(p.load,16,64);s.font='700 20px Arial,sans-serif';s.fillStyle='#8fb3a4';s.fillText('of '+cap+' loads',16,90);s.fillText(Math.round((p.moving||0)*3)+' mph',150,44);s.fillStyle='#1d332c';s.fillRect(16,100,224,14);s.fillStyle=p.load>=cap?'#ff7a2a':'#44d07a';s.fillRect(16,100,224*p.load/cap,14);ct.needsUpdate=true}
  gl.visible=wip.visible=!!wet;if(wet){const a=Math.sin(t*2.6),an=a*1.05;wip.rotation.z=-an;rt+=dt;if(rt>.05){rt=0;x.globalCompositeOperation='destination-out';x.strokeStyle='#000';x.lineWidth=20;x.beginPath();x.moveTo(128,268);x.lineTo(128-Math.sin(-an)*-262*.75,268-Math.cos(an)*262);x.stroke();x.fillStyle='rgba(0,0,0,.015)';x.fillRect(0,0,256,256);x.globalCompositeOperation='source-over';for(let i=0;i<9;i++){const X=R()*256,Y=R()*256,q=1+R()*R()*5;x.fillStyle='rgba(28,36,40,.45)';x.beginPath();x.ellipse(X,Y,q,q*1.2,0,0,7);x.fill();x.fillStyle='rgba(235,244,250,.75)';x.beginPath();x.arc(X-q*.25,Y-q*.35,q*.42,0,7);x.fill()}gt.needsUpdate=true}}},
  free(){scene.remove(g);ct.dispose();gt.dispose()}}}

/* arrows: blue points down = dig, orange points up = fill */
const cone=(c,f)=>{const q=new THREE.ConeGeometry(.2,.46,4);if(f)q.rotateX(PI);const m=new THREE.InstancedMesh(q,new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.55,roughness:.35}),C);m.frustumCulled=false;m.count=0;scene.add(m);return m};
const aUp=cone('#ff7a12',0),aDn=cone('#1677e6',1);
function arrows(on,t){let u=0,d=0;if(on)for(let k=0;k<C;k++){const w=T[k]-H[k];if(!w)continue;const s=.6+Math.min(4,Math.abs(w))*.17,y=Math.max(vis[k]*STEP,vis[k]<0?-.1:0)+.42*s+.14+(calm?0:Math.sin(t*4+k)*.05);
  MX.makeRotationY(t*1.2).scale(V3(s,s,s)).setPosition(cx(k),y,cz(k));w>0?aUp.setMatrixAt(u++,MX):aDn.setMatrixAt(d++,MX)}
 aUp.count=u;aDn.count=d;aUp.visible=u>0;aDn.visible=d>0;aUp.instanceMatrix.needsUpdate=aDn.instanceMatrix.needsUpdate=true}
/* flying clods and dust */
const BN=220,bits=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.075,0),new THREE.MeshStandardMaterial({roughness:1}),BN),bit=[...Array(BN)].map(()=>({l:0}));let bi=0;bits.frustumCulled=false;bits.castShadow=true;scene.add(bits);
const DN=120,du=[...Array(DN)].map(()=>({l:0})),dP=new Float32Array(DN*3),dA=new Float32Array(DN*2);let di=0;const dG=new THREE.BufferGeometry();dG.setAttribute('position',new THREE.BufferAttribute(dP,3));dG.setAttribute('a',new THREE.BufferAttribute(dA,2));
const dustU={uC:{value:new THREE.Color('#b99a78')},uH:{value:800}},dust=new THREE.Points(dG,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:dustU,vertexShader:'attribute vec2 a;varying float o;uniform float uH;void main(){o=a.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(220.,a.x*uH/-p.z);}',fragmentShader:'varying float o;uniform vec3 uC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC,o*pow(max(0.,1.-r),1.6));\n#include <colorspace_fragment>\n}'}));dust.frustumCulled=false;scene.add(dust);
const puff=(x,y,z,n=1,s=.5)=>{if(sky===2)return;for(let i=0;i<n;i++){Object.assign(du[di],{x:x+(R()-.5)*.7,y:y+.1+R()*.2,z:z+(R()-.5)*.7,l:1,s:s*(.7+R()*.6),vx:(R()-.5)*.6,vz:(R()-.5)*.6});di=(di+1)%DN}};
const spray=(x,y,z,n,c,v=2.4)=>{if(!c)puff(x,y,z,2,.75);for(let i=0;i<n*(c?1:2);i++){const b=bit[bi];if(c)tc.set(c);else tc.setRGB(.17,.105,.06).multiply(U.uTone.value).multiplyScalar(.7+R()*.7);if(!c&&CP)tc.copy(U.uTone.value).multiplyScalar(.7+R()*.5);bits.setColorAt(bi,tc);bi=(bi+1)%BN;Object.assign(b,{x:x+(R()-.5)*.7,y:y+.2,z:z+(R()-.5)*.7,vx:(R()-.5)*v,vy:v*(.5+R()*.7),vz:(R()-.5)*v,l:.7+v*.1,q:.4+R()*1.2,r:R()*6})}if(bits.instanceColor)bits.instanceColor.needsUpdate=true};
function bitsTick(dt){for(let i=0;i<BN;i++){const b=bit[i],s=b.l>0?Math.min(1,b.l*3)*b.q:0;if(b.l>0){b.l-=dt;b.vy-=9*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt}MX.makeRotationY(b.r||0).scale(V3(s,s,s)).setPosition(b.x||0,b.y||0,b.z||0);bits.setMatrixAt(i,MX)}bits.instanceMatrix.needsUpdate=true;
 for(let i=0;i<DN;i++){const d=du[i];if(d.l>0){d.l-=dt*.9;d.x+=d.vx*dt;d.z+=d.vz*dt;d.y+=dt*.35}dP.set([d.x||0,d.y||0,d.z||0],i*3);dA.set([(d.s||0)*(1.9-d.l),Math.max(0,d.l)*.34],i*2)}dG.attributes.position.needsUpdate=dG.attributes.a.needsUpdate=true}
const itemG=new THREE.Group(),deco=new THREE.Group();scene.add(itemG,deco);const itemM=new Map();
function syncItem(k){const o=itemM.get(k);if(o&&o.userData.i===item[k])return;if(o){itemG.remove(o);itemM.delete(k)}if(item[k]){const g=model(item[k]);g.userData.i=item[k];g.position.set(cx(k),groundY(cx(k),cz(k)),cz(k));if(item[k]<4||item[k]===7)g.rotation.y=k*1.7;itemG.add(g);itemM.set(k,g)}}
const syncItems=()=>{for(let k=0;k<C;k++)syncItem(k)};

/* what turns up when a build is finished */
function decorate(l){deco.clear();if(l==null)return;const L=LEVELS[l],at=(o,x,z,y=0,s=1)=>{o.position.set(x,y,z);o.scale.setScalar(s);deco.add(o);return o},grp=()=>new THREE.Group(),SK='#c99470',top=(x,z)=>L.t[cellAt(x,z)]*STEP;
 const duck=c=>{const g=grp();const b=ball(g,.3,c,0,.12,0);b.scale.set(.8,.62,1.25);const n=ball(g,.15,c,0,.42,.26);n.scale.y=1.1;const q=cyl(g,.02,.06,.16,'#e08a1e',0,.4,.44,10);q.rotation.x=PI/2;for(const s of[-1,1])ball(g,.02,'#111',s*.1,.47,.36);const t=ball(g,.12,c,0,.24,-.34);t.scale.set(.7,.6,1.3);return g};
 const rider=(g,i,y=.16,q=.5)=>{const r=capy('r'+i,{...CREW[i%8],fur:CREW[i%8].fur||FUR[0],hat:'beanie',hatColor:['#e8473c','#2a8ff0','#3cb862'][i%3],outfitColor:['#e8473c','#2a8ff0','#3cb862'][i%3]});r.scale.setScalar(q);r.position.y=y;g.add(r);return r};
 const crowd=(i,x,z,ry=0,q=.9,y=0)=>{const w=worker(i,CP?['#ffc928','#2a8ff0','#3cb862','#ff6fae'][i%4]:'#ffc928'),g=grp();w.scale.setScalar(q);g.add(w);at(g,x,z,y).rotation.y=ry;g.userData.go=t=>{w.position.y=Math.abs(Math.sin(t*4+i*1.3))*.22};return g};
 if(l===0)for(let k=0;k<C;k++)if(L.t[k]){at(model(3),cx(k),cz(k),STEP).rotation.y=k;surf[k]=1}
 if(l===1){let n=0;[[-2.1,-.5,.7],[-.7,-1,.1],[.8,-.9,-.2],[2.2,-.3,-.8]].forEach(([x,z,a],i)=>{const g=grp(),b=bather(i);b.scale.setScalar(.95);g.add(b);at(g,x,z,-1.05).rotation.y=a;g.userData.go=t=>{b.position.y=Math.sin(t*1.3+i)*.05;if(!i&&(t-n>.22||t<n)){n=t;Object.assign(du[di],{x:(R()-.5)*7,y:.2,z:(R()-.5)*4,l:1,s:1.5,vx:.1,vz:0});di=(di+1)%DN}}});const g=duck('#ffd23f');at(g,0,0,-.2,.6).userData.go=t=>{g.position.x=Math.cos(t*.4)*3.4;g.position.z=.9+Math.sin(t*.4)*.7;g.rotation.y=-t*.4};for(let i=0;i<14;i++){const a=i/14*6.28;put(deco,rockGeo(i%3+1),['#9a948a','#b0aaa0','#857f76'][i%3],Math.cos(a)*6,.02,Math.sin(a)*4.4,'rock').scale.setScalar(.42+(i%4)*.09)}[[-7,-3],[7,-2.5],[6,4.5]].forEach(p=>at(model(1),...p,0,1.8));for(let k=0;k<C;k++)if(!L.t[k]&&hy(cx(k),cz(k)*1.3)<8.5)surf[k]=1}
 if(l===2){for(let k=0;k<C;k++)if(hy(cx(k),cz(k))<8)surf[k]=4;at(model(5),0,0,top(0,0));for(let i=0;i<3;i++){const g=grp(),c=['#b3261c','#1d5796','#2b7a3c'][i];box(g,.46,.05,.95,'#a8713d',0,.14,0,'wood');for(const x of[-.2,.2])box(g,.03,.08,1,'#c22',x,.06,0);rider(g,i);at(g,0,0).userData.go=t=>{const p=(t*.35+i/3)%1,a=i*2.1+.6,r=.8+p*6,x=Math.sin(a)*r,z=Math.cos(a)*r;g.position.set(x,groundY(x,z)+.04,z);g.rotation.set(Math.atan2(groundY(x-Math.sin(a)*.4,z-Math.cos(a)*.4)-groundY(x+Math.sin(a)*.4,z+Math.cos(a)*.4),.8),a,0,'YXZ')}}}
 if(l===3){for(let i=0;i<3;i++){const g=grp();put(g,prof('boat',[[-.6,.24],[.75,.28],[.5,0],[-.5,0]],.5,.06),['#b3261c','#e8e6df','#1d5796'][i],0,0,0);box(g,.36,.03,.8,'#a8713d',0,.27,0,'wood');cyl(g,.018,.022,1.2,'#a8713d',0,.85,.05,8,'wood');const s=put(g,geo('sail',()=>{const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute([0,.4,.02,0,1.42,.02,.12,.42,-.62,0,.4,.02,.12,.42,-.62,0,1.42,.02],3));q.setAttribute('uv',new THREE.Float32BufferAttribute(12,2));q.computeVertexNormals();return q}),'#f5f1e6',0,0,0,'matte');at(g,0,0,-.22).userData.go=t=>{const x=((t*1.1+i*6)%18)-9,f=q=>2.6*Math.sin(q/2.8);g.position.x=x;g.position.z=f(x);g.rotation.y=Math.atan2(.1,f(x+.1)-f(x))}}
  const b=grp();for(let i=-8;i<=8;i++){box(b,1.3,.06,.22,'#b98a5a',0,.78-i*i*.009,i*.24,'wood');if(i%4===0)for(const s of[-1,1])box(b,.07,.5,.07,'#96693f',s*.62,.98-i*i*.009,i*.24,'wood')}at(b,0,0);[[-5,4],[5,-4.5],[8,4],[-8,-4],[2,5]].forEach((p,i)=>at(model(i%2+1),...p,0,1.8));for(let k=0;k<C;k++)if(!L.t[k]&&Math.abs(cz(k))<7&&Math.abs(cx(k))<12)surf[k]=1}
 if(l===4)crowd(0,0,8.6,0,1.1);
 if(l===0){crowd(0,-6,1,.8);crowd(3,6,1,-.8)}
 if(l===3)crowd(1,-3,5.6);if(l===5){crowd(0,-1.7,8.4);crowd(2,1.7,8.4)}if(l===6){crowd(0,-3,7,.2);crowd(4,3,7,-.2)}if(l===7){crowd(2,-6.8,5,.6);crowd(5,6.8,5,-.6)}if(l===9)for(let i=0;i<8;i++)crowd(i,-5.2+i*1.5,3.4,0,.8);if(l===11)crowd(6,3,9,0,1);
 if(l===4)for(let i=0;i<8;i++){const a=i/8*6.28,g=grp();const b=ball(g,.36,COL[i%4],0,1.9,0);b.scale.y=1.2;cyl(g,.008,.008,1.5,'#eee',0,.75,0,4);at(g,Math.cos(a)*8,Math.sin(a)*8).userData.go=t=>{g.rotation.z=Math.sin(t*2+i)*.12}}
 if(l===5){for(const x of[-4.5,4.5])for(const z of[-4.5,4.5])at(model(5),x,z,2);at(model(8),0,-.5,0,2.4);for(const s of[-1,1])at(model(8),s*2.6,-2,0,1.3);box(deco,1.7,.1,1.7,'#a8713d',0,.05,6.5,'wood');for(let k=0;k<C;k++)if(m2(cx(k),cz(k))<4)surf[k]=1}
 if(l===6){at(model(5),0,0,2.5);[[-7,4],[7.5,3],[7,-5],[-7.5,-4]].forEach(p=>at(meshOf(baked.palm??=palmGeos()),...p,0,1.5));for(let k=0;k<C;k++)if(m2(cx(k),cz(k))<11)surf[k]=3}
 if(l===7){const lv=new THREE.Mesh(geo('lava',()=>new THREE.CylinderGeometry(1.8,1.8,.2,24)),new THREE.MeshStandardMaterial({color:'#250500',emissive:'#ff3c06',emissiveIntensity:3,emissiveMap:tRock,roughness:.6}));let n=0;at(lv,0,0,1.5).userData.go=t=>{lv.position.y=1.5+Math.sin(t*2)*.08;if(t-n>.1||t<n){n=t;spray(0,1.8,0,3,R()<.5?'#ff3a08':'#ff9a20',5);puff(0,2.6,0,2,1.8)}}}
 if(l===8){for(let k=0;k<C;k++)if(!L.t[k]&&Math.abs(cx(k))<13&&Math.abs(cz(k))<10.5)surf[k]=3;const s=grp();for(let i=0;i<12;i++){const a=i*.42;box(s,.62,.06,.62,'#1d8fc4',1.5*Math.cos(a)-.2,2.5-i*.2,1.5*Math.sin(a)+.6).rotation.y=-a}at(s,7,-5);for(let i=0;i<5;i++){const g=grp(),r=put(g,geo('fl',()=>{const q=new THREE.TorusGeometry(.34,.13,12,26);q.rotateX(PI/2);return q}),['#d6336c','#e8c34a','#e8661a','#2b7a3c','#fff'][i]);rider(g,i,-.12,.52);at(g,-8,0,-.14).userData.go=t=>{g.position.x=-8+Math.sin(t*.4+i*1.3)*2.8;g.position.z=Math.cos(t*.3+i*2)*3.8}}for(let i=0;i<5;i++){const u=grp();cyl(u,.02,.02,1.4,'#eee',0,.7,0,8);cyl(u,.02,.75,.3,['#b3261c','#1d5796','#e0a012'][i%3],0,1.45,0,10,'matte');at(u,-13,-4+i*2)}}
 if(l===9){for(let k=0;k<C;k++)if(L.t[k])surf[k]=2;else if(hy(cx(k)/18,cz(k)/12)<1)surf[k]=1;['#b3261c','#1d5796','#e0a012','#e6e6e2'].forEach((c,i)=>{const g=meshOf(baked['car'+c]??=carGeos(c));at(g,0,0,0,.62).userData.go=t=>{const a=t*(.5+i*.025)+i*.5,r=1+(i%2-.5)*.075,x=Math.cos(a)*13*r,z=Math.sin(a)*8*r,h=Math.atan2(-Math.sin(a)*13,Math.cos(a)*8);g.position.set(x,groundY(x,z),z);const s=Math.sin(h)*.5,q=Math.cos(h)*.5;g.rotation.set(Math.atan2(groundY(x-s,z-q)-groundY(x+s,z+q),1),h,0,'YXZ')}});[[0,0],[-5,1],[5,-1]].forEach(p=>at(model(1),...p,0,1.8))}
 if(l===10){at(meshOf(baked.palm??=palmGeos()),-.6,-.5,1.3,1.3);crowd(0,.7,.4,.3,.8,1.45);for(let k=0;k<C;k++){const r=hy(cx(k),cz(k)*1.15);if(r<3)surf[k]=3;else if(r>9.6&&r<13)surf[k]=1}for(let i=0;i<3;i++){const g=duck('#f3f1ea');at(g,0,0,-.2).userData.go=t=>{const a=t*.22+i*2.1;g.position.x=Math.cos(a)*6.4;g.position.z=Math.sin(a)*5.4;g.rotation.y=-a}}for(let i=0;i<9;i++)at(model(i%2+1),Math.cos(i*.7)*11.5,Math.sin(i*.7)*10.4,0,1.8)}
 if(l===12){for(let k=0;k<C;k++){const x=cx(k),z=cz(k),q=hy(x,z);if(q<5.7)surf[k]=3;else if(q<14&&Math.abs(x)<12)surf[k]=1}
  const W='#c07a3e',D='#9a5a2a',TL='#22c3b5',Y0=-.5,p=grp(),beam=(g,a,b,t,c=W)=>{const A=V3(...a),B=V3(...b),v=B.clone().sub(A),m=box(g,t,v.length(),t,c,0,0,0,'wood');m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V3(0,1,0),v.normalize());return m};
  for(const x of[-1,1])for(const z of[-1,1])beam(p,[x,0,z],[x,3,z],.2);for(const z of[-1,1])beam(p,[-2.9,0,z],[-2.9,2.1,z],.2);
  box(p,2.2,.14,2.2,W,0,1.5,0,'wood');box(p,2,.14,2.2,D,-1.95,1.1,0,'wood');
  for(const s of[-1,1]){const f=box(p,1.75,.1,2.7,'#d8452f',s*.68,3.42,0,'matte');f.rotation.z=-s*.72;const f2=box(p,1.78,.06,2.8,'#b83522',s*.7,3.36,0,'matte');f2.rotation.z=-s*.72}
  for(const z of[-1,1])for(const y of[1.45,1.95])beam(p,[-2.9,y,z],[-1,y,z],.09,D);for(const y of[1.45,1.95])beam(p,[-2.9,y,-1],[-2.9,y,1],.09,D);for(const y of[1.95,2.35])beam(p,[-1,y,-1],[1,y,-1],.09,D);
  const S0=[1.62,1.05],S1=[.62,2.6],S2=[.16,3.7];for(const[a,b]of[[S0,S1],[S1,S2]]){const L2=Math.hypot(a[0]-b[0],a[1]-b[1]),an=Math.atan2(a[0]-b[0],b[1]-a[1]);for(const[w,h,x,dy]of[[1,.08,0,0],[.09,.3,-.5,.12],[.09,.3,.5,.12]]){const m=box(p,w,h,L2+.08,TL,x,(a[0]+b[0])/2+dy,(a[1]+b[1])/2);m.rotation.x=an}}
  const cw=box(p,1.7,.1,2.1,'#d9a05c',1.62,.76,0,'wood');cw.rotation.set(0,PI/2,0);cw.rotation.order='YXZ';cw.rotation.x=.92;[[1.2,1.3,-.5],[1.45,1.05,.35],[1.75,.7,-.3],[2,.38,.45],[1.35,1.2,.05],[1.95,.5,-.65]].forEach(([x,y,z],i)=>ball(p,.12,['#ffc928','#e8473c','#2a8ff0','#3cb862'][i%4],x,y+.03,z));
  for(const x of[-.3,.3])beam(p,[-1.95+x,0,-1.75],[-1.95+x,1.15,-1.05],.06,'#f0e2c4');for(let i=0;i<4;i++)beam(p,[-2.3,.2+i*.25,-1.63+i*.15],[-1.6,.2+i*.25,-1.63+i*.15],.06,'#f0e2c4');
  at(p,-1.6,-.9,Y0,1);
  const sl=grp();rider(sl,0,0,.5);at(sl,-1.6,0,0).userData.go=t=>{const q=(t*.32)%1,u=Math.min(1,q*1.5),a=u<.68?u/.68:1,b=u<.68?0:(u-.68)/.32;sl.position.set(-1.6,Y0+(u<.68?lerp(S0[0],S1[0],a):lerp(S1[0],S2[0],b))+.12,-.9+(u<.68?lerp(S0[1],S1[1],a):lerp(S1[1],S2[1],b)));sl.rotation.x=u<.68?.45:u<1?.25:0;if(q>.67)sl.position.y+=Math.abs(Math.sin((q-.67)*28))*.25};
  const w=grp();for(const x of[-1.65,1.65])for(const z of[-1,1])beam(w,[x,0,z*.95],[x*.96,2.45,z*.08],.18);beam(w,[-1.85,2.45,0],[1.85,2.45,0],.2);at(w,3.1,-1.2,Y0);
  [-.72,.72].forEach((x,i)=>{const s=grp();for(const e of[-.28,.28])beam(s,[e,0,0],[e,-1.75,0],.035,'#f4e8cf');box(s,.72,.08,.34,'#2a8ff0',0,-1.78,0);rider(s,i+2,-1.74,.46);at(s,3.1+x,-1.2,Y0+2.4).userData.go=t=>{s.rotation.x=Math.sin(t*2+i*1.4)*.62}});
  crowd(0,-3.4,8.4,.2);crowd(1,.6,8.6,0,.8);crowd(3,2.6,8.4,-.2,.8);crowd(5,8.4,-6.6,-.6,.8,top(8.5,-6.6)-.42);
  [[-8.5,-6.5],[-10,1.5],[-6,-9.5],[9.5,5.5]].forEach((q,i)=>at(CP?meshOf(baked.palm??=palmGeos()):model(1),...q,0,1.5+i%2*.3));[[-7.6,4.8],[-8.6,3.6],[7.8,3.4],[5.4,7.2],[-5.2,-7],[3.6,-8.4]].forEach(q=>at(model(3),...q,0,1.3));
  for(let i=-10;i<=10;i++)at(model(6),i,-11.2);at(model(4),-9.6,-13.6,0,3)}
 if(l===11){for(let k=0;k<C;k++)if(L.t[k]>3)surf[k]=4;else if(L.t[k]<2&&Math.abs(cx(k))<16&&Math.abs(cz(k))<9)surf[k]=1;at(model(5),0,-2,top(.1,-2.1));const r=srand(5);for(let i=0;i<26;i++){const x=(r()-.5)*28,z=(r()-.5)*15,k=cellAt(x,z);if(k>=0&&L.t[k]<2)at(model(2),x,z,L.t[k]*STEP,1.2+r()*.7)}}}

if(window.DIRT_WEB)$('signin')?.remove();
/* ---------- sound ---------- */
let AC,mute=store.get('mute',false);
const wake=()=>{try{AC??=new(window.AudioContext||window.webkitAudioContext)();AC.resume()}catch{}};
addEventListener('pointerdown',wake);addEventListener('keydown',wake);
function tone(f,d=.12,ty='triangle',v=.14,at=0,f2=f){if(!AC||mute)return;const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d)}
let nb;function crunch(f,v=.2){if(!AC||mute)return;if(!nb){nb=AC.createBuffer(1,4000,AC.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<4000;i++)a[i]=(R()*2-1)*(1-i/4000)}const s=AC.createBufferSource(),q=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;q.type='lowpass';q.frequency.value=f*(.8+R()*.4);g.gain.value=v;s.connect(q).connect(g).connect(AC.destination);s.start()}
const tada=()=>[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.22,'square',.07,i*.13));

/* ---------- game state ---------- */
let T0=0,last=0,lastSec=-1;
const S={phase:'menu',mode:'timed',lvl:0,tl:0,t:0,help:true,rid:0,keep:0,slot:0,total:1,paused:0};
let nLocal=store.get('players',1),me=[],stamp={k:'item',v:1},cm=store.get('cam',0),dirty=0,saveT=0;
const remote=new Map(),pend=new Set();
const timed=()=>S.mode==='timed',live=()=>S.phase==='play';
const err=()=>{let e=0;for(let k=0;k<C;k++)e+=Math.abs(T[k]-H[k]);return e};
const pct=()=>clamp(1-err()/LEVELS[S.lvl].work,0,1);
let toastT;const toast=s=>{$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),1700)};
const huge=s=>$('huge').textContent=s;
const show=id=>{for(const s of['menu','pick','sites','online'])$(s).hidden=s!==id;$('hud').hidden=!!id;$('over').hidden=true};
const clearSite=()=>{clearTrk();H.fill(0);surf.fill(0);item.fill(0);syncItems();decorate(null);water.visible=false};

const mkP=(c,v,i,n)=>{const p={x:(i-(n-1)/2)*2.8,z:timed()&&!LEVELS[S.lvl].big?12.9:17,d:Math.PI,v,c,load:0,ix:0,iz:0,in:{},cool:0,anim:0,mesh:machine(v,c)};scene.add(p.mesh);return p};
function setVeh(p,v){if(p.v===v)return;scene.remove(p.mesh);p.int?.free();p.int=null;p.v=v;p.mesh=machine(v,p.c);scene.add(p.mesh);p.load=Math.min(p.load,VEH[v].cap)}
const allP=()=>[...me,...[...remote.values()].flat()];
const used=()=>new Set([...remote.values()].flat().map(p=>p.c));
function crew(){me.forEach(p=>{scene.remove(p.mesh);p.int?.free()});const u=used(),free=[0,1,2,3].filter(c=>!u.has(c));const first=timed()&&LEVELS[S.lvl].up?2:0,order=[first,first?3:2,1,4];
 me=[];for(let i=0;i<nLocal;i++)me.push(mkP(free[i]??i,order[(i+u.size)%4],i+u.size,nLocal+u.size));controls()}

function start(mode,lvl,o={}){if(mode==='timed')mkThumbs();S.mode=mode;S.lvl=lvl;S.help=o.help??$('help').checked;S.rid=o.rid??(Date.now()%1e9);S.keep=0;S.paused=0;S.t=0;S.total=nLocal+used().size;clearSite();net.snapT=0;
 setPiles(mode==='timed'&&!LEVELS[lvl].big?[[-14.6,0],[14.6,0]]:[[-20,0],[20,0]]);if(mode==='timed'){T.set(LEVELS[lvl].t);S.phase='plan';S.tl=o.tl??limit(LEVELS[lvl],clamp(S.total,1,4));LEVELS[lvl].thumb&&$('mini').firstChild.getContext('2d').drawImage(LEVELS[lvl].thumb,0,0,300,200)}
 else{T.fill(0);S.phase='play';if(!net.on||net.host){S.slot=lvl;const s=store.get('site.'+lvl);if(s)unpack(s)}}
 show(null);crew();$('mini').hidden=mode!=='timed';$('mini').classList.remove('on');$('tray').hidden=mode==='timed';$('clock').style.visibility=mode==='timed'?'':'hidden';$('skip').hidden=mode!=='timed'||!!(net.on&&!net.host);
 huge(mode==='timed'?LEVELS[lvl].n:'');if(mode==='free')toast('Drive up and dig. Pick a piece, then tap Place');lastSec=-1;net.push()}
function count(){S.phase='count';S.t=0;$('skip').hidden=true;lastSec=-1;net.push()}
function play(){S.phase='play';huge('');toast(S.help?'Blue arrows: dig. Orange arrows: fill':'Match the plan. Watch your heights!');net.push()}
function finish(){if(S.phase==='done')return;S.phase='done';const p=pct(),st=p>=1?3:p>=.85?2:p>=.6?1:0,L=LEVELS[S.lvl],boss=!net.on||net.host;huge('');
 if(st){decorate(S.lvl);water.visible=!!L.water;tada();for(let i=0;i<5;i++)spray((R()-.5)*12,2,(R()-.5)*12,14,COL[i%4],7)}else tone(300,.5,'triangle',.15,0,150);
 const best=store.get('best',{}),b=best[S.lvl]||{s:0,l:-1},left=Math.round(S.tl);if(!S.keep&&(st>b.s||st===3&&left>b.l)){best[S.lvl]={s:Math.max(st,b.s),l:st===3?left:b.l};store.set('best',best)}
 setTimeout(()=>{if(S.phase!=='done')return;const c=$('ocard');c.innerHTML=`<div class="stars" aria-label="${st} of 3 stars">${'★'.repeat(st)}${'☆'.repeat(3-st)}</div><h2></h2><p style="margin:0"></p>`+(boss?`<div class="row">${p<1?'<button class="sun" data-a="keep">Keep building, no clock</button>':''}<button data-a="again">Play again</button><button class="go" data-a="next">Next build</button></div><div class="row"><button data-a="home">Home</button></div>`:'<p>The crew boss picks what is next.</p>');
  c.querySelector('h2').textContent=st===3?'You built it!':st?'Nice work, crew!':'Time is up!';c.querySelector('p').textContent=st===3?(S.keep?'Finished in no-clock time.':`Every bit of dirt in place with ${left} seconds left.`):`${Math.floor(p*100)}% of the ${L.n.toLowerCase()} is built.`;$('over').hidden=false},st?2600:900);net.push()}
function home(){S.phase='menu';S.paused=0;save();clearSite();T.set(LEVELS[5].t);H.set(LEVELS[5].t);decorate(5);water.visible=true;huge('');me.forEach(p=>{scene.remove(p.mesh);p.int?.free()});me=[];setPiles([[-14.6,0],[14.6,0]]);show('menu');net.push();
 $('crewline').textContent=net.on?'Crew '+net.code+(net.host?': you pick the game':''):'Dig it, haul it, build it';if(net.on&&!net.host)lobby()}
$('ocard').onclick=e=>{const a=e.target.dataset.a;if(!a)return;$('over').hidden=true;
 if(a==='resume')S.paused=0;if(a==='home'){if(net.on&&!net.host)net.leave();home()}if(a==='again')start(S.mode,S.lvl);if(a==='next')start('timed',(S.lvl+1)%LEVELS.length);
 if(a==='keep'){decorate(null);surf.fill(0);water.visible=false;S.keep=1;S.phase='play';net.push()}
 if(a==='water'){water.visible=!water.visible;dirty=1;S.paused=0;net.push()}
 if(a==='flat'){if(e.target.dataset.ok){H.fill(0);surf.fill(0);item.fill(0);syncItems();dirty=1;S.paused=0;net.snapT=0}else{e.target.dataset.ok=1;e.target.textContent='Really clear it all?';$('over').hidden=false}}};
$('bPause').onclick=()=>{if(S.phase==='done')return;S.paused=net.on?0:1;$('mini').classList.remove('on');const boss=!net.on||net.host;$('ocard').innerHTML=`<h2>${net.on?'Menu':'Paused'}</h2><div class="row"><button class="go" data-a="resume">Keep playing</button></div>${boss?`<div class="row">${timed()?'<button data-a="again">Start over</button>':`<button class="sun" data-a="water">${water.visible?'Drain the water':'Fill holes with water'}</button><button data-a="flat">Clear the site</button>`}</div>`:''}<div class="row"><button data-a="home">${boss?'Home':'Leave crew'}</button></div>`;$('over').hidden=false};
$('skip').onclick=count;$('mini').onclick=()=>$('mini').classList.toggle('on');const CAMS=['Sky camera','Chase camera','Driver\'s seat','Wide camera'];const nextCam=()=>{cm=(cm+1)%4;store.set('cam',cm);toast(CAMS[cm]);me.forEach(p=>p.eye=null);$('hud').classList.toggle('split',me.length>1&&(cm===1||cm===2))};$('bZoom').onclick=nextCam;$('bZoom').setAttribute('aria-label','Change camera');$('bZoom').firstElementChild.innerHTML='<path d="M3 8h11v9H3zM14 11l6-3v9l-6-3"/>';
const snd=()=>$('sndw').setAttribute('d',mute?'M17 9l5 6M22 9l-5 6':'M17 9q3 3 0 6');$('bSnd').onclick=()=>{mute=!mute;store.set('mute',mute);snd()};snd();

/* ---------- digging ---------- */
const reach=p=>VEH[p.v].reach||1.45,ahead=p=>[p.x+Math.sin(p.d)*reach(p),p.z+Math.cos(p.d)*reach(p)];
const nearPile=(x,z)=>PILES.some(q=>Math.hypot(q[0]-x,q[1]-z)<2.7);
function targets(p,s){const[x,z]=ahead(p),n=VEH[p.v].wide||1,ok=k=>k>=0&&(s<0?H[k]>LO:H[k]<HI);
 if(timed()&&S.help){const a=[];for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const k=cellAt(x+i,z+j);if(k<0||(T[k]-H[k])*s<=0)continue;const d=Math.hypot(cx(k)-x,cz(k)-z);if(d<1.95)a.push([d,k])}return a.sort((a,b)=>a[0]-b[0]).slice(0,n).map(a=>a[1])}
 const r=new Set();for(let i=0;i<n;i++){const o=[0,1,-1,2][i];r.add(cellAt(x+Math.cos(p.d)*o,z-Math.sin(p.d)*o))}return[...r].filter(ok)}
function edit(k,dh){H[k]+=dh;surf[k]=0;if(item[k]){item[k]=0;syncItem(k)}touch(k);if(timed()&&H[k]===T[k])tone(700+R()*200,.1,'sine',.12)}
function touch(k){pend.add(k);editAt[k]=performance.now();dirty=1}
const say=(p,s)=>{if(performance.now()-(p.said||0)<1500)return;p.said=performance.now();toast(s);tone(190,.12,'square',.05)};
function work(p,s){const V0=VEH[p.v],[x,z]=ahead(p);p.cool=V0.rate;
 if(s<0){if(p.load>=V0.cap)return say(p,'Full! Go dump it');
  if(nearPile(x,z)){p.load=Math.min(V0.cap,p.load+[2,3,4,3,5][p.v]);p.anim=1;spray(x,1,z,4);return crunch(900)}
  if(p.v===2)return say(p,'Trucks load up at a dirt pile');
  const t=targets(p,-1).slice(0,V0.cap-p.load);if(!t.length)return say(p,timed()&&S.help?'Nothing to dig here. Look for blue arrows':'Too deep to dig');
  t.forEach(k=>{edit(k,-1);p.load++;spray(cx(k),vis[k]*STEP,cz(k),4)});p.anim=1;crunch(900)}
 else{if(!p.load)return say(p,'Empty! Get dirt from a pile');
  if(nearPile(x,z)){p.load=Math.max(0,p.load-4);p.anim=-1;spray(x,1,z,4);return crunch(500)}
  if(p.v!==2){const tr=allP().find(q=>q!==p&&q.v===2&&q.load<40&&Math.hypot(q.x-x,q.z-z)<1.3);if(tr){const n=Math.min(p.load,4,40-tr.load);p.load-=n;p.anim=-1;crunch(500);spray(tr.x,1.2,tr.z,4);tr.peer?net.emit('l',{to:tr.peer,i:tr.i,n}):tr.load+=n;return}}
  const t=targets(p,1).slice(0,p.load);if(!t.length)return say(p,timed()&&S.help?'No fill needed here. Look for orange arrows':'That is as high as it goes');
  t.forEach(k=>{edit(k,1);p.load--;spray(cx(k),vis[k]*STEP+.6,cz(k),3)});p.anim=-1;crunch(420,.26)}}
function place2(p){p.cool=.28;const k=cellAt(...ahead(p));if(k<0)return;if(stamp.k==='item'){item[k]=item[k]===stamp.v?0:stamp.v;syncItem(k)}else surf[k]=stamp.v;touch(k);tone(520,.09,'sine',.14,0,760)}

/* ---------- controls: touch, keyboard, gamepad ---------- */
const TRAY=[['Tree','item',1],['Pine','item',2],['Flowers','item',3],['House','item',4],['Flag','item',5],['Fence','item',6],['Rock','item',7],['Tower','item',8],['Capy','item',9],['Grass','surf',1],['Road','surf',2],['Sand','surf',3],['Snow','surf',4],['Plain dirt','surf',0]];
$('tray').innerHTML=TRAY.map((t,i)=>`<button data-i="${i}" aria-pressed="${!i}">${t[0]}</button>`).join('');
$('tray').onclick=e=>{const i=e.target.dataset.i;if(i==null)return;stamp={k:TRAY[i][1],v:TRAY[i][2]};[...$('tray').children].forEach((b,j)=>b.setAttribute('aria-pressed',j==i))};
const KEYS=[['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyR','KeyT','WASD drive, Q dig, E dump','R place'],['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Comma','Period','Slash','Quote','Arrows drive, < dig, > dump','/ place'],['KeyI','KeyK','KeyJ','KeyL','KeyU','KeyO','KeyP','KeyY','IJKL drive, U dig, O dump','P place'],['Numpad8','Numpad5','Numpad4','Numpad6','Numpad7','Numpad9','NumpadAdd','Numpad0','Number pad 8456, 7 dig, 9 dump','+ place']];
const down=new Set();document.addEventListener('gesturestart',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||S.phase==='menu')return;if(/^(Arrow|Space|Slash|Quote)/.test(e.code))e.preventDefault();if(!e.repeat){me.forEach((p,i)=>{if(KEYS[i][7]===e.code)swap(p)});if(e.code==='KeyC'&&S.phase==='play')nextCam()}down.add(e.code)});
addEventListener('keyup',e=>down.delete(e.code));addEventListener('blur',()=>{down.clear();me.forEach(p=>p.in={})});
const swap=p=>{setVeh(p,(p.v+1)%VEH.length);tone(400,.1,'square',.06,0,600)};
let touchy=matchMedia('(pointer:coarse)').matches;
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touchy){touchy=true;$('hud').classList.remove('keys')}},true);
function controls(){const c=$('ctl'),n=me.length;c.innerHTML='';$('hud').classList.toggle('multi',n>1);$('hud').classList.toggle('mt',n>1&&timed());$('hud').classList.toggle('split',n>1&&(cm===1||cm===2));$('hud').classList.toggle('keys',!touchy);
 me.forEach((p,i)=>{const d=document.createElement('div');d.className='cl';d.style.setProperty('--pc',COL[p.c]);
  d.style.cssText+=n===1?';left:14px;right:14px;bottom:20px':`;${i%2?'right':'left'}:12px;${i>1?'top:var(--ct,184px)':'bottom:14px'}`;
  d.innerHTML=`<div><button class="badge" aria-label="Change machine"><b></b><div class="bar"><i></i></div></button><div class="pad"><i></i></div></div><div><span class="kh"></span>${timed()?'':'<button class="act put">Place</button>'}<button class="act dig">Dig</button><button class="act dump">Dump</button></div>`;
  d.querySelector('.kh').textContent=KEYS[i][8]+(timed()?'':', '+KEYS[i][9])+'. '+KEYS[i][7].replace('Key','').replace('Quote',"'").replace('Numpad','')+' swaps machine';
  p.ui={b:d.querySelector('.badge b'),bar:d.querySelector('.badge i')};d.querySelector('.badge').onclick=()=>swap(p);
  const pad=d.querySelector('.pad'),nub=pad.firstChild;let id=null;const mv=e=>{if(e.pointerId!==id)return;const r=pad.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/m,y=(e.clientY-r.top-m)/m;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}p.in.x=x;p.in.y=y;nub.style.transform=`translate(${x*m*.6}px,${y*m*.6}px)`},up=e=>{if(e.pointerId!==id)return;id=null;p.in.x=p.in.y=0;nub.style.transform=''};
  pad.onpointerdown=e=>{if(id!=null)return;id=e.pointerId;try{pad.setPointerCapture(id)}catch{}mv(e)};pad.onpointermove=mv;pad.onpointerup=pad.onpointercancel=up;
  for(const[k,q]of[['dig','.dig'],['dump','.dump'],['put','.put']]){const b=d.querySelector(q);if(!b)continue;b.onpointerdown=e=>{try{b.setPointerCapture(e.pointerId)}catch{}p.in[k]=1};b.onpointerup=b.onpointercancel=()=>p.in[k]=0;b.oncontextmenu=e=>e.preventDefault()}
  c.append(d)})}
function read(p,i,pads){const K=KEYS[i],h=j=>down.has(K[j]);let x=(p.in.x||0)+h(3)-h(2),y=(p.in.y||0)+h(1)-h(0),g=p.in.dig||h(4),u=p.in.dump||h(5),t=p.in.put||h(6);
 const gp=pads[me.length-1-i];if(gp){const dz=v=>Math.abs(v)>.2?v:0,b=j=>gp.buttons[j]?.pressed;x+=dz(gp.axes[0])+!!b(15)-!!b(14);y+=dz(gp.axes[1])+!!b(13)-!!b(12);g||=b(0)||b(7);u||=b(1)||b(6);t||=b(2);if(b(3)&&!p.y3)swap(p);p.y3=b(3);if(b(8)&&!p.y8)nextCam();p.y8=b(8)}
 const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return{x,y,g,u,t}}
function drive(p,i,dt,pads){const q=read(p,i,pads),m=Math.hypot(q.x,q.y),cab=cm===1||cm===2;p.moving=0;let st=0,fw=0;
 const go=(s)=>{const a=Math.sin(p.d)*Math.sign(s),c=Math.cos(p.d)*Math.sign(s),up=groundY(p.x+a*.7,p.z+c*.7)-groundY(p.x,p.z),v=VEH[p.v].sp*Math.abs(s)*(up>.14?.62:1)*dt;p.x+=a*v;p.z+=c*v;p.moving=v/dt*Math.sign(s)};
 if(cab){if(Math.abs(q.x)>.12){st=q.x;p.d-=q.x*(VEH[p.v].sp>5?2.2:1.7)*dt}if(Math.abs(q.y)>.18){fw=-q.y;go(q.y<0?-q.y:-q.y*.6)}}
 else if(m>.12){let df=Math.atan2(q.x,q.y)-p.d;df=Math.atan2(Math.sin(df),Math.cos(df));p.d+=clamp(df,-7*dt,7*dt);st=clamp(-df,-1,1);if(m>.35)go(m*Math.max(0,Math.cos(df)))}
 const ez=Math.min(1,dt*9);p.steer=(p.steer||0)+(st-(p.steer||0))*ez;p.fwd=(p.fwd||0)+(fw-(p.fwd||0))*ez;
 p.x=clamp(p.x,-BOUND,BOUND);p.z=clamp(p.z,-BOUND,BOUND);
 for(const[a,b]of PILES)push(p,a,b,2.4);for(const o of allP())if(o!==p)push(p,o.x,o.z,1.5);
 p.cool-=dt;if(p.cool<=0){if(q.g)work(p,-1);else if(q.u)work(p,1);else if(q.t&&!timed())place2(p)}}
const push=(p,x,z,r)=>{const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)||.01;if(d<r){p.x=x+dx/d*r;p.z=z+dz/d*r}};
function pose(p,dt,t){const g=p.mesh,u=g.userData,s=Math.sin(p.d),c=Math.cos(p.d),f=groundY(p.x+s*.6,p.z+c*.6),b=groundY(p.x-s*.6,p.z-c*.6),l=groundY(p.x+c*.5,p.z-s*.5),r=groundY(p.x-c*.5,p.z+s*.5);
 const y=(f+b+l+r)/4+.03,e=Math.min(1,dt*9);p.y=p.y==null?y:p.y+(y-p.y)*Math.min(1,dt*12);p.a=(p.a||0)+(Math.atan2(b-f,1.2)-(p.a||0))*e;p.r=(p.r||0)+(Math.atan2(l-r,1)-(p.r||0))*e;
 g.position.set(p.x,p.y+Math.sin(t*41)*.0022+(p.moving?Math.sin(t*23+p.x)*.008:0),p.z);g.rotation.set(p.a,p.d,p.r,'YXZ');p.anim*=Math.exp(-dt*4.5);
 p.sw=(p.sw||0)+(p.anim-(p.sw||0))*Math.min(1,dt*14);const A=p.sw,q=p.load/VEH[p.v].cap;
 if(p.v===2)u.arm.rotation.x=-Math.max(0,-A)*.75;else if(p.v===3){u.arm.rotation.x=Math.abs(A)*.12-(q>0?.05:0);u.bk.rotation.x=A>0?.5*A:A*1.3}
 else if(p.v===4){const gy=groundY(...ahead(p)),hi=.95+q*.35,w=Math.abs(A);u.arm.position.y=lerp(gy-p.y+hi+.5,gy-p.y+.72,w);const o=A<-.05?w*.7:(A>.05?w*.35:0);u.clam[0].rotation.x=-o;u.clam[1].rotation.x=o;u.rope.scale.y=Math.max(.1,6-u.arm.position.y-.7)}
 else u.arm.rotation.x=(A>0?A*.22:A*.6)-(q>0&&p.v===0?.16:0);
 u.w.forEach(w=>w.rotation.x+=(p.moving||0)*dt/w.position.y);
 u.ld.visible=q>0;const k=.45+q*.55;u.ld.scale.set(u.ld.userData.s[0]*Math.min(1,k+.25),u.ld.userData.s[1]*k,u.ld.userData.s[2]*Math.min(1,k+.25));u.mk.position.y=2.25+Math.sin(t*4)*.06;u.mk.rotation.y=t*2;u.mk.visible=allP().length>1&&cm!==2;
 if(p.moving){p.tk=(p.tk||0)+Math.abs(p.moving)*dt;if(p.tk>.14){p.tk=0;if(p.y<9)mark2(p);if(R()<.35)puff(p.x-s*.8,p.y,p.z-c*.8,1,.55)}}}
const mark=[...Array(4)].map(()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.5,.62,4,1,Math.PI/4),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.9,depthTest:false}));m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=5;scene.add(m);return m});

/* ---------- saving and sending the site ---------- */
const pack=(o=0,m=C)=>{let a='',b='',c='';for(let k=o;k<o+m;k++){a+=(H[k]-LO).toString(36);b+=surf[k];c+=item[k]}return{a,b,c,o,w:+water.visible}};
function unpack(s,soft){const o=s?.o|0,m=s?.a?.length|0;if(typeof s?.a!=='string'||!(m===C||m===C/4&&o%m===0)||String(s.b).length!==m||String(s.c).length!==m)return;const n=performance.now();for(let i=0;i<m;i++){const k=i+o;if(soft&&n-editAt[k]<1500)continue;setCell(k,parseInt(s.a[i],36)+LO,+s.b[i],+s.c[i])}if(!timed())water.visible=!!s.w}
function setCell(k,h,s,i){if(!(k>=0&&k<C))return;H[k]=clamp(h|0,LO,HI);surf[k]=s>=0&&s<5?s:0;item[k]=i>=0&&i<MODELS.length?i:0;syncItem(k)}
function save(){if(dirty&&S.mode==='free'&&(!net.on||net.host))store.set('site.'+S.slot,pack());dirty=0}
addEventListener('pagehide',()=>{if(S.phase==='play')save()});

/* ---------- crew play over the page's live room ---------- */
const net={on:0,host:0,code:'',r:null,snapT:0,pT:0,eT:0,lost:0,
 emit(t,d){if(this.on)this.r.emit(t,d).catch(()=>{})},
 state(){return{m:S.mode,l:S.lvl,ph:S.phase,tl:Math.round(S.tl*10)/10,h:+S.help,r:S.rid,k:S.keep,pl:place,sk:sky}},
 push(){if(!this.on)return;this.pT=0;const r=v=>Math.round(v*100)/100;this.r.presence({n:nLocal,p:S.phase==='menu'?[]:me.map(p=>[r(p.x),r(p.z),r(p.d),p.v,p.load,p.c,r(p.anim),Math.sign(p.moving||0)]),host:this.host?1:null,g:this.host?this.state():null}).catch(()=>{})},
 async open(code,host){const msg=$('onMsg');msg.textContent='Connecting...';let room=null;try{room=await Promise.race([window.claude?.use?.('room'),new Promise(r=>setTimeout(r,12000,null))])}catch{}
  if(!room){msg.textContent=window.DIRT_WEB?'Crew play did not connect. Check the internet and try again.':'Crew play did not connect. Open this page on claude.ai while signed in, then try again.';return}
  try{this.r=await room.join('dirt2-'+code.toLowerCase())}catch{msg.textContent='Could not reach that crew. Try again in a moment.';return}
  const r=this.r;await new Promise(s=>{let n=0;const f=()=>r.peers().some(p=>!p.sameTab&&p.presence.host)&&!host||n++>=(host?4:16)?s():setTimeout(f,250);f()});
  const others=r.peers().filter(p=>!p.sameTab&&p.kind==='viewer');
  if(host&&others.length){r.leave();return this.open(newCode(),1)}
  if(!host&&!others.some(p=>p.presence.host)){r.leave();msg.textContent='No crew with that code is open right now. Check the spelling, and that everyone picked the same look.';return}
  if(others.reduce((s,p)=>s+(p.presence.n|0),0)+nLocal>4){r.leave();msg.textContent='That crew would go over 4 players.';return}
  this.on=1;this.host=host;this.code=code;this.lost=0;msg.textContent='';
  r.on('e',m=>{if(!m.sameTab&&S.phase!=='menu'&&m.data?.r===S.rid&&Array.isArray(m.data.c))for(const c of m.data.c.slice(0,200))if(Array.isArray(c)){const k=c[0]|0;setCell(k,c[1],c[2],c[3]);if(k>=0&&k<C)spray(cx(k),vis[k]*STEP,cz(k),2)}});
  r.on('s',m=>{if(!m.sameTab&&!this.host&&m.data?.r===S.rid&&S.phase!=='done')unpack(m.data.s,1)});
  r.on('l',m=>{const d=m.data||{};const mine=r.peers().find(p=>p.sameTab);if(mine&&d.to===mine.peer&&me[d.i|0]){const p=me[d.i|0];p.load=clamp(p.load+clamp(d.n|0,0,4),0,VEH[p.v].cap)}});
  r.onPeers(()=>this.peers(),()=>{this.leave();toast('The crew connection closed')});this.push();lobby()},
 peers(){if(!this.on)return;const seen=new Set();let g=null;
  for(const q of this.r.peers()){if(q.sameTab||q.kind!=='viewer')continue;const P=q.presence;if(P.host)g=P.g;seen.add(q.peer);let a=remote.get(q.peer)||[];const src=(Array.isArray(P.p)?P.p:[]).filter(Array.isArray).slice(0,4);
   while(a.length>src.length)scene.remove(a.pop().mesh);
   src.forEach((s,i)=>{const v=clamp(s[3]|0,0,VEH.length-1),c=clamp(s[5]|0,0,3);let o=a[i];if(!o||o.c!==c){if(o)scene.remove(o.mesh);o=a[i]=mkP(c,v,0,1);o.x=+s[0]||0;o.z=+s[1]||0}setVeh(o,v);Object.assign(o,{tx:+s[0]||0,tz:+s[1]||0,td:+s[2]||0,load:clamp(+s[4]||0,0,40),moving:(s[7]|0)*4,peer:q.peer,i});if(Math.abs(s[6])>.6)o.anim=clamp(+s[6],-1,1)});remote.set(q.peer,a)}
  for(const[k,a]of remote)if(!seen.has(k)){a.forEach(p=>scene.remove(p.mesh));remote.delete(k)}
  if(g){this.lost=0;if(!this.host)this.follow(g)}if(!$('online').hidden)who()},
 follow(g){const gp=g.pl|0,gs=g.sk|0;if(PLACES[gp]&&SKIES[gs]&&(gp!==place||gs!==sky)){setPlace(gp,gs);chips()}if(!LEVELS[g.l]&&g.m==='timed')return;const m=g.m==='free'?'free':'timed';
  if(g.ph==='menu'){if(S.phase!=='menu')home();return}
  if(g.r!==S.rid||S.phase==='menu'){start(m,g.l|0,{rid:g.r,help:!!g.h,tl:+g.tl||60});if(clash())crew()}
  if(m!=='timed')return;if(Math.abs(S.tl-g.tl)>1.2)S.tl=+g.tl||0;
  if(g.ph==='count'&&S.phase==='plan')count();if(g.ph==='play'&&(S.phase==='plan'||S.phase==='count'))play();
  if(g.ph==='done')finish();if(g.k&&!S.keep){S.keep=1;S.phase='play';decorate(null);surf.fill(0);water.visible=false;$('over').hidden=true}},
 tick(dt){if(!this.on)return;this.pT+=dt;this.eT+=dt;this.snapT-=dt;if(this.pT>.08)this.push();
  if(this.eT>.12&&pend.size){this.eT=0;const c=[...pend].slice(0,120);c.forEach(k=>pend.delete(k));this.emit('e',{r:S.rid,c:c.map(k=>[k,H[k],surf[k],item[k]])})}
  if(this.host&&this.snapT<=0&&S.phase==='play'){this.snapT=.5;this.sn=((this.sn|0)+1)%4;this.emit('s',{r:S.rid,s:pack(this.sn*C/4,C/4)})}
  /* two machines grabbed one colour: the higher peer id moves */
  if(!this.host&&me.length&&clash()){this.cl=(this.cl||0)+dt;if(this.cl>.5+R()){this.cl=0;const keep=me.map(p=>[p.x,p.z,p.d,p.v,p.load]);crew();me.forEach((p,i)=>{const k=keep[i];setVeh(p,k[3]);[p.x,p.z,p.d]=k;p.load=k[4]})}}
  if(!this.host){this.lost+=dt;if(this.r.peers().some(p=>p.presence.host))this.lost=0;if(this.lost>4){const ids=this.r.peers().filter(p=>p.kind==='viewer').map(p=>p.peer).sort(),mine=this.r.peers().find(p=>p.sameTab)?.peer;if(ids[0]===mine){this.host=1;this.lost=0;toast('You are the crew boss now');this.push();if(!$('online').hidden)lobby()}}}},
 leave(){if(!this.on)return;try{this.r.leave()}catch{}this.on=this.host=0;for(const a of remote.values())a.forEach(p=>scene.remove(p.mesh));remote.clear()}};
const clash=()=>{const u=used();return me.some(p=>u.has(p.c))};
const newCode=()=>['MUD','ROCK','DIG','SAND','CLAY','TRUCK','HILL','GOLD'][R()*8|0]+(10+R()*90|0);
const who=()=>{const n=net.r.peers().reduce((s,p)=>s+(p.sameTab?nLocal:p.presence.n|0),0);$('who').textContent=`${n} of 4 players here.`+(net.host?' Pick a game when everyone is in.':' Waiting for the crew boss to pick a game.')};
function lobby(){show('online');$('onA').hidden=true;$('onB').hidden=false;$('codeOut').textContent=net.code;$('bReady').hidden=!net.host;who()}

/* ---------- menus ---------- */
$('seg').innerHTML=[1,2,3,4].map(n=>`<button data-n="${n}">${n}</button>`).join('');
const segs=()=>{[...$('seg').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.n==nLocal));$('keysnote').textContent=nLocal<2?'':touchy?(nLocal>2?'Three or four sharing one screen works best on a tablet.':'Turn a phone sideways to share it.'):'Share the keyboard or plug in game controllers.'};segs();
$('seg').onclick=e=>{const n=+e.target.dataset.n;if(!n)return;if(net.on)return $('keysnote').textContent='Leave the crew to change this.';nLocal=n;store.set('players',n);segs()};
const chips=()=>{for(const[id,l,v]of[['places',PLACES,place],['skies',SKIES,sky]])$(id).innerHTML=l.map((p,i)=>`<button data-i="${i}" aria-pressed="${i===v}">${p.n}</button>`).join('')};
const pickPlace=(p,s)=>{if(net.on&&!net.host)return;if(p===place&&s===sky)return;setPlace(p,s);chips();thumbs=0};chips();
$('places').onclick=e=>{const i=e.target.dataset.i;if(i!=null)pickPlace(+i,sky)};$('skies').onclick=e=>{const i=e.target.dataset.i;if(i!=null)pickPlace(place,+i)};
let thumbs=0;const mkThumbs=()=>{if(thumbs)return;thumbs=1;LEVELS.forEach((l,i)=>l.thumb=shot(()=>{clearSite();setPiles(l.big?[[-20,0],[20,0]]:[[-14.6,0],[14.6,0]]);H.set(l.t);decorate(i);water.visible=!!l.water},l.big));backdrop()};
const backdrop=()=>{clearSite();setPiles([[-14.6,0],[14.6,0]]);H.set(LEVELS[5].t);vis.set(H);decorate(5);water.visible=true};
$('bTimed').onclick=()=>{mkThumbs();const b=store.get('best',{});$('levels').innerHTML='';LEVELS.forEach((l,i)=>{const e=document.createElement('button'),q=b[i],s=limit(l,clamp(nLocal+[...(net.on?net.r.peers():[])].reduce((a,p)=>a+(p.sameTab?0:p.presence.n|0),0),1,4));e.innerHTML=`<canvas width="300" height="200"></canvas><b>${l.n}</b>${l.big?'<span class="bigb">Big build</span>':''}<span>${s/60|0}:${String(s%60).padStart(2,0)} on the clock</span><span class="stars">${'★'.repeat(q?.s||0)}${'☆'.repeat(3-(q?.s||0))}</span>`;e.firstChild.getContext('2d').drawImage(l.thumb,0,0,300,200);e.onclick=()=>start('timed',i);$('levels').append(e)});show('pick')};
$('bFree').onclick=()=>{$('slots').innerHTML='';for(let i=0;i<4;i++){const s=store.get('site.'+i),e=document.createElement('button');e.innerHTML=`<canvas width="300" height="200"></canvas><b>Site ${i+1}</b><span>${s?'Keep building':'Fresh dirt'}</span>`;e.firstChild.getContext('2d').drawImage(shot(()=>{clearSite();setPiles([[-20,0],[20,0]]);S.mode='free';if(s)unpack(s)},1),0,0,300,200);e.onclick=()=>start('free',i);$('slots').append(e)}backdrop();show('sites')};
$('bOnline').onclick=()=>{if(net.on)return lobby();$('onA').hidden=false;$('onB').hidden=true;$('onMsg').textContent='';show('online')};
$('bHost').onclick=()=>net.open(newCode(),1);$('bJoin').onclick=()=>{const c=$('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g,'');c?net.open(c,0):$('onMsg').textContent='Type the code from the first screen.'};
$('codeIn').onkeydown=e=>{if(e.key==='Enter')$('bJoin').click()};
$('bLeave').onclick=()=>{net.leave();home()};$('bReady').onclick=()=>home();
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>show('menu'));

/* ---------- cameras and pictures ---------- */
const look=V3(),eye=V3(0,20,20);let W=0,Hh=0,PR=Math.min(devicePixelRatio||1,phone?1.6:2),shk=0;
function size(){const w=innerWidth,h=innerHeight;if(w===W&&h===Hh||!w||!h)return;W=w;Hh=h;renderer.setPixelRatio(PR);renderer.setSize(w,h,false)}
function lens(fov,a){cam.fov=fov;cam.aspect=a;cam.updateProjectionMatrix();dustU.uH.value=renderer.domElement.height/(2*Math.tan(fov*PI/360))*.5}
function sunAt(x,z,r=25){const d=skyU.uDir.value,S2=sun.shadow.camera;if(S2.right!==r){S2.left=S2.bottom=-r;S2.right=S2.top=r;S2.updateProjectionMatrix()}sun.target.position.set(x,0,z);sun.position.set(x+d.x*55,Math.max(.32,d.y)*55,z+d.z*55)}
function shot(f,big){f();vis.set(H);paint(1);for(const[k,o]of itemM)o.position.y=groundY(cx(k),cz(k));arrows(false);bits.visible=dust.visible=rain.visible=false;deco.children.forEach(o=>o.userData.go?.(1.3));renderer.setPixelRatio(1);renderer.setSize(300,200,false);lens(38,1.5);const m=big?1.6:1;cam.position.set(9*m,13*m,18*m);cam.lookAt(0,0,.4);dome.position.copy(cam.position);sunAt(0,0,big?25:16);renderer.shadowMap.needsUpdate=true;renderer.render(scene,cam);const c=document.createElement('canvas');c.width=300;c.height=200;c.getContext('2d').drawImage($('c'),0,0);W=0;bits.visible=dust.visible=true;rain.visible=!!SKIES[sky].wet;return c}
const shared=()=>S.phase!=='play'&&S.phase!=='count'||cm===0||cm===3||!me.length;
function sky1(dt,t){let D,x=0,z=0,a=0,up=.72;const asp=W/Hh,tall=clamp(1.15/asp,1,1.9),big=timed()&&LEVELS[S.lvl].big?1.5:1;
 if(S.phase==='menu'){D=25*clamp(1.15/asp,.9,1.45);a=calm?.4:t*.1;up=.34}
 else if(S.phase==='plan'||S.phase==='done'){D=22*big*clamp(1.15/asp,.9,1.5);a=calm?.3:S.t*.32;up=.5}
 else{let x0=99,x1=-99,z0=99,z1=-99;for(const p of me){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}x=(x0+x1)/2;z=(z0+z1)/2;D=(cm===3?34:asp<.8?12.5:14.5)*(tall*.8+.2)+Math.max((x1-x0)/asp*1.1,(z1-z0)*1.2);D=Math.min(D,64);if(cm===3){x*=.5;z*=.4;up=.8}else{z+=asp<.8?2.4:-1.2;if(me.some(p=>p.v===4))D+=3}}
 const e=Math.min(1,dt*(S.phase==='count'?4:3.4)),h=Math.sqrt(1-up*up);look.x+=(x-look.x)*e;look.z+=(z-look.z)*e;eye.x+=(Math.sin(a)*h*D-eye.x)*e;eye.y+=(up*D-eye.y)*e;eye.z+=(Math.cos(a)*h*D-eye.z)*e;
 cam.position.set(look.x+eye.x,Math.max(eye.y,groundY(look.x+eye.x,look.z+eye.z)+1.5),look.z+eye.z);cam.up.set(0,1,0);cam.lookAt(look.x,S.phase==='menu'?-2.4*clamp(1.3/asp,.5,1.4):.3,look.z)}
const e1=V3(),e2=V3(),qa=new THREE.Quaternion();
function chase(p,dt,asp){const s=Math.sin(p.d),c=Math.cos(p.d),r=reach(p),b=p.v===4?6.4:p.v===3?4.6:4;e1.set(p.x-s*b,p.y+(p.v===4?4.2:2.75),p.z-c*b);e1.y=Math.max(e1.y,groundY(e1.x,e1.z)+1);e2.set(p.x+s*(r*.9+.9),p.y+.5,p.z+c*(r*.9+.9));if(!p.eye){p.eye=e1.clone();p.look=e2.clone()}const e=Math.min(1,dt*5);p.eye.lerp(e1,e);p.look.lerp(e2,Math.min(1,dt*8));lens(asp<.8?68:54,asp);cam.up.set(0,1,0);cam.position.copy(p.eye);cam.lookAt(p.look)}
function cab(p,dt,t,asp){const E=VEH[p.v].eye,g=p.mesh;g.updateMatrixWorld(true);if(!p.int)p.int=interior(p.v);const I=p.int;I.g.visible=true;I.g.position.set(E[0],E[1],E[2]).applyMatrix4(g.matrixWorld);I.g.quaternion.copy(g.quaternion);I.tick(p,dt,t,SKIES[sky].wet);
 g.userData.body.visible=false;g.userData.mk.visible=false;g.userData.w.forEach(w=>w.visible=p.v===0);if(p.v===2)g.userData.arm.visible=false;
 const jolt=(p.moving?Math.sin(t*19)*.004:0)+Math.abs(p.sw||0)*Math.sin(t*37)*.004;cam.position.set(0,.02+jolt,-.1).applyMatrix4(I.g.matrixWorld);I.g.updateMatrixWorld(true);cam.position.set(0,.02+jolt,-.1).applyMatrix4(I.g.matrixWorld);
 const dn=asp<.8?(p.v===4?-.16:-.5):p.v===4?-.1:p.v===2?-.2:-.36;qa.setFromEuler(EU.set(dn,PI-(p.steer||0)*.1,0,'YXZ'));EU.order='XYZ';cam.quaternion.copy(g.quaternion).multiply(qa);lens(asp<.8?80:66,asp)}
function draw(dt,t){const w=W,h=Hh;renderer.shadowMap.needsUpdate=true;
 if(shared()){renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);lens(42,w/h);sky1(dt,t);sunAt(cam.position.x*.0+look.x,look.z,S.phase==='play'&&cm===0&&me.length<2?19:25);dome.position.copy(cam.position);renderer.render(scene,cam);return}
 const n=me.length,cols=n>1?2:1,rows=n>2?2:1,vw=w/cols,vh=h/rows;let sx=0,sz=0;me.forEach(p=>{sx+=p.x/n;sz+=p.z/n});sunAt(sx,sz,n>1?25:20);renderer.setScissorTest(true);
 me.forEach((p,i)=>{const x=(i%2)*vw,y=i>1||rows===1?0:vh;/* players 1 and 2 are at the bottom, like their controls */const Y=rows===1?0:(i<2?vh:0);renderer.setViewport(x,h-Y-vh,vw,vh);renderer.setScissor(x,h-Y-vh,vw,vh);
  if(cm===2)cab(p,dt,t,vw/vh);else chase(p,dt,vw/vh);dome.position.copy(cam.position);renderer.render(scene,cam);
  if(cm===2){p.int.g.visible=false;p.mesh.userData.body.visible=p.mesh.userData.arm.visible=true;p.mesh.userData.w.forEach(w=>w.visible=true)}});renderer.setScissorTest(false)}

/* ---------- main loop ---------- */

function step(dt){T0+=dt;const t=T0;uT.value=t%600;size();$('hud').classList.toggle('wait',S.phase==='plan'||S.phase==='done');
 if(!S.paused){S.t+=dt;
  if(S.phase==='plan'&&S.t>6&&(!net.on||net.host))count();
  if(S.phase==='count'){const n=3-Math.floor(S.t);if(n!==lastSec){lastSec=n;if(n>0){huge(n);tone(440,.15,'square',.08)}}if(n<=0){tone(880,.3,'square',.08);play()}}
  if(live()){const pads=[...(navigator.getGamepads?.()||[])].filter(Boolean);me.forEach((p,i)=>drive(p,i,dt,pads));
   if(timed()){if(!S.keep)S.tl=Math.max(0,S.tl-dt);const e=err(),boss=!net.on||net.host;$('prog').style.width=pct()*100+'%';const s=Math.ceil(S.tl);$('time').textContent=S.keep?Math.floor(pct()*100)+'% built':`${s/60|0}:${String(s%60).padStart(2,0)}`;$('clock').classList.toggle('low',s<=15&&!S.keep);if(s<=10&&s!==lastSec&&!S.keep){lastSec=s;if(s)tone(660,.08,'square',.06)}
    if(boss&&(!e||!S.keep&&S.tl<=0))finish()}
   else if((saveT+=dt)>3){saveT=0;save()}}
  else if(S.phase==='plan'||S.phase==='count'){const s=Math.ceil(S.tl);$('time').textContent=`${s/60|0}:${String(s%60).padStart(2,0)}`;$('prog').style.width='0'}}
 net.tick(dt);
 const src=S.phase==='plan'?T:H,e=1-Math.exp(-dt*(S.phase==='plan'||S.phase==='count'?4:14));for(let k=0;k<C;k++)vis[k]+=(src[k]-vis[k])*e;paint();
 for(const[k,o]of itemM)o.position.y=groundY(cx(k),cz(k));if(trkDirty&&(trkT+=dt)>.09){trkT=0;trkDirty=0;tTrk.needsUpdate=true}
 for(const a of remote.values())for(const p of a){const q=Math.min(1,dt*10);p.x+=(p.tx-p.x)*q;p.z+=(p.tz-p.z)*q;let d=p.td-p.d;d=Math.atan2(Math.sin(d),Math.cos(d));p.d+=d*q}
 allP().forEach(p=>{p.mesh.visible=S.phase!=='menu'&&S.phase!=='plan';pose(p,dt,t)});
 me.forEach(p=>{const s=VEH[p.v].n+p.load;if(p.ui&&p.ui.s!==s){p.ui.s=s;p.ui.b.textContent=VEH[p.v].n;p.ui.bar.style.width=p.load/VEH[p.v].cap*100+'%'}});
 mark.forEach((m,i)=>{m.material.depthTest=cm===2;const p=me[i];m.visible=false;if(!p||!live())return;let k=-1;if(timed()&&S.help)k=(p.v!==2&&p.load<VEH[p.v].cap&&targets(p,-1)[0])??-1,k=k===false||k<0?(p.load&&targets(p,1)[0])||-1:k;else k=cellAt(...ahead(p));if(k>=0){m.visible=true;m.material.color.set(COL[p.c]);m.position.set(cx(k),groundY(cx(k),cz(k))+.1,cz(k))}});
 arrows(timed()&&(live()||S.phase==='count'),t);bitsTick(dt);deco.children.forEach(o=>o.userData.go?.(t));waterN.offset.set(t*.012,t*.017);tDt=dt}
let tDt=.016,slow=0;
/* Game time follows real time in small steps, even at a low frame rate. */
function advance(n){let left=Math.min(2,Math.max(0,(n-last)/1000)||.016);last=n;while(left>.0001){const d=Math.min(.05,left);step(d);left-=d}}
/* A hidden tab or locked screen stops drawing; keep the crew's clock and the connection going as long as the device allows. */
const beat=setInterval(()=>{if(ctx.signal.aborted)return clearInterval(beat);const n=performance.now();if(!window.__test&&net.on&&n-last>350)advance(n)},250);
function frame(n){if(ctx.signal.aborted)return;requestAnimationFrame(frame);const raw=(n-last)/1000||.016,dt=Math.min(.05,raw);advance(n);draw(dt,T0);
 /* keep it smooth on slower phones by drawing fewer pixels */
 slow=raw>.036&&raw<.5?slow+raw:Math.max(0,slow-raw*.7);if(slow>2.5&&PR>.8){PR=Math.max(.8,PR*.8);slow=0;W=0}}

setPiles([[-14.6,0],[14.6,0]]);setPlace(place,sky);home();vis.set(H);paint(1);
ctx.stop=()=>{net.leave();save();me.forEach(p=>p.int?.free());renderer.dispose();renderer.forceContextLoss()};
$('loading').hidden=true;if(!window.__test)requestAnimationFrame(frame);
window.__g={S,me:()=>me,H,T,step,render:()=>{size();draw(.016,T0)},start,net,pct,down,LEVELS,setVeh,home,remote,item,surf,water,work,setPlace,setCam:v=>{cm=v;me.forEach(p=>p.eye=null)},info:renderer.info,portrait:i=>{const s=new THREE.Scene(),w=worker(i,['#ffc928','#2a8ff0','#3cb862','#ff6fae'][i%4]);w.rotation.y=.45;s.add(w,new THREE.HemisphereLight('#ffffff','#e0b070',1.7));const d=new THREE.DirectionalLight('#fff1d6',2.4);d.position.set(3,5,6);s.add(d);const c=new THREE.PerspectiveCamera(30,1,.1,50);c.position.set(0,1.15,4);c.lookAt(0,.78,0);const o=scene.environment;renderer.setPixelRatio(1);renderer.setSize(480,480,false);renderer.setScissorTest(false);renderer.setViewport(0,0,480,480);s.background=new THREE.Color(['#ffd76a','#9be7ff','#b8f08a','#ffb8d6'][i%4]);renderer.render(s,c);W=0;return $('c').toDataURL('image/png')},shotAt:(e,l,hide)=>{size();lens(46,W/Hh);cam.position.set(...e);cam.up.set(0,1,0);cam.lookAt(...l);dome.position.copy(cam.position);arrows(false);sunAt(l[0],l[2],22);renderer.setScissorTest(false);renderer.setViewport(0,0,W,Hh);renderer.shadowMap.needsUpdate=true;renderer.render(scene,cam)},decorate,VEH,PILES:()=>PILES,lock,reach};
};
