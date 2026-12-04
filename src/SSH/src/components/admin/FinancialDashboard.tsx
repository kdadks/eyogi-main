import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  BanknotesIcon,
  ArrowTrendingUpIcon,
  DocumentArrowDownIcon,
  PlusIcon,
  TableCellsIcon,
  ChartPieIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { getMembers } from '../../lib/api/members'
import {
  createFinancialExpense,
  getDonationReceipts,
  getFinancialExpenses,
} from '../../lib/api/receipts'
import { exportAuditReceiptsPDF } from '../../lib/pdf/receiptGenerator'
import type { DonationReceipt, FinancialExpense, Member } from '../../types/finance'

const FinancialDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'executive' | 'audit'>('executive')
  const [receipts, setReceipts] = useState<DonationReceipt[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [expenses, setExpenses] = useState<FinancialExpense[]>([])
  const [loading, setLoading] = useState(true)

  // Audit filters
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [donorTypeFilter, setDonorTypeFilter] = useState<'all' | 'Member' | 'Non-Member'>('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [search, setSearch] = useState('')

  // Add Expense Modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    category: 'Operations',
    amount: 0,
    expense_date: new Date().toISOString().slice(0, 10),
    notes: '',
  })

  const loadData = async () => {
    setLoading(true)
    try {
      const [rData, mData, eData] = await Promise.all([
        getDonationReceipts(),
        getMembers(),
        getFinancialExpenses(),
      ])
      setReceipts(rData)
      setMembers(mData)
      setExpenses(eData)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load financial data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const issuedReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'Issued'),
    [receipts],
  )

  const summary = useMemo(() => {
    const totalRevenue = issuedReceipts.reduce((sum, r) => sum + r.amount, 0)
    const recurringRevenue = issuedReceipts
      .filter((r) => r.donation_type === 'Membership Dues')
      .reduce((sum, r) => sum + r.amount, 0)
    const oneOffRevenue = issuedReceipts
      .filter((r) => r.donation_type === 'One-Off Donation')
      .reduce((sum, r) => sum + r.amount, 0)

    const recurringRatio = totalRevenue > 0 ? Math.round((recurringRevenue / totalRevenue) * 100) : 0
    const oneOffRatio = totalRevenue > 0 ? 100 - recurringRatio : 0

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)
    const netSurplus = totalRevenue - totalExpenses
    const netHealthPct = totalRevenue > 0 ? Math.round((netSurplus / totalRevenue) * 100) : 100

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const newMembers30d = members.filter(
      (m) => new Date(m.membership_start_date) >= thirtyDaysAgo,
    ).length
    const activeMembers = members.filter((m) => m.status === 'Active').length
    const growthPct =
      activeMembers > 0 ? Math.round((newMembers30d / activeMembers) * 100) : 0

    // Monthly revenue trend (last 6 months)
    const monthlyMap = new Map<string, number>()
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(d.getMonth() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      monthlyMap.set(key, 0)
    }
    for (const r of issuedReceipts) {
      const key = r.payment_date.slice(0, 7)
      if (monthlyMap.has(key)) {
        monthlyMap.set(key, (monthlyMap.get(key) || 0) + r.amount)
      }
    }

    return {
      totalRevenue,
      recurringRevenue,
      oneOffRevenue,
      recurringRatio,
      oneOffRatio,
      totalExpenses,
      netSurplus,
      netHealthPct,
      activeMembers,
      newMembers30d,
      growthPct,
      monthlyTrend: Array.from(monthlyMap.entries()),
    }
  }, [issuedReceipts, members, expenses])

  const paymentMethods = useMemo(
    () => Array.from(new Set(receipts.map((r) => r.payment_method).filter(Boolean))),
    [receipts],
  )

  const filteredAuditReceipts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return receipts.filter((r) => {
      if (dateFrom && r.payment_date < dateFrom) return false
      if (dateTo && r.payment_date > dateTo) return false
      if (donorTypeFilter !== 'all' && r.donor_type !== donorTypeFilter) return false
      if (methodFilter !== 'all' && r.payment_method !== methodFilter) return false
      if (!q) return true
      return (
        r.receipt_number.toLowerCase().includes(q) ||
        r.donor_name.toLowerCase().includes(q) ||
        r.donor_email.toLowerCase().includes(q)
      )
    })
  }, [receipts, dateFrom, dateTo, donorTypeFilter, methodFilter, search])

  const handleExportCsv = () => {
    const headers = [
      'Receipt Number',
      'Payment Date',
      'Donor Name',
      'Donor Email',
      'Donor Type',
      'Contribution Type',
      'Payment Method',
      'Currency',
      'Amount',
      'Status',
    ]
    const rows = filteredAuditReceipts.map((r) => [
      r.receipt_number,
      r.payment_date,
      `"${r.donor_name.replace(/"/g, '""')}"`,
      r.donor_email,
      r.donor_type,
      r.donation_type,
      r.payment_method,
      r.currency,
      r.amount.toFixed(2),
      r.status,
    ])
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `eyogi-financial-audit-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Audit CSV exported')
  }

  const handleExportPdf = () => {
    const filterSummary = [
      dateFrom ? `From ${dateFrom}` : 'All dates',
      dateTo ? `To ${dateTo}` : '',
      donorTypeFilter !== 'all' ? `Donor: ${donorTypeFilter}` : '',
      methodFilter !== 'all' ? `Method: ${methodFilter}` : '',
    ]
      .filter(Boolean)
      .join(' • ')
    exportAuditReceiptsPDF(filteredAuditReceipts, filterSummary || 'All Transactions')
    toast.success('Audit PDF exported')
  }

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!expenseForm.title.trim() || expenseForm.amount <= 0) {
      toast.error('Title and positive amount are required')
      return
    }
    try {
      await createFinancialExpense(expenseForm)
      toast.success('Expense recorded')
      setExpenseModalOpen(false)
      setExpenseForm({
        title: '',
        category: 'Operations',
        amount: 0,
        expense_date: new Date().toISOString().slice(0, 10),
        notes: '',
      })
      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record expense')
    }
  }

  const maxMonthlyVal = Math.max(1, ...summary.monthlyTrend.map(([, val]) => val))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Financial Dashboard & Reporting</h1>
          <p className="text-sm text-gray-600">
            Board-ready executive financial summary, membership growth, and granular audit logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setExpenseModalOpen(true)}
            className="inline-flex items-center gap-1.5"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Record Expense</span>
          </Button>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="border-b border-gray-200 flex gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('executive')}
          className={`pb-3 text-sm font-semibold border-b-2 inline-flex items-center gap-2 transition-colors ${
            activeTab === 'executive'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <ChartPieIcon className="h-4 w-4" />
          <span>Executive & Public Summary</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`pb-3 text-sm font-semibold border-b-2 inline-flex items-center gap-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <TableCellsIcon className="h-4 w-4" />
          <span>Detailed Audit View ({receipts.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-gray-500">Loading financial metrics...</div>
      ) : activeTab === 'executive' ? (
        <div className="space-y-6">
          {/* Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase">Total Revenue</span>
                <BanknotesIcon className="h-5 w-5 text-orange-600" />
              </div>
              <p className="text-2xl font-extrabold text-gray-900 mt-2">
                EUR {summary.totalRevenue.toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                From {issuedReceipts.length} issued receipts
              </p>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase">
                  Membership Growth
                </span>
                <ArrowTrendingUpIcon className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-emerald-600 mt-2">
                {summary.activeMembers} Active
              </p>
              <p className="text-xs text-gray-500 mt-1">
                +{summary.newMembers30d} in last 30d ({summary.growthPct}% growth)
              </p>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <span className="text-xs font-semibold text-gray-500 uppercase">
                Recurring vs. One-Off
              </span>
              <p className="text-2xl font-extrabold text-indigo-600 mt-2">
                {summary.recurringRatio}% / {summary.oneOffRatio}%
              </p>
              <p className="text-xs text-gray-500 mt-1">
                EUR {summary.recurringRevenue.toFixed(0)} dues • EUR{' '}
                {summary.oneOffRevenue.toFixed(0)} one-off
              </p>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <span className="text-xs font-semibold text-gray-500 uppercase">
                Net Health & Expenses
              </span>
              <p
                className={`text-2xl font-extrabold mt-2 ${
                  summary.netSurplus >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                EUR {summary.netSurplus.toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Expenses: EUR {summary.totalExpenses.toFixed(2)} ({summary.netHealthPct}% net margin)
              </p>
            </div>
          </div>

          {/* Visual Ratio + Monthly Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900">
                Recurring Dues vs. One-Off Donations
              </h2>
              <div className="w-full h-4 rounded-full bg-gray-100 overflow-hidden flex">
                <div
                  className="bg-orange-500 h-full transition-all"
                  style={{ width: `${summary.recurringRatio}%` }}
                  title={`Membership Dues: ${summary.recurringRatio}%`}
                />
                <div
                  className="bg-indigo-500 h-full transition-all"
                  style={{ width: `${summary.oneOffRatio}%` }}
                  title={`One-Off Donations: ${summary.oneOffRatio}%`}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                  Membership Dues: EUR {summary.recurringRevenue.toFixed(2)} ({summary.recurringRatio}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  One-Off: EUR {summary.oneOffRevenue.toFixed(2)} ({summary.oneOffRatio}%)
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900">6-Month Revenue Trend (EUR)</h2>
              <div className="grid grid-cols-6 gap-3 items-end h-36 pt-4">
                {summary.monthlyTrend.map(([month, val]) => (
                  <div key={month} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] font-semibold text-gray-600">
                      {val > 0 ? val.toFixed(0) : '0'}
                    </span>
                    <div
                      className="w-full bg-gradient-to-t from-orange-500 to-amber-400 rounded-t-md transition-all"
                      style={{ height: `${Math.max(6, Math.round((val / maxMonthlyVal) * 90))}%` }}
                    />
                    <span className="text-[10px] text-gray-500">{month.slice(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Audit Filters & Exports */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt # or donor..."
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                type="date"
                aria-label="Date from"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              <input
                type="date"
                aria-label="Date to"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
              <select
                aria-label="Filter by donor type"
                value={donorTypeFilter}
                onChange={(e) =>
                  setDonorTypeFilter(e.target.value as 'all' | 'Member' | 'Non-Member')
                }
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="all">All Donor Types</option>
                <option value="Member">Member</option>
                <option value="Non-Member">Non-Member</option>
              </select>
              <select
                aria-label="Filter by payment method"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="all">All Payment Methods</option>
                {paymentMethods.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleExportCsv}>
                <DocumentArrowDownIcon className="h-4 w-4 mr-1.5" />
                Export CSV
              </Button>
              <Button size="sm" onClick={handleExportPdf}>
                <DocumentArrowDownIcon className="h-4 w-4 mr-1.5" />
                Export PDF
              </Button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Receipt #</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Date</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Donor</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Type</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Method</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-600">Status</th>
                    <th className="px-4 py-3 text-right font-semibold text-gray-600">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredAuditReceipts.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-orange-700">
                        {r.receipt_number}
                      </td>
                      <td className="px-4 py-3 text-gray-700">{r.payment_date}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{r.donor_name}</div>
                        <div className="text-xs text-gray-500">{r.donor_type}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{r.donation_type}</td>
                      <td className="px-4 py-3 text-gray-700">{r.payment_method}</td>
                      <td className="px-4 py-3">
                        <Badge
                          className={
                            r.status === 'Issued'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-200 text-gray-600'
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">
                        {r.currency} {r.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  {filteredAuditReceipts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        No transactions match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-bold text-gray-900">Record Operational Expense</h2>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddExpense} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={expenseForm.title}
                  onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Facilities">Facilities</option>
                    <option value="Events">Events</option>
                    <option value="Technology">Technology</option>
                    <option value="Community">Community</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Amount (EUR) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm({
                        ...expenseForm,
                        amount: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={expenseForm.expense_date}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, expense_date: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setExpenseModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Expense</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default FinancialDashboard
