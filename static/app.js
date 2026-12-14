const form = document.querySelector('#lookup-form');
const statusLine = document.querySelector('#status');
const results = document.querySelector('#results');
const button = document.querySelector('#submit-button');
let championCatalogPromise;

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const roleNames = {TOP:'Top', JUNGLE:'Jungle', MIDDLE:'Mid', BOTTOM:'ADC', UTILITY:'Support', SUPPORT:'Support'};

async function championCatalog() {
  if (!championCatalogPromise) {
    championCatalogPromise = (async () => {
      const versionsResponse = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      if (!versionsResponse.ok) throw new Error('Could not load champion portraits.');
      const [version] = await versionsResponse.json();
      const dataResponse = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);
      if (!dataResponse.ok) throw new Error('Could not load champion portraits.');
      const {data} = await dataResponse.json();
      return Object.values(data).reduce((catalog, champion) => {
        catalog[champion.key] = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champion.image.full}`;
        return catalog;
      }, {});
    })().catch(() => ({}));
  }
  return championCatalogPromise;
}

function displayDate(timestamp) {
  if (!timestamp) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'}).format(new Date(timestamp));
}

const number = value => new Intl.NumberFormat().format(value ?? 0);
const duration = minutes => `${Math.floor(minutes)}m`;
const goldDifference = value => value == null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${number(Math.abs(value))}g`;
const goldDifferenceTitle = minute => sample => sample == null
  ? `Same-role comparison unavailable near ${minute} minutes.`
  : `Compared with the enemy in the same role. Sampled at ${sample} minutes, within 45 seconds of ${minute}.`;

function matchCard(match, portraits) {
  const kd = match.deaths === 0 ? `${match.kills} / 0 / ${match.assists}` : `${match.kills} / ${match.deaths} / ${match.assists}`;
  const kda = match.deaths === 0 ? 'Perfect' : ((match.kills + match.assists) / match.deaths).toFixed(2);
  const champion = escapeHtml(match.champion);
  const image = portraits[match.champion_id];
  const role = roleNames[match.role] || 'Role unavailable';
  const portrait = image
    ? `<img src="${image}" alt="${champion}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="champ-fallback">${champion.slice(0,2).toUpperCase()}</span>`
    : `<span>${champion.slice(0,2).toUpperCase()}</span>`;
  return `<article class="match ${match.win ? '' : 'loss'}">
    <div class="match-top"><div class="champ">${portrait}</div>
      <div class="match-name"><strong>${champion}</strong><small>${duration(match.minutes)} · ${number(match.cs)} CS</small></div>
      <div class="match-meta"><span>${escapeHtml(role)}</span><span>${escapeHtml(displayDate(match.game_start))}</span></div>
      <span class="result">${match.win ? 'VICTORY' : 'DEFEAT'}</span></div>
    <div class="stats">
      <div class="stat"><b>${kd}</b><span>K / D / A</span></div>
      <div class="stat"><b>${kda}</b><span>KDA ratio</span></div>
      <div class="stat"><b>${number(match.gold_earned)}</b><span>Gold earned</span></div>
      <div class="stat" title="${escapeHtml(goldDifferenceTitle(10)(match.gold_diff_10_at))}"><b>${goldDifference(match.gold_diff_10)}</b><span>Gold vs role @10m</span></div>
      <div class="stat" title="${escapeHtml(goldDifferenceTitle(15)(match.gold_diff_15_at))}"><b>${goldDifference(match.gold_diff_15)}</b><span>Gold vs role @15m</span></div>
      <div class="stat"><b>${match.cs_per_min}</b><span>CS / minute</span></div>
      <div class="stat"><b>${match.vision_score}</b><span>Vision score</span></div>
    </div>
    <div class="tips"><strong>Review prompts</strong><ul>${match.coaching.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul></div>
  </article>`;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  results.innerHTML = '';
  statusLine.className = 'status';
  statusLine.textContent = 'Looking up your ranked solo/duo matches…';
  button.disabled = true;
  const params = new URLSearchParams({
    riot_id: document.querySelector('#riot-id').value.trim(),
    platform: document.querySelector('#platform').value,
    count: '5',
  });
  try {
    const response = await fetch(`/api/matches?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Could not load matches.');
    if (!data.matches.length) {
      statusLine.textContent = `No recent ranked solo/duo matches found for ${data.player}.`;
      return;
    }
    statusLine.textContent = '';
    const portraits = await championCatalog();
    results.innerHTML = `<div class="player-heading"><h2>${escapeHtml(data.player)}</h2><span>RECENT RANKED SOLO/DUO</span></div>${data.matches.map(match => matchCard(match, portraits)).join('')}`;
  } catch (error) {
    statusLine.className = 'status error';
    statusLine.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

