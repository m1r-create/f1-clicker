const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const CHANNEL_URL = 'https://t.me/telegram';

const drivers = [
  { id: 'hamilton', name: 'Lewis Hamilton', flag: '🇬🇧', number: '44', team: 'THE STARTING LEGEND', price: 0, power: 1 },
  { id: 'senna', name: 'Ayrton Senna', flag: '🇧🇷', number: '12', team: 'THE RAIN MASTER', price: 500, power: 2 },
  { id: 'verstappen', name: 'Max Verstappen', flag: '🇳🇱', number: '1', team: 'WORLD CHAMPION', price: 1200, power: 4 },
  { id: 'schumacher', name: 'Michael Schumacher', flag: '🇩🇪', number: '7', team: 'THE RED LEGEND', price: 2500, power: 6 },
  { id: 'alonso', name: 'Fernando Alonso', flag: '🇪🇸', number: '14', team: 'EL PLAN', price: 4500, power: 9 },
  { id: 'leclerc', name: 'Charles Leclerc', flag: '🇲🇨', number: '16', team: 'THE MONÉGASQUE', price: 7500, power: 13 },
  { id: 'norris', name: 'Lando Norris', flag: '🇬🇧', number: '4', team: 'PAPAYA POWER', price: 12000, power: 18 }
];

const upgradesConfig = [
  { id: 'aero', name: 'Аэродинамика', icon: '🪽', desc: '+1 к силе каждого тапа', basePrice: 150, mult: 1.65 },
  { id: 'engine', name: 'Силовая установка', icon: '⚙️', desc: '+2 очка в секунду (авто)', basePrice: 250, mult: 1.75 },
  { id: 'tank', name: 'Топливный бак', icon: '⛽', desc: '+250 к запасу топлива', basePrice: 200, mult: 1.6 }
];

const leagues = [
  { min: 0, title: 'КАРТИНГ' },
  { min: 1000, title: 'ФОРМУЛА-3' },
  { min: 5000, title: 'ФОРМУЛА-2' },
  { min: 15000, title: 'НОВИЧОК F1' },
  { min: 50000, title: 'ЧЕМПИОН МИРА' }
];

const defaults = {
  points: 0,
  taps: 0,
  bestSession: 0,
  selected: 'hamilton',
  owned: ['hamilton'],
  upgrades: { aero: 0, engine: 0, tank: 0 },
  fuel: 500,
  sound: true,
  haptic: true,
  snow: false,
  music: false,
  claimed100: false,
  claimed5k: false,
  claimedChannel: false
};

let state = { ...defaults, ...JSON.parse(localStorage.getItem('f1clicker_v2') || '{}') };
state.upgrades = { ...defaults.upgrades, ...(state.upgrades || {}) };

let currentSessionScore = 0;
let drsActive = false;
let drsAvailable = false;
let drsTimeout = null;

function save() {
  localStorage.setItem('f1clicker_v2', JSON.stringify(state));
}

function currentDriver() {
  return drivers.find(d => d.id === state.selected) || drivers[0];
}

function getMaxFuel() {
  return 500 + state.upgrades.tank * 250;
}

function getBaseTapPower() {
  return currentDriver().power + state.upgrades.aero;
}

function getTapPower() {
  return getBaseTapPower() * (drsActive ? 3 : 1);
}

function getPassiveIncome() {
  return state.upgrades.engine * 2;
}

function getLeague() {
  let current = leagues[0];
  for (const l of leagues) {
    if (state.points >= l.min) current = l;
  }
  return current.title;
}

function fmt(n) {
  return Math.floor(n).toLocaleString('ru-RU');
}

function haptic(style = 'light') {
  if (!state.haptic) return;
  try {
    tg?.HapticFeedback?.impactOccurred(style);
  } catch (e) {}
}

function toast(s) {
  const el = document.getElementById('toast');
  el.textContent = s;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1800);
}

function spawnFloatingText(x, y, text, isDrs) {
  const el = document.createElement('div');
  el.className = 'floating-score' + (isDrs ? ' drs' : '');
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 750);
}

function getUpgradePrice(u) {
  const lvl = state.upgrades[u.id] || 0;
  return Math.floor(u.basePrice * Math.pow(u.mult, lvl));
}

function render() {
  const d = currentDriver();
  const maxFuel = getMaxFuel();
  if (state.fuel > maxFuel) state.fuel = maxFuel;

  const league = getLeague();
  const power = getTapPower();
  const passive = getPassiveIncome();

  document.getElementById('balance').textContent = fmt(state.points);
  document.getElementById('leagueTitle').textContent = 'ЛИГА: ' + league;
  document.getElementById('passiveIncome').textContent = `+${fmt(passive)} / СЕК`;

  document.getElementById('driverFlag').textContent = d.flag;
  document.getElementById('driverName').innerHTML = d.name.split(' ').map(x => x.toUpperCase()).join('<br>');
  document.getElementById('driverTeam').textContent = d.team;
  document.getElementById('driverNumber').textContent = d.number;

  document.getElementById('fuelText').textContent = `${Math.floor(state.fuel)} / ${maxFuel}`;
  document.getElementById('fuelFill').style.width = Math.min(100, (state.fuel / maxFuel) * 100) + '%';

  const tapBtn = document.getElementById('tapButton');
  tapBtn.classList.toggle('drs-active', drsActive);
  document.getElementById('tapLabel').textContent = drsActive ? '⚡ DRS BOOST x3!' : 'TAP TO RACE';
  document.getElementById('tapPower').textContent = '+' + power;
  document.getElementById('tapValue').textContent = power;
  document.getElementById('allTaps').textContent = fmt(state.taps);

  const tgUser = tg?.initDataUnsafe?.user;
  const displayName = tgUser
    ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ')
    : d.name;
  const subTag = tgUser?.username ? '@' + tgUser.username : `Пилот: ${d.name}`;

  document.getElementById('profileLeague').textContent = 'ЛИГА: ' + league;
  document.getElementById('profileName').textContent = displayName;
  document.getElementById('profileId').textContent = subTag;
  document.getElementById('profilePoints').textContent = fmt(state.points);
  document.getElementById('profileTaps').textContent = fmt(state.taps);
  document.getElementById('profileDrivers').textContent = state.owned.length;
  document.getElementById('profileSession').textContent = fmt(state.bestSession);

  document.getElementById('taskTapsProgress').textContent = Math.min(100, state.taps);
  document.getElementById('claimTaps').disabled = state.claimed100;
  document.getElementById('claimTaps').textContent = state.claimed100 ? 'ГОТОВО' : 'ЗАБРАТЬ';
  document.getElementById('claim5k').disabled = state.claimed5k;
  document.getElementById('claim5k').textContent = state.claimed5k ? 'ГОТОВО' : 'ЗАБРАТЬ';
  document.getElementById('channelTask').disabled = state.claimedChannel;
  document.getElementById('channelTask').textContent = state.claimedChannel ? 'ГОТОВО' : 'ОТКРЫТЬ';

  document.getElementById('hapticToggle').checked = state.haptic;
  document.getElementById('musicToggle').checked = state.music;
  document.getElementById('soundToggle').checked = state.sound;
  document.getElementById('snowToggle').checked = state.snow;
  document.getElementById('snow').classList.toggle('on', state.snow);

  document.getElementById('garageList').innerHTML = upgradesConfig.map(u => {
    const lvl = state.upgrades[u.id] || 0;
    const price = getUpgradePrice(u);
    return `
      <div class="driver-item">
        <div class="driver-emblem">${u.icon}</div>
        <div class="meta">
          <b>${u.name} · Ур. ${lvl}</b>
          <small>${u.desc}</small>
        </div>
        <button class="small-btn" data-upgrade="${u.id}">${fmt(price)} 🪙</button>
      </div>
    `;
  }).join('');

  document.getElementById('driverList').innerHTML = drivers.map(x => {
    const has = state.owned.includes(x.id);
    const selected = state.selected === x.id;
    return `
      <div class="driver-item">
        <div class="driver-emblem">${x.flag}</div>
        <div class="meta">
          <b>${x.name}</b>
          <small>⚡ +${x.power} к базе тапа ${selected ? ' · ВЫБРАН' : ''}</small>
        </div>
        ${has
          ? `<button class="small-btn" data-select="${x.id}" ${selected ? 'disabled' : ''}>${selected ? 'ВЫБРАН' : 'ВЫБРАТЬ'}</button>`
          : `<button class="small-btn" data-buy="${x.id}">${fmt(x.price)} 🪙</button>`}
      </div>
    `;
  }).join('');
}

let lastTap = 0;
document.getElementById('tapButton').addEventListener('pointerdown', e => {
  const now = Date.now();
  if (now - lastTap < 65) return;
  lastTap = now;

  const power = getTapPower();
  const fuelCost = getBaseTapPower();

  if (state.fuel < fuelCost) {
    haptic('heavy');
    toast('⛽ Закончилось топливо! Подожди восстановления.');
    return;
  }

  state.fuel -= fuelCost;
  state.points += power;
  state.taps++;
  currentSessionScore += power;
  if (currentSessionScore > state.bestSession) {
    state.bestSession = currentSessionScore;
  }

  haptic(drsActive ? 'medium' : 'light');
  if (state.sound) beep(drsActive ? 840 : 620);

  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX || rect.left + rect.width / 2;
  const y = e.clientY || rect.top + rect.height / 2;
  spawnFloatingText(x, y, `+${power}`, drsActive);

  save();
  render();
});

const drsBtn = document.getElementById('drsButton');
function scheduleDrs() {
  const delay = 25000 + Math.random() * 25000;
  setTimeout(() => {
    if (!drsActive && !drsAvailable) {
      drsAvailable = true;
      drsBtn.classList.remove('hidden');
      haptic('medium');
      drsTimeout = setTimeout(() => {
        drsAvailable = false;
        drsBtn.classList.add('hidden');
        scheduleDrs();
      }, 8000);
    }
  }, delay);
}

drsBtn.addEventListener('click', () => {
  if (!drsAvailable) return;
  clearTimeout(drsTimeout);
  drsAvailable = false;
  drsActive = true;
  drsBtn.classList.add('hidden');
  haptic('heavy');
  toast('⚡ DRS АКТИВИРОВАН НА 10 СЕКУНД!');
  render();

  setTimeout(() => {
    drsActive = false;
    toast('Зона DRS закрыта');
    render();
    scheduleDrs();
  }, 10000);
});
scheduleDrs();

document.getElementById('garageList').addEventListener('click', e => {
  const id = e.target.dataset.upgrade;
  if (!id) return;
  const u = upgradesConfig.find(x => x.id === id);
  const price = getUpgradePrice(u);
  if (state.points < price) {
    haptic('heavy');
    toast('Недостаточно очков');
    return;
  }
  state.points -= price;
  state.upgrades[id] = (state.upgrades[id] || 0) + 1;
  if (id === 'tank') state.fuel = getMaxFuel();
  haptic('medium');
  toast(`Улучшено: ${u.name} (Ур. ${state.upgrades[id]}) 🔧`);
  save();
  render();
});

document.getElementById('driverList').addEventListener('click', e => {
  const buy = e.target.dataset.buy;
  const sel = e.target.dataset.select;
  if (buy) {
    const d = drivers.find(x => x.id === buy);
    if (state.points < d.price) {
      haptic('heavy');
      toast('Пока не хватает очков');
      return;
    }
    state.points -= d.price;
    state.owned.push(buy);
    state.selected = buy;
    haptic('medium');
    toast('Гонщик открыт! 🏆');
    save();
    render();
  }
  if (sel) {
    state.selected = sel;
    haptic('light');
    toast('Гонщик выбран');
    save();
    render();
  }
});

document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav-btn').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.page').forEach(x => x.classList.toggle('active', x.id === b.dataset.page));
  haptic('light');
}));

setInterval(() => {
  const maxFuel = getMaxFuel();
  const passive = getPassiveIncome();
  let changed = false;

  if (state.fuel < maxFuel) {
    const regen = Math.max(3, Math.floor(maxFuel * 0.015));
    state.fuel = Math.min(maxFuel, state.fuel + regen);
    changed = true;
  }

  if (passive > 0) {
    state.points += passive;
    currentSessionScore += passive;
    if (currentSessionScore > state.bestSession) state.bestSession = currentSessionScore;
    changed = true;
  }

  if (changed) {
    save();
    render();
  }
}, 1000);

function beep(freq = 620) {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.frequency.value = freq;
    g.gain.value = 0.03;
    o.start();
    o.stop(c.currentTime + 0.04);
    o.onended = () => c.close();
  } catch (e) {}
}

['musicToggle', 'soundToggle', 'snowToggle', 'hapticToggle'].forEach(id => {
  document.getElementById(id).addEventListener('change', e => {
    const key = {
      musicToggle: 'music',
      soundToggle: 'sound',
      snowToggle: 'snow',
      hapticToggle: 'haptic'
    }[id];
    state[key] = e.target.checked;
    save();
    render();
    if (key === 'music' && state.music && !audioUrl) toast('Добавь свой аудиофайл ниже');
  });
});

let audioUrl = null, audio = null, musicTimer = null;
document.getElementById('audioFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = URL.createObjectURL(file);
  if (audio) audio.pause();
  state.music = true;
  document.getElementById('musicToggle').checked = true;
  save();
  playLoop();
  toast('Музыка добавлена');
});

function playLoop() {
  if (!audioUrl || !state.music) return;
  if (musicTimer) clearTimeout(musicTimer);
  audio = new Audio(audioUrl);
  audio.volume = 0.55;
  audio.onended = () => {
    if (state.music) musicTimer = setTimeout(playLoop, 6000);
  };
  audio.play().catch(() => toast('Нажми на экран, чтобы разрешить звук'));
}

document.getElementById('musicToggle').addEventListener('change', e => {
  if (!e.target.checked) {
    if (audio) audio.pause();
    if (musicTimer) clearTimeout(musicTimer);
  } else if (audioUrl) playLoop();
});

document.getElementById('channelTask').addEventListener('click', () => {
  if (state.claimedChannel) return;
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(CHANNEL_URL);
  } else {
    window.open(CHANNEL_URL, '_blank');
  }
  state.claimedChannel = true;
  state.points += 250;
  haptic('medium');
  save();
  render();
  toast('+250 очков за переход! 🎉');
});

document.getElementById('claimTaps').addEventListener('click', () => {
  if (state.claimed100) return;
  if (state.taps < 100) {
    toast('Нужно сделать 100 тапов');
    return;
  }
  state.claimed100 = true;
  state.points += 100;
  haptic('medium');
  save();
  render();
  toast('+100 очков! 🎉');
});

document.getElementById('claim5k').addEventListener('click', () => {
  if (state.claimed5k) return;
  if (state.points < 5000) {
    toast('Нужно накопить 5 000 очков');
    return;
  }
  state.claimed5k = true;
  state.points += 1000;
  haptic('medium');
  save();
  render();
  toast('+1 000 очков! 🏆');
});

document.getElementById('resetButton').addEventListener('click', () => {
  if (confirm('Сбросить весь прогресс на этом устройстве?')) {
    state = { ...defaults, owned: ['hamilton'], upgrades: { ...defaults.upgrades } };
    currentSessionScore = 0;
    save();
    render();
    toast('Прогресс сброшен');
  }
});

function makeSnow() {
  const root = document.getElementById('snow');
  for (let i = 0; i < 24; i++) {
    const f = document.createElement('span');
    f.className = 'flake';
    f.textContent = '❄';
    f.style.left = Math.random() * 100 + '%';
    f.style.fontSize = (8 + Math.random() * 10) + 'px';
    f.style.animationDuration = (6 + Math.random() * 9) + 's';
    f.style.animationDelay = (-Math.random() * 12) + 's';
    root.appendChild(f);
  }
}

makeSnow();
render();
