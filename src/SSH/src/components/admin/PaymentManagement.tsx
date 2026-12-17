import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  CreditCardIcon,
  PlusIcon,
  CheckBadgeIcon,
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useSupabaseAuth } from '../../contexts/AuthContextTypes'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import {
  createPaymentTransaction,
  getPaymentTransactions,
  togglePaymentReconciled,
  updatePaymentStatus,
  type PaymentGateway,
  type PaymentTransactionRecord,
  type PaymentTxStatus,
} from '../../lib/api/invoicesAndPayments'

const STATUS_BADGE: Record<PaymentTxStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  Completed: 'bg-emerald-100 text-emerald-800',
  Failed: 'bg-red-100 text-red-800',
  Refunded: 'bg-purple-100 text-purple-800',
}

const PaymentManagement: React.FC = () => {
  const { user: authUser } = useSupabaseAuth()
  const { user: websiteUser } = useWebsiteAuth()
  const currentUserId = authUser?.id || websiteUser?.id || null

  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [gatewayFilter, setGatewayFilter] = useState<'all' | PaymentGateway>('all')
  const [showRecordModal, setShowRecordModal] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    payer_name: '',
    payer_email: '',
    amount: 50,
    currency: 'EUR',
    gateway: 'sumup' as PaymentGateway,
    gateway_transaction_id: '',
    payment_date: new Date().toISOString().slice(0, 10),
    reconciled: true,
    notes: '',
  })

  const loadAll = async () => {
    setLoading(true)
    try {
      const data = await getPaymentTransactions()
      setTransactions(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((tx) => {
      if (gatewayFilter !== 'all' && tx.gateway !== gatewayFilter) return false
      if (!q) return true
      return (
        tx.transaction_ref.toLowerCase().includes(q) ||
        tx.payer_name.toLowerCase().includes(q) ||
        tx.payer_email.toLowerCase().includes(q) ||
        (tx.gateway_transaction_id || '').toLowerCase().includes(q)
      )
    })
  }, [transactions, search, gatewayFilter])

  const totals = useMemo(() => {
    const completed = transactions.filter((t) => t.status === 'Completed')
    return {
      totalCompleted: completed.reduce((s, t) => s + Number(t.amount), 0),
      reconciledCount: transactions.filter((t) => t.reconciled).length,
      refundedTotal: transactions
        .filter((t) => t.status === 'Refunded')
        .reduce((s, t) => s + Number(t.amount), 0),
    }
  }, [transactions])

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.payer_name.trim() || !form.payer_email.trim()) {
      toast.error('Payer name and email are required')
      return
    }
    setSaving(true)
    try {
      await createPaymentTransaction({
        ...form,
        status: 'Completed',
        created_by: currentUserId,
      })
      toast.success('Payment transaction recorded')
      setShowRecordModal(false)
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record payment')
    } finally {
      setSaving(false)
    }
  }

  const handleExportCsv = () => {
    const headers = ['Ref', 'Date', 'Payer Name', 'Payer Email', 'Gateway', 'Amount', 'Currency', 'Status', 'Reconciled']
    const rows = filtered.map((t) => [
      t.transaction_ref,
      t.payment_date,
      `"${t.payer_name.replace(/"/g, '""')}"`,
      t.payer_email,
      t.gateway,
      t.amount,
      t.currency,
      t.status,
      t.reconciled ? 'Yes' : 'No',
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `eyogi-payments-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Payment Management &amp; Gateway Reconciliation
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Track SumUp, Stripe, Bank Transfer, and Card transactions with reconciliation &amp; refund
            controls.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <ArrowDownTrayIcon className="h-4 w-4 mr-1" />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => setShowRecordModal(true)}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            <PlusIcon className="h-4 w-4 mr-1" />
            Record Payment
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Completed Volume</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            EUR {totals.totalCompleted.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Reconciled Transactions</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {totals.reconciledCount} / {transactions.length}
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4">
          <div className="text-xs text-gray-500 font-medium">Refunded Total</div>
          <div className="text-2xl font-bold text-purple-600 mt-1">
            EUR {totals.refundedTotal.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="bg-white p-3 rounded-xl border flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, payer, or gateway transaction ID..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
        <select
          value={gatewayFilter}
          onChange={(e) => setGatewayFilter(e.target.value as 'all' | PaymentGateway)}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
        >
          <option value="all">All Gateways</option>
          <option value="sumup">SumUp</option>
          <option value="stripe">Stripe</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="card">Card</option>
          <option value="cash">Cash</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading payment ledger...</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Ref #</th>
                <th className="px-4 py-3 text-left">Payer</th>
                <th className="px-4 py-3 text-left">Gateway</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Reconciled</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((tx) => (
                <tr key={tx.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {tx.transaction_ref}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-gray-900">{tx.payer_name}</div>
                    <div className="text-gray-500">{tx.payer_email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs uppercase text-gray-700">{tx.gateway}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{tx.payment_date}</td>
                  <td className="px-4 py-3 text-right font-semibold text-xs">
                    {tx.currency} {Number(tx.amount).toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={STATUS_BADGE[tx.status]}>{tx.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        await togglePaymentReconciled(tx.id, !tx.reconciled)
                        await loadAll()
                      }}
                      className={`inline-flex items-center gap-1 font-medium ${
                        tx.reconciled ? 'text-emerald-700' : 'text-gray-500'
                      }`}
                    >
                      <CheckBadgeIcon className="h-4 w-4" />
                      {tx.reconciled ? 'Reconciled' : 'Pending'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right text-xs">
                    {tx.status === 'Completed' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updatePaymentStatus(tx.id, 'Refunded')
                          toast.success('Payment marked Refunded')
                          await loadAll()
                        }}
                        className="text-purple-600 hover:underline"
                      >
                        Mark Refunded
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-gray-500">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center gap-2">
              <CreditCardIcon className="h-5 w-5 text-orange-600" />
              <h3 className="font-bold text-gray-900">Record Payment Transaction</h3>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Payer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.payer_name}
                    onChange={(e) => setForm({ ...form, payer_name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Payer Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.payer_email}
                    onChange={(e) => setForm({ ...form, payer_email: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Gateway</label>
                  <select
                    value={form.gateway}
                    onChange={(e) => setForm({ ...form, gateway: e.target.value as PaymentGateway })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="sumup">SumUp</option>
                    <option value="stripe">Stripe</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Amount *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={form.payment_date}
                    onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Gateway Transaction ID
                </label>
                <input
                  type="text"
                  value={form.gateway_transaction_id}
                  onChange={(e) => setForm({ ...form, gateway_transaction_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setShowRecordModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Recording...' : 'Save Payment'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default PaymentManagement
