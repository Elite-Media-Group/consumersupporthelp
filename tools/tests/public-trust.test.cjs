'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const {correctDisclosure,apply}=require('../public-trust.cjs');
const root=path.resolve(__dirname,'../..');
test('correct misleading disclosure without altering form or consent',()=>{
  const input='<form action="/lead" method="post"><label>Consent<input required name="consent"></label><p>Your information is never sold or shared. Elite Media Group LLC respects your privacy.</p></form>';
  const result=correctDisclosure(input);
  assert.match(result,/may be shared with service providers/);
  assert.match(result,/<form action="\/lead" method="post"><label>Consent<input required name="consent"><\/label>/);
  assert.doesNotMatch(result,/never sold or shared/i);
  assert.equal(correctDisclosure(result),result);
});
test('only corrected sitemap URLs receive new dates',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'csh-trust-'));
  try {
    fs.writeFileSync(path.join(dir,'example.html'),'<link rel="canonical" href="https://consumersupporthelp.com/example"><p>Your information is never sold or shared.</p>');
    fs.writeFileSync(path.join(dir,'untouched.html'),'<p>Nothing changed.</p>');
    fs.writeFileSync(path.join(dir,'sitemap.xml'),'<urlset><url><loc>https://consumersupporthelp.com/example</loc><lastmod>2026-12-10</lastmod></url><url><loc>https://consumersupporthelp.com/untouched</loc><lastmod>2026-12-10</lastmod></url></urlset>');
    apply(dir);
    assert.match(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8'),/example<\/loc><lastmod>2026-12-20<\/lastmod>.*untouched<\/loc><lastmod>2026-12-10<\/lastmod>/);
    assert.match(fs.readFileSync(path.join(dir,'example.html'),'utf8'),/may be shared/);
  }finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('SSDI uses one HTML document and valid inline JavaScript',()=>{
  const html=fs.readFileSync(path.join(root,'ssdi.html'),'utf8');
  assert.equal([...html.matchAll(/<html\b/gi)].length,1);
  assert.doesNotMatch(html,/As of 2025|never sold or shared/i);
  assert.match(html,/ssa\.gov\/cola\/factsheets\/2027\.html/);
  assert.match(html,/Only Social Security decides benefit eligibility/);
  assert.match(html,/qualifying: true/);
  let scripts=0;
  for(const [,attrs,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/type=["']application\/ld\+json|src=/.test(attrs))continue;
    new vm.Script(body);
    scripts++;
  }
  assert.ok(scripts>=2);
});
test('final expense states the referral disclosure',()=>{
  const html=fs.readFileSync(path.join(root,'final-expense.html'),'utf8');
  assert.doesNotMatch(html,/never sold or shared/i);
  assert.match(html,/may be shared with service providers/);
});
