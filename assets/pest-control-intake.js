(() => {
  const form = document.getElementById('pc-lead-form');
  if (!form) return;
  const panel = document.getElementById('call-now-panel');
  const error = document.getElementById('form-error');
  const submit = form.querySelector('button[type="submit"], input[type="submit"]');
  const value = (id) => document.getElementById(id)?.value.trim() || '';
  let submittedPayload = '';
  let submissionId;
  let inFlight = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (inFlight) return;
    const phone = value('field-phone').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    const fields = {
      name: value('field-name'), phone: '+1' + phone, zip: value('field-zip'),
      state: value('field-state').toUpperCase(), landingPath: location.pathname,
      consent: form.querySelector('[name="loop-consent"]')?.checked === true,
    };
    if (!fields.name || !/^[2-9]\d{9}$/.test(phone) || !/^\d{5}$/.test(fields.zip) ||
        !/^[A-Z]{2}$/.test(fields.state) || !fields.consent) {
      error.style.display = 'block';
      error.textContent = 'Enter your name, phone number, ZIP and state, and confirm that we may contact you.';
      return;
    }
    const fingerprint = JSON.stringify(fields);
    if (submittedPayload !== fingerprint) {
      submissionId = window.crypto.randomUUID();
      submittedPayload = fingerprint;
    }
    inFlight = true;
    if (submit) submit.disabled = true;
    error.style.display = 'none';
    try {
      const response = await fetch('/.netlify/functions/pest-control-intake', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, submissionId }),
      });
      if (!response.ok || (await response.json()).accepted !== true) throw new Error();
      form.hidden = true;
      form.style.display = 'none';
      panel.style.display = 'block';
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'lead_form_complete', { service_vertical: 'pest-control' });
      }
    } catch {
      error.style.display = 'block';
      error.textContent = 'We could not confirm your request. Try again or use the phone number on this page.';
    } finally {
      inFlight = false;
      if (submit) submit.disabled = false;
    }
  });
})();
