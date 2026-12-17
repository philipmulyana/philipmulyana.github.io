// Kalkulator Dana Pensiun, campaign version for Mapan Talks (Prudential) leads.
// Separate from /tools/retirement/ (js/retirement.js), which stays untouched.
// The result is NOT shown on the page; it is sent to the lead by email (backend).
const PM_ENDPOINT = 'https://philip-mulyana--ai-lead-gen-gateway.modal.run/campaign';
const PM_CAMPAIGN = 'mapan-talks';
const PM_INFLATION = 0.05;
const PM_RETIREMENT_AGE = 55;
const PM_RETIREMENT_SHARE = 0.70; // share of today's spending that continues in retirement
const PM_BOOKING_URL = 'https://leaf.id/jadwal/first-call';

const $pm = (id) => document.getElementById(id);

function pmSessionId() {
    let sid = sessionStorage.getItem('calc_session_id');
    if (!sid) {
        sid = (crypto.randomUUID && crypto.randomUUID()) || (Date.now() + '-' + Math.random().toString(36).slice(2));
        sessionStorage.setItem('calc_session_id', sid);
    }
    return sid;
}

function pmPost(body) {
    return fetch(PM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
    }).catch(() => {});
}

function pmFormatInput(input) {
    const raw = input.value.replace(/[^0-9]/g, '');
    input.dataset.rawValue = raw;
    input.value = raw === '' ? '' : Number(raw).toLocaleString('id-ID');
}

function pmRaw(id) {
    const el = $pm(id);
    return parseFloat(el.dataset.rawValue || el.value.replace(/[^0-9]/g, '')) || 0;
}

function pmEsc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Pure calculation: monthly cost at retirement = cost now × 70% × 1.05^(55 − age).
function pmCalc(monthlyCost, currentAge) {
    const years = PM_RETIREMENT_AGE - currentAge;
    const continuingToday = monthlyCost * PM_RETIREMENT_SHARE;
    const factor = Math.pow(1 + PM_INFLATION, years);
    return { years, continuingToday, monthlyAtRetirement: continuingToday * factor };
}

function pmError(msg) {
    const el = $pm('pm-error');
    el.textContent = msg;
    el.hidden = false;
}

function pmSubmit(e) {
    e.preventDefault();
    const monthlyCost = pmRaw('pm-monthly-cost');
    const currentAge = parseInt($pm('pm-age').value, 10) || 0;
    const nama = $pm('pm-nama').value.trim();
    const email = $pm('pm-email').value.trim();
    const whatsapp = $pm('pm-whatsapp').value.replace(/[^0-9+]/g, '');

    const missing = [];
    if (monthlyCost <= 0) missing.push('biaya hidup bulanan');
    if (currentAge <= 0) missing.push('usia');
    if (!nama) missing.push('nama');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) missing.push('email yang valid');
    if (whatsapp.length < 9) missing.push('nomor WhatsApp');
    if (missing.length) return pmError('Isi ' + missing.join(', ') + ' dulu ya.');
    if (currentAge < 18 || currentAge >= PM_RETIREMENT_AGE) return pmError('Kalkulator ini untuk usia 18 sampai 54 tahun.');
    if (!$pm('pm-consent').checked) return pmError('Centang persetujuan dulu supaya hasilnya bisa kami kirim.');
    $pm('pm-error').hidden = true;

    const btn = $pm('pm-submit');
    if (btn.disabled) return; // prevent duplicate lead POSTs
    btn.disabled = true;

    const r = pmCalc(monthlyCost, currentAge);
    pmPost({
        action: 'website_calc',
        calculator: 'pension_mapan',
        campaign: PM_CAMPAIGN,
        source: 'pensiun-mapan',
        nama, email, whatsapp,
        monthly_cost: monthlyCost,
        current_age: currentAge,
        retirement_age: PM_RETIREMENT_AGE,
        years_to_retirement: r.years,
        monthly_continuing_today: Math.round(r.continuingToday),
        monthly_at_retirement: Math.round(r.monthlyAtRetirement),
        consent: true,
        is_agent: false,
        session_id: pmSessionId(),
    });
    if (typeof fbq === 'function') fbq('track', 'Lead', { content_name: 'pensiun-mapan' });

    $pm('pm-form').hidden = true;
    const done = $pm('pm-done');
    done.innerHTML = `
      <div class="tool-card">
        <h2>Terima kasih, ${pmEsc(nama)}!</h2>
        <p class="done-box">Hasil perhitungan dana pensiun kamu sudah kami kirim ke ${pmEsc(email)}. Kalau belum masuk dalam beberapa menit, cek folder Spam atau Promosi.</p>
      </div>
      <div class="cta-card">
        <h2>Mau tahu langkah pertama untuk menyiapkannya?</h2>
        <p>Ngobrol 10 menit dengan Philip, gratis.</p>
        <a class="button" id="pm-call" href="${PM_BOOKING_URL}" target="_blank" rel="noopener" data-forward-attribution>Ngobrol 10 Menit</a>
      </div>`;
    done.hidden = false;
    $pm('pm-call').addEventListener('click', () => pmPost({ action: 'funnel_event', calculator: 'pension_mapan', campaign: PM_CAMPAIGN, event: 'first_call_click', session_id: pmSessionId() }));
    done.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.addEventListener('DOMContentLoaded', () => {
    const cost = $pm('pm-monthly-cost');
    cost.addEventListener('input', () => pmFormatInput(cost));
    $pm('pm-form').addEventListener('submit', pmSubmit);
    pmPost({ action: 'funnel_event', calculator: 'pension_mapan', campaign: PM_CAMPAIGN, event: 'page_view', session_id: pmSessionId() });
});
