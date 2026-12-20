'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { updateLastmod } = require('./verified-lastmod.cjs');
const xml = '<urlset><url><loc>https://a.test/</loc><lastmod>2026-05-01</lastmod></url><url><loc>https://a.test/b</loc><lastmod>2026-12-19</lastmod></url><url><loc>https://a.test/c</loc></url><url><loc>https://a.test/d</loc><lastmod>2026-01-01</lastmod></url></urlset>';
test('only verified revisions change, newer dates and other entries survive; idempotent', () => {
  const dates = new Map([['https://a.test/','2026-12-18'],['https://a.test/b','2026-12-18'],['https://a.test/c','2026-12-16']]);
  const r = updateLastmod(xml, dates);
  assert.equal(r.updated, 2);
  assert.match(r.xml, /<loc>https:\/\/a.test\/<\/loc><lastmod>2026-12-18/);
  assert.match(r.xml, /<loc>https:\/\/a.test\/b<\/loc><lastmod>2026-12-19/);
  assert.match(r.xml, /<loc>https:\/\/a.test\/c<\/loc><lastmod>2026-12-16/);
  assert.match(r.xml, /<loc>https:\/\/a.test\/d<\/loc><lastmod>2026-01-01/);
  assert.deepEqual(updateLastmod(r.xml, dates), {xml:r.xml,updated:0});
});
test('unknown revision URLs and duplicate entries fail closed', () => {
  assert.throws(() => updateLastmod(xml,new Map([['https://a.test/missing','2026-12-18']])));
  assert.throws(() => updateLastmod(xml.replace('</urlset>','<url><loc>https://a.test/</loc></url></urlset>'),new Map([['https://a.test/','2026-12-18']])));
});
