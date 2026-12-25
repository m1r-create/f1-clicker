const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const drivers = [
 {id:'hamilton',name:'Lewis Hamilton',flag:'🇬🇧',number:'44',team:'THE STARTING LEGEND',price:0,power:1},
 {id:'senna',name:'Ayrton Senna',flag:'🇧🇷',number:'12',team:'THE RAIN MASTER',price:12000,power:2},
 {id:'verstappen',name:'Max Verstappen',flag:'🇳🇱',number:'1',team:'WORLD CHAMPION',price:1200,power:3},
 {id:'schumacher',name:'Michael Schumacher',flag:'🇩🇪',number:'7',team:'THE RED LEGEND',price:10000,power:5},
 {id:'alonso',name:'Fernando Alonso',flag:'🇪🇸',number:'14',team:'EL PLAN',price:5000,power:7},
 {id:'leclerc',name:'Charles Leclerc',flag:'🇲🇨',number:'16',team:'THE MONÉGASQUE',price:4500,power:10},
 {id:'norris',name:'Lando Norris',flag:'🇬🇧',number:'4',team:'PAPAYA POWER',price:3000,power:14}
];
const defaults={points:0,taps:0,session:0,selected:'hamilton',owned:['hamilton'],sound:true,snow:false,music:false,claimed100:false};
let state={...defaults,...JSON.parse(localStorage.getItem('f1clicker')||'{}')};
function save(){localStorage.setItem('f1clicker',JSON.stringify(state));}
function current(){return drivers.find(d=>d.id===state.selected)||drivers[0]}
function fmt(n){return Math.floor(n).toLocaleString('ru-RU')}
function toast(s){const el=document.getElementById('toast');el.textContent=s;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),1800)}
function render(){
 const d=current();
 document.getElementById('balance').textContent=fmt(state.points);
 document.getElementById('driverFlag').textContent=d.flag;
 document.getElementById('driverName').innerHTML=d.name.split(' ').map(x=>x.toUpperCase()).join('<br>');
 document.getElementById('driverTeam').textContent=d.team;
 document.getElementById('driverNumber').textContent=d.number;
 document.getElementById('tapPower').textContent='+'+d.power;
 document.getElementById('tapValue').textContent=d.power;
 document.getElementById('allTaps').textContent=fmt(state.taps);
 document.getElementById('profileName').textContent=d.name;
 document.getElementById('profileId').textContent=tg?.initDataUnsafe?.user?.username ? '@'+tg.initDataUnsafe.user.username : 'Local player';
 document.getElementById('profilePoints').textContent=fmt(state.points);
 document.getElementById('profileTaps').textContent=fmt(state.taps);
 document.getElementById('profileDrivers').textContent=state.owned.length;
 document.getElementById('profileSession').textContent=fmt(state.session);
 document.getElementById('musicToggle').checked=state.music;
 document.getElementById('soundToggle').checked=state.sound;
 document.getElementById('snowToggle').checked=state.snow;
 document.getElementById('snow').classList.toggle('on',state.snow);
 document.getElementById('driverList').innerHTML=drivers.map(x=>{
  const has=state.owned.includes(x.id), selected=state.selected===x.id;
  return `<div class="driver-item"><div class="driver-emblem">${x.flag}</div><div class="meta"><b>${x.name}</b><small>⚡ +${x.power} за тап ${selected?' · ВЫБРАН':''}</small></div>${has?`<button class="small-btn" data-select="${x.id}">${selected?'ВЫБРАН':'ВЫБРАТЬ'}</button>`:`<button class="small-btn" data-buy="${x.id}">${fmt(x.price)} 🪙</button>`}</div>`
 }).join('');
}
let lastTap=0, recent=[];
document.getElementById('tapButton').addEventListener('click',()=>{
 const now=Date.now();
 // Basic client-side rate limiting for demo only; server validation is required for real anti-cheat.
 if(now-lastTap<90)return;
 lastTap=now; recent=recent.filter(t=>now-t<1000);recent.push(now);
 if(recent.length>12){toast('Слишком быстро! Сделай паузу.');return;}
 const p=current().power;state.points+=p;state.taps++;state.session+=p;save();render();
 if(state.sound)beep();
});
document.getElementById('driverList').addEventListener('click',e=>{
 const buy=e.target.dataset.buy, sel=e.target.dataset.select;
 if(buy){const d=drivers.find(x=>x.id===buy);if(state.points<d.price){toast('Пока не хватает очков');return;}state.points-=d.price;state.owned.push(buy);state.selected=buy;toast('Гонщик открыт! 🏆');save();render();}
 if(sel){state.selected=sel;toast('Гонщик выбран');save();render();}
});
document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>{
 document.querySelectorAll('.nav-btn').forEach(x=>x.classList.toggle('active',x===b));
 document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===b.dataset.page));
}));
function beep(){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=620;g.gain.value=.035;o.start();o.stop(c.currentTime+.045);o.onended=()=>c.close()}catch(e){}}
['musicToggle','soundToggle','snowToggle'].forEach(id=>document.getElementById(id).addEventListener('change',e=>{
 const key={musicToggle:'music',soundToggle:'sound',snowToggle:'snow'}[id];state[key]=e.target.checked;save();render();
 if(key==='music'&&state.music&&!audioUrl)toast('Добавь свой аудиофайл ниже');
}));
let audioUrl=null,audio=null,musicTimer=null;
document.getElementById('audioFile').addEventListener('change',e=>{
 const file=e.target.files[0];if(!file)return;
 if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(file);
 if(audio)audio.pause();state.music=true;document.getElementById('musicToggle').checked=true;save();playLoop();toast('Музыка добавлена');
});
function playLoop(){if(!audioUrl||!state.music)return;if(musicTimer)clearTimeout(musicTimer);audio=new Audio(audioUrl);audio.volume=.55;audio.onended=()=>{if(state.music)musicTimer=setTimeout(playLoop,6000)};audio.play().catch(()=>toast('Нажми ещё раз, чтобы разрешить звук'))}
document.getElementById('musicToggle').addEventListener('change',e=>{if(!e.target.checked){if(audio)audio.pause();if(musicTimer)clearTimeout(musicTimer)}else if(audioUrl)playLoop()});
document.getElementById('channelTask').addEventListener('click',()=>toast('Сначала настрой ссылку на свой канал'));
document.getElementById('claimTaps').addEventListener('click',()=>{
 if(state.claimed100){toast('Награда уже получена');return;}
 if(state.taps<100){toast('Нужно сделать 100 тапов');return;}
 state.claimed100=true;state.points+=100;save();render();toast('+100 очков! 🎉');
});
document.getElementById('resetButton').addEventListener('click',()=>{
 if(confirm('Сбросить весь прогресс на этом устройстве?')){state={...defaults,owned:['hamilton']};save();render();toast('Прогресс сброшен');}
});
function makeSnow(){const root=document.getElementById('snow');for(let i=0;i<24;i++){const f=document.createElement('span');f.className='flake';f.textContent='❄';f.style.left=Math.random()*100+'%';f.style.fontSize=(8+Math.random()*10)+'px';f.style.animationDuration=(6+Math.random()*9)+'s';f.style.animationDelay=(-Math.random()*12)+'s';root.appendChild(f)}}
makeSnow();render();
