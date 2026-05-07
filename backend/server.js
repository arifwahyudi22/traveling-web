const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { FLIGHT_LOCATIONS, getCountryList } = require('./flight-data');

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

const memoryStore = {
  leads: [],
  messages: [],
  compares: [],
  bookings: [],
  chatSessions: [],
};

function newId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function cleanString(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function sanitizeText(value) {
  return cleanString(value).replace(/\s+/g, ' ').trim();
}

function scorePackage(item) {
  const budget = Number(item.budget || 0);
  const days = Number(item.days || 0);
  return budget * 0.8 + days * 1.2;
}

function normalizeLead(body) {
  return {
    id: newId('lead'),
    formType: cleanString(body.formType, 'general_lead'),
    pageUrl: cleanString(body.pageUrl, 'unknown'),
    createdAt: cleanString(body.createdAt, new Date().toISOString()),
    values: typeof body.values === 'object' && body.values ? body.values : {},
    source: cleanString(body.source, 'frontend'),
  };
}

function normalizeMessage(body) {
  return {
    id: newId('msg'),
    to: cleanString(body.to, '628119001120'),
    channel: cleanString(body.channel, 'whatsapp_dummy'),
    message: cleanString(body.message, '(empty)'),
    source: cleanString(body.source, 'frontend'),
    pageUrl: cleanString(body.pageUrl, 'unknown'),
    createdAt: new Date().toISOString(),
    status: 'queued_dummy',
  };
}

function normalizeBooking(body) {
  const values = typeof body.values === 'object' && body.values ? body.values : {};
  const customerName = cleanString(
    body.customerName || values.nama_kontak || values.nama_lengkap || values.nama || values.name,
    'Pelanggan Tanpa Nama'
  );

  return {
    id: newId('book'),
    bookingType: cleanString(body.bookingType || body.formType, 'general_booking'),
    packageName: cleanString(body.packageName || values.nama_paket || values.paket || '-'),
    packageSlug: cleanString(body.packageSlug || values.slug_paket || '-'),
    customerName,
    whatsapp: cleanString(body.whatsapp || values.whatsapp || values.phone, '-'),
    travelDate: cleanString(body.travelDate || values.tanggal || values.bulan_keberangkatan || values.tanggal_berangkat, '-'),
    status: cleanString(body.status, 'new'),
    priority: cleanString(body.priority, 'normal'),
    assignee: cleanString(body.assignee, '-'),
    source: cleanString(body.source, 'frontend'),
    pageUrl: cleanString(body.pageUrl, 'unknown'),
    createdAt: cleanString(body.createdAt, new Date().toISOString()),
    updatedAt: new Date().toISOString(),
    note: cleanString(body.note || values.catatan || values.preferensi || ''),
    values,
  };
}

function normalizeChatSession(body) {
  const customerName = cleanString(body.customerName, 'Guest');
  const now = new Date().toISOString();

  return {
    id: newId('chat'),
    customerName,
    whatsapp: cleanString(body.whatsapp, '-'),
    source: cleanString(body.source, 'web_widget'),
    pageUrl: cleanString(body.pageUrl, 'unknown'),
    createdAt: now,
    updatedAt: now,
    status: 'open',
    assignedTo: cleanString(body.assignedTo, '-'),
    messages: [
      {
        id: newId('chatmsg'),
        sender: 'system',
        text: `Halo ${customerName}, concierge kami siap membantu.`,
        createdAt: now,
      },
    ],
  };
}

function findChatSession(sessionId) {
  return memoryStore.chatSessions.find((session) => session.id === sessionId);
}

function pushChatMessage(session, sender, text) {
  const message = {
    id: newId('chatmsg'),
    sender,
    text,
    createdAt: new Date().toISOString(),
  };

  session.messages.push(message);
  session.updatedAt = message.createdAt;
  return message;
}

function findFlightLocation(query, country = '') {
  const q = cleanString(query, '').toLowerCase();
  const countryFilter = cleanString(country, '').toLowerCase();

  let items = FLIGHT_LOCATIONS.slice();
  if (countryFilter) {
    items = items.filter((item) => item.country.toLowerCase() === countryFilter);
  }

  if (!q) return items[0] || null;
  return items.find((item) => (
    item.code.toLowerCase() === q
    || item.city.toLowerCase() === q
    || `${item.city} - ${item.code} (${item.country})`.toLowerCase() === q
  ))
    || items.find((item) => (
      item.code.toLowerCase().includes(q)
      || item.city.toLowerCase().includes(q)
      || item.country.toLowerCase().includes(q)
      || item.airport.toLowerCase().includes(q)
    ))
    || null;
}

function buildFlightOptions({ from, to, cabinClass, passengers, departDate }) {
  const classes = { economy: 6.2, business: 12.8, first: 19.5 };
  const cabin = cleanString(cabinClass, 'Economy');
  const passengerCount = Number((String(passengers).match(/\d+/) || ['1'])[0] || 1);
  const seed = `${from.code}${to.code}${departDate}${cabin}`.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const carrierPool = ['Garuda Indonesia', 'Singapore Airlines', 'Qatar Airways', 'Emirates', 'Turkish Airlines', 'Cathay Pacific'];
  const stopsPool = ['Direct', '1 Stop', '1 Stop', '2 Stops'];
  const basePrice = Math.max(380, ((seed % 900) + 380)) * (classes[cabin.toLowerCase()] || classes.economy);
  const baseDuration = Math.max(4, 5 + ((seed % 20)));

  return Array.from({ length: 5 }).map((_, index) => {
    const carrier = carrierPool[(seed + index) % carrierPool.length];
    const stops = stopsPool[(seed + index) % stopsPool.length];
    const departHour = String((6 + ((seed + index * 3) % 14))).padStart(2, '0');
    const departMinute = ((seed + index * 13) % 2) === 0 ? '10' : '40';
    const durationHour = String(baseDuration + index).padStart(2, '0');
    const durationMinute = index % 2 === 0 ? '20' : '55';
    const price = Math.round((basePrice + index * 71) * passengerCount);

    return {
      id: newId('flt'),
      carrier,
      from,
      to,
      departDate,
      departTime: `${departHour}:${departMinute}`,
      arrivalTime: `${String((Number(departHour) + Number(durationHour)) % 24).padStart(2, '0')}:${durationMinute}`,
      duration: `${durationHour}j ${durationMinute}m`,
      cabinClass: cabin,
      stops,
      passengers: passengerCount,
      priceUsd: price,
      priceIdr: Math.round(price * 16000),
      seatsLeft: Math.max(2, 9 - index),
      baggage: cabin.toLowerCase() === 'economy' ? '20kg' : cabin.toLowerCase() === 'business' ? '35kg' : '45kg',
    };
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'web-travel-backend',
    environment: process.env.NODE_ENV || 'development',
    now: new Date().toISOString(),
    totals: {
      leads: memoryStore.leads.length,
      messages: memoryStore.messages.length,
      compares: memoryStore.compares.length,
      bookings: memoryStore.bookings.length,
      chatSessions: memoryStore.chatSessions.length,
    },
  });
});

app.post('/api/leads', (req, res) => {
  const lead = normalizeLead(req.body || {});
  memoryStore.leads.unshift(lead);

  res.status(201).json({
    ok: true,
    message: 'Lead dummy diterima. Tim concierge simulasi akan follow-up.',
    lead,
  });
});

app.post('/api/bookings', (req, res) => {
  const booking = normalizeBooking(req.body || {});
  memoryStore.bookings.unshift(booking);

  res.status(201).json({
    ok: true,
    message: 'Booking dummy berhasil dibuat dan masuk dashboard admin.',
    booking,
  });
});

app.get('/api/bookings', (req, res) => {
  const limit = Math.max(1, Math.min(300, Number(req.query.limit || 100)));
  const status = cleanString(req.query.status, 'all').toLowerCase();
  const search = cleanString(req.query.search, '').toLowerCase();

  let items = memoryStore.bookings.slice();
  if (status !== 'all') {
    items = items.filter((item) => item.status.toLowerCase() === status);
  }

  if (search) {
    items = items.filter((item) => (
      item.customerName.toLowerCase().includes(search)
      || item.whatsapp.toLowerCase().includes(search)
      || item.packageName.toLowerCase().includes(search)
      || item.bookingType.toLowerCase().includes(search)
    ));
  }

  res.json({ ok: true, total: items.length, items: items.slice(0, limit) });
});

app.patch('/api/bookings/:id', (req, res) => {
  const booking = memoryStore.bookings.find((item) => item.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ ok: false, message: 'Booking tidak ditemukan.' });
  }

  const data = req.body || {};
  if (data.status) booking.status = cleanString(data.status, booking.status);
  if (data.priority) booking.priority = cleanString(data.priority, booking.priority);
  if (data.assignee) booking.assignee = cleanString(data.assignee, booking.assignee);
  if (typeof data.note === 'string') booking.note = cleanString(data.note, booking.note);
  booking.updatedAt = new Date().toISOString();

  return res.json({ ok: true, message: 'Booking berhasil diupdate.', booking });
});

app.post('/api/messages', (req, res) => {
  const data = req.body || {};
  if (!data.message) {
    return res.status(400).json({ ok: false, message: 'Field "message" wajib diisi.' });
  }

  const message = normalizeMessage(data);
  memoryStore.messages.unshift(message);

  return res.status(201).json({
    ok: true,
    message: 'Pesan dummy masuk ke antrean WhatsApp simulasi.',
    queueId: message.id,
    queuedAt: message.createdAt,
  });
});

app.post('/api/compare', (req, res) => {
  const packages = Array.isArray(req.body?.packages) ? req.body.packages : [];
  if (!packages.length) {
    return res.status(400).json({ ok: false, message: 'Pilih minimal 1 paket untuk dibandingkan.' });
  }

  const normalized = packages.map((item) => ({
    name: cleanString(item.name, 'Unknown Package'),
    days: Number(item.days || 0),
    budget: Number(item.budget || 0),
  }));

  const ranked = normalized.map((item) => ({ ...item, score: scorePackage(item) })).sort((a, b) => b.score - a.score);
  const compare = {
    id: newId('cmp'),
    createdAt: new Date().toISOString(),
    pageUrl: cleanString(req.body?.pageUrl, 'unknown'),
    packages: ranked,
    recommendation: ranked[0]?.name || 'Belum ada rekomendasi',
  };

  memoryStore.compares.unshift(compare);

  return res.status(201).json({
    ok: true,
    message: `Rekomendasi dummy terbaik: ${compare.recommendation}`,
    compare,
  });
});

app.post('/api/chat/sessions', (req, res) => {
  const session = normalizeChatSession(req.body || {});
  memoryStore.chatSessions.unshift(session);

  return res.status(201).json({
    ok: true,
    message: 'Sesi chat berhasil dibuat.',
    session: {
      id: session.id,
      customerName: session.customerName,
      whatsapp: session.whatsapp,
      status: session.status,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    },
  });
});

app.get('/api/chat/sessions', (req, res) => {
  const limit = Math.max(1, Math.min(200, Number(req.query.limit || 50)));
  const status = cleanString(req.query.status, 'all').toLowerCase();

  let sessions = memoryStore.chatSessions.slice();
  if (status !== 'all') {
    sessions = sessions.filter((item) => item.status.toLowerCase() === status);
  }

  const items = sessions
    .sort((a, b) => Number(new Date(b.updatedAt)) - Number(new Date(a.updatedAt)))
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      customerName: item.customerName,
      whatsapp: item.whatsapp,
      status: item.status,
      assignedTo: item.assignedTo,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      lastMessage: item.messages[item.messages.length - 1]?.text || '-',
      totalMessages: item.messages.length,
    }));

  return res.json({ ok: true, total: sessions.length, items });
});

app.get('/api/chat/sessions/:id/messages', (req, res) => {
  const session = findChatSession(req.params.id);
  if (!session) {
    return res.status(404).json({ ok: false, message: 'Sesi chat tidak ditemukan.' });
  }

  return res.json({
    ok: true,
    session: {
      id: session.id,
      customerName: session.customerName,
      whatsapp: session.whatsapp,
      status: session.status,
      assignedTo: session.assignedTo,
      updatedAt: session.updatedAt,
    },
    messages: session.messages,
  });
});

app.post('/api/chat/sessions/:id/messages', (req, res) => {
  const session = findChatSession(req.params.id);
  if (!session) {
    return res.status(404).json({ ok: false, message: 'Sesi chat tidak ditemukan.' });
  }

  const sender = cleanString(req.body?.sender, 'customer').toLowerCase();
  const text = sanitizeText(req.body?.text);

  if (!['customer', 'admin', 'system'].includes(sender)) {
    return res.status(400).json({ ok: false, message: 'Sender tidak valid.' });
  }
  if (!text) {
    return res.status(400).json({ ok: false, message: 'Pesan tidak boleh kosong.' });
  }

  const item = pushChatMessage(session, sender, text);

  if (sender === 'customer') {
    pushChatMessage(session, 'system', 'Pesan Anda sudah diterima. Admin concierge akan membalas secepatnya.');
  }

  return res.status(201).json({ ok: true, message: 'Pesan chat tersimpan.', item });
});

app.patch('/api/chat/sessions/:id', (req, res) => {
  const session = findChatSession(req.params.id);
  if (!session) {
    return res.status(404).json({ ok: false, message: 'Sesi chat tidak ditemukan.' });
  }

  const status = cleanString(req.body?.status, '');
  const assignedTo = cleanString(req.body?.assignedTo, '');

  if (status) session.status = status;
  if (assignedTo) session.assignedTo = assignedTo;
  session.updatedAt = new Date().toISOString();

  return res.json({ ok: true, message: 'Sesi chat diperbarui.', session });
});

app.get('/api/flights/locations', (req, res) => {
  const limit = Math.max(1, Math.min(1000, Number(req.query.limit || 500)));
  const country = cleanString(req.query.country, '').toLowerCase();

  let locations = FLIGHT_LOCATIONS.slice();
  if (country) {
    locations = locations.filter((item) => item.country.toLowerCase() === country);
  }

  res.json({
    ok: true,
    countries: getCountryList(),
    totalLocations: locations.length,
    locations: locations.slice(0, limit),
  });
});

app.get('/api/flights/search', (req, res) => {
  const q = cleanString(req.query.q, '').toLowerCase();
  const country = cleanString(req.query.country, '').toLowerCase();
  const limit = Math.max(1, Math.min(200, Number(req.query.limit || 25)));

  let items = FLIGHT_LOCATIONS.slice();
  if (country) {
    items = items.filter((item) => item.country.toLowerCase() === country);
  }

  if (q) {
    items = items.filter((item) => (
      item.code.toLowerCase().includes(q)
      || item.city.toLowerCase().includes(q)
      || item.country.toLowerCase().includes(q)
      || item.airport.toLowerCase().includes(q)
    ));
  }

  res.json({ ok: true, query: q, total: items.length, items: items.slice(0, limit) });
});

app.post('/api/flights/options', (req, res) => {
  const fromQuery = cleanString(req.body?.from || req.body?.fromQuery, '');
  const toQuery = cleanString(req.body?.to || req.body?.toQuery, '');
  const fromCountry = cleanString(req.body?.fromCountry, '');
  const toCountry = cleanString(req.body?.toCountry, '');
  const departDate = cleanString(req.body?.departDate, new Date().toISOString().slice(0, 10));
  const cabinClass = cleanString(req.body?.cabinClass, 'Economy');
  const passengers = cleanString(req.body?.passengers, '1');

  const from = findFlightLocation(fromQuery, fromCountry);
  const to = findFlightLocation(toQuery, toCountry);

  if (!from || !to) {
    return res.status(404).json({
      ok: false,
      message: 'Rute belum ditemukan. Coba gunakan kode bandara atau kota utama.',
    });
  }

  const options = buildFlightOptions({
    from,
    to,
    cabinClass,
    passengers,
    departDate,
  });

  return res.json({
    ok: true,
    route: `${from.city} (${from.code}) -> ${to.city} (${to.code})`,
    total: options.length,
    options,
  });
});

app.get('/api/admin/summary', (_req, res) => {
  const bookingByStatus = memoryStore.bookings.reduce((acc, item) => {
    const key = cleanString(item.status, 'new').toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const openChats = memoryStore.chatSessions.filter((item) => cleanString(item.status, 'open').toLowerCase() === 'open').length;

  res.json({
    ok: true,
    totals: {
      leads: memoryStore.leads.length,
      bookings: memoryStore.bookings.length,
      messages: memoryStore.messages.length,
      compares: memoryStore.compares.length,
      chatSessions: memoryStore.chatSessions.length,
      openChats,
    },
    bookingByStatus,
    recentBookings: memoryStore.bookings.slice(0, 5),
    recentChats: memoryStore.chatSessions.slice(0, 5).map((item) => ({
      id: item.id,
      customerName: item.customerName,
      status: item.status,
      updatedAt: item.updatedAt,
      lastMessage: item.messages[item.messages.length - 1]?.text || '-',
    })),
  });
});

app.get('/api/logs', (req, res) => {
  const limit = Math.max(1, Math.min(100, Number(req.query.limit || 20)));

  res.json({
    ok: true,
    limit,
    leads: memoryStore.leads.slice(0, limit),
    messages: memoryStore.messages.slice(0, limit),
    compares: memoryStore.compares.slice(0, limit),
    bookings: memoryStore.bookings.slice(0, limit),
    chats: memoryStore.chatSessions.slice(0, limit),
  });
});

app.use((_req, res) => {
  res.status(404).json({ ok: false, message: 'Endpoint tidak ditemukan.' });
});

app.listen(port, () => {
  console.log(`Dummy backend listening on http://localhost:${port}`);
});
