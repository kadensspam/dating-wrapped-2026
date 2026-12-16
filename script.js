(() => {
  'use strict';
  const slides = [...document.querySelectorAll('.shell')];
  if (!slides.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapterDialog = document.getElementById('chapters');
  const chapterList = document.getElementById('chapter-list');
  let current = 0, playing = false, elapsed = 0, lastFrame = 0, frame = 0;
  let pointer = null, direction = 'forward', wasPlaying = false;
  const readIndex = () => {
    const index = slides.findIndex(s => '#' + s.id === location.hash);
    return index < 0 ? 0 : index;
  };
  const duration = () => {
    const words = slides[current].querySelector('.content').innerText.trim().split(/\s+/).length;
    return Math.min(24000, Math.max(9000, 5500 + words * 280));
  };
  const draw = () => {
    const active = slides[current];
    const segment = active.querySelectorAll('.segment')[current];
    if (segment) segment.firstElementChild.style.width = (playing || elapsed ? Math.min(100, elapsed / duration() * 100) : 100) + '%';
  };
  const updateControls = () => {
    slides.forEach((slide, i) => {
      const button = slide.querySelector('.play-toggle');
      button.textContent = playing ? 'Ⅱ' : '▶';
      button.setAttribute('aria-label', playing ? 'Pause automatic playback' : 'Play slides automatically');
      button.setAttribute('aria-pressed', String(playing));
      slide.querySelectorAll('.segment').forEach((segment, j) => {
        segment.classList.toggle('done', j < i);
        segment.firstElementChild.style.width = j < i ? '100%' : '0%';
      });
      chapterList.children[i].firstElementChild.setAttribute('aria-current', String(i === current));
    });
    draw();
  };
  const stop = () => { playing = false; cancelAnimationFrame(frame); lastFrame = 0; updateControls(); };
  const tick = now => {
    if (!playing) return;
    if (!lastFrame) lastFrame = now;
    elapsed += Math.min(100, now - lastFrame);
    lastFrame = now;
    draw();
    if (elapsed >= duration()) {
      if (current >= slides.length - 1) { stop(); return; }
      go(current + 1);
    }
    frame = requestAnimationFrame(tick);
  };
  const toggle = () => {
    if (playing) stop();
    else {
      if (current === slides.length - 1 && elapsed >= duration()) go(0);
      playing = true; lastFrame = 0; updateControls();
      frame = requestAnimationFrame(tick);
    }
  };
  function go(index, {historyUpdate = true} = {}) {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    direction = next < current ? 'back' : 'forward';
    current = next; elapsed = 0; lastFrame = 0;
    slides.forEach((slide, i) => {
      const active = current === i;
      slide.classList.toggle('active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
    });
    const active = slides[current];
    const content = active.querySelector('.content');
    content.dataset.direction = direction;
    content.scrollTop = 0;
    if (historyUpdate && location.hash !== '#' + active.id) history.replaceState(null, '', '#' + active.id);
    updateControls();
    if (chapterDialog.open) chapterDialog.close();
    active.focus({preventScroll: true});
  }
  slides.forEach((slide, i) => {
    const progress = slide.querySelector('.progress');
    progress.replaceChildren(...slides.map(() => {
      const segment = document.createElement('span'); segment.className = 'segment';
      segment.append(document.createElement('i')); return segment;
    }));
    const brand = slide.querySelector('.brand');
    const actions = document.createElement('div'); actions.className='story-actions';
    const play = document.createElement('button'); play.type='button'; play.className='icon-btn play-toggle';
    play.addEventListener('click', toggle);
    const chapters = document.createElement('button'); chapters.type='button'; chapters.className='icon-btn chapter-toggle';
    chapters.textContent='☰'; chapters.setAttribute('aria-label', 'Jump to a slide');
    chapters.addEventListener('click', () => {
      wasPlaying = playing; if (playing) stop(); chapterDialog.showModal();
      chapterList.children[current].firstElementChild.scrollIntoView({block:'nearest'});
    });
    actions.append(play, chapters); brand.append(actions);
    const li = document.createElement('li'), b = document.createElement('button'), num = document.createElement('span');
    b.type='button'; num.textContent=String(i+1).padStart(2,'0');
    b.append(num, document.createTextNode(slide.querySelector('h1').innerText.replace(/\n/g,' ')));
    b.addEventListener('click', () => { wasPlaying=false; go(i); });
    li.append(b); chapterList.append(li);
    slide.querySelectorAll('.content > *').forEach((el,j) => el.style.setProperty('--reveal', Math.min(j, 6)));
    slide.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', event => {
      event.preventDefault(); const target=slides.findIndex(s => '#'+s.id===a.getAttribute('href')); if(target>=0)go(target);
    }));
    if (i === 0) slide.querySelector('.nav a').textContent = 'Start →';
    slide.querySelector('.content').addEventListener('pointerdown', e => {
      if(e.target.closest('button,a,summary,details') || e.button!==0)return;
      pointer={x:e.clientX,y:e.clientY,id:e.pointerId,t:performance.now()};
    });
    slide.querySelector('.content').addEventListener('pointerup', e => {
      if (!pointer || pointer.id!==e.pointerId)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,delta=performance.now()-pointer.t;
      pointer=null;
      if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.3) go(current+(dx<0?1:-1));
      else if(Math.abs(dx)<10 && Math.abs(dy)<10 && delta<350 && !window.getSelection()?.toString()){
        const bounds=slide.getBoundingClientRect(), ratio=(e.clientX-bounds.left)/bounds.width;
        if(ratio<.15)go(current-1);else if(ratio>.85)go(current+1);
      }
    });
    slide.querySelector('.content').addEventListener('pointercancel',()=>pointer=null);
  });
  chapterDialog.querySelector('.close-chapters').addEventListener('click',()=>chapterDialog.close());
  chapterDialog.addEventListener('close',()=>{ if(wasPlaying){wasPlaying=false;toggle();} });
  document.addEventListener('keydown', e => {
    if(chapterDialog.open || e.target.closest('button,a,input,textarea'))return;
    if(['ArrowRight','PageDown'].includes(e.key)){e.preventDefault();go(current+1);}
    else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(current-1);}
    else if(e.key==='Home'){e.preventDefault();go(0);}
    else if(e.key==='End'){e.preventDefault();go(slides.length-1);}
    else if(e.key===' '){e.preventDefault();toggle();}
  });
  window.addEventListener('hashchange',()=>go(readIndex(),{historyUpdate:false}));
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing)stop();});
  document.documentElement.classList.add('js');
  go(readIndex(), {historyUpdate:false});
})();
