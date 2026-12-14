import {displayDate, duration, escapeHtml, goldDifference, goldDifferenceTitle, number, roleInitials, roleNames} from './formatters.js';
import {timelineChart} from './charts.js';

const results = document.querySelector('#results');
let matches = [];
let championCatalogPromise;

async function championCatalog() {
  if (!championCatalogPromise) {
    championCatalogPromise = (async () => {
      const versions = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
      if (!versions.ok) throw new Error('Could not load champion portraits.');
      const [version] = await versions.json();
      const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);
      if (!response.ok) throw new Error('Could not load champion portraits.');
      const {data} = await response.json();
      return Object.values(data).reduce((catalog, champion) => {
        catalog[champion.key] = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champion.image.full}`;
        return catalog;
      }, {});
    })().catch(() => ({}));
  }
  return championCatalogPromise;
}

function matchCard(match, portraits, index) {
  const kda = match.deaths === 0 ? 'Perfect' : ((match.kills + match.assists) / match.deaths).toFixed(2);
  const champion = escapeHtml(match.champion);
  const role = roleNames[match.role] || 'Role unavailable';
  const portrait = portraits[match.champion_id]
    ? `<img src="${portraits[match.champion_id]}" alt="${champion}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="champ-fallback">${champion.slice(0,2).toUpperCase()}</span>`
    : `<span>${champion.slice(0,2).toUpperCase()}</span>`;
  const damage = match.damage_to_champions == null ? '—' : number(match.damage_to_champions);
  const rivalDamage = match.opponent_damage_to_champions == null ? '—' : number(match.opponent_damage_to_champions);
  const roleIcon = roleInitials[match.role] || '?';
  return `<article class="match ${match.win ? '' : 'loss'}" data-match-index="${index}">
    <div class="match-top"><div class="champ">${portrait}</div>
      <div class="match-name"><strong>${champion}</strong><small>${duration(match.minutes)} · ${number(match.cs)} CS</small></div>
      <div class="match-meta"><span class="role-badge"><i class="role-icon" aria-hidden="true">${roleIcon}</i>${escapeHtml(role)}</span><span>${escapeHtml(displayDate(match.game_start))}</span></div>
      <span class="result">${match.win ? 'VICTORY' : 'DEFEAT'}</span></div>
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
    <div class="tips"><strong>Review prompts</strong><ul>${match.coaching.map(tip => `<li>${escapeHtml(tip)}</li>`).join('')}</ul></div>
    <details class="timeline-details" ${index === 0 ? 'open' : ''}>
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
  const portraits = await championCatalog();
  matches = data.matches;
  results.innerHTML = `<div class="player-heading"><h2>${escapeHtml(data.player)}</h2><span>RECENT RANKED SOLO/DUO</span></div>${matches.map((match, index) => matchCard(match, portraits, index)).join('')}`;
}
