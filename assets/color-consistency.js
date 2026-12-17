/* color-consistency-v1: shared anhdev_theme across store/admin/seller */
(function(){
 var KEY='anhdev_theme';
 function saved(){try{var t=localStorage.getItem(KEY);return t==='light'||t==='dark'?t:null}catch(e){return null}}
 function system(){return window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}
 function apply(t,save){document.documentElement.setAttribute('data-theme',t);
   if(save){try{localStorage.setItem(KEY,t)}catch(e){}}
   var l=document.getElementById('themeLight'),d=document.getElementById('themeDark');
   if(l)l.classList.toggle('on',t==='light'); if(d)d.classList.toggle('on',t==='dark');}
 apply(saved()||system(),false);
 function toggle(){apply(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark',true)}
 document.addEventListener('DOMContentLoaded',function(){
   var b=document.getElementById('themeBtn');
   if(b){b.addEventListener('click',function(e){e.stopImmediatePropagation();toggle()},true)}
   if(/seller\.html/.test(location.pathname)&&!document.getElementById('adThemeToggle')){
     var btn=document.createElement('button');btn.id='adThemeToggle';btn.type='button';
     btn.className='ad-theme-toggle';btn.setAttribute('aria-label','Đổi giao diện sáng/tối');
     btn.textContent='◐';btn.addEventListener('click',toggle);
     var host=document.querySelector('.header-inner,.site-header,header');
     if(host)host.appendChild(btn);
   }
   apply(document.documentElement.getAttribute('data-theme')||saved()||system(),false);
 });
 window.addEventListener('storage',function(e){if(e.key===KEY&&(e.newValue==='light'||e.newValue==='dark'))apply(e.newValue,false)});
 if(window.matchMedia){var mq=matchMedia('(prefers-color-scheme: dark)');
   var on=function(){if(!saved())apply(system(),false)};
   if(mq.addEventListener)mq.addEventListener('change',on);else if(mq.addListener)mq.addListener(on);}
})();
