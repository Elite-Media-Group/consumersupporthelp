'use strict';
const rows = require('./aeo-pilot.json').pairs;
const date = '2026-12-27';
const byRoute = new Map(rows.map(row => [row.route, row]));
const controls = new Set(rows.map(row => row.control));
if (rows.length !== 10 || byRoute.size !== 10 || controls.size !== 10 || [...controls].some(r => byRoute.has(r))) throw Error('Invalid AEO cohort');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(route, sectionClass) {
 const row = byRoute.get(route);
 if (!row) return '';
 if (!row.url.startsWith('https://')) throw Error('Invalid source URL '+route);
 return '<section class="'+esc(sectionClass)+'" id="aeo-local-answer"><h2>'+esc(row.question)+'</h2><p>'+esc(row.answer)+'</p><p>'+esc(row.next)+'</p><p>Source: <a href="'+esc(row.url)+'">'+esc(row.label)+'</a> · checked <time datetime="'+date+'">December 27, 2026</time>.</p></section>';
}
module.exports = { rows, byRoute, controls, date, render };
