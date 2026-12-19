// Bank balance typed in on the Finances tab (bank_balances in
// supabase/037_expenses.sql), one per day. Admin only.

import { supabase } from './supabase';

const mapRow = (row) => ({ asOf: row.as_of, balance: Number(row.balance) });

/** The most recent balance on record, or null. */
export async function fetchLatestBankBalance() {
  const { data, error } = await supabase
    .from('bank_balances')
    .select('as_of, balance')
    .order('as_of', { ascending: false })
    .limit(1);
  if (error) throw error;
  return data?.length ? mapRow(data[0]) : null;
}

/** Saves a day's balance, replacing one already entered for that day. */
export async function saveBankBalance({ balance, asOf, updatedBy }) {
  const { error } = await supabase
    .from('bank_balances')
    .upsert({ as_of: asOf, balance, updated_by: updatedBy || null, updated_at: new Date().toISOString() }, { onConflict: 'as_of' });
  if (error) throw error;
}
