// Kalkulator Dana Pensiun, campaign version for Mapan Talks (Prudential) leads.
// Separate from /tools/retirement/ (js/retirement.js), which stays untouched.
const PM_ENDPOINT = 'https://philip-mulyana--ai-lead-gen-gateway.modal.run/campaign';
const PM_CAMPAIGN = 'mapan-talks';
const PM_INFLATION = 0.05;
const PM_RETIREMENT_AGE = 55;
const PM_RETIREMENT_SHARE = 0.70; // share of today's spending that continues in retirement
const PM_BOOKING_URL = 'https://leaf.id/jadwal/first-call';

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
    input.value = raw === '' ? '' : Number(raw).toLocaleString('en-US');
}

function pmRaw(id) {
    const el = document.getElementById(id);
    if (!el) return 0;
    return parseFloat(el.dataset.rawValue || el.value.replace(/[^0-9]/g, '')) || 0;
}

function pmRp(num) {
    return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

function pmValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Pure calculation.
function pmCalc(monthlyCost, currentAge) {
    const years = PM_RETIREMENT_AGE - currentAge;
    const continuingToday = monthlyCost * PM_RETIREMENT_SHARE;
    const factor = Math.pow(1 + PM_INFLATION, years);
    return { monthlyCost, currentAge, years, continuingToday, factor, monthlyAtRetirement: continuingToday * factor };
}

function pmShowError(msg) {
    const el = document.getElementById('pm-error');
    el.textContent = msg;
    el.classList.remove('hidden');
}

function calculatePensiunMapan() {
    const monthlyCost = pmRaw('pm-monthly-cost');
    const currentAge = parseInt(document.getElementById('pm-age').value) || 0;
    const nama = document.getElementById('pm-nama').value.trim();
    const email = document.getElementById('pm-email').value.trim();
    const whatsapp = document.getElementById('pm-whatsapp').value.trim();
    const consent = document.getElementById('pm-consent').checked;

    const missing = [];
    if (monthlyCost <= 0) missing.push('biaya hidup bulanan');
    if (currentAge <= 0) missing.push('usia');
    if (!nama) missing.push('nama');
    if (!pmValidEmail(email)) missing.push('email yang valid');
    if (whatsapp.replace(/[^0-9]/g, '').length < 8) missing.push('nomor WhatsApp');
    if (missing.length) return pmShowError('Mohon isi ' + missing.join(', ') + '.');
    if (currentAge < 18 || currentAge >= PM_RETIREMENT_AGE) return pmShowError('Usia harus antara 18 dan 54 tahun untuk menggunakan kalkulator ini.');
    if (!consent) return pmShowError('Mohon centang persetujuan supaya hasilnya bisa kami kirim ke kamu.');
    document.getElementById('pm-error').classList.add('hidden');

    const r = pmCalc(monthlyCost, currentAge);

    if (window._pmSent) return; // prevent duplicate lead POSTs on repeated clicks
    window._pmSent = true;
    document.getElementById('pm-submit').disabled = true;
    document.getElementById('pm-submit').classList.add('opacity-50');

    pmPost({
        action: 'website_calc',
        calculator: 'pension_mapan',
        campaign: PM_CAMPAIGN,
        source: 'pensiun-mapan',
        nama, email, whatsapp,
        monthly_cost: monthlyCost,
        current_age: currentAge,
        monthly_at_retirement: Math.round(r.monthlyAtRetirement),
        consent: true,
        is_agent: false,
        session_id: pmSessionId(),
    });

    const resultsEl = document.getElementById('pm-results');
    resultsEl.innerHTML = `
        <h3 class="text-lg font-bold text-center mb-1">Hasil Perhitungan, ${nama.replace(/[<>&"]/g, '')}</h3>
        <p class="text-xs text-gray-400 text-center mb-6">Berdasarkan data yang kamu masukkan</p>

        <div class="bg-emerald-50 rounded-2xl p-6 mb-6 text-center">
            <p class="text-xs text-gray-500 uppercase tracking-wider mb-2">Biaya Hidup Bulanan Kamu di Usia ${PM_RETIREMENT_AGE}</p>
            <p class="text-3xl md:text-4xl font-black text-emerald-700">${pmRp(r.monthlyAtRetirement)}</p>
            <p class="text-xs text-gray-500 mt-2">per bulan, ${r.years} tahun dari sekarang</p>
        </div>

        <div class="space-y-0 text-sm mb-6">
            <div class="flex justify-between gap-4 py-3 px-4 bg-gray-50 border-b border-gray-100">
                <span class="text-gray-500">Biaya hidup bulanan sekarang</span>
                <span class="font-bold text-right whitespace-nowrap">${pmRp(r.monthlyCost)}</span>
            </div>
            <div class="flex justify-between gap-4 py-3 px-4 border-b border-gray-100">
                <span class="text-gray-500">Yang masih berjalan saat pensiun (70%)</span>
                <span class="font-bold text-right whitespace-nowrap">${pmRp(r.continuingToday)}</span>
            </div>
            <div class="flex justify-between gap-4 py-3 px-4 bg-gray-50">
                <span class="text-gray-500">Setelah inflasi 5%/tahun selama ${r.years} tahun</span>
                <span class="font-bold text-right whitespace-nowrap">${pmRp(r.monthlyAtRetirement)}</span>
            </div>
        </div>

        <div class="bg-gray-50 rounded-2xl p-5 mb-6">
            <p class="text-sm font-bold text-gray-900 mb-1">Kenapa dikali 70%?</p>
            <p class="text-sm text-gray-700 leading-relaxed">Saat pensiun, sebagian pengeluaran biasanya sudah berhenti: biaya sekolah anak, cicilan rumah/kendaraan, transport kerja, dan tabungan/investasi rutin. Yang tersisa biasanya sekitar 70% dari pengeluaran sekarang.</p>
        </div>

        <div class="text-center pt-2">
            <p class="text-sm text-gray-700 leading-relaxed mb-5">Mau tahu langkah pertama untuk menyiapkannya? Ngobrol 10 menit dengan Philip, gratis.</p>
            <a href="${PM_BOOKING_URL}" target="_blank" rel="noopener noreferrer"
               class="inline-flex items-center gap-2 bg-black text-white px-8 py-3.5 rounded-full text-sm font-bold hover:bg-gray-800 transition-colors">
                Ngobrol 10 Menit
            </a>
        </div>

        <div class="mt-8 pt-4 border-t border-gray-100">
            <p class="text-xs text-gray-400 text-center">*Asumsi: pensiun di usia ${PM_RETIREMENT_AGE}, inflasi 5%/tahun, dan biaya hidup saat pensiun 70% dari sekarang. Hasil aktual dapat berbeda tergantung kondisi ekonomi dan gaya hidup.</p>
        </div>
    `;
    resultsEl.classList.remove('hidden');
    resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.formatted-number').forEach(input => {
        input.addEventListener('input', () => pmFormatInput(input));
    });
    pmPost({ action: 'funnel_event', calculator: 'pension_mapan', campaign: PM_CAMPAIGN, event: 'page_view', session_id: pmSessionId() });
});
