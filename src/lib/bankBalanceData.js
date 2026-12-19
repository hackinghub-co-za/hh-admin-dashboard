// Bank balances typed in on the Finances tab (bank_balances in
// supabase/037_expenses.sql), one per account per day. Admin only.

import { supabase } from './supabase';

export const BANK_ACCOUNTS = ['Current', 'Savings'];

/** The most recent balance for each account: { Current, Savings }, null where none is entered. */
export async function fetchBankBalances() {
  const rows = await Promise.all(BANK_ACCOUNTS.map(async (account) => {
    const { data, error } = await supabase
      .from('bank_balances')
      .select('as_of, balance')
      .eq('account', account)
      .order('as_of', { ascending: false })
      .limit(1);
    if (error) throw error;
    return [account, data?.length ? { asOf: data[0].as_of, balance: Number(data[0].balance) } : null];
  }));
  return Object.fromEntries(rows);
}

/** Saves one account's balance for a day, replacing one already entered. */
export async function saveBankBalance({ account, balance, asOf, updatedBy }) {
  const { error } = await supabase
    .from('bank_balances')
    .upsert({ account, as_of: asOf, balance, updated_by: updatedBy || null, updated_at: new Date().toISOString() }, { onConflict: 'account,as_of' });
  if (error) throw error;
}
