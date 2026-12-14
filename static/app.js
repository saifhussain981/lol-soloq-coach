import './theme.js';
import {renderMatches} from './match-cards.js';

const form = document.querySelector('#lookup-form');
const statusLine = document.querySelector('#status');
const results = document.querySelector('#results');
const button = document.querySelector('#submit-button');

form.addEventListener('submit', async event => {
  event.preventDefault();
  results.innerHTML = '';
  statusLine.className = 'status';
  statusLine.textContent = 'Looking up your ranked solo/duo matches...';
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
    await renderMatches(data);
  } catch (error) {
    statusLine.className = 'status error';
    statusLine.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
