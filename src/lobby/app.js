const notice=document.getElementById('notice');
for(const link of document.querySelectorAll('[data-game]')){link.href=`./${link.dataset.game}/index.html`;}
document.getElementById('close').addEventListener('click',()=>notice.close());
document.getElementById('year').textContent=new Date().getFullYear();
