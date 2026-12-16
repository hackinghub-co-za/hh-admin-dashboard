import React, { useState } from 'react';
import { X, Landmark, Mail, Calendar, CreditCard, Hash, FileText, Users } from 'lucide-react';
import { MEMBERSHIP_TIERS } from '../lib/memberOptions';

const todayInputValue = () => new Date().toISOString().split('T')[0];

const emptyForm = {
  member: '',
  email: '',
  amount: '',
  date: todayInputValue(),
  plan: MEMBERSHIP_TIERS[0],
  bankReference: '',
  notes: '',
};

export default function RecordEftPaymentModal({ members = [], onSave, onClose }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [memberQuery, setMemberQuery] = useState('');
  // null = not touched yet: follow the guess below. An R300 EFT from someone
  // who isn't a member yet is almost always a waiting-list deposit, and a
  // deposit must not open the portal or send the welcome email before their
  // intake starts (that happens on the Intakes page's "Start membership").
  const [depositChoice, setDepositChoice] = useState(null);
  const isExistingMember = members.some((m) => (m.email || '').toLowerCase() === form.email.trim().toLowerCase());
  const looksLikeDeposit = Number(form.amount) === 300 && form.email.trim() !== '' && !isExistingMember;
  const isDeposit = depositChoice ?? looksLikeDeposit;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleMemberQueryChange = (e) => {
    const value = e.target.value;
    setMemberQuery(value);
    const picked = members.find((m) => `${m.member} (${m.email})` === value);
    if (picked) setForm({ ...form, member: picked.member, email: picked.email });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.member.trim() || !form.email.trim() || !form.amount || !form.date) {
      setError('Member name, email, amount, and date are required.');
      return;
    }
    onSave({ ...form, isDeposit });
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--modal-backdrop)',
        backdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '32px',
          border: '1px solid var(--accent-cyan)',
          boxShadow: '0 0 30px rgba(var(--accent-rgb), 0.2)',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-secondary)',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>

        <div style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Landmark size={22} color="var(--accent-cyan)" />
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>Record EFT Payment</h2>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
          For payments made straight into the business bank account rather than through PayFast. Only record this once you've confirmed it landed — it'll be added to the transaction ledger and counted in revenue immediately.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {error && (
            <div style={{ padding: '10px 14px', borderRadius: 'var(--border-radius-sm)', background: 'rgba(var(--danger-rgb), 0.1)', border: '1px solid rgba(var(--danger-rgb), 0.2)', color: 'var(--danger)', fontSize: '0.85rem' }}>
              {error}
            </div>
          )}

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
              <Users size={13} /> Existing Member
            </label>
            <input
              type="text"
              className="form-input"
              list="eft-existing-members"
              placeholder="Search any member by name or email to auto-fill —"
              value={memberQuery}
              onChange={handleMemberQueryChange}
            />
            <datalist id="eft-existing-members">
              {members.map((m) => (
                <option key={m.email} value={`${m.member} (${m.email})`} />
              ))}
            </datalist>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Includes every member regardless of current status — active, lapsed, or left. Brand new payer? Just type their name and email below.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Member Name *</label>
              <input type="text" className="form-input" placeholder="e.g. Thabo Mokoena" value={form.member} onChange={update('member')} />
            </div>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                <Mail size={13} /> Email *
              </label>
              <input type="email" className="form-input" placeholder="e.g. thabo@gmail.com" value={form.email} onChange={update('email')} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Amount Received (R) *</label>
              <input type="number" min="0" step="0.01" className="form-input" placeholder="0.00" value={form.amount} onChange={update('amount')} />
            </div>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                <Calendar size={13} /> Date Received *
              </label>
              <input type="date" className="form-input" value={form.date} onChange={update('date')} />
            </div>
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
              <CreditCard size={13} /> Plan / What It's For
            </label>
            <select className="form-input" value={form.plan} onChange={update('plan')}>
              {MEMBERSHIP_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
              <Hash size={13} /> Bank Reference
            </label>
            <input type="text" className="form-input" placeholder="Reference the payer used, for reconciling against your statement" value={form.bankReference} onChange={update('bankReference')} />
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>
              <FileText size={13} /> Notes
            </label>
            <input type="text" className="form-input" placeholder="Optional" value={form.notes} onChange={update('notes')} />
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input type="checkbox" checked={isDeposit} onChange={(e) => setDepositChoice(e.target.checked)} style={{ marginTop: '3px' }} />
            <span>
              This is a waiting-list deposit
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Saved as a deposit, outside their package total. No portal access or welcome email until you press Start membership on the Intakes page.
              </span>
            </span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Confirm Payment Received</button>
          </div>
        </form>
      </div>
    </div>
  );
}
