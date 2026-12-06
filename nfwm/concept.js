/* Schematic encoding and conditional Gaussian prediction, linked to recorded NFWM futures. */
(() => {
  const hero = document.getElementById('hero-lab');
  const canvas = document.getElementById('world-model-canvas');
  const context = canvas.getContext('2d');
  const observation = document.getElementById('world-model-source');
  const poster = document.getElementById('world-model-poster');
  const video = document.getElementById('hero-futures-video');
  const progress = document.getElementById('world-model-progress');
  const play = document.getElementById('world-model-play');
  const state = document.getElementById('world-model-state');
  const buttons = [...hero.querySelectorAll('[data-inspect-branch]')];
  const dialog = document.getElementById('video-dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, colors = {}, frame = 0, previous = 0;
  let elapsed = reduced.matches ? 8000 : 0, playing = !reduced.matches, visible = false;
  let selected = 'both', hovering = null, hitAreas = [], sourcePixels = null;
  let playPending = false, mediaFailed = false;
  const clamp = (value, low=0, high=1) => Math.min(high,Math.max(low,value));
  const ease = value => { const t=clamp(value); return t*t*(3-2*t); };
  // Fixed illustrative noise, independent of the model and of the displayed sample probabilities.
  let seed = 931;
  const random = () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return (seed+.5)/4294967296; };
  const particles = Array.from({length:720}, (_,i) => {
    const r=Math.sqrt(-2*Math.log(random())),angle=2*Math.PI*random();
    return {gx:clamp(r*Math.cos(angle),-2.7,2.7)/2.7,gy:clamp(r*Math.sin(angle),-2.7,2.7)/2.7,
      u:(i%30+.5)/30,v:(Math.floor(i/30)+.5)/24,radius:.55+random()*1.25,
      phase:random()*Math.PI*2,tint:random(),alpha:.3+random()*.6};
  });
  function running() { return playing && visible && !document.hidden && !dialog.open; }
  function mediaTime() { return clamp((elapsed-4000)/1000,0,Math.max(0,(video.duration||4)-.04)); }
  function synchronizeMedia(force=false) {
    if(video.readyState<1 || mediaFailed) return;
    const target=mediaTime();
    if(!video.seeking && Math.abs(video.currentTime-target)> (force ? .015 : .15)) video.currentTime=target;
    if(running() && elapsed>=4000 && elapsed<7960) {
      if(video.paused&&!playPending) {
        playPending=true;
        video.play().catch(()=>{}).finally(()=>{playPending=false;if(!running())video.pause();});
      }
    } else video.pause();
  }
  function strokeCurve(from,to,color,alpha=.55,bend=0) {
    const c=context,dx=(to.x-from.x)*.5;
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=1.25;c.beginPath();c.moveTo(from.x,from.y);
    c.bezierCurveTo(from.x+dx,from.y+bend,to.x-dx,to.y+bend,to.x,to.y);c.stroke();c.globalAlpha=1;
  }
  function cloudPosition(dot,cloud,motion) {
    const angle=-.17,gx=dot.gx*cloud.rx,gy=dot.gy*cloud.ry;
    return {x:cloud.x+gx*Math.cos(angle)-gy*Math.sin(angle)+Math.sin(motion+dot.phase)*2,
      y:cloud.y+gx*Math.sin(angle)+gy*Math.cos(angle)+Math.cos(motion*.8+dot.phase)*2};
  }
  function curvePosition(from,to,t,bend) {
    const u=1-t,dx=(to.x-from.x)*.5;
    return {x:u*u*u*from.x+3*u*u*t*(from.x+dx)+3*u*t*t*(to.x-dx)+t*t*t*to.x,
      y:u*u*u*from.y+3*u*u*t*(from.y+bend)+3*u*t*t*(to.y+bend)+t*t*t*to.y};
  }
  function drawDecodingParticles(cloud,outputs,mobile,branch) {
    // Three staggered waves leave the latent cloud, enter each image, and fade.
    // These colored marks illustrate decoding, not a change to the recorded video.
    for(let i=0;i<2;i++) {
      const out=outputs[i],accent=i===0?colors.coral:colors.violet;
      const focus=branch==='both'||branch===(i===0?'upper':'lower');
      for(let j=0;j<84;j++) {
        const dot=particles[(j*17+i*97)%particles.length];
        const launch=3800+(j%28)*24+Math.floor(j/28)*900+i*80;
        const travel=1050+(j%7)*60,t=(elapsed-launch)/travel;
        if(t<=0||t>=1)continue;
        const from=cloudPosition(dot,cloud,reduced.matches?0:launch/1800);
        const to={x:out.x+out.size*(.3+dot.u*.4),y:out.y+out.size*(.12+dot.v*.2)};
        const position=curvePosition(from,to,t,mobile?42:-75);
        const tail=curvePosition(from,to,Math.max(0,t-.025),mobile?42:-75);
        const opacity=ease(t/.12)*(1-ease((t-.82)/.18))*(focus?.9:.2);
        context.strokeStyle=accent;context.lineWidth=1.2;context.globalAlpha=opacity*.45;
        context.beginPath();context.moveTo(tail.x,tail.y);context.lineTo(position.x,position.y);context.stroke();
        context.globalAlpha=opacity;context.fillStyle=accent;context.beginPath();
        context.arc(position.x,position.y,(1.1+dot.radius*.65)*(mobile?.85:1),0,Math.PI*2);context.fill();
      }
    }
    context.globalAlpha=1;
  }
  function text(value,x,y,color,size=13,align='center') {
    context.fillStyle=color;context.textAlign=align;context.textBaseline='middle';
    context.font=Math.max(14,size)+'px Figtree, Arial, sans-serif';context.fillText(value,x,y);
  }
  function arrow(from,to,color) {
    strokeCurve(from,to,color,.75);
    const angle=Math.atan2(to.y-from.y,to.x-from.x),c=context;
    c.strokeStyle=color;c.beginPath();c.moveTo(to.x-6*Math.cos(angle-.5),to.y-6*Math.sin(angle-.5));c.lineTo(to.x,to.y);c.lineTo(to.x-6*Math.cos(angle+.5),to.y-6*Math.sin(angle+.5));c.stroke();
  }
  function draw() {
    if(!width||!observation.complete||!observation.naturalWidth)return;
    const c=context,mobile=matchMedia('(max-width: 720px)').matches;
    c.clearRect(0,0,width,height);
    const size=mobile?Math.min(112,width*.31):Math.min(183,width*.16);
    const input={x:mobile?width*.05:width*.035,y:mobile?74:83,size};
    const cloud={x:mobile?width*.71:width*.423,y:mobile?137:176,rx:mobile?width*.265:width*.13,ry:mobile?76:105};
    const outputSize=mobile?Math.min(142,width*.405):Math.min(177,width*.153);
    const outputY=mobile?348:86;
    const outputs=mobile?[{x:width*.06,y:outputY,size:outputSize},{x:width*.54,y:outputY,size:outputSize}]:
      [{x:width*.655,y:outputY,size:outputSize},{x:width*.837,y:outputY,size:outputSize}];
    hitAreas=outputs;
    const encoding=ease((elapsed-650)/2150),sample=ease((elapsed-3000)/1100),decode=ease((elapsed-4000)/600);
    const branch=hovering||selected;
    c.drawImage(observation,input.x,input.y,size,size);
    c.strokeStyle=colors.line;c.lineWidth=1;c.strokeRect(input.x-4,input.y-4,size+8,size+8);
    text('Actual observation',input.x+size/2,input.y+size+22,colors.muted,mobile?11:13);
    const encoded={x:mobile?width*.46:width*.258,y:mobile?132:176};
    arrow({x:input.x+size+6,y:input.y+size*.48},encoded,colors.coral);
    c.fillStyle=colors.coral;c.beginPath();c.arc(encoded.x,encoded.y,3.6,0,Math.PI*2);c.fill();
    text('z',encoded.x,encoded.y+18,colors.coral,12);
    if(!mobile)text('Encoder',width*.22,110,colors.coral,13);
    strokeCurve({x:encoded.x,y:encoded.y-5},{x:input.x+size*.5,y:input.y-11},colors.coral,.3,-36);
    text(mobile?'Invertible ↔':'Same mapping ↔',mobile?input.x+size*.55:width*.16,mobile?input.y-26:input.y-25,colors.coral,mobile?11:13);
    arrow({x:encoded.x+8,y:encoded.y},{x:cloud.x-cloud.rx*.65,y:cloud.y},colors.violet);
    // A softly bounded, single-peaked field. It is not a measured embedding.
    const glow=c.createRadialGradient(cloud.x,cloud.y,4,cloud.x,cloud.y,cloud.rx);
    glow.addColorStop(0,colors.secondary);glow.addColorStop(1,'transparent');
    c.save();c.translate(cloud.x,cloud.y);c.scale(1,cloud.ry/cloud.rx);c.fillStyle=glow;
    c.translate(-cloud.x,-cloud.y);c.beginPath();c.arc(cloud.x,cloud.y,cloud.rx,0,2*Math.PI);c.fill();c.restore();
    [1,.69,.36].forEach((scale,index)=>{
      c.globalAlpha=.13+index*.06;c.strokeStyle=colors.violet;c.lineWidth=.8;
      c.beginPath();c.ellipse(cloud.x,cloud.y,cloud.rx*scale,cloud.ry*scale,-.17,0,Math.PI*2);c.stroke();
    });c.globalAlpha=1;
    const motion=reduced.matches?0:elapsed/1800;
    for(let i=0;i<particles.length;i++) {
      const dot=particles[i],mix=ease((encoding-.1*dot.tint)/.9);
      const {x:x1,y:y1}=cloudPosition(dot,cloud,motion);
      const x0=input.x+dot.u*size,y0=input.y+dot.v*size;
      const x=x0+(x1-x0)*mix,y=y0+(y1-y0)*mix+Math.sin(mix*Math.PI)*Math.sin(dot.phase)*22;
      let color=dot.tint>.79?colors.coral:colors.violet;
      if(mix<.75&&sourcePixels){
        const offset=(Math.min(23,Math.floor(dot.v*24))*30+Math.min(29,Math.floor(dot.u*30)))*4;
        const [r,g,b]=sourcePixels.slice(offset,offset+3);color='rgb('+r+','+g+','+b+')';
      }
      c.globalAlpha=dot.alpha*(.22+.78*mix);c.fillStyle=color;c.beginPath();c.arc(x,y,dot.radius*(mobile?.82:1),0,Math.PI*2);c.fill();
    }c.globalAlpha=1;
    text('Context + actions → predictor',cloud.x,mobile?47:60,colors.violet,mobile?10:13);
    text('Conditional Gaussian',cloud.x,cloud.y+cloud.ry+26,colors.violet,mobile?11:13);
    const samples=[{x:cloud.x-cloud.rx*.23,y:cloud.y-cloud.ry*.24},{x:cloud.x+cloud.rx*.31,y:cloud.y+cloud.ry*.27}];
    const media=video.readyState>=2?video:poster;
    const mediaWidth=video.readyState>=2?video.videoWidth:poster.naturalWidth;
    const mediaHeight=video.readyState>=2?video.videoHeight:poster.naturalHeight;
    for(let i=0;i<2;i++) {
      const focus=branch==='both'||branch===(i===0?'upper':'lower'),accent=i===0?colors.coral:colors.violet;
      const point=samples[i],out=outputs[i],end=mobile?{x:out.x+out.size*.5,y:out.y-9}:{x:out.x+out.size*.5,y:out.y-9};
      strokeCurve(point,end,accent,(focus?.6:.14)*(.25+.75*sample),mobile?50:-70);
      if(sample>0){
        c.globalAlpha=(focus?1:.3)*sample;c.fillStyle=accent;c.beginPath();c.arc(point.x,point.y,4.5+2*sample,0,Math.PI*2);c.fill();
        c.globalAlpha=.25*sample;c.strokeStyle=accent;c.beginPath();c.arc(point.x,point.y,11+3*Math.sin(motion),0,Math.PI*2);c.stroke();c.globalAlpha=1;
      }
      text(String(i+1).padStart(2,'0'),point.x-12,point.y-13,accent,9);
      c.fillStyle=colors.panel;c.fillRect(out.x-4,out.y-4,out.size+8,out.size+8);
      if(mediaWidth&&mediaHeight){
        c.globalAlpha=(focus?1:.32)*(.25+.75*decode);
        c.drawImage(media,i*mediaWidth/2,0,mediaWidth/2,mediaHeight,out.x,out.y,out.size,out.size);c.globalAlpha=1;
      }
      c.strokeStyle=focus?accent:colors.line;c.lineWidth=focus&&branch!=='both'?2:1;c.strokeRect(out.x-4,out.y-4,out.size+8,out.size+8);
      text(i===0?'01 / Upper future':'02 / Lower future',out.x+out.size/2,out.y+out.size+22,focus?accent:colors.muted,mobile?11:13);
    }
    drawDecodingParticles(cloud,outputs,mobile,branch);
    if(!mobile)text('Same encoder, inverted',width*.79,outputY+outputSize+47,colors.coral,13);
  }
  function update() {
    progress.value=String(Math.round(elapsed/10));
    const label=elapsed<2800?'Encode the observation':elapsed<4000?'Predict & sample':elapsed<8000?'Decode predicted futures':'Two possible futures';
    state.textContent=label;progress.setAttribute('aria-valuetext',label);
    play.textContent=playing?'Ⅱ PAUSE':'▶ PLAY';play.setAttribute('aria-label',playing?'Pause world model animation':'Play world model animation');
    hero.dataset.phase=elapsed<2800?'encode':elapsed<4000?'predict':'decode';
    draw();
  }
  function tick(now) {
    frame=0;if(!previous)previous=now;
    elapsed=(elapsed+Math.min(now-previous,100))%10000;previous=now;
    synchronizeMedia();update();frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);frame=0;previous=0;synchronizeMedia(true);update();
    if(running())frame=requestAnimationFrame(tick);
  }
  function refresh() {
    const style=getComputedStyle(document.documentElement);
    for(const key of ['line','coral','violet','muted','panel'])colors[key]=style.getPropertyValue('--'+key).trim();
    colors.secondary=style.getPropertyValue('--secondary-soft').trim();
    const rect=canvas.getBoundingClientRect();if(!rect.width)return;
    width=rect.width;height=rect.height;const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);context.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function sourceLoaded() {
    const buffer=document.createElement('canvas');buffer.width=30;buffer.height=24;
    const ctx=buffer.getContext('2d');ctx.drawImage(observation,0,0,30,24);sourcePixels=ctx.getImageData(0,0,30,24).data;refresh();
  }
  function select(branch) {
    selected=branch;hero.dataset.inspect=branch;
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inspectBranch===branch)));draw();
  }
  buttons.forEach(button=>button.addEventListener('click',()=>select(button.dataset.inspectBranch)));
  play.addEventListener('click',()=>{playing=!playing;if(playing&&elapsed>=8000)elapsed=0;sync();});
  progress.addEventListener('input',()=>{playing=false;elapsed=Number(progress.value)*10;sync();});
  canvas.addEventListener('pointermove',event=>{
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    const i=hitAreas.findIndex(b=>x>=b.x&&x<=b.x+b.size&&y>=b.y&&y<=b.y+b.size);
    const next=i<0?null:i===0?'upper':'lower';
    if(next!==hovering){hovering=next;draw();}
  });
  canvas.addEventListener('pointerleave',()=>{if(hovering!==null){hovering=null;draw();}});
  canvas.addEventListener('click',()=>{if(hovering)select(selected===hovering?'both':hovering);});
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Escape'].includes(event.key))return;
    event.preventDefault();select(event.key==='Escape'?'both':event.key==='ArrowLeft'?'upper':'lower');
  });
  observation.addEventListener('load',sourceLoaded);if(observation.complete&&observation.naturalWidth)sourceLoaded();
  poster.addEventListener('load',draw);
  video.addEventListener('loadedmetadata',()=>{synchronizeMedia(true);draw();});
  ['loadeddata','seeked','timeupdate'].forEach(event=>video.addEventListener(event,draw));
  video.addEventListener('error',()=>{mediaFailed=true;draw();});
  new ResizeObserver(refresh).observe(canvas);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.15}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: light)').addEventListener('change',refresh);
  reduced.addEventListener('change',()=>{if(reduced.matches){playing=false;elapsed=8000;}sync();});
  select('both');refresh();update();
})();

(() => {
  const cssColors = () => {
    const s = getComputedStyle(document.documentElement);
    return Object.fromEntries(['ink', 'dim', 'muted', 'violet', 'coral', 'line', 'panel'].map(k => [k, s.getPropertyValue('--' + k).trim()]));
  };
  function fitCanvas(element, context, draw) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    element.width = Math.round(rect.width * ratio);
    element.height = Math.round(rect.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(rect.width, rect.height);
  }
  // Linked crops of the first shared scene in Figure 8, with no altered pixels.
  const detail = document.getElementById('detail-canvas');
  const dctx = detail.getContext('2d');
  const source = document.getElementById('detail-source');
  let dw = 0, dh = 0, u = .50, v = .30, layouts = [];
  const crops = [{x:143,y:43}, {x:143,y:147}, {x:579,y:147}];
  function drawDetails() {
    if (!source.complete || !source.naturalWidth || !dw) return;
    const c = cssColors(); dctx.clearRect(0, 0, dw, dh);
    const gap = 12, col = (dw - gap * 2) / 3, size = Math.min(col, dh * .53);
    const zoomY = size + 23, zoomH = dh - zoomY - 1; layouts = [];
    for (let i = 0; i < 3; i++) {
      const x = i * (col + gap), left = x + (col - size) / 2, crop = crops[i];
      dctx.drawImage(source, crop.x, crop.y, 100, 100, left, 0, size, size);
      dctx.strokeStyle = c.line; dctx.lineWidth = 1; dctx.strokeRect(left + .5, .5, size - 1, size - 1);
      const cropW = 32, cropH = cropW * zoomH / col;
      const cy = Math.max(cropH / 200, Math.min(1 - cropH / 200, v));
      dctx.strokeStyle = i === 1 ? c.coral : c.violet; dctx.lineWidth = 1.5;
      dctx.strokeRect(left + (u - .16) * size, (cy - cropH / 200) * size, .32 * size, cropH / 100 * size);
      dctx.strokeStyle = c.line; dctx.setLineDash([2, 4]);
      dctx.beginPath(); dctx.moveTo(left + u * size, size + 3); dctx.lineTo(x + col / 2, zoomY - 3); dctx.stroke(); dctx.setLineDash([]);
      dctx.drawImage(source, crop.x + u * 100 - 16, crop.y + cy * 100 - cropH / 2, cropW, cropH, x, zoomY, col, zoomH);
      dctx.strokeStyle = i === 1 ? c.coral : c.line; dctx.strokeRect(x + .5, zoomY + .5, col - 1, zoomH - 1);
      layouts.push({left, top:0, size});
    }
  }
  function resizeDetails() { fitCanvas(detail, dctx, (w, h) => { dw = w; dh = h; drawDetails(); }); }
  function inspect(event) {
    const rect = detail.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
    const area = layouts.find(l => x >= l.left && x <= l.left + l.size && y >= l.top && y <= l.top + l.size);
    if (!area) return;
    u = Math.max(.16, Math.min(.84, (x - area.left) / area.size)); v = Math.max(.16, Math.min(.84, y / area.size)); drawDetails();
  }
  detail.addEventListener('pointermove', inspect); detail.addEventListener('pointerdown', inspect);
  detail.addEventListener('keydown', event => {
    const delta = {ArrowLeft:[-.035,0], ArrowRight:[.035,0], ArrowUp:[0,-.035], ArrowDown:[0,.035]}[event.key];
    if (!delta) return;
    event.preventDefault(); u = Math.max(.16, Math.min(.84, u + delta[0])); v = Math.max(.16, Math.min(.84, v + delta[1])); drawDetails();
  });
  source.addEventListener('load', resizeDetails);
  new ResizeObserver(resizeDetails).observe(detail); resizeDetails();
  new MutationObserver(drawDetails).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', drawDetails);
})();
