'use strict';

function bindNav(){
  const nav = document.getElementById('nav');
  if(!nav) return;
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, {passive:true});
  onScroll();
}

function revealWithoutGsap(){
  document.querySelectorAll('.rv').forEach(el => {
    el.style.opacity = '1';
    el.style.transform = 'none';
  });
}

function loadScript(src){
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function boot(){
  bindNav();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    revealWithoutGsap();
    return;
  }
  try{
    await loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js');
    await loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js');
  }catch(e){
    revealWithoutGsap();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray('.rv').forEach(el => {
    gsap.from(el, {y:36, opacity:0, duration:1, ease:'expo.out',
      scrollTrigger:{trigger:el, start:'top 86%'}});
  });
}

boot();
