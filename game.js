(() => {
  'use strict';
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  const $ = id => document.getElementById(id);
  const cars = [
    {name:'THE NIGHTFALL', tag:'01', short:'GT-R', color:'#ff583d', trim:'#ffc2a8', top:338, accel:1.04, handling:1.08, nitro:1.0},
    {name:'MIDNIGHT RUNNER', tag:'02', short:'RX-7', color:'#63d5ff', trim:'#b8f5ff', top:326, accel:1.12, handling:1.16, nitro:.96},
    {name:'BLACK MAMBA', tag:'03', short:'V8', color:'#ded14c', trim:'#fff3a6', top:352, accel:.97, handling:.94, nitro:1.08},
    {name:'GHOST PROTOCOL', tag:'04', short:'XR', color:'#bd9aff', trim:'#eadcff', top:345, accel:1.02, handling:1.02, nitro:1.04}
  ];
  let selected = 0, W=0,H=0,DPR=1, last=0, time=0, mode='home', sound=true, roadOffset=0, speed=0, playerX=0, nitro=100, distance=0, score=0, nearMiss=0, topSpeed=0, raceStart=0, boost=false, braking=false, keys={}, traffic=[], particles=[], skyline=[], lastToast=0;
  let audioCtx=null, engineA=null, engineB=null, engineGain=null, engineFilter=null;
  const maxDistance=3200;
  function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;DPR=Math.min(window.devicePixelRatio||1,1.7);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);buildSkyline()}
  window.addEventListener('resize',resize,{passive:true});resize();
  const picker=$('carPicker');
  cars.forEach((c,i)=>{const b=document.createElement('button');b.className='car-choice'+(i===0?' active':'');b.textContent=c.short;b.addEventListener('click',()=>selectCar(i));picker.appendChild(b)});
  function selectCar(i){selected=(i+cars.length)%cars.length;document.querySelectorAll('.car-choice').forEach((b,j)=>b.classList.toggle('active',j===selected));$('carCaption').textContent=`${cars[selected].tag} / 04   ·   ${cars[selected].name}`}
  let touchX=0,touchStart=0;
  canvas.addEventListener('touchstart',e=>{touchStart=e.touches[0].clientX},{passive:true});canvas.addEventListener('touchend',e=>{if(mode==='home'&&Math.abs(e.changedTouches[0].clientX-touchStart)>55)selectCar(selected+(e.changedTouches[0].clientX<touchStart?1:-1))},{passive:true});
  function resizeRoad(){return {horizon:H*.39, bottom:H*1.07}}
  function rand(a,b){return a+Math.random()*(b-a)}
  function buildSkyline(){let seed=18427;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};skyline=[];for(let side=0;side<2;side++){let x=side?W*.71:-10;while(x<(side?W+10:W*.34)){let bw=21+random()*37,bh=H*(.07+random()*.24),by=H*.39-bh,windows=[];if(bw>28)for(let wy=by+9;wy<H*.39-4;wy+=8)for(let wx=x+5;wx<x+bw-4;wx+=9)if(random()>.48)windows.push([wx,wy]);skyline.push({x,bw,bh,by,tint:Math.floor(random()*4),windows});x+=bw+2+random()*6}}}
  function startAudio(){if(!sound)return;try{if(!audioCtx){audioCtx=new(window.AudioContext||window.webkitAudioContext)();engineA=audioCtx.createOscillator();engineB=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineFilter=audioCtx.createBiquadFilter();let layerA=audioCtx.createGain(),layerB=audioCtx.createGain();engineA.type='sawtooth';engineB.type='sine';layerA.gain.value=.08;layerB.gain.value=.035;engineFilter.type='lowpass';engineFilter.frequency.value=260;engineA.connect(layerA).connect(engineFilter);engineB.connect(layerB).connect(engineFilter);engineFilter.connect(engineGain).connect(audioCtx.destination);engineGain.gain.value=0;engineA.start();engineB.start()}audioCtx.resume();syncAudio()}catch(_){}}
  function syncAudio(){if(!audioCtx)return;let active=sound&&mode==='race';engineGain.gain.setTargetAtTime(active?.24:0,audioCtx.currentTime,.08);engineA.frequency.setTargetAtTime(42+speed*.62,audioCtx.currentTime,.06);engineB.frequency.setTargetAtTime(88+speed*.94,audioCtx.currentTime,.06);engineFilter.frequency.setTargetAtTime(180+speed*2.2+(boost?260:0),audioCtx.currentTime,.08)}
  function seedTraffic(){traffic=[];for(let i=0;i<8;i++)traffic.push({z:rand(.15,1.25),lane:Math.floor(rand(0,3)),color:['#ccd3d8','#d34537','#5686a2','#d4b956','#aaa1b7'][Math.floor(rand(0,5))],speed:rand(.46,.8),passed:false})}
  function startRace(){mode='race';$('homeScreen').classList.add('hidden');$('hud').classList.remove('hidden');$('mobileControls').classList.remove('hidden');$('pauseOverlay').classList.add('hidden');$('resultOverlay').classList.add('hidden');distance=0;score=0;speed=38;playerX=0;nitro=100;nearMiss=0;topSpeed=0;raceStart=performance.now();seedTraffic();last=performance.now();startAudio();syncAudio()}
  function pause(){if(mode==='race'){mode='paused';$('pauseOverlay').classList.remove('hidden')}else if(mode==='paused'){mode='race';$('pauseOverlay').classList.add('hidden');last=performance.now()}}
  function finish(){mode='results';$('hud').classList.add('hidden');$('mobileControls').classList.add('hidden');$('resultOverlay').classList.remove('hidden');$('resultEyebrow').textContent=distance>=maxDistance?'FINISH LINE':'RACE ENDED';$('resultTitle').innerHTML=distance>=maxDistance?'NIGHT<br>CONQUERED.':'NIGHT<br>CALLS.';$('resultSub').textContent=distance>=maxDistance?'You left your mark on the city.':'There’s always another run.';let sec=(performance.now()-raceStart)/1000;$('finishTime').textContent=fmt(sec);$('topSpeed').textContent=Math.round(topSpeed)+' KM/H';$('nearMisses').textContent=nearMiss;const best=Number(localStorage.getItem('neon-best')||0);if(distance>=maxDistance&&(!best||sec<best)){localStorage.setItem('neon-best',sec);$('bestTime').textContent=fmt(sec)}syncAudio()}
  function fmt(s){return `${Math.floor(s/60).toString().padStart(2,'0')}:${Math.floor(s%60).toString().padStart(2,'0')}.${Math.floor(s%1*10)}`}
  const stored=Number(localStorage.getItem('neon-best')||0);if(stored)$('bestTime').textContent=fmt(stored);
  $('raceBtn').addEventListener('click',startRace);$('pauseBtn').addEventListener('click',pause);$('resumeBtn').addEventListener('click',pause);$('quitBtn').addEventListener('click',finish);$('againBtn').addEventListener('click',startRace);$('garageBtn').addEventListener('click',()=>{$('resultOverlay').classList.add('hidden');$('homeScreen').classList.remove('hidden');mode='home'});
  $('soundBtn').addEventListener('click',()=>{sound=!sound;if(sound&&mode==='race')startAudio();syncAudio();$('soundBtn').innerHTML=`♫ <span>SOUND ${sound?'ON':'OFF'}</span>`});
  document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys[k]=true;if(k==='escape'||k==='p')pause();if(mode==='home'&&(k==='arrowleft'||k==='a'))selectCar(selected-1);if(mode==='home'&&(k==='arrowright'||k==='d'))selectCar(selected+1);if(mode==='home'&&(k==='enter'||k===' '))startRace()});document.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  document.querySelectorAll('[data-control]').forEach(el=>{const key=el.dataset.control;const on=e=>{e.preventDefault();keys[key]=true},off=e=>{e.preventDefault();keys[key]=false};el.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,off))});
  function poly(points,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();ctx.fill()}
  function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
  function glow(x,y,r,color,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.shadowBlur=r;ctx.shadowColor=color;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,Math.max(1,r*.13),0,Math.PI*2);ctx.fill();ctx.restore()}
  function drawSky(){let g=ctx.createLinearGradient(0,0,0,H*.66);g.addColorStop(0,'#101525');g.addColorStop(.5,'#293043');g.addColorStop(1,'#b64c4d');ctx.fillStyle=g;ctx.fillRect(0,0,W,H*.7);
    // distant haze and moon
    let moonX=W*.76,moonY=H*.17;ctx.save();ctx.globalAlpha=.7;let mg=ctx.createRadialGradient(moonX,moonY,1,moonX,moonY,H*.08);mg.addColorStop(0,'#ffe3c3aa');mg.addColorStop(1,'#ff9c6b00');ctx.fillStyle=mg;ctx.fillRect(moonX-H*.1,moonY-H*.1,H*.2,H*.2);ctx.fillStyle='#f9d8b6';ctx.beginPath();ctx.arc(moonX,moonY,Math.min(W,H)*.018,0,7);ctx.fill();ctx.restore();
    // skyline
    const horizon=H*.39,buildingColors=['#111827','#151b28','#1b202d','#21202b'];for(const b of skyline){ctx.fillStyle=buildingColors[b.tint];ctx.fillRect(b.x,b.by,b.bw,b.bh);ctx.fillStyle='rgba(255,181,111,.48)';for(const [wx,wy] of b.windows)ctx.fillRect(wx,wy,2,3)}
    // iconic tower glows
    glow(W*.84,H*.24,28,'#ff7556',.48);line(W*.84,H*.19,W*.84,H*.4,'#e87e6666',2);line(W*.84-8,H*.25,W*.84+8,H*.25,'#ff795f99',1);
    let hg=ctx.createLinearGradient(0,horizon-25,0,horizon+60);hg.addColorStop(0,'#e5594b66');hg.addColorStop(1,'#e5594b00');ctx.fillStyle=hg;ctx.fillRect(0,horizon-25,W,75)
  }
  function roadCurve(z){return Math.sin(roadOffset*.001+z*2.5)*W*.065 + Math.sin(roadOffset*.00055+z*5)*W*.022}
  function drawRoad(dt){const {horizon:y0,bottom:y1}=resizeRoad();let cx=W*.5;let topW=W*.12,bottomW=W*1.03;ctx.fillStyle='#101a1a';ctx.fillRect(0,y0,W,H-y0);
    // roadside terrain strips
    for(let i=0;i<16;i++){let z=((i/16+roadOffset*.00016)%1),y=y0+(y1-y0)*z*z,w=bottomW*z;let c=i%2?'#18251f':'#1e2922';ctx.fillStyle=c;ctx.fillRect(0,y,W,Math.max(1,(y1-y0)*z/13))}
    let left=(z)=>cx+roadCurve(z)-((topW/2)+(bottomW/2-topW/2)*z),right=(z)=>cx+roadCurve(z)+((topW/2)+(bottomW/2-topW/2)*z);
    // road base
    poly([[left(0),y0],[right(0),y0],[right(1),y1],[left(1),y1]],'#252932');
    // shoulder edges and animated red/white curb blocks
    for(let i=0;i<24;i++){let z0=((i/24+roadOffset*.00048)%1),z1=Math.min(1,z0+.022+z0*.012),yy0=y0+(y1-y0)*z0*z0,yy1=y0+(y1-y0)*z1*z1;for(const side of [-1,1]){let x0=cx+roadCurve(z0)+side*((topW/2)+(bottomW/2-topW/2)*z0),x1=cx+roadCurve(z1)+side*((topW/2)+(bottomW/2-topW/2)*z1);let thick=2+z0*10;poly([[x0,yy0],[x0+side*thick,yy0],[x1+side*thick,yy1],[x1,yy1]],i%2?'#d9d4cf':'#d94b43')}}
    // asphalt sheen
    let sheen=ctx.createLinearGradient(0,y0,0,y1);sheen.addColorStop(0,'#ffffff08');sheen.addColorStop(.65,'#ffffff03');sheen.addColorStop(1,'#9ce9ff10');ctx.fillStyle=sheen;poly([[left(0),y0],[right(0),y0],[right(1),y1],[left(1),y1]]);
    // lane dividers
    for(let lane=1;lane<=2;lane++)for(let i=0;i<12;i++){let z=((i/12+roadOffset*.00065)%1);let z2=Math.min(1,z+.027+z*.025);let y=y0+(y1-y0)*z*z,y2=y0+(y1-y0)*z2*z2;let lx=left(z)+(right(z)-left(z))*lane/3,rx=left(z2)+(right(z2)-left(z2))*lane/3;ctx.strokeStyle=`rgba(225,228,226,${.16+z*.46})`;ctx.lineWidth=1+z*4;ctx.beginPath();ctx.moveTo(lx,y);ctx.lineTo(rx,y2);ctx.stroke()}
    // city light poles with bulbs
    for(let i=0;i<10;i++){let z=((i/10+roadOffset*.00042)%1),y=y0+(y1-y0)*z*z,scale=.2+z*1.2;for(const side of [-1,1]){let edge=cx+roadCurve(z)+side*((topW/2)+(bottomW/2-topW/2)*z),x=edge+side*scale*33;ctx.strokeStyle=`rgba(20,23,31,${.35+z*.6})`;ctx.lineWidth=1+scale*2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-scale*43);ctx.lineTo(x-side*12*scale,y-scale*46);ctx.stroke();glow(x-side*12*scale,y-scale*46,10*scale,side===-1?'#ff8261':'#6bdfff',.55);}}
    // horizon road lights
    glow(cx+roadCurve(.06),y0+10,40,'#fe7551',.16)
  }
  function drawCar(x,y,w,color,trim,scale=1,player=false){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.shadowColor=player?color:'#000';ctx.shadowBlur=player?19:4;
    // tires
    ctx.fillStyle='#090b0e';roundRect(-w*.48,-w*.19,w*.14,w*.46,w*.045);roundRect(w*.34,-w*.19,w*.14,w*.46,w*.045);
    // lower chassis
    poly([[-w*.5,-w*.01],[-w*.43,-w*.25],[-w*.27,-w*.32],[-w*.17,-w*.52],[w*.2,-w*.52],[w*.34,-w*.31],[w*.45,-w*.23],[w*.5,-w*.01],[w*.43,w*.1],[-w*.42,w*.1]],color);
    // cabin / glass
    poly([[-w*.29,-w*.31],[-w*.16,-w*.48],[w*.17,-w*.48],[w*.3,-w*.3],[w*.24,-w*.25],[-w*.23,-w*.25]],'#15222d');poly([[-w*.17,-w*.46],[-w*.1,-w*.32],[0,-w*.32],[0,-w*.46]],'#38505b');poly([[w*.02,-w*.46],[w*.15,-w*.46],[w*.25,-w*.32],[w*.02,-w*.32]],'#263d49');
    // hood lines and spoiler
    line(-w*.28,-w*.16,w*.27,-w*.16,trim,Math.max(1,w*.012));line(-w*.31,-w*.08,w*.31,-w*.08,'#ffffff4a',Math.max(1,w*.008));if(player){ctx.fillStyle='#111';ctx.fillRect(-w*.4,-w*.34,w*.8,w*.035);ctx.fillRect(-w*.35,-w*.39,w*.07,w*.1);ctx.fillRect(w*.28,-w*.39,w*.07,w*.1)}
    // rear lights, glow
    ctx.shadowBlur=player?20:8;ctx.shadowColor='#ff302a';ctx.fillStyle='#ff4035';ctx.fillRect(-w*.4,-w*.07,w*.13,w*.05);ctx.fillRect(w*.27,-w*.07,w*.13,w*.05);ctx.fillStyle='#15191e';ctx.fillRect(-w*.13,-w*.08,w*.26,w*.07);ctx.restore();
  }
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function drawTraffic(dt){const {horizon:y0,bottom:y1}=resizeRoad();const roadW=W*.12+(W*1.03-W*.12)*.58;traffic.forEach(t=>{t.z+=dt*(.025+t.speed*.038)*(speed/110);if(t.z>1.14){t.z=rand(.02,.32);t.lane=Math.floor(rand(0,3));t.passed=false}if(t.z<.03)return;let z=Math.min(1,t.z),y=y0+(y1-y0)*z*z;let center=W*.5+roadCurve(z);let rw=W*.12+(W*.91-W*.12)*z;let x=center-rw*.5+rw*(t.lane+.5)/3;let carW=13+z*49;drawCar(x,y,carW,t.color,'#ffffff66',.22+z*.9,false);let playerLane=(playerX+1)*1.5;let diff=Math.abs(t.lane+.5-playerLane);if(!t.passed&&t.z>.78&&t.z<.94){t.passed=true;if(diff<.46){speed*=.58;score=Math.max(0,score-100);showToast(true)}else if(diff<1.05){nearMiss++;score+=250;showToast(false)}}}
  )}
  function showToast(crash=false){if(performance.now()-lastToast<750)return;lastToast=performance.now();let el=$('toast');el.innerHTML=crash?'TRAFFIC COLLISION <span>− SPEED</span>':'CLEAN OVERTAKE <span>+250</span>';el.classList.remove('hidden');el.style.animation='none';void el.offsetWidth;el.style.animation='';setTimeout(()=>el.classList.add('hidden'),1500)}
  function drawPlayer(dt){const {horizon:y0,bottom:y1}=resizeRoad();let y=H*.83,w=Math.min(W*.24,152),x=W*.5+playerX*W*.28+roadCurve(.9);let car=cars[selected];
    // nitro flames
    if(boost&&nitro>0&&mode==='race'){ctx.save();let f=rand(0,1);for(let s of [-1,1]){let fx=x+s*w*.25,fy=y+w*.07;let fg=ctx.createLinearGradient(fx,fy,fx,fy+35+f*24);fg.addColorStop(0,'#bcffff');fg.addColorStop(.25,'#5be7ff');fg.addColorStop(1,'#458bff00');ctx.fillStyle=fg;poly([[fx-5,fy],[fx+5,fy],[fx+2,fy+45+f*20],[fx,fy+58+f*20],[fx-2,fy+35]],fg)}ctx.restore();if(Math.random()<.45)particles.push({x:x+rand(-w*.3,w*.3),y:y+w*.1,life:.4,color:'#69eaff'})}
    // road reflection below car
    ctx.save();ctx.globalAlpha=.18;ctx.fillStyle=car.color;ctx.beginPath();ctx.ellipse(x,y+w*.08,w*.48,w*.14,0,0,Math.PI*2);ctx.fill();ctx.restore();drawCar(x,y,w,car.color,car.trim,1.05,true);
  }
  function drawParticles(dt){particles=particles.filter(p=>p.life>0);particles.forEach(p=>{p.life-=dt;ctx.globalAlpha=Math.max(0,p.life*2);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,2,4)});ctx.globalAlpha=1}
  function update(dt){if(mode==='race'){
      const c=cars[selected],left=keys.arrowleft||keys.a||keys.left,right=keys.arrowright||keys.d||keys.right,gas=keys.arrowup||keys.w||keys.gas,brake=keys.arrowdown||keys.s;
      boost=(keys[' ']||keys.nitro)&&nitro>0;if(boost)nitro=Math.max(0,nitro-dt*29*c.nitro);else nitro=Math.min(100,nitro+dt*5.6);
      let target=gas?c.top:Math.max(38,c.top*.62);if(brake)target=48;if(boost)target=c.top*1.24;speed+=(target-speed)*Math.min(1,dt*(gas?1.1:1.8));speed=Math.max(0,speed);if(left)playerX-=dt*.85*c.handling*(.45+speed/c.top);if(right)playerX+=dt*.85*c.handling*(.45+speed/c.top);playerX*=Math.pow(.96,dt*60);playerX=Math.max(-1.25,Math.min(1.25,playerX));
      roadOffset+=dt*speed*8;distance+=dt*speed/3.6;topSpeed=Math.max(topSpeed,speed);$('speed').textContent=Math.round(speed);$('gear').textContent=Math.min(6,Math.max(1,Math.ceil(speed/c.top*6)));$('nitroPct').textContent=Math.round(nitro)+'%';$('nitroFill').style.width=nitro+'%';$('raceProgress').style.width=Math.min(100,distance/maxDistance*100)+'%';$('distance').textContent=(distance/1000).toFixed(1)+' km';$('position').textContent=distance>maxDistance*.7?'01':'02';if(distance>=maxDistance)finish();
    }else if(mode==='home'){roadOffset+=dt*95;speed=0}syncAudio()}
  function render(dt){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#10151d';ctx.fillRect(0,0,W,H);drawSky();drawRoad(dt);if(mode==='race'){drawTraffic(dt);drawPlayer(dt);drawParticles(dt)}else{drawCar(W*.67+roadCurve(.9),H*.84,Math.min(W*.29,190),cars[selected].color,cars[selected].trim,1.18,true);drawParticles(dt)}}
  function loop(now){let dt=Math.min(.04,(now-last)/1000||0);last=now;time+=dt;update(dt);render(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);
})();
