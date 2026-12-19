// Raw totals for the Money section on Insights (supabase/123_money_insights.sql).
// Admin only - the function refuses anyone else.

import { supabase } from './supabase';

/** `from` and `to` are 'YYYY-MM', both included. */
export async function fetchMoneyInsights(from, to) {
  const { data, error } = await supabase.rpc('get_money_insights', { p_from: `${from}-01`, p_to: `${to}-01` });
  if (error) throw error;
  return data;
}

/** Month-by-month traction for the Investor view. Same admin-only rule. */
export async function fetchInvestorMetrics() {
  const { data, error } = await supabase.rpc('get_investor_metrics');
  if (error) throw error;
  return data;
}
