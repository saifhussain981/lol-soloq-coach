import {escapeHtml, number, roleNames} from './formatters.js';

const metrics = {
  gold: {title:'Gold over time', unit:'g', player:'player_gold', opponent:'opponent_gold'},
  damage: {title:'Damage to champions', unit:'damage', player:'player_damage', opponent:'opponent_damage'},
  cs: {title:'CS over time', unit:'CS', player:'player_cs', opponent:'opponent_cs'},
  xp: {title:'Experience over time', unit:'XP', player:'player_xp', opponent:'opponent_xp'},
};

function chartLine(series, key, color, unit, maximumMinute, maximumValue, plot) {
  const segments = [];
  let current = [];
  for (const point of series) {
    const value = point[key];
    if (!Number.isFinite(value)) {
      if (current.length) segments.push(current);
      current = [];
      continue;
    }
    const x = plot.left + (point.minute / maximumMinute) * plot.width;
    const y = plot.top + plot.height - (value / maximumValue) * plot.height;
    current.push({x, y, value, minute:point.minute});
  }
  if (current.length) segments.push(current);
  return segments.map(points => {
    const path = points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
    const markers = points.map(point => {
      const label = `${point.minute.toFixed(1)} minutes: ${number(point.value)} ${unit}`;
      const tooltipX = Math.max(plot.left, Math.min(point.x - 70, plot.left + plot.width - 140));
      const tooltipY = Math.max(plot.top, point.y - 34);
      return `<g class="chart-point">
        <circle class="chart-hit" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="9" tabindex="0" aria-label="${escapeHtml(label)}"><title>${escapeHtml(label)}</title></circle>
        <circle class="chart-dot" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3" fill="${color}"/>
        <g class="chart-tooltip"><rect x="${tooltipX}" y="${tooltipY}" width="140" height="24" rx="5"/><text x="${tooltipX + 70}" y="${tooltipY + 16}" text-anchor="middle">${escapeHtml(label)}</text></g>
      </g>`;
    }).join('');
    return `<path d="${path}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><title>${points.length} timeline samples</title></path>${markers}`;
  }).join('');
}

export function timelineChart(match, metric) {
  const config = metrics[metric];
  const data = match.timeline_chart?.series || [];
  const validValues = data.flatMap(point => [point[config.player], point[config.opponent]]).filter(Number.isFinite);
  if (data.length < 2 || !validValues.length) return '<p class="chart-empty">Timeline data is unavailable for this metric.</p>';

  const lastMinute = Math.max(data[data.length - 1].minute, 1);
  const maximumValue = Math.max(...validValues) * 1.08 || 1;
  const plot = {left:54, top:16, width:636, height:166};
  const y = value => plot.top + plot.height - (value / maximumValue) * plot.height;
  const x = minute => plot.left + (minute / lastMinute) * plot.width;
  const yTicks = [0,1,2,3,4].map(step => {
    const value = maximumValue * step / 4;
    return `<line x1="${plot.left}" y1="${y(value)}" x2="${plot.left + plot.width}" y2="${y(value)}" class="chart-grid"/><text x="${plot.left - 8}" y="${y(value) + 4}" text-anchor="end" class="chart-axis">${number(Math.round(value))}</text>`;
  }).join('');
  const xTickMinutes = [0,5,10,15,20,25,30].filter(minute => minute <= lastMinute);
  if (!xTickMinutes.includes(Math.floor(lastMinute))) xTickMinutes.push(Math.floor(lastMinute));
  const xTicks = [...new Set(xTickMinutes)].sort((a,b) => a-b).map(minute =>
    `<line x1="${x(minute)}" y1="${plot.top}" x2="${x(minute)}" y2="${plot.top + plot.height}" class="chart-grid vertical"/><text x="${x(minute)}" y="${plot.top + plot.height + 20}" text-anchor="middle" class="chart-axis">${minute}m</text>`
  ).join('');
  const targetMarkers = metric === 'gold' ? [10,15].filter(minute => minute <= lastMinute).map(minute =>
    `<line x1="${x(minute)}" y1="${plot.top}" x2="${x(minute)}" y2="${plot.top + plot.height}" class="target-mark"><title>Gold comparison target: ${minute} minutes</title></line>`
  ).join('') : '';
  const objectives = (match.timeline_chart?.objectives || []).map(objective => {
    const colorClass = objective.side === 'player' ? 'for' : 'against';
    return `<line x1="${x(objective.minute)}" y1="${plot.top}" x2="${x(objective.minute)}" y2="${plot.top + plot.height}" class="objective-mark ${colorClass}"><title>${escapeHtml(objective.name)} secured by ${objective.side === 'player' ? 'your team' : 'the enemy'} at ${objective.minute.toFixed(1)}m</title></line>`;
  }).join('');

  const playerLine = chartLine(data, config.player, 'var(--chart-player)', config.unit, lastMinute, maximumValue, plot);
  const opponentLine = chartLine(data, config.opponent, 'var(--chart-opponent)', config.unit, lastMinute, maximumValue, plot);
  const lastPlayerPoint = [...data].reverse().find(point => Number.isFinite(point[config.player]));
  const lastOpponentPoint = [...data].reverse().find(point => Number.isFinite(point[config.opponent]));
  const roleLabel = roleNames[match.role] || 'same-role';
  const summary = `${lastPlayerPoint ? `You: ${number(lastPlayerPoint[config.player])} ${config.unit} at ${lastPlayerPoint.minute.toFixed(1)}m` : 'Your series unavailable'}; ${lastOpponentPoint ? `${roleLabel} opponent: ${number(lastOpponentPoint[config.opponent])} ${config.unit} at ${lastOpponentPoint.minute.toFixed(1)}m` : 'same-role opponent data unavailable'}.`;
  const targetsLegend = metric === 'gold' ? '<span><i class="legend-checkpoint"></i>10/15m check</span>' : '';

  return `<div class="chart-legend"><span><i class="legend-player"></i>You</span><span><i class="legend-opponent"></i>${escapeHtml(roleLabel)} opponent</span><span><i class="legend-objective"></i>Major objective</span>${targetsLegend}</div>
    <svg class="timeline-svg" viewBox="0 0 720 224" role="img" aria-label="${escapeHtml(config.title)} for ${escapeHtml(match.champion)}">
      <title>${escapeHtml(config.title)}</title><desc>${escapeHtml(summary)}</desc>
      ${yTicks}${xTicks}${targetMarkers}${objectives}${playerLine}${opponentLine}
    </svg><p class="chart-summary">${escapeHtml(summary)}</p>`;
}
