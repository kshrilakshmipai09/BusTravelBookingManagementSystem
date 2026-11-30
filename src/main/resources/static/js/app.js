/* Bus Travel Booking Management System - frontend logic (Vanilla JS + Fetch API) */
const API = '/api/v1/bus-bookings';
const PAGE_SIZE = 5;
const CITIES = ['Bengaluru', 'Chennai', 'Coimbatore', 'Goa', 'Hubballi', 'Hyderabad', 'Kochi', 'Mangaluru',
                'Mumbai', 'Mysuru', 'Pune', 'Shivamogga', 'Udupi'];

let allBookings = [];
let filtered = [];
let currentPage = 1;
let pendingCancelId = null;

const $ = (id) => document.getElementById(id);
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v) => Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------------------------------------------------------------- API helper */
async function api(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch (e) {
    throw new Error('Cannot reach the server. Make sure the Spring Boot application is running.');
  }
  if (!res.ok) {
    let msg = `Request failed (HTTP ${res.status}).`;
    try { const body = await res.json(); if (body.message) msg = body.message; } catch (e) { /* no body */ }
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

/* ---------------------------------------------------------------- alerts */
function showAlert(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `alert alert-${type} alert-dismissible shadow-sm`;
  el.setAttribute('role', 'alert');
  el.innerHTML = `${esc(message)}<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>`;
  $('alertBox').appendChild(el);
  setTimeout(() => bootstrap.Alert.getOrCreateInstance(el).close(), 5000);
}

/* ---------------------------------------------------------------- navigation */
function showSection(name) {
  document.querySelectorAll('.page-section').forEach((s) => s.classList.add('d-none'));
  $('sec-' + name).classList.remove('d-none');
  document.querySelectorAll('.sidebar .nav-link[data-section]').forEach((l) =>
    l.classList.toggle('active', l.dataset.section === name));
  $('sidebar').classList.remove('open');
  if (name === 'book' && !$('bookingId').value) resetForm();
  if (name !== 'book' && $('bookingId').value) resetForm();
}

/* ---------------------------------------------------------------- bookings */
async function loadBookings() {
  try {
    allBookings = await api(API);
    allBookings.sort((a, b) => b.bookingId - a.bookingId);
    applySearch();
    renderDashboard();
  } catch (e) {
    allBookings = [];
    applySearch();
    renderDashboard();
    showAlert(e.message, 'danger');
  }
}

function applySearch() {
  const q = $('searchInput').value.trim().toLowerCase();
  filtered = q ? allBookings.filter((b) => b.passengerName.toLowerCase().includes(q)) : allBookings.slice();
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > pages) currentPage = pages;
  renderTable();
}

function renderTable() {
  const body = $('bookingsBody');
  if (!filtered.length) {
    body.innerHTML = `<tr><td colspan="9" class="text-center py-4">${allBookings.length ? 'No bookings match your search.' : 'No bookings yet. Use Book Ticket to add the first one.'}</td></tr>`;
  } else {
    const start = (currentPage - 1) * PAGE_SIZE;
    body.innerHTML = filtered.slice(start, start + PAGE_SIZE).map((b) => `
      <tr>
        <td>${b.bookingId}</td><td>${esc(b.passengerName)}</td><td>${esc(b.busNumber)}</td>
        <td>${esc(b.source)}</td><td>${esc(b.destination)}</td><td>${esc(b.travelDate)}</td>
        <td>${b.seatNumber}</td><td>₹${money(b.ticketFare)}</td>
        <td class="text-nowrap">
          <button class="btn btn-sm btn-outline-primary me-1" data-edit="${b.bookingId}"><i class="bi bi-pencil-square"></i> Edit</button>
          <button class="btn btn-sm btn-outline-danger" data-cancel="${b.bookingId}"><i class="bi bi-x-circle"></i> Cancel</button>
        </td>
      </tr>`).join('');
  }
  renderPagination();
}

function renderPagination() {
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const from = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(currentPage * PAGE_SIZE, filtered.length);
  $('pageInfo').textContent = `Showing ${from}–${to} of ${filtered.length}`;
  let html = `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage - 1}">Previous</a></li>`;
  for (let i = 1; i <= pages; i++) {
    html += `<li class="page-item ${i === currentPage ? 'active' : ''}"><a class="page-link" href="#" data-page="${i}">${i}</a></li>`;
  }
  html += `<li class="page-item ${currentPage === pages ? 'disabled' : ''}"><a class="page-link" href="#" data-page="${currentPage + 1}">Next</a></li>`;
  $('pagination').innerHTML = html;
}

function renderDashboard() {
  $('statTotal').textContent = allBookings.length;
  $('statRevenue').textContent = '₹' + money(allBookings.reduce((s, b) => s + Number(b.ticketFare), 0));
  $('statToday').textContent = allBookings.filter((b) => b.travelDate === todayStr()).length;
  const latest = allBookings.slice(0, 5);
  $('latestBody').innerHTML = latest.length
    ? latest.map((b) => `<tr><td>${b.bookingId}</td><td>${esc(b.passengerName)}</td><td>${esc(b.busNumber)}</td>
        <td>${esc(b.source)} → ${esc(b.destination)}</td><td>${esc(b.travelDate)}</td><td>${b.seatNumber}</td></tr>`).join('')
    : '<tr><td colspan="6" class="text-center py-3">No bookings yet.</td></tr>';
}

/* ---------------------------------------------------------------- form */
function formData() {
  return {
    passengerName: $('passengerName').value.trim(),
    busNumber: $('busNumber').value.trim(),
    source: $('source').value,
    destination: $('destination').value,
    travelDate: $('travelDate').value || null,
    seatNumber: $('seatNumber').value === '' ? null : Number($('seatNumber').value),
    ticketFare: $('ticketFare').value === '' ? null : Number($('ticketFare').value)
  };
}

function resetForm() {
  $('bookingForm').reset();
  $('bookingId').value = '';
  $('source').value = '';
  $('destination').value = '';
  $('formTitle').textContent = 'Book a Ticket';
  $('submitBtn').innerHTML = '<i class="bi bi-check2-circle"></i> Book Ticket';
}

async function submitForm(ev) {
  ev.preventDefault();
  const id = $('bookingId').value;
  const editing = id !== '';
  try {
    await api(editing ? `${API}/${id}` : API, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(formData()) });
    showAlert(editing ? 'Ticket updated successfully.' : 'Ticket booked successfully.');
    resetForm();
    await loadBookings();
    showSection('bookings');
  } catch (e) {
    showAlert(e.message, 'danger');
  }
}

async function startEdit(id) {
  try {
    const b = await api(`${API}/${id}`);
    showSection('book');
    $('bookingId').value = b.bookingId;
    $('passengerName').value = b.passengerName;
    $('busNumber').value = b.busNumber;
    $('source').value = b.source;
    $('destination').value = b.destination;
    $('travelDate').value = b.travelDate;
    $('seatNumber').value = b.seatNumber;
    $('ticketFare').value = b.ticketFare;
    $('formTitle').textContent = `Update Ticket #${b.bookingId}`;
    $('submitBtn').innerHTML = '<i class="bi bi-check2-circle"></i> Update Ticket';
  } catch (e) {
    showAlert(e.message, 'danger');
  }
}

const cancelModal = () => bootstrap.Modal.getOrCreateInstance($('cancelModal'));

function askCancel(id) {
  const b = allBookings.find((x) => x.bookingId === id);
  pendingCancelId = id;
  $('cancelText').textContent = b
    ? `Cancel ticket #${b.bookingId} for ${b.passengerName} (seat ${b.seatNumber}, bus ${b.busNumber}, ${b.travelDate})? This cannot be undone.`
    : `Cancel ticket #${id}? This cannot be undone.`;
  cancelModal().show();
}

async function confirmCancel() {
  try {
    await api(`${API}/${pendingCancelId}`, { method: 'DELETE' });
    cancelModal().hide();
    showAlert('Ticket cancelled successfully.');
    await loadBookings();
  } catch (e) {
    cancelModal().hide();
    showAlert(e.message, 'danger');
  }
}

/* ---------------------------------------------------------------- reports */
function renderReport(targetId, list, label) {
  const t = $(targetId);
  if (!list.length) {
    t.innerHTML = `<div class="empty-note">No bookings found for ${esc(label)}.</div>`;
    return;
  }
  const total = list.reduce((s, b) => s + Number(b.ticketFare), 0);
  t.innerHTML = `<div class="report-summary">${list.length} booking(s) · Total fare ₹${money(total)}</div>
    <div class="table-responsive"><table class="table table-sm table-striped">
      <thead><tr><th>ID</th><th>Passenger</th><th>Bus</th><th>Route</th><th>Date</th><th>Seat</th><th>Fare</th></tr></thead>
      <tbody>${list.map((b) => `<tr><td>${b.bookingId}</td><td>${esc(b.passengerName)}</td><td>${esc(b.busNumber)}</td>
        <td>${esc(b.source)} → ${esc(b.destination)}</td><td>${esc(b.travelDate)}</td><td>${b.seatNumber}</td>
        <td>₹${money(b.ticketFare)}</td></tr>`).join('')}</tbody></table></div>`;
}

async function runReport(url, targetId, label) {
  $(targetId).innerHTML = '<div class="empty-note">Loading…</div>';
  try {
    renderReport(targetId, await api(url), label);
  } catch (e) {
    $(targetId).innerHTML = '';
    showAlert(e.message, 'danger');
  }
}

function routeReport() {
  const s = $('rrSource').value, d = $('rrDest').value;
  if (!s || !d) return showAlert('Select both source and destination.', 'warning');
  if (s === d) return showAlert('Source and destination must not be the same.', 'warning');
  runReport(`${API}/reports/route?source=${encodeURIComponent(s)}&dest=${encodeURIComponent(d)}`, 'routeResult', `${s} → ${d}`);
}
function dateReport() {
  const d = $('rdDate').value;
  if (!d) return showAlert('Select a travel date.', 'warning');
  runReport(`${API}/reports/date?travelDate=${encodeURIComponent(d)}`, 'dateResult', d);
}
function passengerReport() {
  const n = $('rpName').value.trim();
  if (!n) return showAlert('Enter a passenger name.', 'warning');
  runReport(`${API}/reports/passenger?passengerName=${encodeURIComponent(n)}`, 'passengerResult', n);
}

/* ---------------------------------------------------------------- init */
function fillCities() {
  document.querySelectorAll('.city-select').forEach((sel) => {
    sel.innerHTML = '<option value="">Select city</option>' + CITIES.map((c) => `<option value="${c}">${c}</option>`).join('');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  fillCities();
  $('travelDate').min = todayStr();

  document.querySelectorAll('.sidebar .nav-link[data-section]').forEach((l) =>
    l.addEventListener('click', (e) => { e.preventDefault(); showSection(l.dataset.section); }));
  $('logoutLink').addEventListener('click', (e) => {
    e.preventDefault();
    showSection('dashboard');
    showAlert('You have been logged out. (This demo project has no login screen.)', 'info');
  });
  $('menuToggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));

  $('bookingForm').addEventListener('submit', submitForm);
  $('resetBtn').addEventListener('click', resetForm);
  $('searchInput').addEventListener('input', () => { currentPage = 1; applySearch(); });

  $('bookingsBody').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const cancel = e.target.closest('[data-cancel]');
    if (edit) startEdit(Number(edit.dataset.edit));
    if (cancel) askCancel(Number(cancel.dataset.cancel));
  });
  $('pagination').addEventListener('click', (e) => {
    e.preventDefault();
    const a = e.target.closest('[data-page]');
    if (!a || a.parentElement.classList.contains('disabled')) return;
    currentPage = Number(a.dataset.page);
    renderTable();
  });
  $('confirmCancelBtn').addEventListener('click', confirmCancel);

  $('routeBtn').addEventListener('click', routeReport);
  $('dateBtn').addEventListener('click', dateReport);
  $('passengerBtn').addEventListener('click', passengerReport);

  loadBookings();
});
