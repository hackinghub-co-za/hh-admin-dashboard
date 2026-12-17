import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

const sample = {
  name: 'Andile',
  status: 'Active',
  expectedTotal: 15000,
  owed: 13750,
  paidTotal: 1250,
  plan: { frequency: 'monthly', paymentDay: 15, amount: 1250, nextDue: '2099-01-15', amountDue: 1250, paymentsLeft: 11, overdue: false, missedDue: null, startsOn: '2099-01-01' },
  lastPayfast: null,
  history: [{ date: '2026-12-13', amount: 1250, method: 'EFT', label: 'Permanent Access' }],
  reports: [{ id: 2, amount: 500, paidOn: '2026-12-17', status: 'declined', note: '', decisionNote: 'Not in the bank yet', hasProof: false }],
};
let current = sample;

vi.mock('../lib/myPaymentsData', () => ({
  fetchMyPayments: vi.fn(() => Promise.resolve(current)),
  reportMyPayment: vi.fn(() => Promise.resolve()),
}));

const { default: MyPayments } = await import('./MyPayments');

async function render(props) {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(<MyPayments user={{ email: 'a@example.com' }} {...props} />); });
  return el;
}

describe('MyPayments', () => {
  beforeEach(() => { current = sample; document.body.innerHTML = ''; });

  it('shows the package, balance, next payment, bank reference and history', async () => {
    const el = await render({ onStrugglingToPay: () => {} });
    const text = el.textContent;
    expect(text).toMatch(/R15\s000/);
    expect(text).toMatch(/R13\s750/);
    expect(text).toContain('11 payments left');
    expect(text).toContain('On track');
    expect(text).toContain('63200814803');
    expect(text).toContain('Reference');
    expect(text).toContain('Andile');
    expect(text).toContain('Permanent Access');
    expect(text).toContain('Not in the bank yet');
    expect(text).toContain("I've paid");
    expect(text).toContain('Struggling to pay?');
  });

  it('shows paid in full with no pay buttons', async () => {
    current = { ...sample, owed: 0, plan: null };
    const el = await render();
    expect(el.textContent).toContain('Paid in full');
    expect(el.textContent).not.toContain("I've paid");
  });

  it('flags a late payment', async () => {
    current = { ...sample, reports: [], plan: { ...sample.plan, overdue: true, missedDue: '2026-12-01' } };
    const el = await render();
    expect(el.textContent).toContain('Late since');
    expect(el.textContent).toContain('Missed payment');
  });
});
