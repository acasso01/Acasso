'use strict';

const HERO_QUERY = new URLSearchParams(location.search);
const PROJECT_HREFS = [
  'homelab.html#casso-data-center',
  'ai-lab.html#casso-ai',
  'ant-streams.html',
  'iron-training.html',
  'dzo-woodworks.html',
  'casso-noc.html',
  'jarvis.html'
];

function webglInfo(){
  try{
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if(!gl) return {ok:false};
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
    const weak = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(renderer) || maxTex < 4096;
    return {ok:true, weak, renderer, maxTex};
  }catch(e){
    return {ok:false};
  }
}

function prefersLiteHero(){
  if(HERO_QUERY.get('hero') === 'fallback') return true;
  if(HERO_QUERY.get('hero') === '3d') return !webglInfo().ok;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  const mem = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if((mem && mem <= 2) || (cores && cores <= 2) || (mem && mem <= 4 && cores && cores <= 4)) return true;
  if(navigator.connection && navigator.connection.saveData) return true;
  const info = webglInfo();
  return !info.ok || info.weak;
}

function enableLiteHero(){
  document.documentElement.classList.add('hero-lite');
  const canvas = document.getElementById('gl');
  if(canvas) canvas.style.display = 'none';
}

function loadScript(src){
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="'+src+'"]');
    if(existing){
      if(existing.dataset.loaded === '1') return resolve();
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', reject);
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function bindNav(){
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, {passive:true});
  onScroll();
  const btn = nav.querySelector('.menu-btn');
  const links = nav.querySelector('.links');
  if(!btn || !links) return;
  const setNavHeight = () => nav.style.setProperty('--nav-h', nav.offsetHeight + 'px');
  setNavHeight();
  addEventListener('resize', setNavHeight);
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    setNavHeight();
    btn.setAttribute('aria-expanded', String(open));
    links.classList.toggle('open', open);
    nav.classList.toggle('menu-open', open);
    document.body.classList.toggle('menu-lock', open);
  });
  const closeMenu = () => {
    btn.setAttribute('aria-expanded', 'false');
    links.classList.remove('open');
    nav.classList.remove('menu-open');
    document.body.classList.remove('menu-lock');
  };
  links.addEventListener('click', (e) => {
    if(e.target.closest('a')) closeMenu();
  });
  addEventListener('scroll', () => {
    if(links.classList.contains('open')) closeMenu();
  }, {passive:true});
}

function revealWithoutGsap(){
  document.querySelectorAll('.rv, .h-in').forEach(el => {
    el.style.opacity = '1';
    el.style.transform = 'none';
  });
}

async function setupMotion(lite){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce){
    revealWithoutGsap();
    return null;
  }
  try{
    await loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js');
    await loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js');
  }catch(e){
    revealWithoutGsap();
    return null;
  }
  gsap.registerPlugin(ScrollTrigger);
  gsap.from('.h-in', {y:24, duration:1.1, ease:'expo.out', stagger:0.08, delay:0.1});
  gsap.utils.toArray('section.s').forEach(sec => {
    const items = sec.querySelectorAll('.rv');
    gsap.from(items, {y:22, duration:0.9, ease:'expo.out', stagger:0.06,
      scrollTrigger:{trigger:sec, start:'top 82%'}});
  });
  if(!lite){
    ScrollTrigger.create({
      trigger:'#heroWrap', start:'top top', end:'bottom bottom', pin:'#hero', pinSpacing:false,
      scrub:true,
      onUpdate:self => {
        window.__heroProgress = self.progress;
        const f = Math.min(1, Math.max(0, (self.progress - 0.04) / 0.30));
        const e = f < 0.5 ? 4*f*f*f : 1 - Math.pow(-2*f+2, 3)/2;
        gsap.set('#heroCopy', {opacity: 1-e, y: -50*e});
        gsap.set('#heroMeta', {opacity: 1-e, y: -24*e});
      }
    });
  }
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return true;
}

async function startHero3D(){
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const BG = new THREE.Color('#f3f2ee');
  scene.fog = new THREE.Fog(BG, 14, 34);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);

  const INK = new THREE.Color('#111111');
  const mats = {
    main: new THREE.LineBasicMaterial({color: INK, transparent:true, opacity:.92}),
    mid:  new THREE.LineBasicMaterial({color: INK, transparent:true, opacity:.5}),
    soft: new THREE.LineBasicMaterial({color: INK, transparent:true, opacity:.22}),
    accent: new THREE.LineBasicMaterial({color: '#2f5bff', transparent:true, opacity:.95}),
  };
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  scene.add(root);

  function edges(geo, mat, pos=[0,0,0], rot=[0,0,0]){
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), mat);
    l.position.set(...pos); l.rotation.set(...rot); model.add(l); return l;
  }
  function lines(pts, mat){
    const g = new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p)));
    const l = new THREE.LineSegments(g, mat); model.add(l); return l;
  }
  function box(w,h,d,x,y,z,mat){ return edges(new THREE.BoxGeometry(w,h,d), mat, [x,y,z]); }

  {
    const pts=[]; const S=9, N=18, step=S/N;
    for(let i=0;i<=N;i++){ const t=-S/2+i*step; pts.push([-S/2,0,t],[S/2,0,t],[t,0,-S/2],[t,0,S/2]); }
    lines(pts, mats.soft);
    box(S,0.001,S,0,0,0,mats.mid);
  }

  function rack(x, z, opts={}){
    const W=1.0, H=3.6, D=1.3, U=18;
    const g = new THREE.Group();
    const add=(o)=>g.add(o);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W,H,D)), mats.main);
    frame.position.y=H/2; add(frame);
    const pts=[];
    for (const sx of [-1,1]) for (const sz of [-1,1]) { const ix=sx*(W/2-0.08), iz=sz*(D/2-0.06); pts.push([ix,0.08,iz],[ix,H-0.08,iz]); }
    const uh=(H-0.24)/U;
    for(let i=0;i<=U;i++){ const y=0.12+i*uh; pts.push([-W/2+0.05,y,D/2+0.002],[W/2-0.05,y,D/2+0.002]); }
    for(let i=1;i<4;i++){ const y=H*i/4; pts.push([-W/2,y,-D/2],[-W/2,y,D/2],[W/2,y,-D/2],[W/2,y,D/2]); }
    for(let i=0;i<U;i++){
      const y0=0.12+i*uh;
      if ((i+ (opts.seed||0))%3===0){
        for(let k=0;k<4;k++){ const yy=y0+uh*(0.3+k*0.13); pts.push([-W/2+0.2,yy,D/2+0.003],[W/2-0.28,yy,D/2+0.003]); }
      }
    }
    const seg = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p))), mats.mid);
    add(seg);
    for (const sx of [-1,1]) for (const sz of [-1,1]) {
      const f = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.08,0.08,0.08)), mats.mid);
      f.position.set(sx*(W/2-0.08),0.04,sz*(D/2-0.08)); add(f);
    }
    g.position.set(x,0,z);
    model.add(g);
    return g;
  }

  const row1 = [-2.3,-1.15,0,1.15,2.3];
  row1.forEach((x,i)=>rack(x,-1.1,{seed:i}));
  [-1.7,-0.55,0.6,1.75].forEach((x,i)=>{ const r=rack(x,1.5,{seed:i+1}); r.rotation.y=Math.PI; });

  {
    const pts=[];
    for (const z of [-1.1, 1.5]) {
      const y=4.25;
      pts.push([-3.3,y,z-0.25],[-3.3,y,z+0.25], [3.3,y,z-0.25],[3.3,y,z+0.25]);
      pts.push([-3.3,y,z-0.25],[3.3,y,z-0.25], [-3.3,y,z+0.25],[3.3,y,z+0.25]);
      for(let x=-3.2;x<=3.2;x+=0.3){ pts.push([x,y,z-0.25],[x,y,z+0.25]); }
      for(let x=-3;x<=3;x+=1.5){ pts.push([x,y,z-0.25],[x,5.0,z-0.25],[x,y,z+0.25],[x,5.0,z+0.25]); }
    }
    pts.push([3.3,4.25,-1.35],[3.3,4.25,1.75],[3.3,4.25,-0.85],[3.3,4.25,1.25]);
    lines(pts, mats.mid);
  }
  {
    const pts=[]; const y=5.0;
    for(let i=-4;i<=4;i++){ pts.push([-4.2,y,i*1.0],[4.2,y,i*1.0],[i*1.0,y,-4.2],[i*1.0,y,4.2]); }
    lines(pts, mats.soft);
  }
  {
    const pts=[];
    row1.forEach((x,i)=>{ for(let k=0;k<3;k++){ const y=3.25-k*0.2; const xx=x+0.36; const s=0.035; pts.push([xx-s,y-s,-1.1+0.652],[xx+s,y-s,-1.1+0.652],[xx+s,y-s,-1.1+0.652],[xx+s,y+s,-1.1+0.652],[xx+s,y+s,-1.1+0.652],[xx-s,y+s,-1.1+0.652],[xx-s,y+s,-1.1+0.652],[xx-s,y-s,-1.1+0.652]); }});
    lines(pts, mats.accent);
  }

  model.position.set(0,-2.1,-0.2);

  const PROJECTS = [
    {n:'01', name:'CASSO Data Center', lines:['CASSO','Data Center'], cat:'Infrastructure engineering', tag:'HP home server', tags:['Proxmox VE','CASSO-PVE01','Tailscale'], theme:'dark'},
    {n:'02', name:'CASSO AI', lines:['CASSO AI'], cat:'AI infrastructure & studies', tag:'Local inference', tags:['Ollama','Open WebUI','LLM inference'], theme:'light'},
    {n:'03', name:'Ant Streams', lines:['Ant','Streams'], cat:'Personal application project', tag:'Development build', tags:['SwiftUI','Supabase','Node.js'], theme:'blue'},
    {n:'04', name:'IRON Training', lines:['IRON','Training'], cat:'Personal application project', tag:'Live on the App Store', tags:['App Store','iPhone','iPad'], theme:'light'},
    {n:'05', name:'DZO Woodworks', lines:['DZO','Woodworks'], cat:'Client application project', tag:'Live on the App Store', tags:['iOS','Time tracking','Client project'], theme:'green'},
    {n:'06', name:'Casso NOC', lines:['Casso','NOC'], cat:'Network security', tag:'Home Assistant', tags:['Home Assistant','Python','Starlink'], theme:'dark'},
    {n:'07', name:'Jarvis voice assistant', lines:['Jarvis','voice','assistant'], cat:'Embedded systems & AI', tag:'Prototype in progress', tags:['ESP32-S3','Arduino / C++','I2S audio'], theme:'sand'},
  ];
  const THEMES = {
    dark:  {bg:'#111214', fg:'#f4f4f2', sub:'#9a9a96', line:'rgba(255,255,255,.16)', chip:'rgba(255,255,255,.08)'},
    light: {bg:'#ffffff', fg:'#0d0d0d', sub:'#6a6965', line:'rgba(0,0,0,.12)', chip:'rgba(0,0,0,.04)'},
    blue:  {bg:'#2f5bff', fg:'#ffffff', sub:'#d6deff', line:'rgba(255,255,255,.28)', chip:'rgba(255,255,255,.14)'},
    sand:  {bg:'#e6e1d6', fg:'#0d0d0d', sub:'#66635c', line:'rgba(0,0,0,.14)', chip:'rgba(0,0,0,.05)'},
    green: {bg:'#143d2c', fg:'#f4f4f2', sub:'#b7cfc3', line:'rgba(255,255,255,.18)', chip:'rgba(255,255,255,.08)'},
  };
  function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
  function art(ctx, p, t, W, H){
    ctx.save();
    ctx.strokeStyle = t.fg; ctx.lineWidth = 2.2; ctx.globalAlpha = .85;
    const cx = W/2, cy = 560;
    if (p.name==='CASSO Data Center'){
      for(let i=0;i<3;i++){
        const ox = cx-150+i*120, oy = cy+40 - i*10;
        ctx.strokeRect(ox, oy-150, 80, 210);
        for(let k=1;k<7;k++){ ctx.beginPath(); ctx.moveTo(ox, oy-150+k*30); ctx.lineTo(ox+80, oy-150+k*30); ctx.stroke(); }
      }
    } else if (p.name==='CASSO AI'){
      const layers=[[3],[4],[4],[2]]; let prev=null;
      layers.forEach((L,li)=>{ const n=L[0]; const xs=cx-210+li*140; const pts=[];
        for(let i=0;i<n;i++){ pts.push([xs, cy-120 + (i-(n-1)/2)*70]); }
        if(prev){ prev.forEach(a=>pts.forEach(b=>{ctx.globalAlpha=.35; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();})); }
        pts.forEach(q=>{ ctx.globalAlpha=1; ctx.beginPath(); ctx.arc(q[0],q[1],11,0,Math.PI*2); ctx.fillStyle=t.bg; ctx.fill(); ctx.stroke(); });
        prev=pts; });
    } else if (p.name==='Ant Streams'){
      ctx.strokeRect(cx-190, cy-130, 150, 260);
      rr(ctx, cx+10, cy-90, 190, 180, 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx-140, cy-40); ctx.lineTo(cx-140, cy+40); ctx.lineTo(cx-75, cy); ctx.closePath(); ctx.stroke();
    } else if (p.name==='IRON Training'){
      ctx.beginPath(); const pts=[[-240,0],[-140,0],[-100,-20],[-60,90],[-10,-120],[30,60],[70,0],[240,0]];
      pts.forEach((q,i)=>{ const x=cx+q[0], y=cy+q[1]; i?ctx.lineTo(x,y):ctx.moveTo(x,y); }); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 170, 0, Math.PI*2); ctx.globalAlpha=.25; ctx.stroke();
    } else if (p.name==='DZO Woodworks'){
      ctx.beginPath(); ctx.arc(cx, cy-10, 150, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy-10); ctx.lineTo(cx, cy-88); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy-10); ctx.lineTo(cx+78, cy+28); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy-10, 8, 0, Math.PI*2); ctx.fillStyle=t.fg; ctx.fill();
    } else if (p.name==='Casso NOC'){
      const nodes=[[0,0],[170,-90],[190,80],[-160,-100],[-190,70],[20,-170],[-30,170]];
      ctx.globalAlpha=.4;
      for(let i=1;i<nodes.length;i++){ ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+nodes[i][0], cy+nodes[i][1]); ctx.stroke(); }
      nodes.forEach((q,i)=>{ ctx.globalAlpha=1; ctx.beginPath(); ctx.arc(cx+q[0], cy+q[1], i?14:26, 0, Math.PI*2); ctx.fillStyle=t.bg; ctx.fill(); ctx.stroke(); });
    } else {
      for(let i=0;i<28;i++){ const x=cx-230+i*17; const h=20+Math.abs(Math.sin(i*0.7))*110*(0.5+0.5*Math.cos(i*0.23)); ctx.beginPath(); ctx.moveTo(x, cy-h/2); ctx.lineTo(x, cy+h/2); ctx.stroke(); }
    }
    ctx.restore();
  }
  function makeCard(p){
    const W=640, H=860, t=THEMES[p.theme];
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const ctx=c.getContext('2d');
    ctx.fillStyle=t.bg; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle=t.line; ctx.lineWidth=2; ctx.strokeRect(1,1,W-2,H-2);
    ctx.fillStyle=t.sub; ctx.font='500 24px Inter, sans-serif';
    ctx.fillText(p.n + ' / 07', 44, 70);
    ctx.textAlign='right'; ctx.fillText(p.cat.toUpperCase(), W-44, 70); ctx.textAlign='left';
    ctx.strokeStyle=t.line; ctx.beginPath(); ctx.moveTo(44,100); ctx.lineTo(W-44,100); ctx.stroke();
    ctx.fillStyle=t.fg; ctx.font='600 92px "Inter Tight", Inter, sans-serif';
    let y = 215;
    p.lines.forEach(l=>{ ctx.fillText(l, 42, y); y += 90; });
    art(ctx, p, t, W, H);
    ctx.font='500 24px Inter, sans-serif';
    const tw = ctx.measureText(p.tag).width;
    ctx.fillStyle=t.chip; rr(ctx, 44, H-150, tw+40, 48, 24); ctx.fill();
    ctx.strokeStyle=t.line; rr(ctx, 44, H-150, tw+40, 48, 24); ctx.stroke();
    ctx.fillStyle=t.fg; ctx.fillText(p.tag, 64, H-118);
    ctx.fillStyle=t.sub; ctx.font='400 22px Inter, sans-serif';
    ctx.fillText(p.tags.join('   ·   '), 44, H-52);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  function curvedPlane(w,h,radius){
    const g = new THREE.PlaneGeometry(w, h, 40, 1);
    const pos = g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x = pos.getX(i);
      const a = x / radius;
      pos.setX(i, Math.sin(a)*radius);
      pos.setZ(i, -(radius - Math.cos(a)*radius));
    }
    g.computeVertexNormals();
    return g;
  }

  const carousel = new THREE.Group();
  scene.add(carousel);
  const CN = 14;
  const CR = 5.2;
  const CW = 1.6, CH = CW * 860/640;
  const cards = [];
  await document.fonts.ready;
  const textures = PROJECTS.map(makeCard);
  for(let i=0;i<CN;i++){
    const geo = curvedPlane(CW, CH, CR);
    const mat = new THREE.MeshBasicMaterial({map: textures[i % PROJECTS.length], side: THREE.FrontSide, transparent:false, depthWrite:true, depthTest:true});
    mat.userData.uClip = {value: -CH};
    mat.onBeforeCompile = (sh)=>{
      sh.uniforms.uClip = mat.userData.uClip;
      sh.vertexShader = 'varying float vLocalY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLocalY = position.y;');
      sh.fragmentShader = 'uniform float uClip;\nvarying float vLocalY;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', 'if (vLocalY < uClip) discard;\n  #include <clipping_planes_fragment>');
    };
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 10;
    const a = (i / CN) * Math.PI * 2;
    m.position.set(Math.sin(a)*CR, 0, Math.cos(a)*CR);
    m.rotation.y = a;
    m.userData.a = a;
    m.userData.href = PROJECT_HREFS[i % PROJECT_HREFS.length];
    carousel.add(m);
    cards.push(m);
  }

  let mobile = innerWidth < 900;
  function resize(){
    mobile = innerWidth < 900;
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const S = { p: 0 };
  const mouse = {x:0,y:0,tx:0,ty:0};
  addEventListener('pointermove', e=>{ mouse.tx = (e.clientX/innerWidth-0.5); mouse.ty = (e.clientY/innerHeight-0.5); });

  const ease = t => t<0.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
  const lerp = (a,b,t)=>a+(b-a)*t;
  const clamp01 = t => Math.min(1, Math.max(0, t));
  const seg = (x,a,b)=>ease(clamp01((x-a)/(b-a)));
  const smooth = (a,b,x)=>{ const t=clamp01((x-a)/(b-a)); return t*t*(3-2*t); };

  const clock = new THREE.Clock();
  let spin = 0, vel = 0, lastP = 0;

  function cardAlpha(rel, mob){
    const L = mob ? -0.80 : -0.80, Lf = mob ? -0.58 : -0.50;
    const Rf = mob ? 1.05 : 1.25, Rr = mob ? 1.45 : 1.65;
    return smooth(L, Lf, rel) * (1 - smooth(Rf, Rr, rel));
  }

  let running = true;
  let raf = 0;
  let frames = 0;
  let frameAcc = 0;
  let lastNow = performance.now();
  let measured = false;
  const t0 = performance.now();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function stop(){
    running = false;
    if(raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function start(){
    if(running) return;
    running = true;
    lastNow = performance.now();
    clock.getDelta();
    raf = requestAnimationFrame(frame);
  }

  function frame(now){
    if(!running) return;
    raf = requestAnimationFrame(frame);
    const dtRaw = now - lastNow;
    lastNow = now;
    if(!measured && !document.hidden){
      frames += 1;
      frameAcc += dtRaw;
      if(frames >= 48){
        measured = true;
        if(HERO_QUERY.get('hero') !== '3d' && (frameAcc / frames) > 42){
          stop();
          renderer.dispose();
          enableLiteHero();
          document.documentElement.classList.remove('hero-3d');
          if(window.ScrollTrigger){
            ScrollTrigger.getAll().forEach(st => {
              if(st.trigger && st.trigger.id === 'heroWrap') st.kill();
            });
            ScrollTrigger.refresh();
          }
          const wrap = document.getElementById('heroWrap');
          if(wrap) wrap.style.height = '100vh';
          return;
        }
      }
    }

    S.p = window.__heroProgress || 0;
    const t = (now - t0)/1000;
    const dt = Math.min(clock.getDelta(), 0.05);
    const raw = clamp01(S.p);
    mouse.x += (mouse.tx-mouse.x)*0.05; mouse.y += (mouse.ty-mouse.y)*0.05;

    const dive = seg(raw, 0.40, 1.0);

    const camStart = mobile ? new THREE.Vector3(7.5, 6.2, 9.5) : new THREE.Vector3(8.2, 5.6, 9.2);
    const camEnd   = new THREE.Vector3(0.35, 0.55, 1.6);
    camera.position.lerpVectors(camStart, camEnd, Math.pow(dive, 1.15));
    const lookStart = new THREE.Vector3(0, -0.2, 0);
    const lookEnd = new THREE.Vector3(0.1, 0.2, -1.2);
    camera.lookAt(new THREE.Vector3().lerpVectors(lookStart, lookEnd, dive));

    const rx = mobile ? 0.2 : 3.65;
    const ry = mobile ? -2.75 : 0.55;
    root.position.x = lerp(rx, 0, dive);
    root.position.y = lerp(ry, 0, dive);
    const baseScale = mobile ? 0.56 : 0.80;
    root.scale.setScalar(lerp(baseScale, mobile ? 1.0 : 1.15, dive));

    const idle = t*0.08;
    root.rotation.y = -0.15 + idle*(1-dive*0.7) + mouse.x*0.25*(1-dive) + dive*0.55;
    root.rotation.x = mouse.y*0.12*(1-dive);
    root.rotation.z = 0;

    scene.fog.near = lerp(14, 3, dive);
    scene.fog.far = lerp(34, 16, dive);

    spin -= dt * 0.10;
    const dp = raw - lastP; lastP = raw;
    vel += (-dp * 2.4 - vel) * 0.08;
    spin += vel * dt * 6;
    const scrub = -seg(raw, 0.0, 0.62) * 1.9;
    const rot = spin + scrub;

    const sweep = seg(raw, 0.30, 0.76);
    const fade  = 1 - seg(raw, 0.54, 0.74);

    const cs = mobile ? 0.66 : 0.86;
    carousel.scale.setScalar(cs * (1 + sweep * 0.9));
    carousel.position.x = root.position.x + (mobile ? 0.2 : -0.3) + sweep * (mobile ? 1.5 : 3.2);
    carousel.position.z = (mobile ? -2.2 : -1.9) + sweep * 3.0;
    const cardY = mobile ? -1.3 : 0.9;
    carousel.position.y = lerp(cardY, cardY - 0.6, dive) - sweep * (mobile ? 2.2 : 2.6);
    carousel.rotation.y = rot;

    const camAng = Math.atan2(camera.position.x - carousel.position.x, camera.position.z - carousel.position.z);
    for (const m of cards){
      let rel = m.userData.a + rot - camAng;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      let a = cardAlpha(rel, mobile) * fade;
      if (!mobile){
        const wp = m.getWorldPosition(new THREE.Vector3()).project(camera);
        const sx = (wp.x + 1) / 2;
        a *= smooth(0.575, 0.625, sx);
      }
      m.material.userData.uClip.value = -CH;
      m.material.opacity = 1;
      m.visible = a > 0.5;
    }

    carousel.visible = false;
    renderer.render(scene, camera);
    carousel.visible = true;
    root.visible = false;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = true;
    root.visible = true;
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(cards.filter(c => c.visible), false);
    if(hits[0] && hits[0].object.userData.href) location.href = hits[0].object.userData.href;
  });

  const hero = document.getElementById('hero');
  const io = new IntersectionObserver((entries) => {
    const visible = entries.some(en => en.isIntersecting);
    if(document.hidden || !visible) stop();
    else start();
  }, {threshold: 0.02});
  io.observe(hero);
  document.addEventListener('visibilitychange', () => {
    if(document.hidden) stop();
    else if(hero.getBoundingClientRect().bottom > 0 && hero.getBoundingClientRect().top < innerHeight) start();
  });

  document.documentElement.classList.remove('hero-lite');
  raf = requestAnimationFrame(frame);
}

async function boot(){
  bindNav();
  const lite = prefersLiteHero() || document.documentElement.classList.contains('hero-lite');
  if(lite) enableLiteHero();
  await setupMotion(lite);
  if(lite) return;
  try{
    await startHero3D();
  }catch(e){
    enableLiteHero();
  }
}

boot();
