import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import tvScreen from '../assets/hero/tv-screen.webp?url';
import padScreen from '../assets/hero/ipad-screen.webp?url';
import phoneScreen from '../assets/hero/iphone-screen.webp?url';

const radians = T.MathUtils.degToRad;
function finish(color, metalness, roughness) {
  return new T.MeshStandardMaterial({color, metalness, roughness});
}

// Separate corner and edge radii keep thin machined frames from looking inflated.
function bevel(w,h,d,r,b) {
  const pos=[],uv=[],norm=[],ix=[];
  r=Math.min(r,w*.4999,h*.4999); b=Math.min(b,d*.49,r*.96);
  function vertex(x,y,z,nx,ny,nz) {
    pos.push(x,y,z); norm.push(nx,ny,nz); uv.push(.5+x/w,.5+y/h);
    return pos.length/3-1;
  }
  function ring(inset,z,angle) {
    const ids=[];
    [[1,1],[-1,1],[-1,-1],[1,-1]].forEach(([sx,sy],q)=>{
      for (let j=0;j<=10;j++) {
        const a=Math.PI/2*(q+j/10), nx=Math.cos(a),ny=Math.sin(a);
        ids.push(vertex(sx*(w/2-r)+(r-inset)*nx,sy*(h/2-r)+(r-inset)*ny,z,
          nx*Math.cos(angle),ny*Math.cos(angle),Math.sin(angle)));
      }
    });
    return ids;
  }
  let prev;
  for (const [side,angles] of (d ? [[-1,[-90,-60,-30,0]],[1,[0,30,60,90]]] : [[1,[90]]])) {
    for (const degrees of angles) {
      const a=radians(degrees), cur=ring(b*(1-Math.cos(a)),side*(d/2-b)+b*Math.sin(a),a);
      if (prev) {
        for(let j=0;j<cur.length;j++){const k=(j+1)%cur.length;ix.push(prev[j],prev[k],cur[k],prev[j],cur[k],cur[j]);}
      } else if (d) {
        const c=vertex(0,0,-d/2,0,0,-1);
        for(let j=0;j<cur.length;j++)ix.push(c,cur[(j+1)%cur.length],cur[j]);
      }
      prev=cur;
    }
  }
  const c=vertex(0,0,d/2,0,0,1);
  for(let j=0;j<prev.length;j++)ix.push(c,prev[j],prev[(j+1)%prev.length]);
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geo.setIndex(ix);
  return geo;
}

export async function build(stage, control, motion) {
  if (!motion.matches) return;
  const still = import.meta.env.DEV && new URLSearchParams(location.search).get('studio') === 'still';
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:still});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');
  const loader = new T.TextureLoader();
  let textures;
  try {
    textures = await Promise.all([tvScreen, padScreen, phoneScreen].map(async url => {
      const texture = await loader.loadAsync(url);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return texture;
    }));
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(still?1:Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.5:2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  const stops=JSON.parse(stage.dataset.spectrum);
  const swatch=document.createElement('canvas');swatch.width=256;swatch.height=2;
  const ink=swatch.getContext('2d'),wash=ink.createLinearGradient(0,0,256,0);
  for(const [offset,color] of stops)wash.addColorStop(offset,color);
  ink.fillStyle=wash;ink.fillRect(0,0,256,2);
  const spectrum=new T.CanvasTexture(swatch);spectrum.colorSpace=T.SRGBColorSpace;
  const room=new RoomEnvironment();
  const reflector=new T.Mesh(new T.PlaneGeometry(10.4,1.35),new T.MeshBasicMaterial({
    map:spectrum,color:new T.Color(4,4,4),side:T.DoubleSide,toneMapped:false
  }));
  reflector.position.set(0,.35,4.9);room.add(reflector);
  const pmrem=new T.PMREMGenerator(renderer);
  const env=pmrem.fromScene(room,.05);
  room.dispose(); pmrem.dispose();
  scene.environment=env.texture; scene.environmentIntensity=.46;
  const key=new T.DirectionalLight(0xfffaf4,2.1); key.position.set(-5,8,6);scene.add(key);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-5.5,right:5.5,top:5.5,bottom:-5.5,near:.1,far:23});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.005;key.shadow.bias=-.00015;
  const strip=new T.DirectionalLight(0xdce9ff,1.8);strip.position.set(6,5,-2);scene.add(strip);
  scene.add(new T.HemisphereLight(0xffffff,0x44434a,.48));
  function bounce(hex,x,y,z) {
    const light=new T.PointLight(hex,1.55,4.1,2);
    light.position.set(x,y,z);scene.add(light);return light;
  }
  const phoneLight=bounce(stops[0][1],-4.18,1.78,2.45),padLight=bounce(stops.at(-2)[1],4.22,1.74,2.38);

  const silver=finish(0xbfc4c9,.86,.27), rim=finish(0x92979d,.94,.18);
  const graphite=finish(0x393b40,.77,.24),black=finish(0x101115,.24,.28);
  const glass=finish(0x07080a,.36,.19), polymer=finish(0x212226,.13,.43);
  const boxSide=finish(0x16171a,.08,.37),paper=finish(0xbfc1c3,.14,.40);
  const remoteAl=finish(0xb6b8bb,.77,.34);
  function shape(group,name,w,h,d,r,b,mat,x=0,y=0,z=0) {
    const mesh=new T.Mesh(bevel(w,h,d,r,b),mat);
    mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=d>0;mesh.receiveShadow=d>0;group.add(mesh);return mesh;
  }
  function joint(parent,name,x=0,y=0,z=0) {
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  }
  function group(name,x,z,yaw,pitch=0,roll=0) {
    const g=new T.Group();g.name=name;scene.add(g);g.position.set(x,0,z);
    g.rotation.order='YXZ';g.rotation.set(radians(pitch),radians(yaw),radians(roll),'YXZ');
    return g;
  }
  function ground(g) {
    g.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(g,true);
    g.position.y-=bounds.min.y;g.updateMatrixWorld(true);
    return new T.Box3().setFromObject(g,true);
  }
  function display(g,w,h,d,r,sw,sh,sr,metal,tex,cy=0) {
    shape(g,'case',w,h,d,r,Math.min(d*.21,.02),metal,0,cy);
    shape(g,'polished chamfer',w-.012,h-.012,.014,r-.006,.005,rim,0,cy,d/2-.002);
    shape(g,'glass border',w-.026,h-.026,.019,r-.012,.007,glass,0,cy,d/2+.006);
    const displayMat=new T.MeshBasicMaterial({map:tex,toneMapped:false});
    shape(g,'display',sw,sh,0,sr,0,displayMat,0,cy,d/2+.018);
  }
  const tvBase=group('TV stand',-.22,-.21,-1);
  const tvFoot=shape(tvBase,'plinth',1.47,.72,.045,.080,.012,graphite,0,.0225,.08);
  tvFoot.rotation.x=-Math.PI/2;
  shape(tvBase,'column',.21,.77,.14,.037,.014,graphite,0,.42);
  const tv=joint(tvBase,'TV swivel',0,.76,0);
  display(tv,7.14,4.057,.115,.049,7.05,3.967,.025,graphite,textures[0],1.53);
  tv.position.z=.09;

  const pad=group('iPad',2.90,1.39,-26,-12,9);
  pad.position.y=1.88;
  display(pad,2.155,2.816,.066,.136,1.987,2.650,.083,silver,textures[1]);
  shape(pad,'top button',.143,.023,.04,.011,.003,silver,-.78,1.414);
  const phone=group('iPhone',-3.42,1.73,24,-7,-9);
  phone.position.y=1.50;
  display(phone,.721,1.506,.081,.132,.668,1.451,.111,graphite,textures[2]);
  for(const [y,l] of [[.25,.117],[.089,.117]])shape(phone,'volume',.012,l,.037,.005,.002,graphite,-.363,y);
  shape(phone,'side button',.012,.147,.036,.005,.002,graphite,.363,.18);
  const player=group('Apple TV',-1.10,1.39,-14,-90);
  shape(player,'underside',.865,.865,.068,.14,.021,black,0,0,-.139);
  shape(player,'enclosure',.936,.936,.285,.157,.044,boxSide);
  const ledMat=paper.clone();ledMat.emissive.setHex(0xdbdcdf);
  const led=shape(player,'status light',.025,.014,.007,.005,.002,ledMat,.30,-.468,-.025);
  led.rotation.x=Math.PI/2;
  const boxBounds=ground(player);
  const remote=group('Remote',.40,1.87,-53,-90);
  shape(remote,'aluminum shell',.352,1.365,.106,.064,.03,remoteAl);
  function button(name,x,y,w,h,mat=black,z=.057,d=.019) {
    return shape(remote,name,w,h,d,Math.min(w,h)*.489,.005,mat,x,y,z);
  }
  button('power',.099,.554,.044,.044);
  const ringMat=graphite.clone(),capMat=polymer.clone();
  button('clickpad',0,.30,.306,.306,ringMat);
  button('center',0,.30,.207,.207,capMat,.067,.009);
  for(const [name,x,y,w,h] of [['back',-.073,.066,.104,.104],['TV',.073,.066,.104,.104],['play',-.073,-.073,.104,.104],
    ['mute',-.073,-.208,.104,.104],['volume',.073,-.138,.102,.244]])button(name,x,y,w,h);
  function mark(x,y,w,h,angle=0) {
    const m=shape(remote,'legend',w,h,.002,.001,.0004,paper,x,y,.068);m.rotation.z=radians(angle);
  }
  mark(-.075,.072,.020,.005,42);mark(-.075,.060,.020,.005,-42);
  for(const spec of [[.073,.078,.038,.004],[.073,.054,.038,.004],[.055,.066,.004,.025],[.091,.066,.004,.025],
    [.073,-.077,.034,.005],[.073,-.077,.005,.034],[.073,-.199,.034,.005],[-.078,-.073,.005,.023],[-.066,-.073,.005,.023]]) mark(...spec);
  const remoteBounds=ground(remote);
  if(remoteBounds.min.x-boxBounds.max.x < .06)throw Error('Insufficient clearance between box and remote');

  // Lift only the rim in two shallow swells; the surrounding spill stays on the floor.
  const lightVertex=`uniform float swellPhase;varying vec2 uv0,ellipse;varying vec4 clipPos;
    void main(){
      uv0=uv;
      float x=(position.x+.09)/4.23;
      // Open the oval front to back without moving its left and right tips.
      float openArc=1.-smoothstep(.42,.95,abs(x));
      ellipse=vec2(x,(-position.y-.48+.105*position.x)/mix(1.72,1.94,openArc));
      float r=length(ellipse),offset=(r-1.)/.32;
      vec2 n=ellipse/max(r,.001);
      float wave=dot(vec2(n.x*n.x-n.y*n.y,2.*n.x*n.y),vec2(cos(swellPhase),sin(swellPhase)));
      float rise=openArc*exp(-offset*offset)*(.090+.078*wave)*(1.-.65*smoothstep(.55,.95,n.y));
      clipPos=projectionMatrix*modelViewMatrix*vec4(position.xy,position.z+rise,1.);
      // Draw the near arc into the space below the remote, keeping its projected width.
      float foreground=clamp(ellipse.y,0.,1.2)*smoothstep(0.,.35,ellipse.y);
      clipPos.y-=.144*foreground*clipPos.w;
      gl_Position=clipPos;
    }`;
  const softFrame=`float frameFade(){vec2 v=clipPos.xy/clipPos.w;
    float sides=1.-smoothstep(.72,.976,abs(v.x)),top=1.-smoothstep(.74,.976,v.y);
    float front=1.-smoothstep(.88,.975,-v.y);
    return sides*top*front*(1.-smoothstep(.97,1.28,length(v*vec2(.88,.81))));}`;
  const illumination=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{spectrum:{value:spectrum},response:{value:new T.Vector2()},tide:{value:new T.Vector2()},swellPhase:{value:0}},
    vertexShader:lightVertex,
    fragmentShader:`uniform sampler2D spectrum;uniform vec2 response,tide;varying vec2 uv0,ellipse;varying vec4 clipPos;
      ${softFrame}
      void main(){
        vec2 p=vec2((uv0.x-.5)*10.8,(.5-uv0.y)*8.);
        float u=clamp(.465+p.x/9.6+.105*tide.x,0.,1.);
        vec3 hue=texture2D(spectrum,vec2(u,.5)).rgb;
        vec2 e=ellipse;
        float r=length(e), theta=atan(e.y,e.x);
        float d=r-1.+.037*sin(2.*theta+.38)+dot(tide*vec2(.031,.039),e);
        float wingL=exp(-dot((e-vec2(-.81,.38))*vec2(1.7,1.06),(e-vec2(-.81,.38))*vec2(1.7,1.06)));
        float wingR=exp(-dot((e-vec2(.86,.12))*vec2(1.9,1.05),(e-vec2(.86,.12))*vec2(1.9,1.05)));
        float glint=pow(max(0.,dot(e/max(r,.001),tide)),6.);
        float lift=.91+.25*(wingL-wingR)*tide.y+1.12*glint+.42*(wingL*response.x+wingR*response.y);
        float side=.28+.72*max(wingL,wingR);
        float gap=(e.x-.03)/.49;
        side*=1.-.22*smoothstep(.42,.93,e.y)*exp(-gap*gap);
        float band=exp(-abs(d)*14.)*.22;
        float caustic=exp(-abs(d)*mix(38.,80.,wingL))*.29;
        float spill=exp(-d*d*13.)*.14;
        float inner=exp(-dot(e*vec2(.85,1.02),e*vec2(.85,1.02))*1.6)*.056;
        float edge=(1.-smoothstep(.85,1.,abs(2.*uv0.x-1.)))*(1.-smoothstep(.84,1.,abs(2.*uv0.y-1.)))*frameFade();
        float a=(side*(band+caustic+spill)*lift+inner)*edge;
        if(a<.003)discard;
        vec3 lit=mix(vec3(dot(hue,vec3(.2126,.7152,.0722))),hue,1.32);
        gl_FragColor=vec4(clamp(lit,0.,1.),min(a,.83));
        #include <colorspace_fragment>
      }`
  });
  const sweep=new T.Mesh(new T.PlaneGeometry(10.8,8,64,40),illumination);
  sweep.rotation.x=-Math.PI/2;sweep.position.set(0,-.013,.44);sweep.renderOrder=-2;scene.add(sweep);
  const sc=document.createElement('canvas');sc.width=sc.height=128;
  const ctx=sc.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,63);
  for(const [offset,alpha] of [[0,.76],[.33,.53],[.68,.17],[1,0]])gradient.addColorStop(offset,`rgba(0,0,0,${alpha})`);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shadowTexture=new T.CanvasTexture(sc);
  function contact(x,z,w,h,yaw,opacity) {
    const mat=new T.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity,depthWrite:false,toneMapped:false});
    const sh=new T.Mesh(new T.PlaneGeometry(w,h),mat);sh.position.set(x,-.004,z);
    sh.rotation.set(-Math.PI/2,radians(yaw),0,'YXZ');sh.renderOrder=-1;scene.add(sh);return sh;
  }
  contact(-.22,-.13,8,2.3,-1,.74);
  for(const [x,z,w,h,a] of [[-.22,-.1,2.55,1.42,-1],[-1.10,1.39,1.57,1.48,-14],[.40,1.87,.79,1.91,-53]])contact(x,z,w,h,a,1);
  const padShadow=contact(pad.position.x,pad.position.z,2.63,1.22,-26,.72);
  const phoneShadow=contact(phone.position.x,phone.position.z,1.25,.79,24,.56);

  const camera=new T.PerspectiveCamera(16.6, 1, .1, 60), focus=new T.Vector3(.025,1.93,.50);
  const neutralPitch=radians(11),neutralYaw=radians(1),distance=18.5;
  // Extend only the bottom of the original 1800 x 990 view for the floor glow.
  const renderWidth=1800,renderHeight=1125;
  camera.setViewOffset(renderWidth,990,0,0,renderWidth,renderHeight);
  camera.position.set(focus.x+distance*Math.cos(neutralPitch)*Math.sin(neutralYaw),
    focus.y+distance*Math.sin(neutralPitch),focus.z+distance*Math.cos(neutralPitch)*Math.cos(neutralYaw));
  camera.lookAt(focus);camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  const actors=[];
  function actor(g,speed,apply) {
    const bounds=new T.Box2(),v=new T.Vector3();
    g.traverse(o=>{
      if(!o.isMesh)return;
      const attr=o.geometry.getAttribute('position');
      for(let i=0;i<attr.count;i++){
        v.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld).project(camera);
        bounds.expandByPoint(new T.Vector2(v.x*.5+.5,.5-v.y*.5));
      }
    });
    actors.push({bounds,speed,apply,value:[0,0,0],target:[0,0,0]});
  }
  let time=0;
  function floating(device,shadow,light,channel,{speed,turn,side,pitch,lift,period,phase}) {
    const home=device.position.clone(),angles=device.rotation.clone(),lamp=light.position.clone(),opacity=shadow.material.opacity;
    actor(device,speed,(weight,x,y)=>{
      const angle=time*(2*Math.PI/period)+phase;
      const wave=Math.sin(angle),drift=Math.cos(angle);
      const rise=lift*(weight+.73*wave);
      device.position.set(home.x+.065*x+.042*drift,home.y+rise-.045*y,home.z+.11*weight);
      device.rotation.set(angles.x+radians(2*weight+pitch*y+1.5*drift),angles.y+radians(turn*weight+side*x+2.7*drift),
        angles.z+radians(-2*x+2.3*wave),'YXZ');
      shadow.scale.setScalar(1+rise*.30);
      shadow.material.opacity=opacity*(1-rise*.65);
      light.position.set(lamp.x+.23*Math.sin(time*.35+phase),lamp.y+.13*Math.sin(time*.45+phase),lamp.z);
      light.intensity=1.70+.90*weight+.24*Math.sin(time*.43+phase);
      illumination.uniforms.response.value[channel]=weight;
    });
  }
  floating(phone,phoneShadow,phoneLight,'x',{speed:5.5,turn:-11,side:14,pitch:7,lift:.21,period:11,phase:.3});
  floating(pad,padShadow,padLight,'y',{speed:3.5,turn:9,side:12,pitch:5,lift:.16,period:14.4,phase:2.2});
  actor(remote,10,w=>{ringMat.color.setRGB(.043+w*.063,.046+w*.066,.050+w*.077);capMat.roughness=.43-w*.11;});
  actor(player,10,w=>{ledMat.emissiveIntensity=.20+w*1.1;});
  actor(tv,6,(w,x)=>{tv.rotation.y=radians(1*w+3.2*x);});
  let frame=0,previous=0,inView=false,paused=false,lost=false,settled=false;
  function running(){return inView && !document.hidden && motion.matches && !paused && !still && !lost;}
  function stop(){cancelAnimationFrame(frame);frame=previous=0;stage.classList.remove('animating');}
  function paint(){renderer.render(scene,camera);}
  function tick(now) {
    frame=0;if(!running())return;
    if(previous && settled && now-previous<40){frame=requestAnimationFrame(tick);return;}
    const dt=previous?Math.min(.12,(now-previous)/1000):1/60;previous=now;
    time+=dt;illumination.uniforms.tide.value.set(Math.sin(time*.78),Math.cos(time*.78));
    illumination.uniforms.swellPhase.value=time*.30;
    let moving=false;
    for(const a of actors) {
      const k=1-Math.exp(-dt*a.speed);
      for(let i=0;i<3;i++){
        const delta=a.target[i]-a.value[i];
        if(Math.abs(delta)<.0006)a.value[i]=a.target[i];
        else{a.value[i]+=delta*k;moving=true;}
      }
      a.apply(...a.value);
    }
    paint();settled=!moving;
    frame=requestAnimationFrame(tick);
  }
  function wake(){if(!frame&&running()){stage.classList.add('animating');frame=requestAnimationFrame(tick);}}
  function rest(){for(const a of actors)a.target.fill(0);wake();}
  function snapHome(){time=0;illumination.uniforms.tide.value.set(0,1);illumination.uniforms.swellPhase.value=0;for(const a of actors){a.target.fill(0);a.value.fill(0);a.apply(0,0,0);}previous=0;}
  function sync(){
    const live=motion.matches && !lost;
    stage.classList.toggle('live',live);
    control.hidden=!live || still;
    const label=paused?'Resume animation':'Pause animation';
    control.setAttribute('aria-label',label);
    control.dataset.paused=String(paused);
    if(running())wake();else stop();
    if(live&&!lost)paint();
  }
  control.addEventListener('click',()=>{paused=!paused;sync();});
  function resize() {
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    renderer.setSize(still?renderWidth:w,still?renderHeight:h,false);
    if(!lost)paint();wake();
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(inView)wake();else{stop();rest();}}).observe(stage);
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||!running())return;
    const r=stage.getBoundingClientRect();
    const px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
    let remaining=1;
    for(const a of actors) {
      const {min,max}=a.bounds,dx=Math.max(min.x-px,0,px-max.x),dy=Math.max(min.y-py,0,py-max.y);
      const edge=1-T.MathUtils.smoothstep(Math.hypot(dx,dy*r.height/r.width),0,.025);
      const weight=edge*remaining;remaining*=1-edge;
      a.target[0]=weight;
      a.target[1]=weight*T.MathUtils.clamp((2*px-min.x-max.x)/(max.x-min.x),-1,1);
      a.target[2]=weight*T.MathUtils.clamp((2*py-min.y-max.y)/(max.y-min.y),-1,1);
    }
    settled=false;wake();
  },{passive:true});
  stage.addEventListener('pointerleave',rest);
  window.addEventListener('blur',rest);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();rest();}else wake();});
  motion.addEventListener('change',()=>{if(!motion.matches)snapHome();sync();});
  canvas.addEventListener('webglcontextlost',()=>{lost=true;sync();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync();});
  snapHome();resize();stage.appendChild(canvas);sync();
}
