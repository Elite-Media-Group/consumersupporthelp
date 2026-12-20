'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { auditForms } = require('./forms.cjs');
test('rejects a GET contact form, unknown recipient and an active HubSpot embed',()=>{
 assert.ok(auditForms('<form><input type="email"></form>','x').failures.length);
 assert.ok(auditForms('<form method="post" action="https://example.invalid"><input type="email"></form>','x').failures.length);
 assert.ok(auditForms('<script src="https://js.hsforms.com/forms/embed.js"></script>','x').failures.length);
});
test('recognizes explicit newsletter form with consent and status',()=>{
 const {counts,failures}=auditForms('<form method="post" action="/api/csh-newsletter"><input type="email"><input name="consent" required><div role="status"></div></form>','x');
 assert.equal(counts.newsletter,1); assert.deepEqual(failures,[]);
});
