'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { updateLastmod } = require('./local-directory/verified-lastmod.cjs');
const origin = 'https://consumersupporthelp.com';
const date = '2026-12-20';
const legacy = /Your information is never sold or shared\.(?:\s*Elite Media Group LLC respects your privacy\.)?/gi;
const disclosure = 'Consumer Support Help is a referral service. Information you provide may be shared with service providers or partner firms as described in our privacy policy.';
function correctDisclosure(html) {
  return html.replace(legacy, disclosure);
}
function apply(root) {
  const file = path.join(root, 'sitemap.xml');
  const sitemap = fs.readFileSync(file, 'utf8');
  const published = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].trim()));
  const revisions = new Map();
  // These three source files were changed in this revision, even if the generated disclosure is already correct.
  for (const route of ['/ssdi', '/ssdi/', '/final-expense', '/final-expense/', '/editorial-standards/']) {
    if (published.has(origin+route)) revisions.set(origin+route,date);
  }
  let changed = 0;
  const skip = new Set(['node_modules','netlify','tools','assets','.git','.netlify']);
  function walk(dir) {
    for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      if (entry.name.startsWith('.') || skip.has(entry.name)) continue;
      const name = path.join(dir,entry.name);
      if(entry.isDirectory()) {walk(name);continue;}
      if(!entry.isFile() || !/\.html?$/i.test(entry.name)) continue;
      const html = fs.readFileSync(name,'utf8');
      const fixed = correctDisclosure(html);
      if(fixed===html) continue;
      fs.writeFileSync(name,fixed);
      changed++;
      const canonical=fixed.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["'][^>]*>/i)?.[1];
      if(canonical && published.has(canonical)) revisions.set(canonical,date);
      else {
        const relative = path.relative(root,name).split(path.sep).join('/');
        const route = '/' + relative.replace(/index\.html$/,'').replace(/\.html$/,'');
        if(published.has(origin+route)) revisions.set(origin+route,date);
      }
    }
  }
  walk(root);
  const updated = updateLastmod(sitemap,revisions);
  fs.writeFileSync(file,updated.xml);
  console.log('EMG_TRUST_REPAIRS '+JSON.stringify({generatedPagesCorrected:changed,verifiedSitemapDates:updated.updated,sitemapMembershipUnchanged:true}));
}
if (require.main === module) apply(path.resolve(__dirname,'..'));
module.exports = {correctDisclosure,apply};
