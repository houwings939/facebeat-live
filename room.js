import {moves} from './moves.js';
const $=id=>document.getElementById(id);
const fans=['麦芽糖','橘子汽水','阿九','半颗栗子','盐汽水','小竹'];
const chatter=['来了来了，蹲个前排','准备好截表情包了','歪头那拍我也想试','跟着鼓点一起玩','想看这局的四格！','电眼那拍抓到了！'];
let cursor=0,likes=1286;
function message(name,line,kind=''){
  const row=document.createElement('div');row.className='chatline '+kind;
  const user=document.createElement('b');user.textContent=name;
  row.append(user,document.createTextNode(line));$('chat').append(row);
  while($('chat').children.length>3)$('chat').firstElementChild.remove();
}
function floatMark(mark){
  if($('floatfx').childElementCount>=8)$('floatfx').firstElementChild.remove();
  const n=document.createElement('span');n.className='heart-pop';n.textContent=mark;
  n.style.right=(5+Math.random()*12)+'%';$('floatfx').append(n);n.addEventListener('animationend',()=>n.remove(),{once:true});
}
function audienceTick(){
  if(document.hidden)return;
  message(fans[cursor%fans.length],chatter[cursor%chatter.length]);cursor++;
  $('viewers').textContent=String(128+[1,3,2,5,4,0][cursor%6]);
}
moves.forEach(m=>{
  const el=document.createElement('div');el.className='catalog-item';
  const img=new Image();img.src='assets/'+m.id+'.png';img.alt='';
  const label=document.createElement('b');label.textContent=m.title;
  const small=document.createElement('small');small.textContent=m.help;label.append(small);
  el.append(img,label);$('catalog').append(el);$('guideitems').append(el.cloneNode(true));
});
message('麦芽糖','来了来了，蹲个前排');message('橘子汽水','今天打哪首？我想听康康！');
const timer=setInterval(audienceTick,6200);
window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
$('follow').onclick=()=>{const following=$('follow').getAttribute('aria-pressed')!=='true';$('follow').setAttribute('aria-pressed',String(following));$('follow').textContent=following?'已关注':'＋关注';};
$('like').onclick=()=>{$('likes').textContent='♥ '+(++likes).toLocaleString('en-US');floatMark('♥');};
$('gift').onclick=()=>{message('我','送出 加油鼓 ×1','gift');floatMark('🥁');};
$('chatbar').onsubmit=e=>{e.preventDefault();const input=$('comment');if(input.value.trim())message('我',input.value.trim());input.value='';input.blur();};
$('audience').onclick=()=>{$('names').textContent=fans.join('　·　');$('roster').showModal();};
$('closeroster').onclick=()=>$('roster').close();
document.addEventListener('facebeat:round',e=>message('麦芽糖','开局！跟着《'+e.detail.song+'》打鼓'));
document.addEventListener('facebeat:grade',e=>{
  const {combo,grade,title}=e.detail;
  if(combo>0&&combo%4===0){message('阿九',combo+' 连击！'+title+' 卡准了');floatMark('♥');}
  else if(grade==='MISS'&&title==='电眼放送')message('小竹','眨一只眼就行～');
});
document.addEventListener('facebeat:finish',e=>message('橘子汽水','四格出炉！最高 '+e.detail.combo+' 连击'));
$('guide').onclick=()=>$('moveguide').showModal();
$('closeguide').onclick=()=>$('moveguide').close();

