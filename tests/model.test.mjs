import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  WORK_STEPS,
  addDays,
  createSeedState,
  createTicket,
  getEffectiveDueDate,
  getStepTraffic,
  getTicketCosts,
  getTicketTraffic
} from '../src/model.mjs';

const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

function makeStep(overrides = {}) {
  return {
    status: 'in_progress',
    startDate: '2026-01-10',
    dueDate: '',
    cost: 0,
    quoteStatus: 'not_required',
    paymentStatus: 'open',
    assignee: '',
    ...overrides
  };
}

test('addDays rechnet über Monatsgrenzen hinweg', () => {
  assert.equal(addDays('2026-01-28', 7), '2026-02-04');
});

test('universelle Frist wird ab Startdatum berechnet', () => {
  const step = makeStep({ startDate: '2026-01-10' });
  assert.equal(getEffectiveDueDate(step, 'reparatur', settings), '2026-01-17');
});

test('individuelle Frist überschreibt die universelle Frist', () => {
  const step = makeStep({ startDate: '2026-01-10', dueDate: '2026-01-20' });
  assert.equal(getEffectiveDueDate(step, 'reparatur', settings), '2026-01-20');
});

test('Ampel berücksichtigt Überfälligkeit, Warnzeitraum und Kostenvoranschläge', () => {
  const today = '2026-01-10';
  assert.equal(getStepTraffic(makeStep({ startDate: '2026-01-01' }), 'reparatur', settings, today), 'red');
  assert.equal(getStepTraffic(makeStep({ startDate: '2026-01-03' }), 'reparatur', settings, today), 'yellow');
  assert.equal(getStepTraffic(makeStep(), 'reparatur', settings, today), 'green');
  assert.equal(getStepTraffic(makeStep({ quoteStatus: 'pending' }), 'reparatur', settings, today), 'yellow');
  assert.equal(getStepTraffic(makeStep({ quoteStatus: 'rejected' }), 'reparatur', settings, today), 'red');
  assert.equal(getStepTraffic(makeStep({ status: 'done', startDate: '2026-01-01' }), 'reparatur', settings, today), 'green');
});

test('Ticket-Ampel verwendet die höchste Priorität aller parallelen Schritte', () => {
  const seed = createSeedState('2026-01-10');
  const traffics = seed.tickets.map((ticket) => getTicketTraffic(ticket, seed.settings, '2026-01-10'));
  assert.deepEqual(traffics, ['red', 'yellow', 'yellow', 'green']);
});

test('Kosten werden nach Gesamt und offen aufsummiert', () => {
  const ticket = createTicket({ title: 'Test', damageType: 'Feuer', location: 'Ort', description: '' }, [], '2026-01-10');
  ticket.steps.reparatur.cost = 2000;
  ticket.steps.reparatur.paymentStatus = 'open';
  ticket.steps.trocknung.cost = 500;
  ticket.steps.trocknung.paymentStatus = 'paid';
  assert.deepEqual(getTicketCosts(ticket), { total: 2500, open: 2000 });
});

test('neues Ticket erhält sechs Schritte und eine fortlaufende ID', () => {
  const ticket = createTicket(
    { title: ' Test ', damageType: 'Feuer', location: ' Ort ', description: ' Beschreibung ' },
    [{ id: 'CLM-2026-007' }],
    '2026-01-10'
  );
  assert.equal(ticket.id, 'CLM-2026-008');
  assert.equal(ticket.title, 'Test');
  assert.equal(ticket.location, 'Ort');
  assert.equal(Object.keys(ticket.steps).length, WORK_STEPS.length);
  assert.equal(ticket.steps.schadenmeldung.status, 'in_progress');
  assert.equal(ticket.steps.reparatur.status, 'pending');
});
