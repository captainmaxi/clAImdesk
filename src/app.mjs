import {
  DAMAGE_TYPES,
  DEFAULT_SETTINGS,
  WORK_STEPS,
  addDays,
  createSeedState,
  createTicket,
  getEffectiveDueDate,
  getNextDeadline,
  getStepTraffic,
  getTicketCosts,
  getTicketProgress,
  getTicketTraffic,
  todayISO
} from './model.mjs';

const STORAGE_KEY = 'claimdesk-state-v1';
const STATUS_LABELS = { pending: 'Ausstehend', in_progress: 'In Arbeit', done: 'Erledigt' };
const QUOTE_LABELS = {
  not_required: 'Nicht erforderlich',
  pending: 'Eingeholt / zur Prüfung',
  approved: 'Freigegeben',
  rejected: 'Abgelehnt'
};
const PAYMENT_LABELS = { open: 'Offen', paid: 'Bezahlt' };
const TRAFFIC_LABELS = { red: 'Rot', yellow: 'Gelb', green: 'Grün' };
let dashboardFilter = 'all';
let toastTimer;
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        tickets: parsed.tickets,
        settings: {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          defaultDeadlines: {
            ...DEFAULT_SETTINGS.defaultDeadlines,
            ...parsed.settings?.defaultDeadlines
          }
        }
      };
    }
  } catch {
  }
  const seed = createSeedState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
  }
  return seed;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return entities[character];
  });
}

function formatDate(isoDate) {
  if (!isoDate) {
    return '–';
  }
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Number(amount || 0));
}

function trafficBadge(traffic) {
  return `<span class="traffic-badge ${traffic}"><span class="traffic-dot ${traffic}"></span>${TRAFFIC_LABELS[traffic]}</span>`;
}

function optionTags(items, selected) {
  return items.map(([value, label]) => {
    return `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`;
  }).join('');
}

function summaryCard(label, value, tone = 'neutral') {
  return `<div class="summary-card ${tone}"><span>${label}</span><strong class="value">${value}</strong></div>`;
}

function layout(content, active = 'dashboard') {
  return `
    <header class="topbar">
      <a class="brand" href="#dashboard"><span class="brand-mark">C</span><span>ClaimDesk</span></a>
      <nav class="main-nav" aria-label="Hauptnavigation">
        <a class="${active === 'dashboard' ? 'active' : ''}" href="#dashboard">Dashboard</a>
        <a class="${active === 'settings' ? 'active' : ''}" href="#settings">Einstellungen</a>
      </nav>
      <a class="button primary" href="#new">Neues Ticket</a>
    </header>
    <main class="container">${content}</main>
    <footer class="footer">ClaimDesk Prototyp · Synthetische Daten · Lokal im Browser gespeichert</footer>
  `;
}

function render() {
  const hash = window.location.hash || '#dashboard';
  if (hash === '#dashboard') {
    renderDashboard();
  } else if (hash === '#settings') {
    renderSettings();
  } else if (hash === '#new') {
    renderNewTicket();
  } else if (hash.startsWith('#ticket/')) {
    renderTicket(decodeURIComponent(hash.slice(8)));
  } else {
    window.location.hash = '#dashboard';
  }
}

function filterButton(value, label) {
  return `<button type="button" class="filter-button ${dashboardFilter === value ? 'active' : ''}" data-filter="${value}">${label}</button>`;
}

function ticketCard(item) {
  const { ticket, traffic } = item;
  const progress = getTicketProgress(ticket);
  const costs = getTicketCosts(ticket);
  const nextDeadline = getNextDeadline(ticket, state.settings);
  return `
    <a class="ticket-card" href="#ticket/${encodeURIComponent(ticket.id)}">
      <div class="ticket-card-top">${trafficBadge(traffic)}<span class="ticket-id">${escapeHtml(ticket.id)}</span></div>
      <h3>${escapeHtml(ticket.title)}</h3>
      <p class="muted">${escapeHtml(ticket.damageType)} · ${escapeHtml(ticket.location)}</p>
      <div class="ticket-meta">
        <span>${progress.done}/${progress.total} Schritte</span>
        <span>Nächste Frist: ${formatDate(nextDeadline)}</span>
      </div>
      <div class="ticket-card-bottom">
        <strong>${formatCurrency(costs.total)}</strong>
        <span class="${costs.open ? 'cost-open' : ''}">${formatCurrency(costs.open)} offen</span>
      </div>
      <div class="progress-track"><span style="width:${(progress.done / progress.total) * 100}%"></span></div>
    </a>
  `;
}

function renderDashboard() {
  const today = todayISO();
  const items = state.tickets.map((ticket) => ({
    ticket,
    traffic: getTicketTraffic(ticket, state.settings, today)
  }));
  const counts = {
    red: items.filter((item) => item.traffic === 'red').length,
    yellow: items.filter((item) => item.traffic === 'yellow').length,
    green: items.filter((item) => item.traffic === 'green').length
  };
  const visibleItems = dashboardFilter === 'all' ? items : items.filter((item) => item.traffic === dashboardFilter);
  const content = `
    <section class="page-heading">
      <p class="eyebrow">Schadenmanagement</p>
      <h1>Dashboard</h1>
      <p class="muted">Alle Schadensfälle im Blick – nach Frist, Status und Kosten.</p>
    </section>
    <section class="summary-grid">
      ${summaryCard('Alle Tickets', state.tickets.length)}
      ${summaryCard('Rot', counts.red, 'red')}
      ${summaryCard('Gelb', counts.yellow, 'yellow')}
      ${summaryCard('Grün', counts.green, 'green')}
    </section>
    <section class="panel">
      <div class="panel-header">
        <div><h2>Tickets</h2><p class="muted">${visibleItems.length} von ${state.tickets.length} Tickets</p></div>
        <div class="filters" role="group" aria-label="Tickets filtern">
          ${filterButton('all', 'Alle')}
          ${filterButton('red', 'Rot')}
          ${filterButton('yellow', 'Gelb')}
          ${filterButton('green', 'Grün')}
        </div>
      </div>
      <div class="ticket-grid">
        ${visibleItems.length ? visibleItems.map(ticketCard).join('') : '<p class="empty">Keine Tickets in dieser Kategorie.</p>'}
      </div>
    </section>
    <section class="panel legend" aria-label="Legende zur Ampel">
      <div class="legend-item"><span class="traffic-dot red"></span><strong>Rot:</strong> überfällige Frist oder abgelehnter Kostenvoranschlag</div>
      <div class="legend-item"><span class="traffic-dot yellow"></span><strong>Gelb:</strong> Frist im Warnzeitraum oder Kostenvoranschlag zur Prüfung</div>
      <div class="legend-item"><span class="traffic-dot green"></span><strong>Grün:</strong> keine kritischen Punkte</div>
    </section>
  `;
  document.getElementById('app').innerHTML = layout(content);
  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      dashboardFilter = button.dataset.filter;
      renderDashboard();
    });
  });
}

function renderSettings() {
  const settings = state.settings;
  const content = `
    <section class="page-heading">
      <p class="eyebrow">Regeln</p>
      <h1>Einstellungen</h1>
      <p class="muted">Universelle Defaults für Ampel, Freigaben und Arbeitsschritte.</p>
    </section>
    <form id="settings-form" class="panel form-panel">
      <div class="form-section">
        <h2>Ampel und Freigaben</h2>
        <div class="form-grid">
          <label>Warnzeitraum in Tagen
            <input type="number" name="warningDays" min="0" required value="${settings.warningDays}">
            <small>Ein Schritt ist gelb, wenn seine Frist in diesen Zeitraum fällt.</small>
          </label>
          <label>Freigabeschwelle in Euro
            <input type="number" name="approvalThreshold" min="0" step="50" required value="${settings.approvalThreshold}">
            <small>Ab diesem Betrag wird ein freigegebener Kostenvoranschlag benötigt.</small>
          </label>
        </div>
      </div>
      <div class="form-section">
        <h2>Universelle Fristen</h2>
        <p class="muted">Jede Frist wird in Tagen ab dem Startdatum des Schritts berechnet. Individuelle Ticket-Fristen haben Vorrang.</p>
        <div class="form-grid">
          ${WORK_STEPS.map((definition) => `
            <label>${definition.label}
              <input type="number" name="deadline-${definition.id}" min="0" required value="${settings.defaultDeadlines[definition.id]}">
              <small>${definition.trade}</small>
            </label>
          `).join('')}
        </div>
      </div>
      <div class="form-actions"><button class="button primary" type="submit">Einstellungen speichern</button></div>
    </form>
  `;
  document.getElementById('app').innerHTML = layout(content, 'settings');
  document.getElementById('settings-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const defaultDeadlines = {};
    WORK_STEPS.forEach((definition) => {
      defaultDeadlines[definition.id] = Number(data.get(`deadline-${definition.id}`));
    });
    state.settings = {
      warningDays: Number(data.get('warningDays')),
      approvalThreshold: Number(data.get('approvalThreshold')),
      defaultDeadlines
    };
    saveState();
    showToast('Einstellungen gespeichert');
    renderSettings();
  });
}

function renderNewTicket() {
  const content = `
    <section class="page-heading">
      <a class="back-link" href="#dashboard">← Dashboard</a>
      <p class="eyebrow">Manuelle Anlage</p>
      <h1>Neuer Schadensfall</h1>
      <p class="muted">Lege einen synthetischen Schadenfall als Ticket an.</p>
    </section>
    <form id="new-ticket-form" class="panel form-panel">
      <div class="form-grid">
        <label class="span-2">Titel
          <input name="title" required placeholder="z. B. Leitungswasser im Büro">
        </label>
        <label>Schadenart
          <select name="damageType">${DAMAGE_TYPES.map((type) => `<option value="${type}">${type}</option>`).join('')}</select>
        </label>
        <label>Ort
          <input name="location" required placeholder="Straße, PLZ und Ort">
        </label>
        <label class="span-2">Beschreibung
          <textarea name="description" rows="4" placeholder="Kurzbeschreibung des synthetischen Schadenfalls"></textarea>
        </label>
      </div>
      <p class="note">Alle sechs Arbeitsschritte werden mit dem heutigen Startdatum angelegt und können unabhängig voneinander bearbeitet werden.</p>
      <div class="form-actions">
        <a class="button secondary" href="#dashboard">Abbrechen</a>
        <button class="button primary" type="submit">Ticket anlegen</button>
      </div>
    </form>
  `;
  document.getElementById('app').innerHTML = layout(content);
  document.getElementById('new-ticket-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ticket = createTicket({
      title: data.get('title'),
      damageType: data.get('damageType'),
      location: data.get('location'),
      description: data.get('description')
    }, state.tickets);
    state.tickets.unshift(ticket);
    saveState();
    window.location.hash = `#ticket/${encodeURIComponent(ticket.id)}`;
  });
}

function stepCard(ticket, definition) {
  const step = ticket.steps[definition.id];
  const stepTraffic = getStepTraffic(step, definition.id, state.settings);
  const defaultDue = step.startDate ? addDays(step.startDate, state.settings.defaultDeadlines[definition.id]) : '';
  const effectiveDue = getEffectiveDueDate(step, definition.id, state.settings);
  const individual = Boolean(step.dueDate);
  const quoteRequired = Number(step.cost || 0) > state.settings.approvalThreshold;
  const deadlineHint = individual
    ? `Individuell; universeller Default wäre ${formatDate(defaultDue)}`
    : `Universell: ${formatDate(effectiveDue)} (${state.settings.defaultDeadlines[definition.id]} Tage ab Start)`;
  return `
    <fieldset class="step-card">
      <div class="step-card-header">
        <div><h2>${definition.label}</h2><p class="muted">${definition.trade}</p></div>
        <span class="traffic-dot ${stepTraffic}" title="${TRAFFIC_LABELS[stepTraffic]}"></span>
      </div>
      <div class="form-grid">
        <label>Status
          <select name="status-${definition.id}">${optionTags(Object.entries(STATUS_LABELS), step.status)}</select>
        </label>
        <label>Gewerke / Ansprechpartner
          <input name="assignee-${definition.id}" value="${escapeHtml(step.assignee)}" placeholder="z. B. Installateur">
        </label>
        <label>Startdatum
          <input type="date" name="start-${definition.id}" required value="${step.startDate}">
        </label>
        <label>Individuelle Frist
          <input type="date" name="due-${definition.id}" value="${step.dueDate}">
          <small>${deadlineHint}</small>
        </label>
        <label>Kosten in Euro
          <input type="number" name="cost-${definition.id}" min="0" step="50" value="${Number(step.cost || 0)}">
        </label>
        <label>Kostenvoranschlag
          <select name="quote-${definition.id}">${optionTags(Object.entries(QUOTE_LABELS), step.quoteStatus)}</select>
          <small>${quoteRequired ? `Freigabe ab ${formatCurrency(state.settings.approvalThreshold)} erforderlich` : 'Unterhalb der Freigabeschwelle'}</small>
        </label>
        <label>Zahlungsstatus
          <select name="payment-${definition.id}">${optionTags(Object.entries(PAYMENT_LABELS), step.paymentStatus)}</select>
        </label>
      </div>
    </fieldset>
  `;
}

function renderTicket(ticketId) {
  const ticket = state.tickets.find((item) => item.id === ticketId);
  if (!ticket) {
    document.getElementById('app').innerHTML = layout(`<section class="panel empty"><h1>Ticket nicht gefunden</h1><p>${escapeHtml(ticketId)}</p><a class="button primary" href="#dashboard">Zum Dashboard</a></section>`);
    return;
  }
  const traffic = getTicketTraffic(ticket, state.settings);
  const progress = getTicketProgress(ticket);
  const costs = getTicketCosts(ticket);
  const nextDeadline = getNextDeadline(ticket, state.settings);
  const content = `
    <section class="page-heading">
      <a class="back-link" href="#dashboard">← Dashboard</a>
      <div class="ticket-title-row">
        <div>
          <p class="eyebrow">${escapeHtml(ticket.id)} · Angelegt am ${formatDate(ticket.createdAt)}</p>
          <h1>${escapeHtml(ticket.title)}</h1>
          <p class="muted">${escapeHtml(ticket.damageType)} · ${escapeHtml(ticket.location)}</p>
        </div>
        ${trafficBadge(traffic)}
      </div>
      ${ticket.description ? `<p class="description">${escapeHtml(ticket.description)}</p>` : ''}
    </section>
    <section class="summary-grid">
      ${summaryCard('Fortschritt', `${progress.done}/${progress.total} Schritte`)}
      ${summaryCard('Kosten gesamt', formatCurrency(costs.total))}
      ${summaryCard('Zahlungen offen', formatCurrency(costs.open), costs.open ? 'yellow' : 'green')}
      ${summaryCard('Nächste Frist', formatDate(nextDeadline))}
    </section>
    <form id="ticket-form">
      <div class="steps-grid">${WORK_STEPS.map((definition) => stepCard(ticket, definition)).join('')}</div>
      <div class="sticky-actions">
        <a class="button secondary" href="#dashboard">Zurück</a>
        <button class="button primary" type="submit">Änderungen speichern</button>
      </div>
    </form>
  `;
  document.getElementById('app').innerHTML = layout(content);
  document.getElementById('ticket-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    WORK_STEPS.forEach((definition) => {
      const stepId = definition.id;
      const cost = Number(data.get(`cost-${stepId}`) || 0);
      let quoteStatus = data.get(`quote-${stepId}`);
      if (cost <= state.settings.approvalThreshold) {
        quoteStatus = 'not_required';
      } else if (quoteStatus === 'not_required') {
        quoteStatus = 'pending';
      }
      ticket.steps[stepId] = {
        ...ticket.steps[stepId],
        status: data.get(`status-${stepId}`),
        assignee: data.get(`assignee-${stepId}`),
        startDate: data.get(`start-${stepId}`),
        dueDate: data.get(`due-${stepId}`),
        cost,
        quoteStatus,
        paymentStatus: data.get(`payment-${stepId}`)
      };
    });
    saveState();
    showToast('Ticket gespeichert');
    renderTicket(ticket.id);
  });
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2500);
}

window.addEventListener('hashchange', render);
render();
