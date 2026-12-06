const notice=document.getElementById('notice');
for(const link of document.querySelectorAll('[data-game]')){link.href=`./${link.dataset.game}/index.html`;}
document.getElementById('close').addEventListener('click',()=>notice.close());


for(const link of document.querySelectorAll('[data-game]'))link.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();window.mobile.navigate(link.href);});
