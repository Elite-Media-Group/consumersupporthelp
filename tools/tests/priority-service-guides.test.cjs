'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const origin = 'https://consumersupporthelp.com';
const root = path.resolve(__dirname, '../..');
const routes = ['kitchen-remodeling','appliance-repair','electrical','flooring','plumbing','siding'];
const filenames = ['tools/build-service-guides.cjs','tools/local-directory/build-call-links.cjs','tools/local-directory/dids.json','tools/local-directory/verticals.cjs','index.html','home-services.html','water-damage.html'];
const targeted = {
  plumbing: {
    did: '18339150851',
    heading: 'Plumbing repair: when to call a plumber and how to compare estimates',
    source: 'https://www.epa.gov/watersense/fix-leak-week',
    sections: ['What information helps a plumber diagnose the problem?', 'What should a written plumbing estimate include?', 'Before authorizing a repair'],
  },
  'kitchen-remodeling': {
    did: '19256937674',
    heading: 'Kitchen remodeling: what to include in a contractor estimate',
    source: 'https://consumer.ftc.gov/articles/how-avoid-home-improvement-scam',
    sections: ['How to compare two written estimates','Questions to ask before signing'],
  },
};
test('priority guides preserve canonical, tracking, call actions and sitemap; add useful sections and valid fixture routes', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'csh-priority-'));
  try {
    for (const file of filenames) {
      const dest = path.join(temp,file);
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.copyFileSync(path.join(root,file),dest);
    }
    const xml = '<urlset>' + routes.map(r=>'<url><loc>'+origin+'/'+r+'</loc><lastmod>2026-12-11</lastmod></url>').join('')+'</urlset>';
    fs.writeFileSync(path.join(temp,'sitemap.xml'),xml);
    for (const script of ['tools/build-service-guides.cjs','tools/local-directory/build-call-links.cjs']) {
      execFileSync(process.execPath,[path.join(temp,script)],{cwd:temp});
    }
    assert.equal(fs.readFileSync(path.join(temp,'sitemap.xml'),'utf8'),xml,'Existing sitemap membership/dates are not changed by guide generation');
    for (const [route, expect] of Object.entries(targeted)) {
      const html=fs.readFileSync(path.join(temp,route+'.html'),'utf8');
      assert.equal([...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)].length,1);
      assert.ok(html.includes('href="'+origin+'/'+route+'"'));
      assert.equal([...html.matchAll(/gtag\('config','G-M3FTEYNNQ0'\)/g)].length,1);
      assert.equal([...html.matchAll(/googletagmanager\.com\/gtag\/js\?id=G-M3FTEYNNQ0/g)].length,1);
      assert.match(html, /data-service-call="top"/);
      assert.match(html, /data-service-call="bottom"/);
      assert.deepEqual([...html.matchAll(/href="tel:([^"]+)"/g)].map(m=>m[1]),[expect.did,expect.did]);
      assert.ok(html.includes('<h1>'+expect.heading+'</h1>'));
      assert.ok(html.includes('href="'+expect.source+'"'));
      for (const section of expect.sections) assert.ok(html.includes('<h2>'+section+'</h2>'));
      const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
      assert.equal(schema['@type'],'WebPage');
      assert.equal(schema.url,origin+'/'+route);
      assert.doesNotMatch(html, /<meta[^>]+noindex/i);
      for (const [, href] of html.matchAll(/<a href="(\/[^"]*)"/g)) {
        const file = href === '/' ? 'index.html' : href.slice(1)+'.html';
        assert.ok(fs.existsSync(path.join(temp,file)), 'Existing guide destination '+href);
      }
    }
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
});
test('homepage exposes ordinary static links and shared navigation includes kitchen remodeling', () => {
  const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const block=home.match(/<h3>Home &amp; Financial<\/h3>[\s\S]*?<\/div>/)[0];
  for(const route of ['/home-services','/plumbing','/kitchen-remodeling']) assert.ok(block.includes('href="'+route+'"'));
  for(const file of ['header.html','footer.html']) {
    const html=fs.readFileSync(path.join(root,file),'utf8');
    assert.ok(html.includes('href="/kitchen-remodeling"'));
  }
});
