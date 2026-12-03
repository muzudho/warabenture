const boxes = [...document.querySelectorAll('.helmet-card input')];
const storageKey = location.pathname.includes('helmets-v2') ? 'warabenture-helmet-shortlist-v2' : 'warabenture-helmet-shortlist';
let saved=[];
try {saved=JSON.parse(localStorage.getItem(storageKey)||'[]');} catch {}
for(const box of boxes) box.checked=Array.isArray(saved)&&saved.includes(box.value);
function update(){
  const values=boxes.filter(b=>b.checked).map(b=>b.value);
  document.querySelector('#chosen').textContent=values.length?values.map(n=>'#'+n).join('、'):'なし';
  try{localStorage.setItem(storageKey,JSON.stringify(values));}catch{}
}
for(const box of boxes)box.addEventListener('change',update);
update();
