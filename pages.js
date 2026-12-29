'use strict';

function bindNav(){
  const nav = document.getElementById('nav');
  if(!nav) return;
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
    gsap.from(el, {y:18, duration:0.8, ease:'expo.out',
      scrollTrigger:{trigger:el, start:'top 90%'}});
  });
}

boot();
