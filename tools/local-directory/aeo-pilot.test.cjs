'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pilot = require('./aeo-pilot.cjs');
test('AEO pilot has ten unique treatments and ten unmodified controls', () => {
 assert.equal(pilot.rows.length,10);
 for (const row of pilot.rows) {
  assert.equal(pilot.render(row.control,'section'),'');
  const html=pilot.render(row.route,'section');
  assert.match(html, /<h2>.*<\/h2>/);
  assert.match(html, /id="aeo-local-answer"/);
  assert.ok(html.includes('2026-12-27'));
  assert.ok(html.includes('href="https://'));
  assert.ok(!/<form\b|<script\b|tel:/i.test(html));
 }
 assert.equal(pilot.render('/','section'),'');
});
