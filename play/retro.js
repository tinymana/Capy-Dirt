/* The original low-poly Dirt Crew, kept as its own mode. */
window.DIRT_RETRO=function(ctx){
const addEventListener=(t,f,o)=>window.addEventListener(t,f,{signal:ctx.signal,capture:o===true});

const $=i=>document.getElementById(i),R=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const store={get(k,d){try{return JSON.parse(localStorage.getItem('dirtcrew.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('dirtcrew.'+k,JSON.stringify(v))}catch{}}};
if(window.DIRT_WEB)$('signin')?.remove();
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- the site: a grid of dirt columns ---------- */
const N=24,HALF=12,STEP=.5,LO=-4,HI=8,C=N*N;
const H=new Int8Array(C),T=new Int8Array(C),vis=new Float32Array(C),surf=new Uint8Array(C),item=new Uint8Array(C),editAt=new Float64Array(C);
const cx=k=>k%N-HALF+.5,cz=k=>(k/N|0)-HALF+.5;
const cellAt=(x,z)=>{const i=Math.floor(x+HALF),j=Math.floor(z+HALF);return i<1||j<1||i>N-2||j>N-2?-1:j*N+i};
const PILES=[[-14.6,0],[14.6,0]],BOUND=16;

/* ---------- plans ---------- */
const m2=(x,z)=>Math.max(Math.abs(x),Math.abs(z));
const LEVELS=[
 {n:'Heart garden',f:(x,z)=>{const X=x/3.9,Y=-z/3.9+.2;return (X*X+Y*Y-1)**3-X*X*Y**3<0?1:0}},
 {n:'Duck pond',water:1,f:(x,z)=>x*x/9+z*z/4<1?-2:x*x/25+z*z/12<1?-1:0},
 {n:'Sledding hill',f:(x,z)=>{const r=Math.hypot(x,z);return r<1.2?4:r<2.2?3:r<3.2?2:r<4.3?1:0}},
 {n:'Winding river',water:1,f:(x,z)=>Math.abs(x)<10&&Math.abs(z-2.6*Math.sin(x/2.8))<1.35?-2:0},
 {n:'Smiley face',f:(x,z)=>{const r=Math.hypot(x,z);if(r>5.7&&r<6.8)return 1;if(Math.abs(Math.abs(x)-2)<1&&z<-1&&z>-3)return 2;return r>2.9&&r<4.3&&z>1?2:0}},
 {n:'Castle and moat',water:1,f:(x,z)=>{const m=m2(x,z),g=Math.abs(x)<1&&z>0;if(m===6.5)return g?0:-1;if(m===4.5)return Math.abs(x)===Math.abs(z)?4:g?0:2;return 0}},
 {n:'Giant pyramid',f:(x,z)=>Math.max(0,5-Math.floor(m2(x,z)))},
 {n:'Volcano',f:(x,z)=>{const r=Math.hypot(x,z);return r<1.5?2:r<2.6?5:r<3.6?3:r<4.6?2:r<5.6?1:0}}];
LEVELS.forEach(l=>{l.t=new Int8Array(C);for(let k=0;k<C;k++)l.t[k]=l.f(cx(k),cz(k));l.work=l.t.reduce((s,v)=>s+Math.abs(v),0);l.up=l.t.reduce((s,v)=>s+v,0)>0});
const limit=(l,n)=>Math.round((45+l.work*.95)*[1,1,.72,.58,.5][n]/5)*5;

/* ---------- three ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#8fd9ee');scene.fog=new THREE.Fog('#8fd9ee',45,95);
const cam=new THREE.PerspectiveCamera(42,1,.5,200);
scene.add(new THREE.HemisphereLight('#e8f8ff','#a5804f',1.7));
const sun=new THREE.DirectionalLight('#fff1cf',2.3);sun.position.set(-14,24,10);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:60});sun.shadow.bias=-.0008;sun.shadow.normalBias=.03;scene.add(sun);
const mats={},mat=c=>mats[c]??=new THREE.MeshLambertMaterial({color:c,flatShading:true});
const put=(g,geo,c,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
const G={},geo=(k,f)=>G[k]??=f();
const box=(g,w,h,d,c,x,y,z)=>put(g,geo(`b${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d)),c,x,y,z);
const cyl=(g,a,b,h,c,x,y,z,n=8)=>put(g,geo(`c${a},${b},${h},${n}`,()=>new THREE.CylinderGeometry(a,b,h,n)),c,x,y,z);
const ball=(g,r,c,x,y,z)=>put(g,geo('s'+r,()=>new THREE.IcosahedronGeometry(r,1)),c,x,y,z);

/* grass all around with a square hole for the site */
{const s=new THREE.Shape([[-90,-90],[90,-90],[90,90],[-90,90]].map(p=>new THREE.Vector2(...p)));
 s.holes.push(new THREE.Path([[-HALF,-HALF],[-HALF,HALF],[HALF,HALF],[HALF,-HALF]].map(p=>new THREE.Vector2(...p))));
 const m=new THREE.Mesh(new THREE.ShapeGeometry(s),mat('#7cc04b'));m.rotation.x=-Math.PI/2;m.receiveShadow=true;scene.add(m)}
/* terrain: each cell is a flat top, joined to its neighbours by slopes */
const V=2*N,tg=new THREE.BufferGeometry(),pos=new Float32Array(V*V*3),col=new Float32Array(V*V*3),jit=new Float32Array(V*V);
{const ix=[];for(let b=0;b<V;b++)for(let a=0;a<V;a++){const p=b*V+a,e=v=>v===0?0:v===V-1?N:(v>>1)+(v&1?.84:.16);
  pos[p*3]=e(a)-HALF;pos[p*3+2]=e(b)-HALF;jit[p]=a<2||b<2||a>V-3||b>V-3?0:(R()-.5)*.09;
  if(a<V-1&&b<V-1)(a+b)%2?ix.push(p,p+V,p+1,p+1,p+V,p+V+1):ix.push(p,p+V,p+V+1,p,p+V+1,p+1)}
 tg.setIndex(ix);tg.setAttribute('position',new THREE.BufferAttribute(pos,3));tg.setAttribute('color',new THREE.BufferAttribute(col,3))}
const terrain=new THREE.Mesh(tg,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}));
terrain.castShadow=terrain.receiveShadow=true;terrain.frustumCulled=false;scene.add(terrain);
const SC=[null,'#6fb544','#59595f','#f0d58c','#f7fbff'].map(c=>c&&new THREE.Color(c)),dA=new THREE.Color('#6e3d22'),dB=new THREE.Color('#d19a5f'),tc=new THREE.Color();
function paint(){for(let k=0;k<C;k++){const i=k%N,j=k/N|0,h=vis[k];
  if(surf[k])tc.copy(SC[surf[k]]);else tc.lerpColors(dA,dB,clamp((h+4)/9.5,0,1));
  for(let q=0;q<4;q++){const p=(2*j+(q>>1))*V+2*i+(q&1),s=1+jit[p]*(surf[k]?1:2);pos[p*3+1]=h*STEP+jit[p]*(surf[k]===2?.2:1);col[p*3]=tc.r*s;col[p*3+1]=tc.g*s;col[p*3+2]=tc.b*s}}
 tg.attributes.position.needsUpdate=tg.attributes.color.needsUpdate=true}
function groundY(x,z){const u=x+HALF-.5,v=z+HALF-.5;if(u<0||v<0||u>=N-1||v>=N-1)return 0;const i=u|0,j=v|0,a=u-i,b=v-j,k=j*N+i;
 return STEP*((vis[k]*(1-a)+vis[k+1]*a)*(1-b)+(vis[k+N]*(1-a)+vis[k+N+1]*a)*b)}
const water=new THREE.Mesh(new THREE.PlaneGeometry(N-1,N-1,1,1),new THREE.MeshLambertMaterial({color:'#36b4e6',transparent:true,opacity:.82}));
water.rotation.x=-Math.PI/2;water.position.y=-.22;water.visible=false;scene.add(water);

/* models */
const MODELS=[null,
 g=>{cyl(g,.1,.14,.7,'#7a4a26',0,.35,0,6);ball(g,.5,'#4f9a35',0,1,0);ball(g,.34,'#62b244',.22,1.35,.1)},
 g=>{cyl(g,.09,.12,.4,'#7a4a26',0,.2,0,6);cyl(g,0,.55,.8,'#2f7a45',0,.7,0,7);cyl(g,0,.4,.7,'#3a8f53',0,1.15,0,7)},
 g=>{['#ff5d8f','#ffd23e','#ffffff','#b46bff'].forEach((c,i)=>{const x=(i%2-.5)*.5,z=((i>>1)-.5)*.5;cyl(g,.025,.025,.3,'#3f7d23',x,.15,z,4);ball(g,.13,c,x,.36,z)})},
 g=>{box(g,.84,.6,.8,'#fff0d2',0,.3,0);const r=cyl(g,0,.74,.5,'#d9452f',0,.85,0,4);r.rotation.y=Math.PI/4;box(g,.2,.36,.04,'#3d6fb5',0,.18,.41)},
 g=>{cyl(g,.04,.04,1.5,'#ffffff',0,.75,0,6);const f=box(g,.6,.36,.04,'#e8452c',.32,1.3,0);f.userData.wave=1},
 g=>{box(g,1,.09,.07,'#ffffff',0,.2,0);box(g,1,.09,.07,'#ffffff',0,.42,0);box(g,.1,.6,.1,'#ffffff',-.35,.3,0);box(g,.1,.6,.1,'#ffffff',.35,.3,0)},
 g=>{const a=ball(g,.36,'#94999e',0,.2,0);a.scale.set(1.1,.8,1);ball(g,.2,'#aab0b5',.3,.12,.2)},
 g=>{box(g,.9,.8,.9,'#b9bcc4',0,.4,0);for(const x of[-.33,.33])for(const z of[-.33,.33])box(g,.24,.24,.24,'#c9ccd3',x,.92,z);box(g,.24,.36,.04,'#5b3a22',0,.18,.46)}];
const model=k=>{const g=new THREE.Group();MODELS[k](g);return g};
/* scenery */
{const r=(s=>()=>(s=s*16807%2147483647)/2147483647)(77);
 for(let i=0;i<46;i++){const a=r()*6.28,d=22+r()*26,g=model(r()<.5?1:2);g.position.set(Math.cos(a)*d*1.15,0,Math.sin(a)*d-3);if(g.position.z>12)g.position.z*=-1;g.scale.setScalar(1.5+r()*1.4);scene.add(g)}
 for(let i=-12;i<=12;i+=4)for(const z of[-12.6,12.6]){if(z>0&&Math.abs(i)<9)continue;const g=new THREE.Group();cyl(g,.05,.26,.6,'#ff7a1a',0,.32,0,8);cyl(g,.13,.19,.13,'#fff',0,.36,0,8);box(g,.6,.06,.6,'#ff7a1a',0,.03,0);g.position.set(i,0,z);scene.add(g)}
 for(const[x,z]of PILES){const m=put(scene,new THREE.ConeGeometry(2.3,2.5,9,3),'#a96c3c',x,1.2,z);const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){const s=1+Math.sin(p.getX(i)*5+p.getZ(i)*3)*.09;p.setX(i,p.getX(i)*s);p.setZ(i,p.getZ(i)*s)}
  const g=new THREE.Group();cyl(g,.06,.06,1.5,'#7a4a26',0,.75,0,6);const s=sign('DIRT');s.position.y=1.6;g.add(s);g.position.set(x*.93,0,z+2.7);scene.add(g)}
 function sign(t){const c=document.createElement('canvas');c.width=256;c.height=112;const x=c.getContext('2d');x.fillStyle='#fffaf0';x.fillRect(0,0,256,112);x.strokeStyle='#3b2314';x.lineWidth=12;x.strokeRect(6,6,244,100);x.fillStyle='#3b2314';x.font='900 66px "Arial Black",Arial';x.textAlign='center';x.fillText(t,128,80);return new THREE.Mesh(new THREE.PlaneGeometry(1.7,.75),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:2}))}}

/* machines, facing +z */
const COL=['#ffc21a','#ef4a3a','#2f86e0','#35a853'],CN=['Yellow','Red','Blue','Green'];
const VEH=[{n:'Digger',cap:12,sp:6,rate:.19},{n:'Bulldozer',cap:24,sp:5.2,rate:.3},{n:'Dump truck',cap:40,sp:6.8,rate:.12}];
function machine(v,c){const g=new THREE.Group(),K='#33302e',P=COL[c];g.userData={w:[]};
 const wheel=(x,z,r)=>{const m=cyl(g,r,r,.24,K,x,r,z,10);m.rotation.z=Math.PI/2;g.userData.w.push(m);const h=cyl(g,r*.45,r*.45,.26,'#d8d2c4',x,r,z,6);h.rotation.z=Math.PI/2};
 const driver=(y,z)=>{ball(g,.17,'#f3c092',0,y,z);cyl(g,.12,.2,.13,'#fff',0,y+.13,z,8)};
 const arm=new THREE.Group();g.add(arm);g.userData.arm=arm;const ld=new THREE.Mesh(geo('ld',()=>new THREE.IcosahedronGeometry(1,1)),mat('#8a5230'));ld.castShadow=true;g.userData.ld=ld;
 if(v===0){for(const x of[-.5,.5]){wheel(x,.42,.3);wheel(x,-.45,.34)}
  box(g,.8,.42,1.35,P,0,.6,-.1);box(g,.62,.3,.45,K,0,.92,-.6);box(g,.62,.06,.72,P,0,1.6,.02);for(const x of[-.28,.28])for(const z of[-.28,.32])box(g,.05,.72,.05,K,x,1.22,z);driver(1.14,-.02);
  arm.position.set(0,.68,.25);for(const x of[-.34,.34])box(arm,.1,.13,.95,P,x,-.08,.45);box(arm,1.05,.08,.42,'#d8d2c4',0,-.4,1.08);box(arm,1.05,.42,.08,'#d8d2c4',0,-.22,.88);for(const x of[-.5,.5])box(arm,.06,.32,.42,'#d8d2c4',x,-.28,1.08);
  ld.userData.s=[.44,.32,.26];ld.position.set(0,-.28,1.08);arm.add(ld)}
 if(v===1){for(const x of[-.55,.55]){box(g,.32,.46,1.5,K,x,.26,-.1);for(let i=0;i<4;i++){const m=cyl(g,.13,.13,.36,'#d8d2c4',x,.24,-.62+i*.36,8);m.rotation.z=Math.PI/2}}
  box(g,.76,.46,1.3,P,0,.64,-.05);box(g,.6,.3,.5,P,0,.95,.32);cyl(g,.05,.05,.42,K,.2,1.25,.4,6);box(g,.7,.06,.75,P,0,1.68,-.32);for(const x of[-.3,.3])for(const z of[-.62,-.02])box(g,.05,.76,.05,K,x,1.28,z);driver(1.16,-.34);
  arm.position.set(0,.4,.5);for(const x of[-.6,.6])box(arm,.1,.12,.7,P,x,-.1,.15);box(arm,1.9,.62,.1,'#d8d2c4',0,-.02,.55);box(arm,1.9,.08,.2,'#a8a294',0,-.33,.62);
  ld.userData.s=[.85,.36,.34];ld.position.set(0,-.1,.8);arm.add(ld)}
 if(v===2){for(const x of[-.5,.5]){wheel(x,.62,.29);wheel(x,-.28,.29);wheel(x,-.78,.29)}
  box(g,.86,.16,2,K,0,.42,-.05);box(g,.94,.74,.62,P,0,.84,.7);box(g,.8,.3,.05,'#bfeaf7',0,1.02,1.02);box(g,1,.07,.75,P,0,1.24,.68);box(g,.9,.14,.1,'#d8d2c4',0,.46,1.05);
  arm.position.set(0,.55,-1);box(arm,1.06,.1,1.4,P,0,.05,.68);for(const x of[-.5,.5])box(arm,.08,.5,1.4,P,x,.3,.68);box(arm,1.06,.62,.08,P,0,.36,1.36);box(arm,1.06,.36,.08,P,0,.22,0);
  ld.userData.s=[.46,.5,.64];ld.position.set(0,.3,.68);arm.add(ld)}
 const mk=cyl(g,.2,0,.34,P,0,2.25,0,4);mk.castShadow=false;g.userData.mk=mk;return g}

/* arrows over the ground: blue points down = dig, orange points up = fill */
const cone=(c,f)=>{const q=new THREE.ConeGeometry(.24,.52,6);if(f)q.rotateX(Math.PI);const m=new THREE.InstancedMesh(q,new THREE.MeshLambertMaterial({color:c,emissive:c,emissiveIntensity:.35,flatShading:true}),C);m.frustumCulled=false;m.count=0;scene.add(m);return m};
const aUp=cone('#ff8f1f',0),aDn=cone('#2f7fd6',1),MX=new THREE.Matrix4();
function arrows(on,t){let u=0,d=0;if(on)for(let k=0;k<C;k++){const w=T[k]-H[k];if(!w)continue;const s=.6+Math.min(4,Math.abs(w))*.17,y=Math.max(vis[k]*STEP,vis[k]<0?-.1:0)+.42*s+.12+(calm?0:Math.sin(t*4+k)*.05);
  MX.makeScale(s,s,s).setPosition(cx(k),y,cz(k));w>0?aUp.setMatrixAt(u++,MX):aDn.setMatrixAt(d++,MX)}
 aUp.count=u;aDn.count=d;aUp.instanceMatrix.needsUpdate=aDn.instanceMatrix.needsUpdate=true}
/* flying dirt */
const BN=160,bits=new THREE.InstancedMesh(new THREE.BoxGeometry(.17,.17,.17),new THREE.MeshLambertMaterial({color:'#fff'}),BN),bit=[...Array(BN)].map(()=>({l:0}));let bi=0;
bits.frustumCulled=false;scene.add(bits);
const spray=(x,y,z,n,c='#8a5230',v=2.6)=>{for(let i=0;i<n;i++){const b=bit[bi];bits.setColorAt(bi,tc.set(c));bi=(bi+1)%BN;Object.assign(b,{x:x+(R()-.5)*.6,y:y+.2,z:z+(R()-.5)*.6,vx:(R()-.5)*v,vy:v*(.7+R()*.7),vz:(R()-.5)*v,l:.8+v*.1,g:9})}if(bits.instanceColor)bits.instanceColor.needsUpdate=true};
function bitsTick(dt){for(let i=0;i<BN;i++){const b=bit[i],s=b.l>0?Math.min(1,b.l*3):0;if(b.l>0){b.l-=dt;b.vy-=b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt}MX.makeScale(s,s,s).setPosition(b.x||0,b.y||0,b.z||0);bits.setMatrixAt(i,MX)}bits.instanceMatrix.needsUpdate=true}
const itemG=new THREE.Group(),deco=new THREE.Group();scene.add(itemG,deco);const itemM=new Map();
function syncItem(k){const o=itemM.get(k);if(o&&o.userData.i===item[k])return;if(o){itemG.remove(o);itemM.delete(k)}if(item[k]){const g=model(item[k]);g.userData.i=item[k];g.position.set(cx(k),0,cz(k));itemG.add(g);itemM.set(k,g)}}
const syncItems=()=>{for(let k=0;k<C;k++)syncItem(k)};

/* what turns up when a build is finished */
function decorate(l){deco.clear();if(l==null)return;const L=LEVELS[l],at=(o,x,z,y=0,s=1)=>{o.position.set(x,y,z);o.scale.setScalar(s);deco.add(o);return o},grp=()=>new THREE.Group();
 const top=(x,z)=>{const k=cellAt(x,z);return L.t[k]*STEP};
 if(l===0)for(let k=0;k<C;k++)if(L.t[k])at(model(3),cx(k),cz(k),STEP);
 if(l===1){for(let i=0;i<4;i++){const g=grp(),c=i?'#ffe14a':'#ffffff',s=i?.6:1;const b=ball(g,.3,c,0,.14,0);b.scale.set(.85,.75,1.25);ball(g,.19,c,0,.48,.26);box(g,.13,.06,.18,'#ff8f1f',0,.45,.47);at(g,0,0,-.2,s*1.3).userData.go=t=>{const a=t*.5-i*.42;g.position.x=Math.cos(a)*3;g.position.z=Math.sin(a)*1.8;g.rotation.y=-a}}
  [[-6.5,-3],[6.5,-2.5],[5.5,4]].forEach(p=>at(model(1),...p,0,1.4))}
 if(l===2){for(let k=0;k<C;k++)if(L.t[k]>1)surf[k]=4;at(model(5),0,0,top(0,0));for(let i=0;i<3;i++){const g=grp();box(g,.5,.08,.9,COL[i+1],0,.12,0);ball(g,.2,COL[i+1],0,.36,-.1);ball(g,.15,'#f3c092',0,.66,-.1);at(g,0,0).userData.go=t=>{const p=(t*.35+i/3)%1,a=i*2.1+.6,r=.8+p*5.6;g.position.set(Math.sin(a)*r,groundY(Math.sin(a)*r,Math.cos(a)*r)+.08,Math.cos(a)*r);g.rotation.y=a}}}
 if(l===3){for(let i=0;i<3;i++){const g=grp();box(g,.55,.2,1,COL[i],0,.1,0);cyl(g,.03,.03,.9,'#7a4a26',0,.6,0,5);const s=cyl(g,0,.36,.7,'#fff',.01,.68,.05,3);s.scale.x=.2;at(g,0,0,-.18).userData.go=t=>{const x=((t*1.1+i*6)%18)-9,f=q=>2.6*Math.sin(q/2.8);g.position.x=x;g.position.z=f(x);g.rotation.y=Math.atan2(.1,f(x+.1)-f(x))}}
  const b=grp();for(let i=-3;i<=3;i++)box(b,1.3,.1,.5,'#b5763f',0,.75-i*i*.05,i*.55);at(b,0,0);[[-5,3],[5,-3.5],[8,3],[-8,-3]].forEach(p=>at(model(2),...p,0,1.4))}
 if(l===4)for(let i=0;i<8;i++){const a=i/8*6.28,g=grp();ball(g,.42,['#ff5d8f','#ffd23e','#2f86e0','#35a853'][i%4],0,1.9,0);cyl(g,.015,.015,1.5,'#fff',0,.8,0,4);at(g,Math.cos(a)*8,Math.sin(a)*8).userData.go=t=>{g.rotation.z=Math.sin(t*2+i)*.12}}
 if(l===5){for(const x of[-4.5,4.5])for(const z of[-4.5,4.5])at(model(5),x,z,2);for(let i=-3.5;i<4;i+=2)for(const s of[-4.5,4.5]){at(model(6),i,s,1).visible=!(s>0&&Math.abs(i)<1);const f=at(model(6),s,i,1);f.rotation.y=Math.PI/2}at(model(8),0,-.5,0,2.3);box(deco,1.7,.1,1.6,'#b5763f',0,.06,6.5)}
 if(l===6){at(model(5),0,0,2.5);[[-6.5,4],[7,3],[6.5,-5],[-7,-4]].forEach(([x,z])=>{const g=grp();cyl(g,.08,.14,1.5,'#9a6a3a',0,.75,0,6);for(let i=0;i<6;i++){const f=box(g,.18,.05,.9,'#4f9a35',Math.sin(i*1.05)*.4,1.45,Math.cos(i*1.05)*.4);f.rotation.set(.35,i*1.05,0,'YXZ')}at(g,x,z,0,1.3)});for(let k=0;k<C;k++)surf[k]=3}
 if(l===7){const g=grp(),lv=new THREE.Mesh(new THREE.CylinderGeometry(1.75,1.75,.2,12),new THREE.MeshBasicMaterial({color:'#ff5a1f'}));lv.position.y=1.65;g.add(lv);let n=0;at(g,0,0).userData.go=t=>{lv.position.y=1.65+Math.sin(t*2)*.1;if(t-n>.12||t<n){n=t;spray(0,2,0,3,R()<.5?'#ff5a1f':'#ffd23e',6)}}}}

/* ---------- sound ---------- */
let AC,mute=store.get('mute',false);
const wake=()=>{try{AC??=new(window.AudioContext||window.webkitAudioContext)();AC.resume()}catch{}};
addEventListener('pointerdown',wake);addEventListener('keydown',wake);
function tone(f,d=.12,ty='triangle',v=.14,at=0,f2=f){if(!AC||mute)return;const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d)}
let nb;function crunch(f,v=.2){if(!AC||mute)return;if(!nb){nb=AC.createBuffer(1,4000,AC.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<4000;i++)a[i]=(R()*2-1)*(1-i/4000)}const s=AC.createBufferSource(),q=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;q.type='lowpass';q.frequency.value=f*(.8+R()*.4);g.gain.value=v;s.connect(q).connect(g).connect(AC.destination);s.start()}
const tada=()=>[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.22,'square',.07,i*.13));

/* ---------- game state ---------- */
const S={phase:'menu',mode:'timed',lvl:0,tl:0,t:0,help:true,rid:0,keep:0,slot:0,total:1,paused:0};
let nLocal=store.get('players',1),me=[],stamp={k:'item',v:1},zoom=0,dirty=0,saveT=0;
const remote=new Map(),pend=new Set();
const timed=()=>S.mode==='timed',live=()=>S.phase==='play';
const err=()=>{let e=0;for(let k=0;k<C;k++)e+=Math.abs(T[k]-H[k]);return e};
const pct=()=>clamp(1-err()/LEVELS[S.lvl].work,0,1);
let toastT;const toast=s=>{$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),1700)};
const huge=s=>$('huge').textContent=s;
const show=id=>{for(const s of['menu','pick','sites','online'])$(s).hidden=s!==id;$('hud').hidden=!!id;$('over').hidden=true};
const clearSite=()=>{H.fill(0);surf.fill(0);item.fill(0);syncItems();decorate(null);water.visible=false};

const mkP=(c,v,i,n)=>{const p={x:(i-(n-1)/2)*2.6,z:12.9,d:Math.PI,v,c,load:0,ix:0,iz:0,in:{},cool:0,anim:0,mesh:machine(v,c)};scene.add(p.mesh);return p};
function setVeh(p,v){if(p.v===v)return;scene.remove(p.mesh);p.v=v;p.mesh=machine(v,p.c);scene.add(p.mesh);p.load=Math.min(p.load,VEH[v].cap)}
const allP=()=>[...me,...[...remote.values()].flat()];
const used=()=>new Set([...remote.values()].flat().map(p=>p.c));
function crew(){me.forEach(p=>scene.remove(p.mesh));const u=used(),free=[0,1,2,3].filter(c=>!u.has(c));const first=timed()&&LEVELS[S.lvl].up?2:0,order=[first,first?0:2,1,0];
 me=[];for(let i=0;i<nLocal;i++)me.push(mkP(free[i]??i,order[(i+u.size)%4],i+u.size,nLocal+u.size));controls()}

function start(mode,lvl,o={}){S.mode=mode;S.lvl=lvl;S.help=o.help??$('help').checked;S.rid=o.rid??(Date.now()%1e9);S.keep=0;S.paused=0;S.t=0;S.total=nLocal+used().size;clearSite();net.snapT=0;
 if(mode==='timed'){T.set(LEVELS[lvl].t);S.phase='plan';S.tl=o.tl??limit(LEVELS[lvl],clamp(S.total,1,4));LEVELS[lvl].thumb&&$('mini').firstChild.getContext('2d').drawImage(LEVELS[lvl].thumb,0,0,300,200)}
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
function home(){S.phase='menu';S.paused=0;save();clearSite();T.set(LEVELS[5].t);H.set(LEVELS[5].t);decorate(5);water.visible=true;huge('');me.forEach(p=>scene.remove(p.mesh));me=[];show('menu');net.push();
 $('crewline').textContent=net.on?'Crew '+net.code+(net.host?': you pick the game':''):'Dig it, haul it, build it';if(net.on&&!net.host)lobby()}
$('ocard').onclick=e=>{const a=e.target.dataset.a;if(!a)return;$('over').hidden=true;
 if(a==='resume')S.paused=0;if(a==='home'){if(net.on&&!net.host)net.leave();home()}if(a==='again')start(S.mode,S.lvl);if(a==='next')start('timed',(S.lvl+1)%LEVELS.length);
 if(a==='keep'){decorate(null);surf.fill(0);water.visible=false;S.keep=1;S.phase='play';net.push()}
 if(a==='water'){water.visible=!water.visible;dirty=1;S.paused=0;net.push()}
 if(a==='flat'){if(e.target.dataset.ok){H.fill(0);surf.fill(0);item.fill(0);syncItems();dirty=1;S.paused=0;net.snapT=0}else{e.target.dataset.ok=1;e.target.textContent='Really clear it all?';$('over').hidden=false}}};
$('bPause').onclick=()=>{if(S.phase==='done')return;S.paused=net.on?0:1;$('mini').classList.remove('on');const boss=!net.on||net.host;$('ocard').innerHTML=`<h2>${net.on?'Menu':'Paused'}</h2><div class="row"><button class="go" data-a="resume">Keep playing</button></div>${boss?`<div class="row">${timed()?'<button data-a="again">Start over</button>':`<button class="sun" data-a="water">${water.visible?'Drain the water':'Fill holes with water'}</button><button data-a="flat">Clear the site</button>`}</div>`:''}<div class="row"><button data-a="home">${boss?'Home':'Leave crew'}</button></div>`;$('over').hidden=false};
$('skip').onclick=count;$('mini').onclick=()=>$('mini').classList.toggle('on');$('bZoom').onclick=()=>zoom=(zoom+1)%3;
const snd=()=>$('sndw').setAttribute('d',mute?'M17 9l5 6M22 9l-5 6':'M17 9q3 3 0 6');$('bSnd').onclick=()=>{mute=!mute;store.set('mute',mute);snd()};snd();

/* ---------- digging ---------- */
const ahead=p=>[p.x+Math.sin(p.d)*1.45,p.z+Math.cos(p.d)*1.45];
const nearPile=(x,z)=>PILES.some(q=>Math.hypot(q[0]-x,q[1]-z)<2.7);
function targets(p,s){const[x,z]=ahead(p),n=p.v===1?3:1,ok=k=>k>=0&&(s<0?H[k]>LO:H[k]<HI);
 if(timed()&&S.help){const a=[];for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const k=cellAt(x+i,z+j);if(k<0||(T[k]-H[k])*s<=0)continue;const d=Math.hypot(cx(k)-x,cz(k)-z);if(d<1.95)a.push([d,k])}return a.sort((a,b)=>a[0]-b[0]).slice(0,n).map(a=>a[1])}
 const r=new Set();for(let i=0;i<n;i++){const o=i===0?0:i===1?1:-1;r.add(cellAt(x+Math.cos(p.d)*o,z-Math.sin(p.d)*o))}return[...r].filter(ok)}
function edit(k,dh){H[k]+=dh;surf[k]=0;if(item[k]){item[k]=0;syncItem(k)}touch(k);if(timed()&&H[k]===T[k])tone(700+R()*200,.1,'sine',.12)}
function touch(k){pend.add(k);editAt[k]=performance.now();dirty=1}
const say=(p,s)=>{if(performance.now()-(p.said||0)<1500)return;p.said=performance.now();toast(s);tone(190,.12,'square',.05)};
function work(p,s){const V0=VEH[p.v],[x,z]=ahead(p);p.cool=V0.rate;
 if(s<0){if(p.load>=V0.cap)return say(p,'Full! Go dump it');
  if(nearPile(x,z)){p.load=Math.min(V0.cap,p.load+[2,3,4][p.v]);p.anim=1;spray(x,1,z,4);return crunch(900)}
  if(p.v===2)return say(p,'Trucks load up at a dirt pile');
  const t=targets(p,-1).slice(0,V0.cap-p.load);if(!t.length)return say(p,timed()&&S.help?'Nothing to dig here. Look for blue arrows':'Too deep to dig');
  t.forEach(k=>{edit(k,-1);p.load++;spray(cx(k),vis[k]*STEP,cz(k),4)});p.anim=1;crunch(900)}
 else{if(!p.load)return say(p,'Empty! Get dirt from a pile');
  if(nearPile(x,z)){p.load=Math.max(0,p.load-4);p.anim=-1;spray(x,1,z,4);return crunch(500)}
  if(p.v!==2){const tr=allP().find(q=>q!==p&&q.v===2&&q.load<40&&Math.hypot(q.x-x,q.z-z)<1.3);if(tr){const n=Math.min(p.load,3,40-tr.load);p.load-=n;p.anim=-1;crunch(500);spray(tr.x,1.2,tr.z,4);tr.peer?net.emit('l',{to:tr.peer,i:tr.i,n}):tr.load+=n;return}}
  const t=targets(p,1).slice(0,p.load);if(!t.length)return say(p,timed()&&S.help?'No fill needed here. Look for orange arrows':'That is as high as it goes');
  t.forEach(k=>{edit(k,1);p.load--;spray(cx(k),vis[k]*STEP+.5,cz(k),3)});p.anim=-1;crunch(420,.26)}}
function place(p){p.cool=.28;const k=cellAt(...ahead(p));if(k<0)return;if(stamp.k==='item'){item[k]=item[k]===stamp.v?0:stamp.v;syncItem(k)}else surf[k]=stamp.v;touch(k);tone(520,.09,'sine',.14,0,760)}

/* ---------- controls: touch, keyboard, gamepad ---------- */
const TRAY=[['Tree','item',1],['Pine','item',2],['Flowers','item',3],['House','item',4],['Flag','item',5],['Fence','item',6],['Rock','item',7],['Tower','item',8],['Grass','surf',1],['Road','surf',2],['Sand','surf',3],['Snow','surf',4],['Plain dirt','surf',0]];
$('tray').innerHTML=TRAY.map((t,i)=>`<button data-i="${i}" aria-pressed="${!i}">${t[0]}</button>`).join('');
$('tray').onclick=e=>{const i=e.target.dataset.i;if(i==null)return;stamp={k:TRAY[i][1],v:TRAY[i][2]};[...$('tray').children].forEach((b,j)=>b.setAttribute('aria-pressed',j==i))};
const KEYS=[['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyR','KeyT','WASD drive, Q dig, E dump','R place'],['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Comma','Period','Slash','Quote','Arrows drive, < dig, > dump','/ place'],['KeyI','KeyK','KeyJ','KeyL','KeyU','KeyO','KeyP','KeyY','IJKL drive, U dig, O dump','P place'],['Numpad8','Numpad5','Numpad4','Numpad6','Numpad7','Numpad9','NumpadAdd','Numpad0','Number pad 8456, 7 dig, 9 dump','+ place']];
const down=new Set();
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||S.phase==='menu')return;if(/^(Arrow|Space|Slash|Quote)/.test(e.code))e.preventDefault();if(!e.repeat)me.forEach((p,i)=>{if(KEYS[i][7]===e.code)swap(p)});down.add(e.code)});
addEventListener('keyup',e=>down.delete(e.code));addEventListener('blur',()=>{down.clear();me.forEach(p=>p.in={})});
const swap=p=>{setVeh(p,(p.v+1)%3);tone(400,.1,'square',.06,0,600)};
let touchy=matchMedia('(pointer:coarse)').matches;
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touchy){touchy=true;$('hud').classList.remove('keys')}},true);
function controls(){const c=$('ctl'),n=me.length;c.innerHTML='';$('hud').classList.toggle('multi',n>1);$('hud').classList.toggle('mt',n>1&&timed());$('hud').classList.toggle('keys',!touchy);
 me.forEach((p,i)=>{const d=document.createElement('div');d.className='cl';d.style.setProperty('--pc',COL[p.c]);
  d.style.cssText+=n===1?';left:14px;right:14px;bottom:20px':`;${i%2?'right':'left'}:12px;${i>1?'top:184px':'bottom:14px'}`;
  d.innerHTML=`<div><button class="badge" aria-label="Change machine"><b></b><div class="bar"><i></i></div></button><div class="pad"><i></i></div></div><div><span class="kh"></span>${timed()?'':'<button class="act put">Place</button>'}<button class="act dig">Dig</button><button class="act dump">Dump</button></div>`;
  d.querySelector('.kh').textContent=KEYS[i][8]+(timed()?'':', '+KEYS[i][9])+'. '+KEYS[i][7].replace('Key','').replace('Quote',"'").replace('Numpad','')+' swaps machine';
  p.ui={b:d.querySelector('.badge b'),bar:d.querySelector('.badge i')};d.querySelector('.badge').onclick=()=>swap(p);
  const pad=d.querySelector('.pad'),nub=pad.firstChild;let id=null;const mv=e=>{if(e.pointerId!==id)return;const r=pad.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/m,y=(e.clientY-r.top-m)/m;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}p.in.x=x;p.in.y=y;nub.style.transform=`translate(${x*m*.6}px,${y*m*.6}px)`},up=e=>{if(e.pointerId!==id)return;id=null;p.in.x=p.in.y=0;nub.style.transform=''};
  pad.onpointerdown=e=>{if(id!=null)return;id=e.pointerId;try{pad.setPointerCapture(id)}catch{}mv(e)};pad.onpointermove=mv;pad.onpointerup=pad.onpointercancel=up;
  for(const[k,q]of[['dig','.dig'],['dump','.dump'],['put','.put']]){const b=d.querySelector(q);if(!b)continue;b.onpointerdown=e=>{try{b.setPointerCapture(e.pointerId)}catch{}p.in[k]=1};b.onpointerup=b.onpointercancel=()=>p.in[k]=0;b.oncontextmenu=e=>e.preventDefault()}
  c.append(d)})}
function read(p,i,pads){const K=KEYS[i],h=j=>down.has(K[j]);let x=(p.in.x||0)+h(3)-h(2),y=(p.in.y||0)+h(1)-h(0),g=p.in.dig||h(4),u=p.in.dump||h(5),t=p.in.put||h(6);
 const gp=pads[me.length-1-i];if(gp){const dz=v=>Math.abs(v)>.2?v:0,b=j=>gp.buttons[j]?.pressed;x+=dz(gp.axes[0])+!!b(15)-!!b(14);y+=dz(gp.axes[1])+!!b(13)-!!b(12);g||=b(0)||b(7);u||=b(1)||b(6);t||=b(2);if(b(3)&&!p.y3)swap(p);p.y3=b(3)}
 const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}return{x,y,g,u,t}}
function drive(p,i,dt,pads){const q=read(p,i,pads),m=Math.hypot(q.x,q.y);p.moving=0;
 if(m>.12){let df=Math.atan2(q.x,q.y)-p.d;df=Math.atan2(Math.sin(df),Math.cos(df));p.d+=clamp(df,-8*dt,8*dt);
  if(m>.35){const s=Math.sin(p.d),c=Math.cos(p.d),up=groundY(p.x+s*.6,p.z+c*.6)-groundY(p.x,p.z),v=VEH[p.v].sp*m*Math.max(0,Math.cos(df))*(up>.12?.62:1)*dt;p.x+=s*v;p.z+=c*v;p.moving=v/dt}}
 p.x=clamp(p.x,-BOUND,BOUND);p.z=clamp(p.z,-14,15);
 for(const[a,b]of PILES)push(p,a,b,2.3);for(const o of allP())if(o!==p)push(p,o.x,o.z,1.25);
 p.cool-=dt;if(p.cool<=0){if(q.g)work(p,-1);else if(q.u)work(p,1);else if(q.t&&!timed())place(p)}}
const push=(p,x,z,r)=>{const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)||.01;if(d<r){p.x=x+dx/d*r;p.z=z+dz/d*r}};
function pose(p,dt,t){const g=p.mesh,u=g.userData,s=Math.sin(p.d),c=Math.cos(p.d),f=groundY(p.x+s*.55,p.z+c*.55),b=groundY(p.x-s*.55,p.z-c*.55),l=groundY(p.x+c*.45,p.z-s*.45),r=groundY(p.x-c*.45,p.z+s*.45);
 const y=(f+b)/2+.04;p.y=p.y==null?y:p.y+(y-p.y)*Math.min(1,dt*12);p.a=(p.a||0)+((Math.atan2(b-f,1.1))-(p.a||0))*Math.min(1,dt*10);p.r=(p.r||0)+(Math.atan2(l-r,.9)-(p.r||0))*Math.min(1,dt*10);
 g.position.set(p.x,p.y+(p.moving?Math.abs(Math.sin(t*22))*.025:0),p.z);g.rotation.set(p.a,p.d,p.r,'YXZ');p.anim*=Math.exp(-dt*5);
 u.arm.rotation.x=p.v===2?-Math.max(0,-p.anim)*.6:p.anim>0?p.anim*.35:p.anim*.7;u.w.forEach(w=>w.rotation.x+=(p.moving||0)*dt*3);
 const q=p.load/VEH[p.v].cap;u.ld.visible=q>0;const e=.45+q*.55;u.ld.scale.set(u.ld.userData.s[0]*Math.min(1,e+.2),u.ld.userData.s[1]*e,u.ld.userData.s[2]*Math.min(1,e+.2));u.mk.position.y=2.25+Math.sin(t*4)*.08;u.mk.rotation.y=t*2;u.mk.visible=allP().length>1}
const mark=[...Array(4)].map(()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.44,.6,4,1,Math.PI/4),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.9,depthTest:false}));m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=5;scene.add(m);return m});

/* ---------- saving and sending the site ---------- */
const pack=()=>{let a='',b='',c='';for(let k=0;k<C;k++){a+=(H[k]-LO).toString(36);b+=surf[k];c+=item[k]}return{a,b,c,w:+water.visible}};
function unpack(s,soft){if(typeof s?.a!=='string'||s.a.length!==C||String(s.b).length!==C||String(s.c).length!==C)return;const n=performance.now();for(let k=0;k<C;k++){if(soft&&n-editAt[k]<1500)continue;setCell(k,parseInt(s.a[k],36)+LO,+s.b[k],+s.c[k])}if(!timed())water.visible=!!s.w}
function setCell(k,h,s,i){if(!(k>=0&&k<C))return;H[k]=clamp(h|0,LO,HI);surf[k]=s>=0&&s<5?s:0;item[k]=i>=0&&i<MODELS.length?i:0;syncItem(k)}
function save(){if(dirty&&S.mode==='free'&&(!net.on||net.host))store.set('site.'+S.slot,pack());dirty=0}
addEventListener('pagehide',()=>{if(S.phase==='play')save()});

/* ---------- crew play over the page's live room ---------- */
const net={on:0,host:0,code:'',r:null,snapT:0,pT:0,eT:0,lost:0,
 emit(t,d){if(this.on)this.r.emit(t,d).catch(()=>{})},
 state(){return{m:S.mode,l:S.lvl,ph:S.phase,tl:Math.round(S.tl*10)/10,h:+S.help,r:S.rid,k:S.keep}},
 push(){if(!this.on)return;this.pT=0;const r=v=>Math.round(v*100)/100;this.r.presence({n:nLocal,p:S.phase==='menu'?[]:me.map(p=>[r(p.x),r(p.z),r(p.d),p.v,p.load,p.c,r(p.anim),p.moving?1:0]),host:this.host?1:null,g:this.host?this.state():null}).catch(()=>{})},
 async open(code,host){const msg=$('onMsg');msg.textContent='Connecting...';let room=null;try{room=await Promise.race([window.claude?.use?.('room'),new Promise(r=>setTimeout(r,12000,null))])}catch{}
  if(!room){msg.textContent=window.DIRT_WEB?'Crew play did not connect. Check the internet and try again.':'Crew play did not connect. Open this page on claude.ai while signed in, then try again.';return}
  try{this.r=await room.join('dirt-'+code.toLowerCase())}catch{msg.textContent='Could not reach that crew. Try again in a moment.';return}
  const r=this.r;await new Promise(s=>{let n=0;const f=()=>r.peers().some(p=>!p.sameTab&&p.presence.host)&&!host||n++>=(host?4:16)?s():setTimeout(f,250);f()});
  const others=r.peers().filter(p=>!p.sameTab&&p.kind==='viewer');
  if(host&&others.length){r.leave();return this.open(newCode(),1)}
  if(!host&&!others.some(p=>p.presence.host)){r.leave();msg.textContent='No crew with that code is open in Retro. Check the spelling, and that everyone picked the same look.';return}
  if(others.reduce((s,p)=>s+(p.presence.n|0),0)+nLocal>4){r.leave();msg.textContent='That crew would go over 4 players.';return}
  this.on=1;this.host=host;this.code=code;this.lost=0;msg.textContent='';
  r.on('e',m=>{if(!m.sameTab&&S.phase!=='menu'&&m.data?.r===S.rid&&Array.isArray(m.data.c))for(const c of m.data.c.slice(0,200))if(Array.isArray(c)){const k=c[0]|0;setCell(k,c[1],c[2],c[3]);if(k>=0&&k<C)spray(cx(k),vis[k]*STEP,cz(k),2)}});
  r.on('s',m=>{if(!m.sameTab&&!this.host&&m.data?.r===S.rid&&S.phase!=='done')unpack(m.data.s,1)});
  r.on('l',m=>{const d=m.data||{};const mine=r.peers().find(p=>p.sameTab);if(mine&&d.to===mine.peer&&me[d.i|0]){const p=me[d.i|0];p.load=clamp(p.load+clamp(d.n|0,0,3),0,VEH[p.v].cap)}});
  r.onPeers(()=>this.peers(),()=>{this.leave();toast('The crew connection closed')});this.push();lobby()},
 peers(){if(!this.on)return;const seen=new Set();let g=null;
  for(const q of this.r.peers()){if(q.sameTab||q.kind!=='viewer')continue;const P=q.presence;if(P.host)g=P.g;seen.add(q.peer);let a=remote.get(q.peer)||[];const src=(Array.isArray(P.p)?P.p:[]).filter(Array.isArray).slice(0,4);
   while(a.length>src.length)scene.remove(a.pop().mesh);
   src.forEach((s,i)=>{const v=clamp(s[3]|0,0,2),c=clamp(s[5]|0,0,3);let o=a[i];if(!o||o.c!==c){if(o)scene.remove(o.mesh);o=a[i]=mkP(c,v,0,1);o.x=+s[0]||0;o.z=+s[1]||0}setVeh(o,v);Object.assign(o,{tx:+s[0]||0,tz:+s[1]||0,td:+s[2]||0,load:clamp(+s[4]||0,0,40),moving:s[7]?4:0,peer:q.peer,i});if(Math.abs(s[6])>.6)o.anim=clamp(+s[6],-1,1)});remote.set(q.peer,a)}
  for(const[k,a]of remote)if(!seen.has(k)){a.forEach(p=>scene.remove(p.mesh));remote.delete(k)}
  if(g){this.lost=0;if(!this.host)this.follow(g)}if(!$('online').hidden)who()},
 follow(g){if(!LEVELS[g.l]&&g.m==='timed')return;const m=g.m==='free'?'free':'timed';
  if(g.ph==='menu'){if(S.phase!=='menu')home();return}
  if(g.r!==S.rid||S.phase==='menu'){start(m,g.l|0,{rid:g.r,help:!!g.h,tl:+g.tl||60});if(clash())crew()}
  if(m!=='timed')return;if(Math.abs(S.tl-g.tl)>1.2)S.tl=+g.tl||0;
  if(g.ph==='count'&&S.phase==='plan')count();if(g.ph==='play'&&(S.phase==='plan'||S.phase==='count'))play();
  if(g.ph==='done')finish();if(g.k&&!S.keep){S.keep=1;S.phase='play';decorate(null);surf.fill(0);water.visible=false;$('over').hidden=true}},
 tick(dt){if(!this.on)return;this.pT+=dt;this.eT+=dt;this.snapT-=dt;if(this.pT>.08)this.push();
  if(this.eT>.12&&pend.size){this.eT=0;const c=[...pend].slice(0,120);c.forEach(k=>pend.delete(k));this.emit('e',{r:S.rid,c:c.map(k=>[k,H[k],surf[k],item[k]])})}
  if(this.host&&this.snapT<=0&&S.phase==='play'){this.snapT=1.6;this.emit('s',{r:S.rid,s:pack()})}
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
$('bTimed').onclick=()=>{const b=store.get('best',{});$('levels').innerHTML='';LEVELS.forEach((l,i)=>{const e=document.createElement('button'),q=b[i],s=limit(l,clamp(nLocal+[...(net.on?net.r.peers():[])].reduce((a,p)=>a+(p.sameTab?0:p.presence.n|0),0),1,4));e.innerHTML=`<canvas width="300" height="200"></canvas><b>${l.n}</b><span>${s/60|0}:${String(s%60).padStart(2,0)} on the clock</span><span class="stars">${'★'.repeat(q?.s||0)}${'☆'.repeat(3-(q?.s||0))}</span>`;e.firstChild.getContext('2d').drawImage(l.thumb,0,0,300,200);e.onclick=()=>start('timed',i);$('levels').append(e)});show('pick')};
$('bFree').onclick=()=>{$('slots').innerHTML='';for(let i=0;i<4;i++){const s=store.get('site.'+i),e=document.createElement('button');e.innerHTML=`<canvas width="300" height="200"></canvas><b>Site ${i+1}</b><span>${s?'Keep building':'Fresh dirt'}</span>`;e.firstChild.getContext('2d').drawImage(shot(()=>{clearSite();S.mode='free';if(s)unpack(s)}),0,0,300,200);e.onclick=()=>start('free',i);$('slots').append(e)}clearSite();H.set(LEVELS[5].t);decorate(5);water.visible=true;show('sites')};
$('bOnline').onclick=()=>{if(net.on)return lobby();$('onA').hidden=false;$('onB').hidden=true;$('onMsg').textContent='';show('online')};
$('bHost').onclick=()=>net.open(newCode(),1);$('bJoin').onclick=()=>{const c=$('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g,'');c?net.open(c,0):$('onMsg').textContent='Type the code from the first screen.'};
$('codeIn').onkeydown=e=>{if(e.key==='Enter')$('bJoin').click()};
$('bLeave').onclick=()=>{net.leave();home()};$('bReady').onclick=()=>home();
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>show('menu'));

/* ---------- camera and pictures ---------- */
const look=new THREE.Vector3(),eye=new THREE.Vector3(0,20,20);let W=0,Hh=0;
function size(){const w=innerWidth,h=innerHeight;if(w===W&&h===Hh||!w||!h)return;W=w;Hh=h;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function shot(f){f();vis.set(H);paint();for(const[k,o]of itemM)o.position.y=vis[k]*STEP;arrows(false);bits.visible=false;deco.children.forEach(o=>o.userData.go?.(1.3));renderer.setPixelRatio(1);renderer.setSize(300,200,false);cam.aspect=1.5;cam.updateProjectionMatrix();cam.position.set(7,15,18);cam.lookAt(0,0,.6);renderer.render(scene,cam);const c=document.createElement('canvas');c.width=300;c.height=200;c.getContext('2d').drawImage($('c'),0,0);W=0;bits.visible=true;return c}
function camera(dt,t){let D,x=0,z=0,a=0,up=.86;const tall=clamp(1.15/cam.aspect,1,1.9);
 if(S.phase==='menu'){D=27*clamp(1.15/cam.aspect,.9,1.5);a=calm?.4:t*.12;up=.62}
 else if(S.phase==='plan'||S.phase==='done'){D=23*clamp(1.15/cam.aspect,.9,1.6);a=calm?.3:S.t*.35;up=.7}
 else{let x0=99,x1=-99,z0=99,z1=-99;for(const p of me){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}x=(x0+x1)/2;z=(z0+z1)/2;
  D=[15,21,30][zoom]*(tall*.8+.2)+Math.max((x1-x0)/cam.aspect*1.15,(z1-z0)*1.25);D=Math.min(D,52);up=.78;x*=.88;z=z*.7+(me.length>1?1.2:.4)*tall}
 const e=Math.min(1,dt*(S.phase==='count'?4:3.2)),h=Math.sqrt(1-up*up);look.x+=(x-look.x)*e;look.z+=(z-look.z)*e;
 eye.x+=(Math.sin(a)*h*D-eye.x)*e;eye.y+=(up*D-eye.y)*e;eye.z+=(Math.cos(a)*h*D-eye.z)*e;
 cam.position.set(look.x+eye.x,eye.y,look.z+eye.z);cam.lookAt(look.x,S.phase==='menu'?-2.5:0,look.z)}

/* ---------- main loop ---------- */
let last=0,T0=0,lastSec=-1;
function step(dt){T0+=dt;const t=T0;size();$('hud').classList.toggle('wait',S.phase==='plan'||S.phase==='done');
 if(!S.paused){S.t+=dt;
  if(S.phase==='plan'&&S.t>6&&(!net.on||net.host))count();
  if(S.phase==='count'){const n=3-Math.floor(S.t);if(n!==lastSec){lastSec=n;if(n>0){huge(n);tone(440,.15,'square',.08)}}if(n<=0){tone(880,.3,'square',.08);play()}}
  if(live()){const pads=[...(navigator.getGamepads?.()||[])].filter(Boolean);me.forEach((p,i)=>drive(p,i,dt,pads));
   if(timed()){if(!S.keep)S.tl=Math.max(0,S.tl-dt);const e=err(),boss=!net.on||net.host;$('prog').style.width=pct()*100+'%';const s=Math.ceil(S.tl);$('time').textContent=S.keep?Math.floor(pct()*100)+'% built':`${s/60|0}:${String(s%60).padStart(2,0)}`;$('clock').classList.toggle('low',s<=15&&!S.keep);if(s<=10&&s!==lastSec&&!S.keep){lastSec=s;if(s)tone(660,.08,'square',.06)}
    if(boss&&(!e||!S.keep&&S.tl<=0))finish()}
   else if((saveT+=dt)>3){saveT=0;save()}}
  else if(S.phase==='plan'){const s=Math.ceil(S.tl);$('time').textContent=`${s/60|0}:${String(s%60).padStart(2,0)}`;$('prog').style.width='0'}}
 net.tick(dt);
 const src=S.phase==='plan'?T:H,e=1-Math.exp(-dt*(S.phase==='plan'||S.phase==='count'?4:14));for(let k=0;k<C;k++)vis[k]+=(src[k]-vis[k])*e;paint();
 for(const[k,o]of itemM){o.position.y=vis[k]*STEP}
 for(const a of remote.values())for(const p of a){const q=Math.min(1,dt*10);p.x+=(p.tx-p.x)*q;p.z+=(p.tz-p.z)*q;let d=p.td-p.d;d=Math.atan2(Math.sin(d),Math.cos(d));p.d+=d*q}
 allP().forEach(p=>{p.mesh.visible=S.phase!=='menu'&&S.phase!=='plan';pose(p,dt,t)});
 me.forEach(p=>{const s=VEH[p.v].n+p.load;if(p.ui&&p.ui.s!==s){p.ui.s=s;p.ui.b.textContent=VEH[p.v].n;p.ui.bar.style.width=p.load/VEH[p.v].cap*100+'%'}});
 mark.forEach((m,i)=>{const p=me[i];m.visible=false;if(!p||!live())return;let k=-1;if(timed()&&S.help)k=(p.v!==2&&p.load<VEH[p.v].cap&&targets(p,-1)[0])??-1,k=k===false||k<0?(p.load&&targets(p,1)[0])||-1:k;else k=cellAt(...ahead(p));if(k>=0){m.visible=true;m.material.color.set(COL[p.c]);m.position.set(cx(k),vis[k]*STEP+.12,cz(k))}});
 arrows(timed()&&(live()||S.phase==='count'),t);bitsTick(dt);deco.children.forEach(o=>o.userData.go?.(t));if(!calm)water.position.y=-.22+Math.sin(t*1.6)*.02;
 camera(dt,t)}
function frame(n){if(ctx.signal.aborted)return;requestAnimationFrame(frame);const dt=Math.min(.05,(n-last)/1000||.016);last=n;step(dt);renderer.render(scene,cam)}
LEVELS.forEach((l,i)=>l.thumb=shot(()=>{clearSite();H.set(l.t);decorate(i);water.visible=!!l.water}));
home();vis.set(H);if(!window.__test)requestAnimationFrame(frame);
ctx.stop=()=>{net.leave();save();renderer.dispose();renderer.forceContextLoss()};
window.__g={S,me:()=>me,H,T,step,render:()=>renderer.render(scene,cam),start,net,pct,down,LEVELS,setVeh,home,remote,item,surf,water,work};

};
