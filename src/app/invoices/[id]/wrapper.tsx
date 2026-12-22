'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  FaDollarSign,
  FaPaperPlane,
  FaPenToSquare,
  FaTrash,
} from 'react-icons/fa6';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';
import { sendInvoice, markInvoiceStatus, deleteInvoice } from '../actions';
import { PaymentModal } from '@/components/invoices/payment-modal';

interface InvoiceDetailWrapperProps {
  invoice: any;
  userRole: string;
}

export function InvoiceDetailWrapper({ invoice, userRole }: InvoiceDetailWrapperProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      DRAFT: 'bg-slate-100 text-slate-700',
      SENT: 'bg-blue-100 text-blue-700',
      PAID: 'bg-green-100 text-green-700',
      OVERDUE: 'bg-red-100 text-red-700',
      PARTIAL: 'bg-orange-100 text-orange-700',
      CANCELLED: 'bg-gray-100 text-gray-700',
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  const totalPaid = invoice.payments.reduce((sum: number, p: any) => sum + Number(p.amount), 0);
  const remaining = Number(invoice.total) - totalPaid;

  const handleSend = () => {
    if (confirm('Send this invoice to the client?')) {
      startTransition(async () => {
        await sendInvoice(invoice.id);
      });
    }
  };

  const handleDelete = () => {
    if (confirm('Delete this invoice? This action cannot be undone.')) {
      startTransition(async () => {
        await deleteInvoice(invoice.id);
        router.push('/invoices');
      });
    }
  };

  const handleMarkPaid = () => {
    if (confirm('Mark this invoice as fully paid?')) {
      startTransition(async () => {
        await markInvoiceStatus(invoice.id, 'PAID');
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-gray-900">
              Invoice #{invoice.number.toString().padStart(4, '0')}
            </h1>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(invoice.status)}`}
            >
              {invoice.status}
            </span>
          </div>
          <p className="text-sm text-gray-600">
            Client: {invoice.client.company}
          </p>
        </div>

        <div className="flex gap-2">
          {invoice.status === 'DRAFT' && (
            <>
              <Button onClick={handleSend} disabled={isPending}>
                <FaPaperPlane className="h-4 w-4 mr-2" />
                Send
              </Button>
              <Button variant="outline" onClick={() => router.push(`/invoices/${invoice.id}/edit`)}>
                <FaPenToSquare className="h-4 w-4 mr-2" />
                Edit
              </Button>
            </>
          )}
          {(invoice.status === 'SENT' || invoice.status === 'OVERDUE' || invoice.status === 'PARTIAL') && (
            <Button onClick={() => setShowPaymentModal(true)}>
              <FaDollarSign className="h-4 w-4 mr-2" />
              Record Payment
            </Button>
          )}
          {(userRole === 'ceo' || userRole === 'manager') && (
            <Button variant="outline" onClick={handleDelete} disabled={isPending}>
              <FaTrash className="h-4 w-4 mr-2" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Invoice Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Invoice */}
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Header Section */}
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Issue Date
                </label>
                <p className="text-gray-900">{formatDate(invoice.issueDate)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Due Date
                </label>
                <p className="text-gray-900">{formatDate(invoice.dueDate)}</p>
              </div>
            </div>

            {invoice.client.contacts && invoice.client.contacts.length > 0 && (
              <div className="mb-6 pb-6 border-b border-gray-200">
                <label className="block text-sm font-medium text-gray-600 mb-2">
                  Bill To
                </label>
                <p className="text-gray-900 font-medium">{invoice.client.company}</p>
                {invoice.client.contacts[0] && (
                  <>
                    <p className="text-sm text-gray-700">{invoice.client.contacts[0].name}</p>
                    {invoice.client.contacts[0].email && (
                      <p className="text-sm text-gray-700">{invoice.client.contacts[0].email}</p>
                    )}
                    {invoice.client.contacts[0].phone && (
                      <p className="text-sm text-gray-700">{invoice.client.contacts[0].phone}</p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Line Items */}
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Items</h3>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-600">
                        Description
                      </th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">
                        Qty
                      </th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">
                        Rate
                      </th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {invoice.items.map((item: any) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {item.description}
                          {item.timeEntries && item.timeEntries.length > 0 && (
                            <div className="text-xs text-gray-500 mt-1">
                              {item.timeEntries.length} time entries
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-gray-700 tabular-nums">
                          {Number(item.quantity).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-sm text-right text-gray-700 tabular-nums">
                          {invoice.currency} {Number(item.unitPrice).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-medium text-gray-900 tabular-nums">
                          {invoice.currency} {Number(item.amount).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-medium text-gray-900 tabular-nums">
                    {invoice.currency} {Number(invoice.subtotal).toFixed(2)}
                  </span>
                </div>
                {Number(invoice.discount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Discount</span>
                    <span className="font-medium text-red-700 tabular-nums">
                      -{invoice.currency} {Number(invoice.discount).toFixed(2)}
                    </span>
                  </div>
                )}
                {Number(invoice.taxRate) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      Tax ({Number(invoice.taxRate).toFixed(2)}%)
                    </span>
                    <span className="font-medium text-gray-900 tabular-nums">
                      {invoice.currency} {Number(invoice.taxAmount).toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-semibold pt-2 border-t border-gray-200">
                  <span className="text-gray-900">Total</span>
                  <span className="text-gray-900 tabular-nums">
                    {invoice.currency} {Number(invoice.total).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Notes and Terms */}
            {invoice.notes && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <label className="block text-sm font-medium text-gray-600 mb-2">
                  Notes
                </label>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{invoice.notes}</p>
              </div>
            )}
            {invoice.terms && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-600 mb-2">
                  Terms & Conditions
                </label>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{invoice.terms}</p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Payment Summary */}
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Payment Summary</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Total</span>
                <span className="font-medium text-gray-900 tabular-nums">
                  {invoice.currency} {Number(invoice.total).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Paid</span>
                <span className="font-medium text-green-700 tabular-nums">
                  {invoice.currency} {totalPaid.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-lg font-semibold pt-2 border-t border-gray-200">
                <span className="text-gray-900">Remaining</span>
                <span className={remaining > 0 ? 'text-orange-700' : 'text-green-700'}>
                  {invoice.currency} {remaining.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment History */}
          {invoice.payments.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">
                Payment History
              </h3>
              <div className="space-y-3">
                {invoice.payments.map((payment: any) => (
                  <div key={payment.id} className="pb-3 border-b border-gray-200 last:border-0 last:pb-0">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-gray-900 tabular-nums">
                        {invoice.currency} {Number(payment.amount).toFixed(2)}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatDate(payment.paidDate)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{payment.method}</p>
                    {payment.reference && (
                      <p className="text-xs text-gray-500">Ref: {payment.reference}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        invoice={invoice}
        remaining={remaining}
      />
    </div>
  );
}
