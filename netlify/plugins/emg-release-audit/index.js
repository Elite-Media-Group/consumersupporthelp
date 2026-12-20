'use strict';
// EMG owned-media release validation: normalize GA4 before auditing sitemap and HTML coverage.
const fs=require('node:fs/promises'),path=require('node:path');
const {auditAnalytics}=require('./analytics.cjs');
const origin='https://consumersupporthelp.com';
const dids=require('../../../tools/local-directory/dids.json');
const {excluded}=require('../../../tools/home-security/coverage.json');
const excludedStates=new Set(excluded.map(state=>state.toLowerCase().replaceAll(' ','-')));
const exactRedirects=new Set(['/auto.html','/go/home-security','/sitemap/xml']);
exports.onPostBuild=async({constants,utils})=>{
 const root=path.resolve(constants.PUBLISH_DIR), xml=await fs.readFile(path.join(root,'sitemap.xml'),'utf8');
 const analytics=await auditAnalytics(root);
 console.log('EMG_GA4_COVERAGE '+JSON.stringify(analytics));
 console.log('EMG_FORM_AUDIT '+JSON.stringify({forms:analytics.forms,failures:analytics.formFailures.slice(0,30)}));
 if(analytics.formFailures.length || !analytics.forms.newsletter || !analytics.forms.pest || !analytics.forms.security || !analytics.forms.hvac){
  utils.build.failBuild('Lead capture HTML checks failed; inspect EMG_FORM_AUDIT '+JSON.stringify(analytics.formFailures.slice(0,10)));
  return;
 }
 if(!analytics.pages||analytics.failures.length) {
  utils.build.failBuild('GA4 HTML coverage failed; inspect EMG_GA4_COVERAGE');
  return;
 }
 const entries=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].trim());
 const urls=[...new Set(entries)];
 const metrics={urls:urls.length,foreign:0,missing:0,noindex:0,canonicalMismatch:0,missingAnalytics:0,duplicateAnalytics:0,duplicateSitemap:entries.length-urls.length,brokenLinks:0,invalidSchema:0,missingCalls:0,invalidIntake:0};
 const failures=[];
 const destinations=new Map();
 function fail(kind,value){metrics[kind]++;if(failures.length<30)failures.push(kind+' '+value);}
 function destinationExists(route){
  if(!destinations.has(route))destinations.set(route,(async()=>{
   if(exactRedirects.has(route))return true;
   let relative;try{relative=decodeURIComponent(route).slice(1)}catch{return false}
   const target=path.resolve(root,relative);
   if(target!==root&&!target.startsWith(path.resolve(root)+path.sep))return false;
   for(const candidate of [target,target+'.html',path.join(target,'index.html')]){
    try{if((await fs.stat(candidate)).isFile())return true}catch(error){if(!['ENOENT','ENOTDIR'].includes(error.code))throw error}
   }
   return false;
  })());
  return destinations.get(route);
 }
 for(let i=0;i<urls.length;i+=64)await Promise.all(urls.slice(i,i+64).map(async raw=>{
  let u;try{u=new URL(raw)}catch{metrics.foreign++;return}
  if(u.origin!==origin||u.search||u.hash){metrics.foreign++;return}
  let route;try{route=decodeURIComponent(u.pathname).slice(1)}catch{metrics.foreign++;return}
  const candidates=route.endsWith('/')||!route?[route+'index.html']:[route,route+'.html',route+'/index.html'];
  let html;
  for(const candidate of candidates){const f=path.resolve(root,candidate);if(!f.startsWith(path.resolve(root)+path.sep))continue;try{html=await fs.readFile(f,'utf8');break}catch(e){if(!['ENOENT','EISDIR','ENOTDIR'].includes(e.code))throw e}}
  if(!html){metrics.missing++;return}
  if(/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html))metrics.noindex++;
  const canonical=html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
  if(canonical!==raw)metrics.canonicalMismatch++;
  const tags=[...html.matchAll(/<script[^>]*src=["'][^"']*googletagmanager\.com\/(?:gtag\/js|gtm\.js)[^"']*["']/gi)];
  if(!tags.length)metrics.missingAnalytics++;
  if(tags.length>1)metrics.duplicateAnalytics++;
  for(const [,block] of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
   try{JSON.parse(block)}catch{fail('invalidSchema',u.pathname)}
  }
  const [vertical,state]=u.pathname.split('/').filter(Boolean);
  if(state&&dids[vertical]&&!(vertical==='home-security'&&excludedStates.has(state))){
   for(const position of ['top','bottom']){
    const call=new RegExp('data-service-call="'+position+'"[^>]*>[\\s\\S]*?href="tel:'+dids[vertical]+'"');
    if(!call.test(html))fail('missingCalls',u.pathname+' '+position);
   }
  }
  if(vertical==='pest-control'&&(html.includes('api.hsforms.com/')||
     (html.includes('id="pc-lead-form"')&&(!html.includes('/assets/pest-control-intake.js')||
      !html.includes('action="/.netlify/functions/pest-control-intake"')||!html.includes('name="loop-consent"'))))){
   fail('invalidIntake',u.pathname);
  }
  const links=new Set([...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#][^"']*)["']/gi)].map(match=>match[1]));
  for(const href of links){
   let target;try{target=new URL(href,u)}catch{continue}
   if((target.origin===origin||target.origin==='https://www.consumersupporthelp.com')&&
      !(await destinationExists(target.pathname)))fail('brokenLinks',u.pathname+' -> '+href);
  }
 }));
 console.log('EMG_RELEASE_AUDIT '+JSON.stringify(metrics));
 if(failures.length)console.log('EMG_RELEASE_FINDINGS '+JSON.stringify(failures));
 if(!urls.length||Object.entries(metrics).some(([key,count])=>key!=='urls'&&count))utils.build.failBuild('EMG release audit failed: '+JSON.stringify(metrics)+' '+JSON.stringify(failures.slice(0,8)));
};
