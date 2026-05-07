const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const DEFAULT_WHATSAPP = "628119001120";
const API_BASE = (window.ASTERIA_API_BASE || "/api").replace(/\/$/, "");
const API_ENDPOINTS = {
  leads: `${API_BASE}/leads`,
  bookings: `${API_BASE}/bookings`,
  messages: `${API_BASE}/messages`,
  compare: `${API_BASE}/compare`,
  adminSummary: `${API_BASE}/admin/summary`,
  chatSessions: `${API_BASE}/chat/sessions`,
  flightLocations: `${API_BASE}/flights/locations`,
  flightSearch: `${API_BASE}/flights/search`,
  flightOptions: `${API_BASE}/flights/options`,
};

/* ------------------------- Header Behaviour ------------------------- */
const header = $(".site-header");
window.addEventListener("scroll", () => {
  if (!header) return;
  header.classList.toggle("compact", window.scrollY > 30);
});

/* ------------------------- Mobile Menu ------------------------- */
const mobileToggle = $("#mobileToggle");
const mobileMenu = $("#mobileMenu");

mobileToggle?.addEventListener("click", () => {
  if (!mobileMenu) return;
  if (mobileMenu.hasAttribute("hidden")) mobileMenu.removeAttribute("hidden");
  else mobileMenu.setAttribute("hidden", "");
});

/* ------------------------- Smooth Scroll ------------------------- */
function smoothTo(hash) {
  const target = document.querySelector(hash);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  if (mobileMenu && !mobileMenu.hasAttribute("hidden")) {
    mobileMenu.setAttribute("hidden", "");
  }
}

document.addEventListener("click", (event) => {
  const scrollTrigger = event.target.closest("[data-scroll]");
  if (scrollTrigger) {
    const hash = scrollTrigger.getAttribute("data-scroll");
    if (!hash?.startsWith("#")) return;
    event.preventDefault();
    smoothTo(hash);
    return;
  }

  const anchor = event.target.closest("a[href^='#']");
  if (!anchor) return;

  const hash = anchor.getAttribute("href");
  if (!hash || hash === "#") return;

  const target = document.querySelector(hash);
  if (!target) return;

  event.preventDefault();
  smoothTo(hash);
});

/* ------------------------- Booking Tabs ------------------------- */
const bookingForm = $("#bookingForm");
const bookingTabs = $$(".booking-panel .tab-btn");
const flightDirectory = { countries: [], locations: [] };

const bookingTemplates = {
  flight: {
    submit: "Cari Opsi Flight",
    fields: [
      { label: "Negara Keberangkatan", name: "negara_berangkat", type: "country_select", required: true },
      { label: "Kota / Bandara Berangkat", name: "kota_berangkat", type: "airport_search", role: "from", placeholder: "Ketik kota/bandara (contoh: Jakarta / CGK)", required: true },
      { label: "Negara Tujuan", name: "negara_tujuan", type: "country_select", required: true },
      { label: "Kota / Bandara Tujuan", name: "kota_tujuan", type: "airport_search", role: "to", placeholder: "Ketik kota/bandara (contoh: Paris / CDG)", required: true },
      { label: "Tanggal Berangkat", name: "tanggal_berangkat", type: "date", required: true },
      { label: "Tanggal Pulang", name: "tanggal_pulang", type: "date" },
      { label: "Jumlah Penumpang", name: "jumlah_penumpang", type: "select", options: ["1 Dewasa", "2 Dewasa", "Keluarga (4)"] },
      { label: "Cabin Class", name: "cabin_class", type: "select", options: ["Business", "First", "Economy"] },
    ],
  },
  stay: {
    submit: "Cari Luxury Stay",
    fields: [
      { label: "Kota / Resort", name: "kota_resort", type: "text", placeholder: "Bali, Ubud", required: true },
      { label: "Check-in", name: "check_in", type: "date", required: true },
      { label: "Check-out", name: "check_out", type: "date", required: true },
      { label: "Jumlah Kamar", name: "jumlah_kamar", type: "select", options: ["1 Kamar", "2 Kamar", "3+ Kamar"] },
      { label: "Tipe Properti", name: "tipe_properti", type: "select", options: ["Villa", "Hotel 5*", "Private Residence"] },
    ],
  },
  experience: {
    submit: "Minta Konsep Itinerary",
    fields: [
      { label: "Negara / Kota Tujuan", name: "negara_tujuan", type: "text", placeholder: "Swiss, Kyoto, Italy", required: true },
      { label: "Periode Berangkat", name: "periode_berangkat", type: "month", required: true },
      { label: "Durasi", name: "durasi", type: "select", options: ["5-7 hari", "8-10 hari", "11+ hari"] },
      { label: "Jenis Trip", name: "jenis_trip", type: "select", options: ["Honeymoon", "Family", "Corporate"] },
      { label: "Budget Per Orang", name: "budget_per_orang", type: "select", options: ["Rp15-30 jt", "Rp30-50 jt", "Rp50 jt+"] },
    ],
  },
  personal: {
    submit: "Booking Personal Sekarang",
    fields: [
      { label: "Tujuan Utama", name: "tujuan_personal", type: "text", placeholder: "Kyoto, Swiss, Dubai", required: true },
      { label: "Bulan Keberangkatan", name: "bulan_keberangkatan", type: "month", required: true },
      { label: "Durasi Trip", name: "durasi_personal", type: "select", options: ["4-6 hari", "7-9 hari", "10+ hari"] },
      { label: "Jumlah Traveler", name: "jumlah_traveler", type: "select", options: ["1 Orang", "2 Orang", "3-5 Orang"] },
      { label: "Budget Total", name: "budget_total", type: "select", options: ["Rp20-40 jt", "Rp40-80 jt", "Rp80 jt+"] },
    ],
  },
};

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCountryOptions() {
  if (!flightDirectory.countries.length) return '<option value="">Memuat negara...</option>';
  return [
    '<option value="">Pilih negara</option>',
    ...flightDirectory.countries.map((country) => `<option value="${escapeHtml(country)}">${escapeHtml(country)}</option>`),
  ].join("");
}

function buildLocationOptions(country = "") {
  const normalizedCountry = String(country || "").trim().toLowerCase();
  let items = flightDirectory.locations.slice();
  if (normalizedCountry) {
    items = items.filter((item) => String(item.country || "").toLowerCase() === normalizedCountry);
  }
  return items
    .slice(0, 600)
    .map((item) => {
      const label = `${item.city} - ${item.code} (${item.country})`;
      return `<option value="${escapeHtml(label)}">${escapeHtml(item.airport)}</option>`;
    })
    .join("");
}

function createField(field, index) {
  const id = `field_${index}_${field.name}`;
  const required = field.required ? " required" : "";

  if (field.type === "select") {
    const options = (field.options || [])
      .map((option) => `<option value="${option}">${option}</option>`)
      .join("");

    return `
      <div class="field">
        <label for="${id}">${field.label}</label>
        <select id="${id}" name="${field.name}"${required}>${options}</select>
      </div>
    `;
  }

  if (field.type === "country_select") {
    return `
      <div class="field">
        <label for="${id}">${field.label}</label>
        <select id="${id}" name="${field.name}" data-flight-country="${field.name}"${required}>${buildCountryOptions()}</select>
      </div>
    `;
  }

  if (field.type === "airport_search") {
    const datalistId = `${id}_list`;
    const countryField = field.role === "to" ? "negara_tujuan" : "negara_berangkat";
    const selectedCountry = bookingForm?.querySelector(`[name="${countryField}"]`)?.value || "";
    return `
      <div class="field">
        <label for="${id}">${field.label}</label>
        <input id="${id}" name="${field.name}" type="text" list="${datalistId}" data-airport-role="${field.role || "from"}" placeholder="${field.placeholder || ""}"${required} />
        <datalist id="${datalistId}" data-airport-role="${field.role || "from"}">${buildLocationOptions(selectedCountry)}</datalist>
      </div>
    `;
  }

  const placeholder = field.placeholder ? ` placeholder="${field.placeholder}"` : "";
  return `
    <div class="field">
      <label for="${id}">${field.label}</label>
      <input id="${id}" name="${field.name}" type="${field.type}"${placeholder}${required} />
    </div>
  `;
}

function renderBooking(type) {
  if (!bookingForm) return;
  const template = bookingTemplates[type] || bookingTemplates.flight;

  const fieldsHtml = template.fields.map(createField).join("");

  bookingForm.innerHTML = `
    ${fieldsHtml}
    <div class="field full">
      <label for="nama_kontak">Nama kontak</label>
      <input id="nama_kontak" name="nama_kontak" type="text" placeholder="Nama sesuai paspor / KTP" required />
    </div>
    <div class="field full">
      <label for="whatsapp">Nomor WhatsApp</label>
      <input id="whatsapp" name="whatsapp" type="tel" placeholder="0811 9001 120" required />
    </div>
    <div class="field full">
      <label for="notes">Catatan tambahan</label>
      <input id="notes" name="catatan" type="text" placeholder="Preferensi maskapai, kursi, menu, atau kebutuhan khusus" />
    </div>
    <button class="btn btn-primary booking-submit" type="submit">${template.submit}</button>
    ${type === "flight" ? '<div class="flight-search-result" id="flightSearchResult"><p class="flight-result-empty">Pilih rute keberangkatan dan tujuan lalu klik "Cari Opsi Flight".</p></div>' : ''}
  `;

  if (type === "flight") bindFlightFieldListeners();
}

function updateFlightDatalists() {
  if (!bookingForm) return;
  const fromCountry = bookingForm.querySelector('[name="negara_berangkat"]')?.value || "";
  const toCountry = bookingForm.querySelector('[name="negara_tujuan"]')?.value || "";
  const fromList = bookingForm.querySelector('datalist[data-airport-role="from"]');
  const toList = bookingForm.querySelector('datalist[data-airport-role="to"]');
  if (fromList) fromList.innerHTML = buildLocationOptions(fromCountry);
  if (toList) toList.innerHTML = buildLocationOptions(toCountry);
}

function bindFlightFieldListeners() {
  if (!bookingForm) return;
  const fromCountry = bookingForm.querySelector('[name="negara_berangkat"]');
  const toCountry = bookingForm.querySelector('[name="negara_tujuan"]');
  fromCountry?.addEventListener("change", updateFlightDatalists);
  toCountry?.addEventListener("change", updateFlightDatalists);
}

async function loadGlobalFlights() {
  try {
    const response = await fetch(`${API_ENDPOINTS.flightLocations}?limit=1000`);
    if (!response.ok) return;
    const data = await response.json().catch(() => ({}));
    flightDirectory.countries = Array.isArray(data.countries) ? data.countries : [];
    flightDirectory.locations = Array.isArray(data.locations) ? data.locations : [];
  } catch (_error) {
    // Keep booking form functional with free-text fallback.
  }
}

bookingTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const targetType = tab.dataset.type || "flight";
    bookingTabs.forEach((item) => {
      item.classList.toggle("active", item === tab);
      item.setAttribute("aria-selected", String(item === tab));
    });
    renderBooking(targetType);
  });
});

if (bookingForm) {
  const initialType = $(".booking-panel .tab-btn.active")?.dataset.type || "flight";
  renderBooking(initialType);
  loadGlobalFlights().then(() => {
    const activeType = $(".booking-panel .tab-btn.active")?.dataset.type || "flight";
    if (activeType === "flight") renderBooking("flight");
  });
}

/* ------------------------- Hero Slider ------------------------- */
const heroSlides = $$(".hero-slide");
const heroDotsWrap = $("#heroDots");
const prevHero = $("#heroPrev");
const nextHero = $("#heroNext");
let heroIndex = 0;
let heroInterval = null;

function setHero(index) {
  if (!heroSlides.length || !heroDotsWrap) return;
  heroIndex = (index + heroSlides.length) % heroSlides.length;
  heroSlides.forEach((slide, idx) => slide.classList.toggle("active", idx === heroIndex));
  $$(".hero-dot", heroDotsWrap).forEach((dot, idx) => dot.classList.toggle("active", idx === heroIndex));
}

function startHeroAuto() {
  if (!heroSlides.length) return;
  if (heroInterval) clearInterval(heroInterval);
  heroInterval = setInterval(() => setHero(heroIndex + 1), 5200);
}

if (heroSlides.length && heroDotsWrap) {
  heroDotsWrap.innerHTML = heroSlides
    .map((_, idx) => `<button class="hero-dot ${idx === 0 ? "active" : ""}" type="button" aria-label="Slide ${idx + 1}" data-index="${idx}"></button>`)
    .join("");

  heroDotsWrap.addEventListener("click", (event) => {
    const dot = event.target.closest(".hero-dot");
    if (!dot) return;
    setHero(Number(dot.dataset.index || 0));
    startHeroAuto();
  });

  prevHero?.addEventListener("click", () => {
    setHero(heroIndex - 1);
    startHeroAuto();
  });

  nextHero?.addEventListener("click", () => {
    setHero(heroIndex + 1);
    startHeroAuto();
  });

  setHero(0);
  startHeroAuto();
}

/* ------------------------- Testimonial Slider ------------------------- */
const testimonialCards = $$(".testimonial-card");
const testimonialDotsWrap = $("#testimonialDots");
let testimonialIndex = 0;
let testimonialTimer = null;

function setTestimonial(index) {
  if (!testimonialCards.length || !testimonialDotsWrap) return;
  testimonialIndex = (index + testimonialCards.length) % testimonialCards.length;
  testimonialCards.forEach((card, idx) => card.classList.toggle("active", idx === testimonialIndex));
  $$("button", testimonialDotsWrap).forEach((dot, idx) => dot.classList.toggle("active", idx === testimonialIndex));
}

function startTestimonialAuto() {
  if (!testimonialCards.length) return;
  if (testimonialTimer) clearInterval(testimonialTimer);
  testimonialTimer = setInterval(() => setTestimonial(testimonialIndex + 1), 6800);
}

if (testimonialCards.length && testimonialDotsWrap) {
  testimonialDotsWrap.innerHTML = testimonialCards
    .map((_, idx) => `<button class="${idx === 0 ? "active" : ""}" type="button" data-index="${idx}" aria-label="Testimoni ${idx + 1}"></button>`)
    .join("");

  testimonialDotsWrap.addEventListener("click", (event) => {
    const dot = event.target.closest("button");
    if (!dot) return;
    setTestimonial(Number(dot.dataset.index || 0));
    startTestimonialAuto();
  });

  setTestimonial(0);
  startTestimonialAuto();
}

/* ------------------------- Counter + Reveal ------------------------- */
const counters = $$('[data-count]');

function animateCounter(element) {
  const target = Number(element.dataset.count || 0);
  if (!target) return;

  let current = 0;
  const duration = 1200;
  const stepTime = 16;
  const increment = Math.max(1, Math.ceil(target / (duration / stepTime)));

  const timer = setInterval(() => {
    current += increment;
    if (current >= target) {
      element.textContent = `${target}+`;
      clearInterval(timer);
      return;
    }
    element.textContent = `${current}+`;
  }, stepTime);
}

const revealElements = $$('.reveal');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('show');

        $$('[data-count]', entry.target).forEach((counter) => {
          if (counter.dataset.animated === 'true') return;
          counter.dataset.animated = 'true';
          animateCounter(counter);
        });

        revealObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );

  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('show'));
  counters.forEach((counter) => animateCounter(counter));
}

/* ------------------------- FAQ Accordion ------------------------- */
$$('.faq-item').forEach((item) => {
  const trigger = $('.faq-q', item);
  trigger?.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    $$('.faq-item').forEach((faq) => {
      faq.classList.remove('open');
      $('.faq-q', faq)?.setAttribute('aria-expanded', 'false');
    });

    if (!isOpen) {
      item.classList.add('open');
      trigger.setAttribute('aria-expanded', 'true');
    }
  });
});

/* ------------------------- Toast ------------------------- */
const toast = document.createElement('div');
toast.className = 'lead-toast';
document.body.appendChild(toast);

let toastTimer = null;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

/* ------------------------- Lead Handling ------------------------- */
function sanitizeWhatsapp(value) {
  return String(value || '').replace(/\D/g, '');
}

function buildWhatsappMessage(formType, payload) {
  const lines = [
    '*Lead Baru Asteria Voyage*',
    `Form: ${formType}`,
    `Halaman: ${window.location.href}`,
    ''
  ];

  Object.entries(payload).forEach(([key, val]) => {
    if (!val) return;
    const label = key.replace(/_/g, ' ').replace(/\b\w/g, (s) => s.toUpperCase());
    lines.push(`${label}: ${val}`);
  });

  return lines.join('\n');
}

async function postLeadToApi(endpoint, payload) {
  try {
    const response = await fetch((endpoint || API_ENDPOINTS.leads).trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

async function postBooking(payload) {
  try {
    const response = await fetch(API_ENDPOINTS.bookings, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

async function postDummyMessage(payload) {
  try {
    const response = await fetch(API_ENDPOINTS.messages, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

async function postCompare(payload) {
  try {
    const response = await fetch(API_ENDPOINTS.compare, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, data };
  } catch (error) {
    return { ok: false, error };
  }
}

async function sendConciergeMessage({ to, message, source }) {
  return postDummyMessage({
    to: sanitizeWhatsapp(to) || DEFAULT_WHATSAPP,
    channel: 'whatsapp_dummy',
    message,
    source,
    pageUrl: window.location.href,
  });
}

function collectFormValues(form) {
  const formData = new FormData(form);
  const values = {};
  formData.forEach((value, key) => {
    values[key] = String(value).trim();
  });
  return values;
}

function formatCurrencyIdr(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function renderFlightSearchResult(payload, isError = false) {
  const wrap = $("#flightSearchResult");
  if (!wrap) return;

  if (isError) {
    wrap.innerHTML = `<p class="flight-result-empty">${escapeHtml(payload || "Opsi flight tidak ditemukan.")}</p>`;
    return;
  }

  const route = escapeHtml(payload.route || "-");
  const options = Array.isArray(payload.options) ? payload.options : [];
  if (!options.length) {
    wrap.innerHTML = '<p class="flight-result-empty">Belum ada opsi flight untuk rute ini.</p>';
    return;
  }

  wrap.innerHTML = `
    <div class="flight-result-head">
      <strong>${route}</strong>
      <span>${options.length} opsi ditemukan</span>
    </div>
    <div class="flight-result-list">
      ${options
        .map((item) => `
          <article class="flight-option-card">
            <div>
              <p class="flight-carrier">${escapeHtml(item.carrier)}</p>
              <p class="flight-route">${escapeHtml(item.from?.code)} → ${escapeHtml(item.to?.code)} • ${escapeHtml(item.departTime)} - ${escapeHtml(item.arrivalTime)}</p>
              <p class="flight-meta">${escapeHtml(item.duration)} • ${escapeHtml(item.stops)} • ${escapeHtml(item.cabinClass)} • Bagasi ${escapeHtml(item.baggage)}</p>
            </div>
            <div class="flight-price">
              <strong>${formatCurrencyIdr(item.priceIdr)}</strong>
              <span>${escapeHtml(String(item.seatsLeft))} seat tersisa</span>
            </div>
          </article>
        `)
        .join("")}
    </div>
  `;
}

async function fetchFlightOptions(values) {
  const response = await fetch(API_ENDPOINTS.flightOptions, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      from: values.kota_berangkat,
      to: values.kota_tujuan,
      fromCountry: values.negara_berangkat,
      toCountry: values.negara_tujuan,
      departDate: values.tanggal_berangkat,
      cabinClass: values.cabin_class,
      passengers: values.jumlah_penumpang,
    }),
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

$$('[data-lead-form="true"]').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const values = collectFormValues(form);
    const formType = form.getAttribute('data-form-type') || 'general_lead';
    const whatsapp = form.getAttribute('data-whatsapp') || DEFAULT_WHATSAPP;
    const apiEndpoint = form.getAttribute('data-api-endpoint') || API_ENDPOINTS.leads;
    const bookingMode = form.getAttribute('data-booking-form') === 'true';
    const bookingType = form.getAttribute('data-booking-type') || formType;
    const isFlightSearchForm = Boolean(values.kota_berangkat && values.kota_tujuan && values.tanggal_berangkat);

    let flightResult = { ok: true, data: null };
    if (isFlightSearchForm) {
      try {
        flightResult = await fetchFlightOptions(values);
        if (flightResult.ok) {
          renderFlightSearchResult(flightResult.data);
        } else {
          renderFlightSearchResult(flightResult.data?.message || "Rute flight belum ditemukan. Coba ubah kota/bandara.", true);
        }
      } catch (_error) {
        renderFlightSearchResult("Pencarian flight gagal. Coba beberapa saat lagi.", true);
        flightResult = { ok: false, data: {} };
      }
    }

    const payload = {
      formType,
      pageUrl: window.location.href,
      createdAt: new Date().toISOString(),
      values,
    };

    const apiResult = await postLeadToApi(apiEndpoint, payload);
    const bookingResult = bookingMode
      ? await postBooking({
        bookingType,
        formType,
        pageUrl: window.location.href,
        createdAt: new Date().toISOString(),
        values,
      })
      : { ok: true };

    const message = buildWhatsappMessage(formType, values);
    const messageResult = await sendConciergeMessage({
      to: whatsapp,
      message,
      source: `lead_form:${formType}`,
    });

    if (apiResult.ok && messageResult.ok && bookingResult.ok && flightResult.ok) {
      showToast(isFlightSearchForm ? 'Opsi flight ditemukan dan lead tersimpan.' : (bookingMode ? 'Lead, booking, dan pesan berhasil dikirim.' : (apiResult.data?.message || 'Lead dan pesan dummy berhasil dikirim.')));
    } else if (apiResult.ok && messageResult.ok && bookingResult.ok && isFlightSearchForm) {
      showToast('Lead tersimpan, tapi opsi flight belum ditemukan untuk rute ini.');
    } else if (apiResult.ok && bookingResult.ok) {
      showToast('Lead/booking tersimpan, tapi antrean pesan dummy gagal. Cek backend.');
    } else {
      showToast('Lead/booking gagal diproses. Pastikan backend dummy aktif.');
    }

    if (!isFlightSearchForm) {
      form.reset();
      const firstRequiredInput = $('input[required], select[required], textarea[required]', form);
      firstRequiredInput?.focus();
    }
  });
});

/* ------------------------- Quick WhatsApp Trigger ------------------------- */
$$('[data-whatsapp-trigger="true"]').forEach((button) => {
  button.addEventListener('click', async (event) => {
    event.preventDefault();
    const message = [
      '*Halo Asteria Voyage*',
      'Saya ingin konsultasi paket perjalanan premium.',
      `Halaman: ${window.location.href}`,
    ].join('\n');
    const response = await sendConciergeMessage({
      to: DEFAULT_WHATSAPP,
      message,
      source: 'quick_trigger',
    });
    showToast(response.ok ? (response.data?.message || 'Pesan dummy berhasil dikirim.') : 'Gagal kirim pesan dummy.');
  });
});

/* ------------------------- Journey Finder ------------------------- */
const finderForm = $('#journeyFinder');
const finderCount = $('#finderCount');
const finderReset = $('#finderReset');
const catalogCards = $$('.catalog-card[data-package]');

function matchBudgetFilter(cardBudget, selectedBudget) {
  if (selectedBudget === 'all') return true;
  const budget = Number(cardBudget || 0);
  if (selectedBudget === '25') return budget <= 25;
  if (selectedBudget === '50') return budget > 25 && budget <= 50;
  if (selectedBudget === '80') return budget > 50 && budget <= 80;
  if (selectedBudget === '999') return budget > 80;
  return true;
}

function matchDaysFilter(cardDays, selectedDays) {
  if (selectedDays === 'all') return true;
  const days = Number(cardDays || 0);
  if (selectedDays === '10') return days >= 10;
  return days === Number(selectedDays);
}

function applyFinderFilter() {
  if (!finderForm || !catalogCards.length) return;
  const region = $('#finder_region')?.value || 'all';
  const type = $('#finder_type')?.value || 'all';
  const budget = $('#finder_budget')?.value || 'all';
  const days = $('#finder_days')?.value || 'all';

  let visibleCount = 0;
  catalogCards.forEach((card) => {
    const passRegion = region === 'all' || card.dataset.region === region;
    const passType = type === 'all' || card.dataset.type === type;
    const passBudget = matchBudgetFilter(card.dataset.budget, budget);
    const passDays = matchDaysFilter(card.dataset.days, days);
    const visible = passRegion && passType && passBudget && passDays;

    card.classList.toggle('hidden', !visible);
    if (visible) visibleCount += 1;
  });

  if (finderCount) finderCount.textContent = String(visibleCount);
}

if (finderForm && catalogCards.length) {
  finderForm.addEventListener('change', applyFinderFilter);
  finderReset?.addEventListener('click', () => {
    finderForm.reset();
    applyFinderFilter();
    showToast('Filter direset ke semua paket.');
  });
  applyFinderFilter();
}

/* ------------------------- Package Compare ------------------------- */
const compareDock = $('#compareDock');
const compareCount = $('#compareCount');
const compareList = $('#compareList');
const compareSend = $('#compareSend');
const compareButtons = $$('[data-compare-toggle="true"]');
const selectedPackages = new Set();

function updateCompareDock() {
  if (!compareDock || !compareCount || !compareList) return;
  const selectedNames = Array.from(selectedPackages);
  const total = selectedNames.length;
  compareDock.hidden = total === 0;
  compareCount.textContent = `${total} paket dipilih`;
  compareList.textContent = total ? selectedNames.join(' | ') : 'Pilih hingga 3 paket untuk dibandingkan.';
}

compareButtons.forEach((button) => {
  const card = button.closest('.catalog-card');
  const packageName = card?.dataset.package;
  if (!packageName) return;

  button.addEventListener('click', () => {
    const alreadySelected = selectedPackages.has(packageName);
    if (alreadySelected) {
      selectedPackages.delete(packageName);
      button.classList.remove('active');
      updateCompareDock();
      return;
    }

    if (selectedPackages.size >= 3) {
      showToast('Maksimal 3 paket untuk compare.');
      return;
    }

    selectedPackages.add(packageName);
    button.classList.add('active');
    updateCompareDock();
  });
});

compareSend?.addEventListener('click', async () => {
  if (!selectedPackages.size) return;
  const details = Array.from(selectedPackages).map((name) => {
    const card = $(`.catalog-card[data-package="${name}"]`);
    const budget = card?.dataset.budget || '-';
    const days = card?.dataset.days || '-';
    return { name, budget: Number(budget), days: Number(days) };
  });

  const compareResult = await postCompare({
    pageUrl: window.location.href,
    packages: details,
  });

  if (!compareResult.ok) {
    showToast('Compare gagal diproses. Cek backend dummy.');
    return;
  }

  const message = [
    '*Request Compare Paket*',
    `Halaman: ${window.location.href}`,
    ...details.map((item) => `- ${item.name} (${item.days} hari, mulai ${item.budget} jt)`),
    '',
    compareResult.data?.message || 'Mohon bantu rekomendasi paket terbaik untuk kebutuhan saya.',
  ].join('\n');

  const messageResult = await sendConciergeMessage({
    to: DEFAULT_WHATSAPP,
    message,
    source: 'compare_packages',
  });

  if (messageResult.ok) {
    showToast(compareResult.data?.message || 'Hasil compare dummy berhasil dikirim.');
  } else {
    showToast('Compare berhasil, tapi pesan dummy gagal dikirim.');
  }
});

updateCompareDock();

/* ------------------------- Budget Estimator ------------------------- */
const estimatorPeople = $('#estimator_people');
const estimatorDays = $('#estimator_days');
const estimatorStyle = $('#estimator_style');
const estimatorRegion = $('#estimator_region');
const estimatorPeopleVal = $('#estimatorPeopleVal');
const estimatorDaysVal = $('#estimatorDaysVal');
const estimatorTotal = $('#estimatorTotal');
const estimatorRange = $('#estimatorRange');
const estimatorRecommendation = $('#estimatorRecommendation');

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
}

function updateEstimator() {
  if (!estimatorPeople || !estimatorDays || !estimatorStyle || !estimatorRegion) return;
  const people = Number(estimatorPeople.value || 2);
  const days = Number(estimatorDays.value || 8);
  const style = estimatorStyle.value;
  const region = estimatorRegion.value;

  const basePerDayMillion = { standard: 2.8, luxury: 4.2, ultra: 7.5 };
  const regionMultiplier = { asia: 1, europe: 1.35, 'middle-east': 1.15, oceania: 1.25 };

  const totalMillion = people * days * (basePerDayMillion[style] || 2.8) * (regionMultiplier[region] || 1);
  const total = Math.round(totalMillion * 1000000);
  const low = Math.round(total * 0.88);
  const high = Math.round(total * 1.12);

  const perPersonMillion = totalMillion / Math.max(people, 1);
  let recommendation = 'Swiss Alpine Signature';
  if (perPersonMillion < 30) recommendation = 'Dubai Prestige Retreat';
  if (perPersonMillion >= 30 && perPersonMillion < 45) recommendation = 'Japan Executive Immersion';
  if (perPersonMillion >= 45 && perPersonMillion < 65) recommendation = 'Italian Grand Romance';
  if (perPersonMillion >= 65) recommendation = 'Mediterranean Yacht Week';

  if (estimatorPeopleVal) estimatorPeopleVal.textContent = String(people);
  if (estimatorDaysVal) estimatorDaysVal.textContent = String(days);
  if (estimatorTotal) estimatorTotal.textContent = formatRupiah(total);
  if (estimatorRange) estimatorRange.textContent = `Range realistis: ${formatRupiah(low)} - ${formatRupiah(high)}`;
  if (estimatorRecommendation) {
    estimatorRecommendation.innerHTML = `
      <li>Rekomendasi: ${recommendation}</li>
      <li>Kelas layanan: ${style === 'ultra' ? 'Ultra Luxury' : style === 'luxury' ? 'Luxury Comfort' : 'Premium Standard'}</li>
      <li>Cocok untuk: ${people >= 4 ? 'Family / Group premium trip' : 'Couple / Executive trip'}</li>
    `;
  }
}

[estimatorPeople, estimatorDays, estimatorStyle, estimatorRegion].forEach((el) => {
  el?.addEventListener('input', updateEstimator);
  el?.addEventListener('change', updateEstimator);
});
updateEstimator();

/* ------------------------- Floating WhatsApp ------------------------- */
const floatingWA = document.createElement('button');
floatingWA.className = 'floating-wa';
floatingWA.type = 'button';
floatingWA.innerHTML = '<span>WhatsApp</span><span>Concierge</span>';
floatingWA.setAttribute('aria-label', 'Chat WhatsApp Concierge');

floatingWA.addEventListener('click', async () => {
  const message = [
    '*Halo Asteria Voyage*',
    'Saya ingin dibantu merancang perjalanan premium.',
    `Halaman: ${window.location.href}`,
  ].join('\n');
  const response = await sendConciergeMessage({
    to: DEFAULT_WHATSAPP,
    message,
    source: 'floating_button',
  });
  showToast(response.ok ? (response.data?.message || 'Pesan dummy berhasil dikirim.') : 'Gagal kirim pesan dummy.');
});

document.body.appendChild(floatingWA);

/* ------------------------- Customer Chat Widget ------------------------- */
function createChatWidget() {
  const storageKey = "asteria_chat_session_id";
  const panel = document.createElement("aside");
  panel.className = "chat-widget-panel";
  panel.hidden = true;
  panel.innerHTML = `
    <div class="chat-widget-head">
      <strong>Live Chat Concierge</strong>
      <button type="button" data-chat-close="true" aria-label="Tutup chat">x</button>
    </div>
    <div class="chat-widget-intro" id="chatWidgetIntro">
      <p>Mulai chat langsung dengan tim admin kami.</p>
      <div class="field">
        <label for="chatCustomerName">Nama</label>
        <input id="chatCustomerName" type="text" placeholder="Nama Anda" />
      </div>
      <div class="field">
        <label for="chatCustomerWa">WhatsApp</label>
        <input id="chatCustomerWa" type="tel" placeholder="0811 9001 120" />
      </div>
      <button class="btn btn-primary" type="button" id="chatStartButton">Mulai Chat</button>
    </div>
    <div class="chat-widget-body" id="chatWidgetBody"></div>
    <form class="chat-widget-form" id="chatWidgetForm">
      <input id="chatWidgetInput" type="text" placeholder="Ketik pesan Anda..." />
      <button class="btn btn-primary" type="submit">Kirim</button>
    </form>
  `;

  const fab = document.createElement("button");
  fab.className = "chat-widget-fab";
  fab.type = "button";
  fab.innerHTML = "<span>Chat</span><span>Admin</span>";
  fab.setAttribute("aria-label", "Buka chat admin");

  document.body.appendChild(panel);
  document.body.appendChild(fab);

  const intro = $("#chatWidgetIntro", panel);
  const body = $("#chatWidgetBody", panel);
  const form = $("#chatWidgetForm", panel);
  const input = $("#chatWidgetInput", panel);
  const startButton = $("#chatStartButton", panel);
  const nameInput = $("#chatCustomerName", panel);
  const waInput = $("#chatCustomerWa", panel);

  let chatSessionId = localStorage.getItem(storageKey) || "";
  let poller = null;

  function setChatReady(ready) {
    if (!intro || !form || !input || !body) return;
    intro.style.display = ready ? "none" : "grid";
    body.style.display = ready ? "grid" : "none";
    form.style.display = ready ? "flex" : "none";
    input.disabled = !ready;
  }

  function renderMessages(items) {
    if (!body) return;
    if (!items.length) {
      body.innerHTML = '<p class="chat-widget-empty">Belum ada pesan. Mulai percakapan sekarang.</p>';
      return;
    }

    body.innerHTML = items
      .map((msg) => {
        const sender = String(msg.sender || "system").toLowerCase();
        const safeText = escapeHtml(msg.text || "");
        const safeTime = escapeHtml(new Date(msg.createdAt || Date.now()).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
        return `
          <article class="chat-widget-bubble ${sender}">
            <p>${safeText}</p>
            <span>${safeTime}</span>
          </article>
        `;
      })
      .join("");
    body.scrollTop = body.scrollHeight;
  }

  async function fetchMessages() {
    if (!chatSessionId) return;
    try {
      const response = await fetch(`${API_ENDPOINTS.chatSessions}/${chatSessionId}/messages`);
      if (!response.ok) return;
      const data = await response.json().catch(() => ({}));
      const messages = Array.isArray(data.messages) ? data.messages : [];
      setChatReady(true);
      renderMessages(messages);
    } catch (_error) {
      // Ignore transient errors in dummy widget.
    }
  }

  async function createSession() {
    const customerName = String(nameInput?.value || "").trim() || "Guest";
    const whatsapp = String(waInput?.value || "").trim() || "-";

    try {
      const response = await fetch(API_ENDPOINTS.chatSessions, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          whatsapp,
          source: "web_chat_widget",
          pageUrl: window.location.href,
        }),
      });
      if (!response.ok) return false;
      const data = await response.json().catch(() => ({}));
      chatSessionId = data.session?.id || "";
      if (!chatSessionId) return false;

      localStorage.setItem(storageKey, chatSessionId);
      await fetchMessages();
      startPolling();
      return true;
    } catch (_error) {
      return false;
    }
  }

  async function sendChatMessage(text) {
    if (!chatSessionId || !text) return;
    try {
      await fetch(`${API_ENDPOINTS.chatSessions}/${chatSessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: "customer", text }),
      });
      await fetchMessages();
    } catch (_error) {
      showToast("Gagal kirim chat. Coba lagi.");
    }
  }

  function startPolling() {
    if (poller) clearInterval(poller);
    poller = setInterval(fetchMessages, 4000);
  }

  function openWidget() {
    panel.hidden = false;
    if (chatSessionId) {
      fetchMessages();
      startPolling();
    } else {
      setChatReady(false);
    }
  }

  function closeWidget() {
    panel.hidden = true;
  }

  fab.addEventListener("click", openWidget);
  panel.addEventListener("click", (event) => {
    const closeButton = event.target.closest('[data-chat-close="true"]');
    if (closeButton) closeWidget();
  });

  startButton?.addEventListener("click", async () => {
    const created = await createSession();
    if (!created) {
      showToast("Sesi chat gagal dibuat.");
      return;
    }
    showToast("Chat aktif. Admin akan merespons.");
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = String(input?.value || "").trim();
    if (!message) return;
    input.value = "";
    await sendChatMessage(message);
  });

  if (chatSessionId) {
    setChatReady(true);
    fetchMessages();
  } else {
    setChatReady(false);
  }
}

if (!window.location.pathname.endsWith("admin.html")) {
  createChatWidget();
}

