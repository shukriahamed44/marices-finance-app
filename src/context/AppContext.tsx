import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import type { Investor, Transaction, InvestorBalance, TransactionWithInvestor, Investment, InvestmentStat } from '../lib/types'
import { MOCK_INVESTORS, MOCK_TRANSACTIONS, MOCK_INVESTMENTS } from '../lib/mockData'
import { supabase, USE_MOCK } from '../lib/supabase'

interface AppContextValue {
  investors: Investor[]
  transactions: Transaction[]
  balances: InvestorBalance[]
  trashedBalances: InvestorBalance[]
  recentTransactions: TransactionWithInvestor[]
  loading: boolean
  addTransaction: (tx: Omit<Transaction, 'id' | 'created_at'>) => Promise<void>
  updateTransaction: (id: string, patch: Partial<Transaction>) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  addInvestor: (inv: Omit<Investor, 'id' | 'created_at'>) => Promise<void>
  updateInvestor: (id: string, patch: Partial<Investor>) => Promise<void>
  deleteInvestor: (id: string) => Promise<void>
  restoreInvestor: (id: string) => Promise<void>
  permanentlyDeleteInvestor: (id: string) => Promise<void>
  getInvestorById: (id: string) => Investor | undefined
  getBalanceById: (id: string) => InvestorBalance | undefined
  getTransactionsByInvestor: (id: string) => Transaction[]
  investments: Investment[]
  getInvestmentsByInvestor: (id: string) => Investment[]
  addInvestment: (investorId: string, name: string) => Promise<Investment | null>
  getInvestmentStats: (investorId: string) => InvestmentStat[]
}

const AppContext = createContext<AppContextValue | null>(null)

function computeBalances(investors: Investor[], transactions: Transaction[]): InvestorBalance[] {
  return investors.map(inv => {
    const txs = transactions.filter(t => t.investor_id === inv.id)
    const total_invested         = txs.filter(t => t.direction === 'in').reduce((s, t) => s + t.amount, 0)
    const total_paid             = txs.filter(t => t.direction === 'out').reduce((s, t) => s + t.amount, 0)
    const total_profit_paid      = txs.filter(t => t.direction === 'out' && t.type === 'profit_return').reduce((s, t) => s + t.amount, 0)
    const total_capital_returned = txs.filter(t => t.direction === 'out' && t.type === 'capital_return').reduce((s, t) => s + t.amount, 0)
    return {
      id: inv.id, name: inv.name, return_rate: inv.return_rate, status: inv.status,
      total_invested, total_paid,
      remaining_balance: total_invested - total_paid,
      total_profit_paid, total_capital_returned,
    }
  })
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [investors,    setInvestors]    = useState<Investor[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [investments,  setInvestments]  = useState<Investment[]>([])
  const [loading,      setLoading]      = useState(true)

  // ── Initial data load ────────────────────────────────────────
  useEffect(() => {
    if (USE_MOCK) {
      setInvestors(MOCK_INVESTORS)
      setTransactions(MOCK_TRANSACTIONS)
      setInvestments(MOCK_INVESTMENTS)
      setLoading(false)
      return
    }

    async function load() {
      const [invRes, txRes, businessRes] = await Promise.all([
        supabase!.from('investors').select('*').order('name'),
        supabase!.from('transactions').select('*').order('date', { ascending: false }),
        supabase!.from('investments').select('*').order('created_at'),
      ])
      if (invRes.data) setInvestors(invRes.data as Investor[])
      if (txRes.data)  setTransactions(txRes.data as Transaction[])
      if (businessRes.data) setInvestments(businessRes.data as Investment[])
      setLoading(false)
    }

    load()
  }, [])

  // ── Derived state ────────────────────────────────────────────
  const activeInvestors  = investors.filter(i => !i.deleted_at)
  const trashedInvestors = investors.filter(i => i.deleted_at)
  const balances        = computeBalances(activeInvestors, transactions)
  const trashedBalances = computeBalances(trashedInvestors, transactions)

  const recentTransactions: TransactionWithInvestor[] = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 50)
    .map(t => ({ ...t, investor_name: investors.find(i => i.id === t.investor_id)?.name ?? 'Unknown' }))

  // ── Transactions ─────────────────────────────────────────────
  const addTransaction = useCallback(async (tx: Omit<Transaction, 'id' | 'created_at'>) => {
    if (USE_MOCK) {
      const newTx: Transaction = { ...tx, id: crypto.randomUUID(), created_at: new Date().toISOString() }
      setTransactions(prev => [newTx, ...prev])
      return
    }
    const { data, error } = await supabase!.from('transactions').insert(tx).select().single()
    if (!error && data) setTransactions(prev => [data as Transaction, ...prev])
  }, [])

  const updateTransaction = useCallback(async (id: string, patch: Partial<Transaction>) => {
    if (USE_MOCK) {
      setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t))
      return
    }
    const { data, error } = await supabase!.from('transactions').update(patch).eq('id', id).select().single()
    if (!error && data) setTransactions(prev => prev.map(t => t.id === id ? data as Transaction : t))
  }, [])

  const deleteTransaction = useCallback(async (id: string) => {
    const tx = transactions.find(t => t.id === id)
    if (!USE_MOCK) {
      const { error } = await supabase!.from('transactions').delete().eq('id', id)
      if (error) return
    }
    setTransactions(prev => prev.filter(t => t.id !== id))

    // Last record of a business is gone → the business goes to the trash with it.
    const bId = tx?.investment_id
    if (bId && !transactions.some(t => t.investment_id === bId && t.id !== id)) {
      const deleted_at = new Date().toISOString()
      if (!USE_MOCK) {
        const { error } = await supabase!.from('investments').update({ deleted_at }).eq('id', bId)
        if (error) return
      }
      setInvestments(prev => prev.map(iv => iv.id === bId ? { ...iv, deleted_at } : iv))
    }
  }, [transactions])

  // ── Investors ────────────────────────────────────────────────
  const addInvestor = useCallback(async (inv: Omit<Investor, 'id' | 'created_at'>) => {
    if (USE_MOCK) {
      const newInv: Investor = { ...inv, id: crypto.randomUUID(), created_at: new Date().toISOString() }
      setInvestors(prev => [...prev, newInv])
      return
    }
    const { data, error } = await supabase!.from('investors').insert(inv).select().single()
    if (!error && data) setInvestors(prev => [...prev, data as Investor])
  }, [])

  const updateInvestor = useCallback(async (id: string, patch: Partial<Investor>) => {
    if (USE_MOCK) {
      setInvestors(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i))
      return
    }
    const { data, error } = await supabase!.from('investors').update(patch).eq('id', id).select().single()
    if (!error && data) setInvestors(prev => prev.map(i => i.id === id ? data as Investor : i))
  }, [])

  // Soft delete — moves the investor to the trash, keeping their transaction history.
  const deleteInvestor = useCallback(async (id: string) => {
    const deleted_at = new Date().toISOString()
    if (USE_MOCK) {
      setInvestors(prev => prev.map(i => i.id === id ? { ...i, deleted_at } : i))
      return
    }
    const { data, error } = await supabase!.from('investors').update({ deleted_at }).eq('id', id).select().single()
    if (!error && data) setInvestors(prev => prev.map(i => i.id === id ? data as Investor : i))
  }, [])

  const restoreInvestor = useCallback(async (id: string) => {
    if (USE_MOCK) {
      setInvestors(prev => prev.map(i => i.id === id ? { ...i, deleted_at: null } : i))
      return
    }
    const { data, error } = await supabase!.from('investors').update({ deleted_at: null }).eq('id', id).select().single()
    if (!error && data) setInvestors(prev => prev.map(i => i.id === id ? data as Investor : i))
  }, [])

  // Hard delete — permanently removes the investor and their transactions. Cannot be undone.
  const permanentlyDeleteInvestor = useCallback(async (id: string) => {
    if (USE_MOCK) {
      setTransactions(prev => prev.filter(t => t.investor_id !== id))
      setInvestors(prev => prev.filter(i => i.id !== id))
      return
    }
    const { error: txError } = await supabase!.from('transactions').delete().eq('investor_id', id)
    if (txError) return
    const { error } = await supabase!.from('investors').delete().eq('id', id)
    if (!error) {
      setTransactions(prev => prev.filter(t => t.investor_id !== id))
      setInvestments(prev => prev.filter(iv => iv.investor_id !== id))
      setInvestors(prev => prev.filter(i => i.id !== id))
    }
  }, [])

  // ── Investments (businesses) ─────────────────────────────────
  const addInvestment = useCallback(async (investorId: string, name: string): Promise<Investment | null> => {
    if (USE_MOCK) {
      const inv: Investment = { id: crypto.randomUUID(), investor_id: investorId, name, created_at: new Date().toISOString(), deleted_at: null }
      setInvestments(prev => [...prev, inv])
      return inv
    }
    const { data, error } = await supabase!.from('investments').insert({ investor_id: investorId, name }).select().single()
    if (error || !data) return null
    const inv = data as Investment
    setInvestments(prev => [...prev, inv])
    return inv
  }, [])

  const getInvestmentsByInvestor = useCallback((id: string) =>
    investments.filter(iv => iv.investor_id === id && !iv.deleted_at), [investments])

  // Per-business derived stats. Includes a "General" bucket for legacy txns with no investment_id.
  const getInvestmentStats = useCallback((investorId: string): InvestmentStat[] => {
    const txs = transactions.filter(t => t.investor_id === investorId)
    const buckets = getInvestmentsByInvestor(investorId).map(iv => ({ id: iv.id as string | null, name: iv.name }))
    const hasGeneral = txs.some(t => !t.investment_id)
    if (hasGeneral) buckets.push({ id: null, name: 'General' })

    return buckets.map(({ id, name }) => {
      const bTxs = txs.filter(t => (t.investment_id ?? null) === id)
      const invested = bTxs.filter(t => t.direction === 'in').reduce((s, t) => s + t.amount, 0)
      const paid     = bTxs.filter(t => t.direction === 'out').reduce((s, t) => s + t.amount, 0)
      return {
        id, name, invested, paid,
        remaining_capital: Math.max(0, invested - paid),
        profit: Math.max(0, paid - invested),
        status: invested > 0 && paid >= invested ? 'closed' : 'active',
        tx_count: bTxs.length,
      }
    })
  }, [transactions, getInvestmentsByInvestor])

  // ── Lookups ──────────────────────────────────────────────────
  const getInvestorById           = useCallback((id: string) => investors.find(i => i.id === id), [investors])
  const getBalanceById            = useCallback((id: string) => balances.find(b => b.id === id), [balances])
  const getTransactionsByInvestor = useCallback((id: string) =>
    transactions.filter(t => t.investor_id === id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [transactions])

  return (
    <AppContext.Provider value={{
      investors, transactions, balances, trashedBalances, recentTransactions, loading,
      addTransaction, updateTransaction, deleteTransaction,
      addInvestor, updateInvestor, deleteInvestor, restoreInvestor, permanentlyDeleteInvestor,
      getInvestorById, getBalanceById, getTransactionsByInvestor,
      investments, getInvestmentsByInvestor, addInvestment, getInvestmentStats,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
