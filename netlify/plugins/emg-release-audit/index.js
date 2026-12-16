'use strict';
// EMG owned-media release validation: normalize GA4 before auditing sitemap and HTML coverage.
const fs=require('node:fs/promises'),path=require('node:path');
const {auditAnalytics}=require('./analytics.cjs');
const origin='https://consumersupporthelp.com';
exports.onPostBuild=async({constants,utils})=>{
 const root=constants.PUBLISH_DIR, xml=await fs.readFile(path.join(root,'sitemap.xml'),'utf8');
 const analytics=await auditAnalytics(root);
 console.log('EMG_GA4_COVERAGE '+JSON.stringify(analytics));
 if(!analytics.pages||analytics.failures.length) {
  utils.build.failBuild('GA4 HTML coverage failed; inspect EMG_GA4_COVERAGE');
  return;
 }
 const urls=[...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].trim()))];
 const metrics={urls:urls.length,foreign:0,missing:0,noindex:0,canonicalMismatch:0,missingAnalytics:0,duplicateAnalytics:0};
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
 }));
 console.log('EMG_RELEASE_AUDIT '+JSON.stringify(metrics));
 if(process.env.EMG_RELEASE_ENFORCE==='true'&&(metrics.foreign||metrics.missing||metrics.noindex||metrics.canonicalMismatch||metrics.missingAnalytics||metrics.duplicateAnalytics))utils.build.failBuild('EMG release audit failed; inspect metrics');
};
