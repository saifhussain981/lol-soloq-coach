import {displayDate, duration, escapeHtml, goldDifference, goldDifferenceTitle, number, roleNames} from './formatters.js';
import {timelineChart} from './charts.js';

const results = document.querySelector('#results');
let matches = [];
let assetsPromise;
const roleIconUrls = {
  TOP:'position-top.svg', JUNGLE:'position-jungle.svg', MIDDLE:'position-middle.svg',
  BOTTOM:'position-bottom.svg', UTILITY:'position-utility.svg', SUPPORT:'position-utility.svg'
};
const roleIconBase = 'https://raw.communitydragon.org/pbe/plugins/rcp-fe-lol-static-assets/global/default/svg/';

function roleIcon(role, label) {
  const icon = roleIconUrls[role];
  return icon ? `<img class="role-icon" src="${roleIconBase}${icon}" alt="${escapeHtml(label)}" title="${escapeHtml(label)}">` : '';
}

async function gameAssets() {
  if (!assetsPromise) {
    assetsPromise = (async () => {
      const versions = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      if (!versions.ok) throw new Error('Could not load game images.');
      const [version] = await versions.json();
      const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);
      if (!response.ok) throw new Error('Could not load champion images.');
      const {data} = await response.json();
      const champions = Object.values(data).reduce((catalog, champion) => {
        catalog[champion.key] = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champion.image.full}`;
        return catalog;
      }, {});
      return {champions, itemBaseUrl:`https://ddragon.leagueoflegends.com/cdn/${version}/img/item/`};
    })().catch(() => ({champions:{}, itemBaseUrl:''}));
  }
  return assetsPromise;
}

function championImage(championId, name, assets) {
  const src = assets.champions[championId];
  const fallback = `<span class="score-champion-fallback">${escapeHtml(name.slice(0,2).toUpperCase())}</span>`;
  return src ? `<img class="score-champion" src="${src}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">${fallback}` : fallback;
}

function itemSlots(items, itemBaseUrl) {
  return `<span class="score-items">${items.map(item => item && itemBaseUrl
    ? `<img src="${itemBaseUrl}${item}.png" alt="Item ${item}" title="Item ${item}" loading="lazy" onerror="this.classList.add('item-missing')">`
    : '<i class="item-empty" aria-hidden="true"></i>').join('')}</span>`;
}

function scoreboard(match, assets) {
  return (match.scoreboard || []).map(team => `<section class="team-scoreboard ${team.win ? 'team-win' : ''}">
    <header class="team-scoreboard-heading"><strong>${team.kills} kills</strong></header>
    <div class="scoreboard-players">${team.players.map(player => {
        const name = escapeHtml(player.riot_id);
        const champion = escapeHtml(player.champion);
        const role = roleNames[player.role] || 'Role unavailable';
        return `<div class="score-row ${player.is_player ? 'your-player' : ''}">
          <span class="score-player">${championImage(player.champion_id, player.champion, assets)}<span class="score-player-name"><strong>${name}</strong><small>${roleIcon(player.role, role)}${champion}</small></span></span>
          ${itemSlots(player.items, assets.itemBaseUrl)}
          <span class="score-kda">${player.kills} / ${player.deaths} / ${player.assists}<small>K / D / A</small></span>
          <span class="score-stat">${number(player.cs)}<small>CS</small></span><span class="score-stat">${number(player.gold)}<small>Gold</small></span>
          <span class="score-stat">${number(player.damage)}<small>Damage</small></span><span class="score-stat">${number(player.vision)}<small>Vision</small></span>
        </div>`;
      }).join('')}</div>
  </section>`).join('');
}

function matchCard(match, assets, index) {
  const kda = match.deaths === 0 ? 'Perfect' : ((match.kills + match.assists) / match.deaths).toFixed(2);
  const champion = escapeHtml(match.champion);
  const role = roleNames[match.role] || 'Role unavailable';
  const damage = match.damage_to_champions == null ? 'N/A' : number(match.damage_to_champions);
  const rivalDamage = match.opponent_damage_to_champions == null ? 'N/A' : number(match.opponent_damage_to_champions);
  return `<article class="match ${match.win ? '' : 'loss'}" data-match-index="${index}">
    <header class="scoreboard-match-heading"><span>${escapeHtml(displayDate(match.game_start))}</span><strong class="result">${match.win ? 'VICTORY' : 'DEFEAT'}</strong></header>
    <div class="endgame-scoreboard">${scoreboard(match, assets)}</div>
    <details class="review-details">
      <summary>Review prompts</summary>
      <div class="tips"><ul>${match.coaching.map(tip => `<li>${escapeHtml(tip)}</li>`).join('')}</ul></div>
    </details>
    <details class="review-details advanced-details">
      <summary>Advanced stats</summary>
      <div class="match-review-heading">
        <div class="champ">${championImage(match.champion_id, match.champion, assets)}</div>
        <div><strong>${champion}</strong><small><span class="role-badge">${roleIcon(match.role, role)}${escapeHtml(role)}</span> · ${duration(match.minutes)} · ${number(match.cs)} CS</small></div>
      </div>
      <div class="stats">
        <div class="stat"><b>${match.kills} / ${match.deaths} / ${match.assists}</b><span>K / D / A</span></div>
        <div class="stat"><b>${kda}</b><span>KDA ratio</span></div>
        <div class="stat"><b>${number(match.gold_earned)}</b><span>Gold earned</span></div>
        <div class="stat"><b>${damage}</b><span>Damage to champs</span><small class="stat-comparison">Role rival: ${rivalDamage}</small></div>
        <div class="stat" title="${escapeHtml(goldDifferenceTitle(10)(match.gold_diff_10_at))}"><b>${goldDifference(match.gold_diff_10)}</b><span>Gold vs role @10m</span></div>
        <div class="stat" title="${escapeHtml(goldDifferenceTitle(15)(match.gold_diff_15_at))}"><b>${goldDifference(match.gold_diff_15)}</b><span>Gold vs role @15m</span></div>
        <div class="stat"><b>${match.cs_per_min}</b><span>CS / minute</span></div>
        <div class="stat"><b>${match.vision_score}</b><span>Vision score</span></div>
      </div>
    </details>
    <details class="timeline-details chart-details">
      <summary>Explore timeline charts</summary>
      <div class="chart-controls" role="group" aria-label="Choose timeline metric">
        <button type="button" data-chart-choice="gold" aria-pressed="true">Gold</button>
        <button type="button" data-chart-choice="damage" aria-pressed="false">Damage</button>
        <button type="button" data-chart-choice="cs" aria-pressed="false">CS</button>
        <button type="button" data-chart-choice="xp" aria-pressed="false">XP</button>
      </div>
      <div class="timeline-chart">${timelineChart(match, 'gold')}</div>
    </details>
  </article>`;
}

results.addEventListener('click', event => {
  const choice = event.target.closest('[data-chart-choice]');
  if (!choice) return;
  const card = choice.closest('.match');
  const match = matches[Number(card.dataset.matchIndex)];
  if (!match) return;
  card.querySelectorAll('[data-chart-choice]').forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
  card.querySelector('.timeline-chart').innerHTML = timelineChart(match, choice.dataset.chartChoice);
});

export async function renderMatches(data) {
  const assets = await gameAssets();
  matches = data.matches;
  results.innerHTML = `<div class="player-heading"><h2>${escapeHtml(data.player)}</h2><span>RECENT RANKED SOLO/DUO</span></div>${matches.map((match, index) => matchCard(match, assets, index)).join('')}`;
}
