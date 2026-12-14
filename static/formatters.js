export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const roleNames = {TOP:'Top', JUNGLE:'Jungle', MIDDLE:'Mid', BOTTOM:'ADC', UTILITY:'Support', SUPPORT:'Support'};
export const roleInitials = {TOP:'T', JUNGLE:'J', MIDDLE:'M', BOTTOM:'A', UTILITY:'S', SUPPORT:'S'};
export const number = value => new Intl.NumberFormat().format(value ?? 0);
export const duration = minutes => `${Math.floor(minutes)}m`;
export const displayDate = timestamp => timestamp
  ? new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'}).format(new Date(timestamp))
  : 'Date unavailable';
export const goldDifference = value => value == null ? '—' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${number(Math.abs(value))}g`;
export const goldDifferenceTitle = minute => sample => sample == null
  ? `Same-role comparison unavailable near ${minute} minutes.`
  : `Compared with the enemy in the same role. Sampled at ${sample} minutes, within 45 seconds of ${minute}.`;
