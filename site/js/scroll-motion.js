(() => {
  'use strict';
  const FRAME_COUNT=289;
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const frameAt=p=>Math.round(clamp(p)*(FRAME_COUNT-1));
  // One fixed-length timeline: lengths in viewport heights, independent of API response.
  const chapters=[{id:'intro',start:0,end:3.2},{id:'services',start:3.2,end:4.7},{id:'works',start:4.7,end:7.1},{id:'process',start:7.1,end:10.1}];
  const TOTAL=chapters.at(-1).end;
  const chapterAt=t=>chapters.findLastIndex(c=>t>=c.start);
  const stepAt=(p,n)=>Math.max(0,Math.min(n-1,Math.floor(clamp(p)*n)));
  const blend=(t,start,end,fade=.18)=>Math.min(start===0?1:clamp((t-start+fade)/(2*fade)),end===TOTAL?1:clamp((end+fade-t)/(2*fade)));
  const stepBlend=(p,i,n)=>{const a=i/n,b=(i+1)/n,f=.045;return Math.min(i===0?1:clamp((p-a+f)/(2*f)),i===n-1?1:clamp((b+f-p)/(2*f)));};
  // Focal point in the source image, interpolated continuously across the orbit.
  const portraitKeys=[[0,.5],[24,.5],[48,.48],[72,.49],[96,.46],[120,.61],[144,.47],[168,.49],[192,.56],[216,.61],[240,.46],[264,.50],[288,.53]];
  function portraitLayout(frame,aspect=390/896){
    const f=clamp(frame,0,FRAME_COUNT-1),j=portraitKeys.findIndex(k=>k[0]>=f);
    const b=portraitKeys[Math.max(0,j)],a=portraitKeys[Math.max(0,j-1)];
    const p=a===b?0:(f-a[0])/(b[0]-a[0]);
    const focus=a[1]+(b[1]-a[1])*p;
    // CSS object-position is the fraction of the overflow, not the source focal X.
    const visible=clamp(aspect/(16/9));
    return visible>=1?.5:clamp((focus-visible/2)/(1-visible));
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={FRAME_COUNT,frameAt,clamp,chapters,TOTAL,chapterAt,stepAt,blend,stepBlend,portraitLayout};return;}
  const timeline=document.querySelector('[data-film-timeline]');if(!timeline)return;
  const stage=timeline.querySelector('[data-film-stage]');
  const panels=[...stage.querySelectorAll('[data-chapter]')];
  const intro=panels[0], poster=intro.querySelector('.film-poster'),canvas=intro.querySelector('.film-canvas'),ctx=canvas.getContext('2d',{alpha:false});
  function setPoster(src){poster.src=src;}
  const copies=[...intro.querySelectorAll('[data-intro-copy]')],rows=[...panels[1].querySelectorAll('li')],steps=[...panels[3].querySelectorAll('[data-film-step]')];
  const workRoot=stage.querySelector('[data-film-works]'),prev=stage.querySelector('[data-work-prev]'),next=stage.querySelector('[data-work-next]'),counter=stage.querySelector('[data-work-counter]'),controls=stage.querySelector('[data-work-controls]'),workLink=stage.querySelector('[data-work-link]');
  const lead=document.querySelector('#lead');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),connection=navigator.connection;
  const frames=new Map(),pending=new Set(),failures=new Set();let enabled=false,failed=false,desired=0,drawn=-1,lastY=0,direction=1,raf=0,active=-1,workIndex=0,workItems=[],marks=[],unit=0;
  const url=i=>`/site/img/motion/frames/${String(i).padStart(3,'0')}.webp`;
  function setFocus(frame){intro.style.setProperty('--portrait-focus',`${portraitLayout(frame,stage.clientWidth/(stage.clientHeight||innerHeight))*100}%`);}
  function draw(){if(!enabled)return;let best=frames.has(desired)?desired:-1; if(best<0){for(const i of frames.keys())if(best<0||Math.abs(i-desired)<Math.abs(best-desired))best=i;}if(best<0||best===drawn)return;if(drawn>=0&&best!==desired&&Math.abs(best-desired)>Math.abs(drawn-desired))return;const img=frames.get(best);ctx.drawImage(img,0,0,canvas.width,canvas.height);setFocus(best);drawn=best;intro.classList.add('has-frame');intro.dataset.frame=String(best);}
  function load(i){if(i<0||i>=FRAME_COUNT||frames.has(i)||pending.has(i)||failures.has(i))return;pending.add(i);const img=new Image();img.decoding='async';img.onload=()=>{pending.delete(i);frames.set(i,img);if(frames.size>50){const sorted=[...frames.keys()].filter(j=>j!==drawn&&j!==desired&&j!==0&&j!==288).sort((a,b)=>Math.abs(b-desired)-Math.abs(a-desired));while(frames.size>50&&sorted.length)frames.delete(sorted.shift());}if(enabled&&!document.hidden){draw();pump();}};img.onerror=()=>{pending.delete(i);failures.add(i);if((i===0&&!frames.size)||failures.size>=8){failed=true;configure();}else pump();};img.src=url(i);}
  function pump(){if(!enabled||document.hidden||active!==0)return;const candidates=[desired];for(const d of [4,8,16,24,32,48])candidates.push(desired+d*direction,desired-d*direction);for(let d=1;d<=18;d++)candidates.push(desired+d*direction,desired-d*direction);for(const i of candidates){if(pending.size>=6)break;load(i);}}
  function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
  function image(src,alt){const img=make('img');img.src=src;img.alt=alt;img.decoding='async';return img;}
  function buildWork(w){
    const el=make('article','film-work'),media=make('div','film-work-media');
    for(const [key,label] of [['after','После'],['before','До']]){
      const figure=make('figure'),img=make('img'),missing=make('span','film-work-missing','Фото недоступно');
      missing.hidden=true;img.alt=w[key].alt||`${w.car||w.title} — ${label}`;img.decoding='async';
      img.addEventListener('error',()=>{img.hidden=true;missing.hidden=false;},{once:true});
      figure.append(img,missing,make('figcaption','',label));media.append(figure);img.src=w[key].imagePath;
    }
    const copy=make('div','film-work-copy');copy.append(make('h3','',w.title||w.car),make('p','',w.shortDescription||w.service||w.car));
    const link=make('a','film-button film-work-static-link','Смотреть работу');link.href=`/portfolio/${encodeURIComponent(w.slug)}`;copy.append(link);el.dataset.href=link.getAttribute('href');el.append(media,copy);return el;
  }
  async function loadWorks(){try{const r=await fetch('/api/works?limit=5&featured=true',{headers:{Accept:'application/json'}});if(!r.ok)throw Error('works');const d=await r.json();const works=(Array.isArray(d.items)?d.items:[]).filter(w=>w.after?.imagePath&&w.before?.imagePath&&w.slug).slice(0,5);if(!works.length){workRoot.querySelector('[role=status]').textContent='Новые работы скоро появятся.';return;}workItems=works.map(buildWork);workRoot.replaceChildren(...workItems);request();}catch{workRoot.querySelector('[role=status]').textContent='Не удалось загрузить работы. Откройте портфолио или обновите страницу.';}finally{syncWorks(0);request();}}
  function itemState(el,opacity,current){el.style.setProperty('--item-opacity',opacity);el.style.setProperty('--item-visibility',opacity>0?'visible':'hidden');el.classList.toggle('is-current',current);el.inert=!current;}
  function syncWorks(i){workIndex=i;prev.disabled=i<=0||!workItems.length;next.disabled=i>=workItems.length-1;const multiple=workItems.length>1;controls.hidden=!multiple;counter.hidden=!multiple;counter.textContent=multiple?`${i+1} / ${workItems.length}`:'';workLink.hidden=!enabled||!workItems[i];if(workItems[i])workLink.href=workItems[i].dataset.href;else workLink.removeAttribute('href');}
  function setSteps(items,p){if(!items.length)return 0;const current=stepAt(p,items.length);items.forEach((e,i)=>itemState(e,stepBlend(p,i,items.length),i===current));return current;}
  function render(){raf=0;if(!enabled)return;const y=scrollY;if(y!==lastY)direction=y>lastY?1:-1;lastY=y;const t=clamp(-timeline.getBoundingClientRect().top/unit,0,TOTAL);const i=chapterAt(t);active=i;timeline.dataset.chapter=chapters[i].id;timeline.dataset.position=t.toFixed(3);document.body.dataset.filmChapter=timeline.getBoundingClientRect().bottom>=unit?chapters[i].id:'lead';
    panels.forEach((el,j)=>{const c=chapters[j],alpha=blend(t,c.start,c.end);el.style.setProperty('--film-opacity',alpha);el.style.setProperty('--film-visibility',alpha>0?'visible':'hidden');el.style.setProperty('--film-rise',`${(1-alpha)*26}px`);el.classList.toggle('is-active',j===i);el.inert=j!==i;});
    if(t<=chapters[0].end+.18){desired=frameAt(t/2.95);intro.dataset.targetFrame=String(desired);draw();pump();const k=desired<77?0:desired<196?1:2;copies.forEach((e,j)=>{e.classList.toggle('is-current',j===k);e.inert=j!==k;});}
    const serviceP=clamp((t-3.2)/1.5);rows.forEach((e,j)=>{const a=clamp((serviceP+.06-j*.075)/.14);e.style.setProperty('--row-opacity',a);e.style.setProperty('--row-rise',`${(1-a)*22}px`);});
    const wp=clamp((t-4.7)/2.4);if(workItems.length)syncWorks(setSteps(workItems,wp));else{const empty=workRoot.querySelector('.film-work-empty');if(empty)itemState(empty,1,true);}
    const pp=clamp((t-7.1)/3);timeline.dataset.step=String(setSteps(steps,pp));
    const lp=clamp((innerHeight-lead.getBoundingClientRect().top)/(innerHeight*.65));lead.style.setProperty('--lead-opacity',.5+.5*lp);lead.style.setProperty('--lead-rise',`${(1-lp)*35}px`);
  }
  function request(){if(!raf)raf=requestAnimationFrame(render);}
  function makeAnchors(){if(marks.length)return;for(const [id,index,offset] of [['services',1,.84],['works-preview',2,.30],['process',3,.24],['paint-demo',1,.84]]){const el=make('span','film-anchor');el.id=id;el.setAttribute('aria-hidden','true');if(id!=='paint-demo')panels[index].removeAttribute('id');timeline.prepend(el);marks.push({el,t:chapters[index].start+offset});}}
  function measure(){unit=stage.clientHeight||innerHeight;if(drawn>=0)setFocus(drawn);timeline.style.setProperty('--film-height',`${(TOTAL+1)*unit}px`);marks.forEach(m=>m.el.style.top=`${m.t*unit}px`);request();}
  function configure(){const allow=ctx&&!failed&&!reduced.matches&&!connection?.saveData&&!['2g','slow-2g'].includes(connection?.effectiveType)&&(innerHeight>=610||(innerWidth<=600&&innerHeight>=540&&innerHeight>innerWidth))&&CSS.supports('overflow-x','clip');if(allow){if(!enabled){enabled=true;setPoster(url(0));document.body.classList.add('film-enabled');makeAnchors();}measure();}else if(enabled){enabled=false;document.body.classList.remove('film-enabled');marks.forEach(m=>m.el.remove());marks=[];panels[1].id='services';panels[2].id='works-preview';panels[3].id='process';[...panels,...copies,...steps,...workItems].forEach(e=>{e.inert=false;e.classList.remove('is-active','is-current');});intro.classList.remove('has-frame');setPoster('/site/img/motion/frames/288.webp');drawn=-1;intro.style.removeProperty('--portrait-focus');timeline.removeAttribute('data-chapter');delete document.body.dataset.filmChapter;lead.style.removeProperty('--lead-opacity');lead.style.removeProperty('--lead-rise');}if(!allow){setPoster('/site/img/motion/frames/288.webp');syncWorks(0);}}
  function scrollToTime(t){window.scrollTo({top:scrollY+timeline.getBoundingClientRect().top+t*unit,behavior:reduced.matches?'instant':'smooth'});}
  function changeWork(d){if(!workItems.length)return;const i=clamp(workIndex+d,0,workItems.length-1);if(enabled)scrollToTime(4.7+2.4*(i+.5)/workItems.length);else{workItems[i].scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});syncWorks(i);}}
  prev.addEventListener('click',()=>changeWork(-1));next.addEventListener('click',()=>changeWork(1));
  let swipe=null;workRoot.addEventListener('touchstart',e=>{const t=e.touches[0];swipe=e.touches.length===1?{x:t.clientX,y:t.clientY}:null;},{passive:true});
  workRoot.addEventListener('touchcancel',()=>{swipe=null;},{passive:true});
  workRoot.addEventListener('touchend',e=>{if(!swipe)return;const t=e.changedTouches[0],dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;swipe=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)changeWork(dx<0?1:-1);},{passive:true});
  // Optional tools are dialogs, not additional chapters in the film.
  function openDialog(id){const dialog=document.getElementById(id);if(!dialog?.showModal)return;const iframe=dialog.querySelector('iframe[data-src]');if(iframe&&!iframe.src)iframe.src=iframe.dataset.src;if(!dialog.open)dialog.showModal();}
  document.addEventListener('click',e=>{const btn=e.target.closest('[data-open-dialog]');if(btn){e.preventDefault();openDialog(btn.dataset.openDialog);return;}const close=e.target.closest('[data-close-dialog]');if(close){close.closest('dialog').close();return;}const a=e.target.closest('a[href="#paint-demo"]');if(a){e.preventDefault();openDialog('paint-dialog');}});
  function handleHash(){if(location.hash==='#paint-demo'){if(enabled)scrollToTime(4.04);else panels[1].scrollIntoView();openDialog('paint-dialog');}}
  window.addEventListener('hashchange',handleHash);
  // If a form link is selected from the color dialog, close it before scrolling.
  document.querySelectorAll('.film-dialog a[href="#lead"]').forEach(a=>a.addEventListener('click',()=>a.closest('dialog').close()));
  addEventListener('scroll',request,{passive:true});addEventListener('resize',configure,{passive:true});addEventListener('pageshow',request);document.addEventListener('visibilitychange',()=>{if(!document.hidden)request();});reduced.addEventListener?.('change',configure);connection?.addEventListener?.('change',configure);
  configure();loadWorks();request();if(location.hash){requestAnimationFrame(()=>{if(location.hash==='#paint-demo')handleHash();else document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});});}
})();
