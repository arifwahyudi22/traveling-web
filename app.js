const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const DEFAULT_WHATSAPP = "628119001120";
const DEFAULT_API_ENDPOINT = (window.ASTERIA_API_ENDPOINT || "").trim();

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

const bookingTemplates = {
  flight: {
    submit: "Cari Opsi Flight",
    fields: [
      { label: "Kota Berangkat", name: "kota_berangkat", type: "text", placeholder: "Jakarta (CGK)", required: true },
      { label: "Kota Tujuan", name: "kota_tujuan", type: "text", placeholder: "Paris (CDG)", required: true },
      { label: "Tanggal Berangkat", name: "tanggal_berangkat", type: "date", required: true },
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
};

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
  `;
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
  renderBooking($(".booking-panel .tab-btn.active")?.dataset.type || "flight");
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
  const url = (endpoint || DEFAULT_API_ENDPOINT).trim();
  if (!url) return { ok: true, skipped: true };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return { ok: response.ok, skipped: false };
  } catch (error) {
    return { ok: false, skipped: false, error };
  }
}

function openWhatsapp(phone, message) {
  const waNumber = sanitizeWhatsapp(phone) || DEFAULT_WHATSAPP;
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  const newTab = window.open(waUrl, '_blank', 'noopener,noreferrer');
  if (!newTab) window.location.href = waUrl;
}

function collectFormValues(form) {
  const formData = new FormData(form);
  const values = {};
  formData.forEach((value, key) => {
    values[key] = String(value).trim();
  });
  return values;
}

$$('[data-lead-form="true"]').forEach((form) => {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const values = collectFormValues(form);
    const formType = form.getAttribute('data-form-type') || 'general_lead';
    const whatsapp = form.getAttribute('data-whatsapp') || DEFAULT_WHATSAPP;
    const apiEndpoint = form.getAttribute('data-api-endpoint') || DEFAULT_API_ENDPOINT;

    const payload = {
      formType,
      pageUrl: window.location.href,
      createdAt: new Date().toISOString(),
      values,
    };

    const apiResult = await postLeadToApi(apiEndpoint, payload);
    const message = buildWhatsappMessage(formType, values);
    openWhatsapp(whatsapp, message);

    if (apiResult.ok || apiResult.skipped) {
      showToast('Lead terkirim. Tim concierge kami akan follow up via WhatsApp.');
    } else {
      showToast('Lead dibuka ke WhatsApp. API belum tersambung, silakan cek endpoint.');
    }

    form.reset();

    const firstRequiredInput = $('input[required], select[required], textarea[required]', form);
    firstRequiredInput?.focus();
  });
});

/* ------------------------- Quick WhatsApp Trigger ------------------------- */
$$('[data-whatsapp-trigger="true"]').forEach((button) => {
  button.addEventListener('click', (event) => {
    event.preventDefault();
    const message = [
      '*Halo Asteria Voyage*',
      'Saya ingin konsultasi paket perjalanan premium.',
      `Halaman: ${window.location.href}`,
    ].join('\n');
    openWhatsapp(DEFAULT_WHATSAPP, message);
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
  compareList.textContent = total ? selectedNames.join(' • ') : 'Pilih hingga 3 paket untuk dibandingkan.';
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

compareSend?.addEventListener('click', () => {
  if (!selectedPackages.size) return;
  const details = Array.from(selectedPackages).map((name) => {
    const card = $(`.catalog-card[data-package="${name}"]`);
    const budget = card?.dataset.budget || '-';
    const days = card?.dataset.days || '-';
    return `- ${name} (${days} hari, mulai ${budget} jt)`;
  });

  const message = [
    '*Request Compare Paket*',
    `Halaman: ${window.location.href}`,
    '',
    ...details,
    '',
    'Mohon bantu rekomendasi paket terbaik untuk kebutuhan saya.',
  ].join('\n');

  openWhatsapp(DEFAULT_WHATSAPP, message);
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

floatingWA.addEventListener('click', () => {
  const message = [
    '*Halo Asteria Voyage*',
    'Saya ingin dibantu merancang perjalanan premium.',
    `Halaman: ${window.location.href}`,
  ].join('\n');
  openWhatsapp(DEFAULT_WHATSAPP, message);
});

document.body.appendChild(floatingWA);
