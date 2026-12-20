import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import signup from '../../netlify/functions/csh-newsletter.mjs';

const origin = 'https://consumersupporthelp.com';
const build = (body='email=test%40example.invalid&consent=yes', headers={}, method='POST') => new Request(origin + '/api/csh-newsletter', {method, headers:{origin, 'content-type':'application/x-www-form-urlencoded', accept:'application/json', ...headers}, ...(method==='POST'?{body}:{})});
test('newsletter: fail closed, validate consent, signed receipt, native POST',async t=>{
  const old = process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET;
  const original = globalThis.fetch;
  t.after(()=>{globalThis.fetch=original; if(old===undefined)delete process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET;else process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET=old;});
  delete process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET;
  assert.equal((await signup(build())).status,503);
  process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET='fixture-only-secret-not-production';
  let calls=0;
  globalThis.fetch=async (url,opts)=>{
    calls++;
    assert.equal(url,'https://app.emgloop.com/api/intakes/csh-newsletter');
    assert.equal(opts.headers['X-Loop-Signup-Signature'],createHmac('sha256',process.env.LOOP_CSH_NEWSLETTER_SIGNUP_SECRET).update(opts.headers['X-Loop-Signup-Timestamp']+'.'+opts.body).digest('hex'));
    assert.deepEqual(JSON.parse(opts.body),{email:'test@example.invalid',consent:true,sourcePath:'/'});
    return Response.json({accepted:true});
  };
  assert.equal((await signup(build('email=test%40example.invalid'))).status,400);
  assert.equal((await signup(build('email=test%40example.invalid&consent=yes&website=bot'))).status,400);
  assert.equal((await signup(build(undefined,{origin:'https://other.example'}))).status,403);
  assert.equal((await signup(build(undefined,{},'GET'))).status,405);
  assert.equal(calls,0);
  assert.deepEqual(await (await signup(build())).json(),{accepted:true});
  const native=await signup(build(undefined,{accept:'text/html'}));
  assert.equal(native.status,200);
  assert.match(await native.text(),/signup was received/);
  assert.equal(calls,2);
  globalThis.fetch=async()=>Response.json({accepted:false});
  const noReceipt=await signup(build());
  assert.equal(noReceipt.status,503);
  assert.deepEqual(await noReceipt.json(),{accepted:false});
  globalThis.fetch=async()=>{throw Error('fixture failure')};
  assert.equal((await signup(build())).status,503);
});
