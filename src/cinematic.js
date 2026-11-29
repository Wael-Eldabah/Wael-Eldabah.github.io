import {mineralHighlights, lightSurface} from './scene.js';
import { bindRotation } from './rotation.js';
import { drawSignalGlobe } from './globe.js';
import { DEFAULT_MOTION_SPEED, RenderBudget } from './motion.js';
// V8: transparent cinematic video inside a shared layered scene. Detailed still
// artwork is retained while media loads and on browsers without video alpha.
// Surrounding fragments, particles and light remain independently interactive.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const asset = name => new URL(`../assets/${name}`,import.meta.url).href;
const art = {};
const glowTextures = new Map();
function glowTexture(color) {
  if (glowTextures.has(color)) return glowTextures.get(color);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgb(' + color + ')');
  gradient.addColorStop(.23, 'rgba(' + color + ',.32)');
  gradient.addColorStop(1, 'rgba(' + color + ',0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  glowTextures.set(color, tile);
  return tile;
}
const views = [];
// The four readings change the orbit plane, stone spacing and the direction of the key light.
const containmentPoses = [
  {turn:-.035, ring:-.15, spread:.02, lift:0, keyX:-.22},
  {turn:.055, ring:.15, spread:.035, lift:-.012, keyX:.19},
  {turn:-.015, ring:-.37, spread:-.04, lift:.014, keyX:.04},
  {turn:.025, ring:.025, spread:.01, lift:0, keyX:-.1}
];
let krakenStage = 0;
let signalStage = 0;
let playing = !reduced.matches, modalOpen = false, focusView;
const focus = {zoom:1,open:false,playing:!reduced.matches,speed:DEFAULT_MOTION_SPEED,rotationX:0,rotationY:0,pulse:0};
const media = {};
for(const [type,name] of [['hero','obsidian'],['orb','prism']]){
  const video=document.createElement('video');
  video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='none';
  video.setAttribute('playsinline','');video.setAttribute('muted','');
  const entry=media[type]={video,name,requested:false,ready:false,failed:false};
  video.addEventListener('loadeddata',()=>{
    // Some browsers decode VP9 but discard its alpha. Never paint a black box.
    const probe=document.createElement('canvas');probe.width=probe.height=2;
    const pc=probe.getContext('2d',{willReadFrequently:true});
    try{pc.drawImage(video,0,0,2,2,0,0,2,2);entry.ready=pc.getImageData(0,0,1,1).data[3]<16;}
    catch{entry.ready=false;}
    if(!entry.ready){entry.failed=true;video.pause();}
    for(const view of views)if(view.type===type)view.request();focusView?.request();syncMedia();
  });
  video.addEventListener('error',()=>{entry.failed=true;entry.ready=false;video.pause();for(const view of views)if(view.type===type)view.request();});
}
function syncMedia(){
  for(const [type,entry]of Object.entries(media)){
    const active=!document.hidden && !focus.open && !modalOpen && playing && views.some(v=>v.type===type&&v.visible);
    const connection = navigator.connection;
    const conserveData = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
    if (active && !entry.requested && !entry.failed && !conserveData && entry.video.canPlayType('video/webm; codecs="vp9"')) {
      const variant = matchMedia('(max-width: 800px)').matches ? 'mobile' : 'desktop';
      entry.requested = true;
      entry.video.src = asset(`motion/${entry.name}-${variant}.webm`);
    }
    entry.video.playbackRate=focus.open?focus.speed:DEFAULT_MOTION_SPEED;
    if(active&&entry.requested&&!entry.failed){if(entry.video.paused)entry.video.play().catch(()=>{});}
    else entry.video.pause();
  }
}
const artworkFiles={kraken:'kraken-containment.webp?v=11.1',hero:'obsidian-v8.webp',orb:'prism-v8.webp',globe:'eyeguard-crystal.webp',portal:'rift-v8.webp',spire:'spire-v8.webp',rock:'obsidian-shard-288.webp'};
function loadArtwork(key){if(!art[key].src)art[key].src=asset(artworkFiles[key]);}
for (const key of Object.keys(artworkFiles)) {
  const img=new Image(); img.decoding='async'; art[key]=img;
  img.onload=()=>{for(const view of views)view.request();focusView?.request();};
}
const config={kraken:{scale:.92,fragments:5},hero:{scale:.94,fragments:6},orb:{scale:.86,fragments:3},portal:{scale:.88,fragments:4},spire:{scale:.96,fragments:3}};
class CinematicScene {
  constructor(canvas,type,isFocus=false){
    this.canvas=canvas;this.type=type;this.isFocus=isFocus;this.ctx=canvas.getContext('2d',{alpha:true});
    this.frame=0;this.time=0;this.last=0;this.visible=false;this.mx=0;this.my=0;this.px=0;this.py=0;this.energy=0;
    this.containmentPose=type==='kraken' ? {...containmentPoses[krakenStage]} : null;
    this.videoBlend=0; this.budget=new RenderBudget();
    this.fallback=canvas.parentElement.querySelector('.scene-fallback');
    canvas.dataset.state='cinematic-layers';
    canvas.setAttribute('aria-label',`Animated ${({kraken:'fractured obsidian containment lattice',hero:'obsidian sculpture',globe:'geographic signal globe',orb:'angular crystal core',portal:'basalt rift',spire:'layered spire'})[type]} with textured layers, depth, fragments and light`);
    this.resizeObserver=new ResizeObserver(()=>{this.resize();this.request();});this.resizeObserver.observe(canvas);
    const headerHeight=isFocus ? 0 : document.querySelector('.site-header')?.offsetHeight || 0;
    this.observer=new IntersectionObserver(([e])=>{this.visible=e.isIntersecting;if(this.visible){loadArtwork(this.type);loadArtwork('rock');this.request();}else this.stop();syncMedia();},{rootMargin:`-${headerHeight}px 0px 0px`});this.observer.observe(canvas);
    this.longitude=0; this.latitude=0;
    if (type==='globe') {
      this.drift=1; this.targetDrift=1; this.orbitAngle=0;
      this.orbitInput=bindRotation(canvas,{
        onDrag:active=>{ this.targetDrift=active ? 0 : 1; },
        allowCoast:()=>playing && !reduced.matches && this.visible && !modalOpen,
        rotate:(dx,dy)=>{
          this.longitude+=dx;
          this.latitude=clamp(this.latitude+dy,-1.3,1.3);
          this.request();
        }
      });
    }
    const parent=canvas.parentElement;
    parent.addEventListener('pointermove',e=>{if(!playing||reduced.matches||!finePointer.matches||e.pointerType!=='mouse'||this.isFocus)return;const r=parent.getBoundingClientRect();this.mx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);this.my=clamp((e.clientY-r.top)/r.height*2-1,-1,1);this.request();},{passive:true});
    parent.addEventListener('pointerleave',()=>{this.mx=0;this.my=0;if(playing)this.request();});
    this.resize();if(!isFocus)views.push(this);
  }
  resize() {
    const {width, height} = this.canvas.getBoundingClientRect();
    this.w = width;
    this.h = height;
    this.dpr = Math.min(devicePixelRatio || 1, innerWidth <= 800 ? 1.5 : 2, 2300 / Math.max(1, width, height)) * Math.max(this.type==='globe' ? .8 : .64, this.budget.scale);
    const pixelWidth = Math.round(width * this.dpr);
    const pixelHeight = Math.round(height * this.dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    this.canvas.dataset.ratio = this.dpr.toFixed(2);
  }
  stop(){cancelAnimationFrame(this.frame);this.frame=0;this.last=0;}
  request(){if(this.visible&&!this.frame&&!document.hidden&&(this.isFocus?focus.open:!modalOpen))this.frame=requestAnimationFrame(t=>this.draw(t));}
  artworkPlate(image, width, height) {
    const w = Math.min(image.naturalWidth, Math.max(1, Math.round(width * this.dpr)));
    const h = Math.min(image.naturalHeight, Math.max(1, Math.round(height * this.dpr)));
    if (this.plate?.width === w && this.plate.height === h) return this.plate;
    const plate = this.plate ||= document.createElement('canvas');
    plate.width=w; plate.height=h;
    const ctx=plate.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,w,h);
    return plate;
  }
  sprite(c,img,x,y,w,h,angle=0,alpha=1){c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=alpha;c.drawImage(img,-w/2,-h/2,w,h);c.restore();}
  light(ctx, x, y, radius, color, strength) {
    ctx.save();
    ctx.globalAlpha *= strength;
    ctx.drawImage(glowTexture(color), x-radius, y-radius, radius*2, radius*2);
    ctx.restore();
  }
  draw(ms){
    this.frame=0;if(document.hidden||!this.visible||!this.w||!this.h)return;
    const move=this.isFocus?focus.playing:playing;
    if (move && this.last && this.budget.sample(ms-this.last)) this.resize();
    const elapsed = this.last ? Math.min((ms-this.last)/1000, .05) : 0;
    const dt = elapsed * (this.isFocus ? focus.speed : DEFAULT_MOTION_SPEED);
    this.last = ms;
    if (move) this.time += dt;
    const follow = move ? 1 - Math.exp(-5 * elapsed) : 1;
    this.px += (this.mx - this.px) * follow;
    this.py += (this.my - this.py) * follow;
    const pose = this.containmentPose;
    if (pose) {
      const destination = containmentPoses[krakenStage];
      for (const key in destination) pose[key] += (destination[key] - pose[key]) * follow;
    }
    const t=this.time,c=this.ctx,w=this.w,h=this.h,cfg=config[this.type],img=art[this.type];
    if(!c)return;
    if(this.type==='globe'){
      c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,w,h);
      if (move) {
        this.drift+=(this.targetDrift-this.drift)*(1-Math.exp(-6*elapsed));
        this.orbitAngle+=dt*.065*this.drift;
      }
      drawSignalGlobe(c,w,h,t,signalStage,this.px,this.py,false,this.dpr,this.longitude+this.orbitAngle,this.latitude);
      if(this.fallback)this.fallback.style.visibility='hidden';
      this.canvas.dataset.media='geographic-globe';this.canvas.dataset.frame=String(Math.round(t*30));
      if(move)this.request();return;
    }
    if(!img.complete||!img.naturalWidth)return;
    // On a slow compositor, present alpha video directly. Sampling its full
    // decoded frame into Canvas on every display refresh wastes the frame budget.
    if (this.type==='hero' && !this.isFocus && this.budget.scale<1) {
      const entry=media.hero;
      if (entry.ready && !reduced.matches) {
        if (!this.nativeHero) {
          const parent=this.canvas.parentElement;
          entry.video.className='hero-native-media';
          entry.video.setAttribute('aria-hidden','true');
          parent.insertBefore(entry.video,this.canvas);
          parent.classList.add('native-presentation');
          this.nativeHero=true;
        }
        this.canvas.dataset.media='native-video';
        return;
      }
      if (this.nativeHero) {
        entry.video.remove();
        this.canvas.parentElement.classList.remove('native-presentation');
        this.nativeHero=false;
      }
    }
    const clip=this.isFocus ? null : media[this.type];
    this.canvas.dataset.media=clip?.ready?'video':'artwork';
    if(clip?.ready)this.canvas.dataset.videoTime=clip.video.currentTime.toFixed(2);
    if(this.fallback)this.fallback.style.visibility='hidden';
    this.canvas.parentElement.classList.add('cinematic-ready');
    const px=this.isFocus?focus.rotationY:this.px,py=this.isFocus?focus.rotationX:this.py;
    const side=Math.min(w,h),scale=Math.min(w/img.naturalWidth,h/img.naturalHeight)*cfg.scale*(this.isFocus ? focus.zoom : 1);
    const aw=img.naturalWidth*scale,ah=img.naturalHeight*scale;
    const cx=w*.5+Math.sin(t*.17)*side*.011+px*side*(this.isFocus ? .071 : .022),cy=h*.49+Math.sin(t*.44)*side*.012+py*side*(this.isFocus ? .045 : .013)+(pose?.lift ?? 0)*side;
    c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,w,h);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
    const target = this.isFocus ? focus.pulse : 0;
    this.energy += (target - this.energy) * (move && !reduced.matches ? 1 - Math.exp(-6 * elapsed) : 1);
    if (Math.abs(this.energy - target) < .002) this.energy = target;
    const breath=.08+.045*(Math.sin(t*1.35)+1)+this.energy*.14;
    c.globalCompositeOperation='screen';this.light(c,cx,cy,side*.42,'108,50,231',.12);this.light(c,cx+side*.21,cy-side*.13,side*.26,'72,240,209',.06);c.globalCompositeOperation='source-over';
    // Depth-sorted rocks live on their own paths, never baked into the main art.
    const rocks=[];
    for(let i=0;i<cfg.fragments;i++){
      const a=i*2.39996+.2,z=Math.sin(a+t*.1),radius=side*(.37+this.energy*.055+(pose?.spread ?? 0)),p=3.4/(3.4-z*.42);
      rocks.push({x:cx+Math.cos(a)*radius*p+Math.sin(t*.31+i)*side*.018,y:cy+Math.sin(a)*radius*.84+Math.cos(t*.39+i)*side*.018,z,s:side*(.08+(i%3)*.022)*p,a:i*1.91+Math.sin(t*.17+i)*.2});
    }
    const drawRock=r=>{if(art.rock.complete&&art.rock.naturalWidth)this.sprite(c,art.rock,r.x+px*r.z*side*.085,r.y+py*r.z*side*.055,r.s,r.s,r.a,r.z<0?.66:1);};
    rocks.sort((a,b)=>a.z-b.z);
    for (const rock of rocks) if (rock.z < 0) drawRock(rock);
    // Orbital paths project through depth; their rear halves sit behind the art.
    const rings=this.type==='hero' || pose ? 2 : 1;
    const drawRings=front=>{
      for(let k=0;k<rings;k++){
        const tilt=(k ? .3 : -.29)+Math.sin(t*.11+k)*.025+(pose ? pose.ring+px*.07 : 0),rx=side*(this.type==='orb'?.47:.49),ry=rx*(k?.25:.22),a0=front?Math.PI:0;
        const point=a=>{const x=Math.cos(a)*rx,y=Math.sin(a)*ry;return[cx+x*Math.cos(tilt)-y*Math.sin(tilt),cy+x*Math.sin(tilt)+y*Math.cos(tilt)];};
        c.beginPath();c.ellipse(cx,cy,rx,ry,tilt,a0,a0+Math.PI);
        c.strokeStyle=k?'rgba(151,255,227,.43)':'rgba(185,137,255,.5)';c.lineWidth=.85;c.stroke();
        const a=(t*(k?.22:.18)+k*2.4)%(Math.PI*2);if((a>=Math.PI)===front){const p=point(a);this.light(c,p[0],p[1],10,k?'151,255,227':'185,137,255',.7);}
      }
    };
    drawRings(false);
    c.save();c.translate(cx,cy);c.transform(1-Math.abs(px)*.015,py*.018,px*.045,1-Math.abs(py)*.025,0,0);
    const angle=this.type==='orb'?Math.sin(t*.12)*.07:this.type==='portal'?Math.sin(t*.15)*.06:Math.sin(t*.14)*.016;
    c.rotate(angle+(pose?.turn ?? 0));
    if (pose) {
      this.light(c,side*pose.keyX,-side*.15,side*.38,'99,255,223',.16);
      this.light(c,-side*pose.keyX,side*.16,side*.32,'154,109,255',.2);
    }
    if (this.isFocus) {
      this.light(c,-side*.15,side*.09,side*.35,'99,255,223',.09+this.energy*.18);
      this.light(c,side*.08,side*.07,side*.4,'154,109,255',.12+this.energy*.48);
    }
    if (clip?.ready && this.videoBlend < 1 && move && !reduced.matches) {
      this.videoBlend = Math.min(1, this.videoBlend + elapsed / .24);
      if (this.videoBlend < 1) {
        c.save();
        c.globalAlpha = 1 - this.videoBlend;
        c.drawImage(img,-aw/2,-ah/2,aw,ah);
        c.restore();
      }
      c.globalAlpha = this.videoBlend;
    } else if (clip?.ready) {
      this.videoBlend = 1;
    }
    // Sample the full-resolution stone once at the current backing-store size.
    const material=clip?.ready ? clip.video : this.isFocus ? img : this.artworkPlate(img,aw,ah);
    c.drawImage(material,-aw/2,-ah/2,aw,ah);
    if (this.isFocus) {
      this.highlightPlate ||= mineralHighlights(img);
      lightSurface(c,this.highlightPlate,aw,ah,t,px,this.energy);
    }
    c.restore();
    drawRings(true);
    for (const rock of rocks) if (rock.z >= 0) drawRock(rock);
    c.globalCompositeOperation='screen';this.light(c,cx,cy,side*.17,'152,70,255',breath*.38);
    for(let i=0;i<38;i++){const a=i*2.39996+t*.019;const x=cx+Math.cos(a)*side*(.34+(i%5)*.025),y=cy+Math.sin(a)*side*.44;const alpha=.15+(Math.sin(t*.9+i)+1)*.16;c.fillStyle=`rgba(${i%3?'183,255,235':'198,161,255'},${alpha})`;c.fillRect(x,y,i%7?1:2,i%7?1:2);}
    c.globalCompositeOperation='source-over';
    this.canvas.dataset.frame=String(Math.round(t*30));
    if(this.isFocus&&move)focus.pulse*=Math.exp(-dt*1.8);
    if(move)this.request();
  }
}
export function setKrakenStage(index) {
  if (!containmentPoses[index] || index === krakenStage) return;
  krakenStage=index;
  for (const view of views) if (view.type === 'kraken') view.request();
}
export function setMotion(value){playing=value;for(const view of views){view.stop();if(!value){view.orbitInput?.stop();view.mx=view.my=view.px=view.py=0;}view.request();}syncMedia();}
export function openSculpture(canvas){focus.open=true;focus.playing=!reduced.matches;if(!focusView)focusView=new CinematicScene(canvas,'hero',true);focusView.resize();focusView.visible=true;loadArtwork('hero');loadArtwork('rock');focusView.request();syncMedia();return{renderer:'cinematic-layers',playing:focus.playing};}
export function closeSculpture(){focus.open=false;focusView?.stop();syncMedia();}
export function controlSculpture(values){Object.assign(focus,values);if(values.playing===false)focusView?.stop();focusView?.request();syncMedia();}
export function resetSculpture(){Object.assign(focus,{zoom:1,rotationX:0,rotationY:0,speed:DEFAULT_MOTION_SPEED,pulse:0});focusView?.request();syncMedia();}
export function initScenes(){
  document.addEventListener('portfolio:stage',e=>{signalStage=e.detail.index;for(const view of views)if(view.type==='globe')view.request();});
  for(const [id,type]of [['heroCanvas','hero'],['orbCanvas','globe'],['krakenCanvas','kraken'],['aboutCanvas','portal'],['researchCanvas','orb'],['experienceCanvas','spire']]){const canvas=document.getElementById(id);if(canvas)new CinematicScene(canvas,type);}
  document.addEventListener('portfolio:modal',e=>{modalOpen=e.detail.open;for(const view of views){view.stop();if(!modalOpen)view.request();}syncMedia();});
  document.addEventListener('visibilitychange',()=>{for(const view of views){view.stop();if(!document.hidden)view.request();}focusView?.stop();if(!document.hidden)focusView?.request();syncMedia();});
  reduced.addEventListener('change',()=>{setMotion(!reduced.matches);controlSculpture({playing:!reduced.matches});});
}
