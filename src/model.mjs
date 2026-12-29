export const WORK_STEPS = [
  { id: 'schadenmeldung', label: 'Schadenmeldung', trade: 'Sachbearbeitung' },
  { id: 'leckortung', label: 'Leckortung', trade: 'Leckortungsdienst' },
  { id: 'reparatur', label: 'Reparatur', trade: 'Installateur' },
  { id: 'trocknung', label: 'Trocknung', trade: 'Trocknungsdienst' },
  { id: 'wiederherstellung', label: 'Wiederherstellung', trade: 'Maler / Restaurierung' },
  { id: 'schadenabschluss', label: 'Schadenabschluss', trade: 'Sachbearbeitung' }
];

export const DAMAGE_TYPES = ['Leitungswasser', 'Sturm/Hagel', 'Elementar', 'Feuer', 'Sonstiges'];

export const DEFAULT_SETTINGS = {
  warningDays: 2,
  approvalThreshold: 1500,
  defaultDeadlines: {
    schadenmeldung: 2,
    leckortung: 3,
    reparatur: 7,
    trocknung: 5,
    wiederherstellung: 7,
    schadenabschluss: 2
  }
};

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return date.toISOString().slice(0, 10);
}

export function getEffectiveDueDate(step, stepId, settings) {
  if (step.dueDate) {
    return step.dueDate;
  }
  if (!step.startDate) {
    return '';
  }
  const days = settings.defaultDeadlines[stepId] ?? 0;
  return addDays(step.startDate, days);
}

export function getStepTraffic(step, stepId, settings, today = todayISO()) {
  if (step.status === 'done') {
    return 'green';
  }
  if (step.quoteStatus === 'rejected') {
    return 'red';
  }
  const dueDate = getEffectiveDueDate(step, stepId, settings);
  if (dueDate && dueDate < today) {
    return 'red';
  }
  if (step.quoteStatus === 'pending') {
    return 'yellow';
  }
  if (dueDate && dueDate <= addDays(today, settings.warningDays)) {
    return 'yellow';
  }
  return 'green';
}

export function getTicketTraffic(ticket, settings, today = todayISO()) {
  const traffics = WORK_STEPS.map((definition) => {
    return getStepTraffic(ticket.steps[definition.id], definition.id, settings, today);
  });
  if (traffics.includes('red')) {
    return 'red';
  }
  if (traffics.includes('yellow')) {
    return 'yellow';
  }
  return 'green';
}

export function getTicketProgress(ticket) {
  const done = WORK_STEPS.filter((definition) => {
    return ticket.steps[definition.id]?.status === 'done';
  }).length;
  return { done, total: WORK_STEPS.length };
}

export function getNextDeadline(ticket, settings) {
  const dates = WORK_STEPS
    .filter((definition) => ticket.steps[definition.id]?.status !== 'done')
    .map((definition) => getEffectiveDueDate(ticket.steps[definition.id], definition.id, settings))
    .filter(Boolean)
    .sort();
  return dates[0] || '';
}

export function getTicketCosts(ticket) {
  return WORK_STEPS.reduce((totals, definition) => {
    const step = ticket.steps[definition.id];
    const cost = Number(step?.cost || 0);
    totals.total += cost;
    if (step?.paymentStatus !== 'paid') {
      totals.open += cost;
    }
    return totals;
  }, { total: 0, open: 0 });
}

export function createTicket(input, tickets, today = todayISO()) {
  const year = today.slice(0, 4);
  const prefix = `CLM-${year}-`;
  const highest = tickets.reduce((maximum, ticket) => {
    if (!ticket.id.startsWith(prefix)) {
      return maximum;
    }
    const sequence = Number(ticket.id.slice(prefix.length));
    return Number.isFinite(sequence) ? Math.max(maximum, sequence) : maximum;
  }, 0);
  const steps = Object.fromEntries(WORK_STEPS.map((definition) => {
    return [definition.id, {
      status: definition.id === 'schadenmeldung' ? 'in_progress' : 'pending',
      startDate: today,
      dueDate: '',
      cost: 0,
      quoteStatus: 'not_required',
      paymentStatus: 'open',
      assignee: ''
    }];
  }));
  return {
    id: `${prefix}${String(highest + 1).padStart(3, '0')}`,
    title: input.title.trim(),
    damageType: input.damageType,
    location: input.location.trim(),
    description: input.description.trim(),
    createdAt: today,
    steps
  };
}

export function createSeedState(today = todayISO()) {
  const makeStep = (status, startOffset, cost = 0, quoteStatus = 'not_required', paymentStatus = 'open', dueOffset = null, assignee = '') => ({
    status,
    startDate: addDays(today, startOffset),
    dueDate: dueOffset === null ? '' : addDays(today, dueOffset),
    cost,
    quoteStatus,
    paymentStatus,
    assignee
  });
  const tickets = [
    {
      id: `CLM-${today.slice(0, 4)}-001`,
      title: 'Leitungswasser im Erdgeschoss',
      damageType: 'Leitungswasser',
      location: 'Musterstraße 12, 10115 Berlin',
      description: 'Synthetischer Beispielschaden nach einem geplatzten Heizungsrohr.',
      createdAt: addDays(today, -12),
      steps: {
        schadenmeldung: makeStep('done', -12, 120, 'not_required', 'paid'),
        leckortung: makeStep('done', -11, 450, 'not_required', 'paid'),
        reparatur: makeStep('in_progress', -10, 2400, 'pending', 'open', -2, 'Installateur Meyer'),
        trocknung: makeStep('pending', -1, 1800, 'pending', 'open'),
        wiederherstellung: makeStep('pending', 4),
        schadenabschluss: makeStep('pending', 10)
      }
    },
    {
      id: `CLM-${today.slice(0, 4)}-002`,
      title: 'Sturmschaden am Dach',
      damageType: 'Sturm/Hagel',
      location: 'Beispielallee 8, 20095 Hamburg',
      description: 'Synthetischer Sturmschaden mit undichtem Dach und Feuchtigkeitsrisiko.',
      createdAt: addDays(today, -5),
      steps: {
        schadenmeldung: makeStep('done', -5, 100, 'not_required', 'paid'),
        leckortung: makeStep('done', -4, 350, 'not_required', 'paid'),
        reparatur: makeStep('in_progress', -3, 1200, 'not_required', 'open'),
        trocknung: makeStep('pending', -1, 1800, 'pending', 'open'),
        wiederherstellung: makeStep('pending', 5),
        schadenabschluss: makeStep('pending', 12)
      }
    },
    {
      id: `CLM-${today.slice(0, 4)}-003`,
      title: 'Starkregen im Keller',
      damageType: 'Elementar',
      location: 'Beispielweg 4, 20355 Hamburg',
      description: 'Synthetischer Elementarschaden nach starkem Regenereignis.',
      createdAt: addDays(today, -1),
      steps: {
        schadenmeldung: makeStep('in_progress', -1, 150, 'not_required', 'open'),
        leckortung: makeStep('pending', 2),
        reparatur: makeStep('pending', 4),
        trocknung: makeStep('pending', 6),
        wiederherstellung: makeStep('pending', 10),
        schadenabschluss: makeStep('pending', 14)
      }
    },
    {
      id: `CLM-${today.slice(0, 4)}-004`,
      title: 'Kleinbrand in der Werkstatt',
      damageType: 'Feuer',
      location: 'Industriestraße 8, 90471 Nürnberg',
      description: 'Synthetischer Feuerschaden mit später geplanter Leckortung und Restaurierung.',
      createdAt: addDays(today, -1),
      steps: {
        schadenmeldung: makeStep('done', -1, 100, 'not_required', 'paid'),
        leckortung: makeStep('pending', 3, 500, 'not_required', 'open'),
        reparatur: makeStep('pending', 6),
        trocknung: makeStep('pending', 8),
        wiederherstellung: makeStep('pending', 12),
        schadenabschluss: makeStep('pending', 18)
      }
    }
  ];
  return {
    tickets,
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  };
}
