'use client';

import { FaDollarSign, FaEye, FaFileLines } from 'react-icons/fa6';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';

interface Invoice {
  id: string;
  number: number;
  status: string;
  client: { company: string };
  issueDate: Date;
  dueDate: Date;
  total: number;
  currency: string;
  payments: any[];
}

interface InvoiceListProps {
  invoices: Invoice[];
}

export function InvoiceList({ invoices }: InvoiceListProps) {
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

  const getTotalPaid = (invoice: Invoice) => {
    return invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  };

  if (invoices.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
        <FaFileLines className="h-12 w-12 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600 mb-2">No invoices found</p>
        <p className="text-sm text-gray-500">
          Create your first invoice to get started
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Invoice #
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Client
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Issue Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Due Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Amount
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Paid
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {invoices.map((invoice) => {
              const totalPaid = getTotalPaid(invoice);
              const remaining = Number(invoice.total) - totalPaid;
              
              return (
                <tr key={invoice.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <Link
                      href={`/invoices/${invoice.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      INV-{invoice.number.toString().padStart(4, '0')}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {invoice.client.company}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}
                    >
                      {invoice.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 tabular-nums">
                    {formatDate(invoice.issueDate)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 tabular-nums">
                    {formatDate(invoice.dueDate)}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-900 tabular-nums">
                    {invoice.currency} {Number(invoice.total).toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {totalPaid > 0 && (
                        <>
                          <FaDollarSign className="h-4 w-4 text-green-600" />
                          <span className="text-sm font-medium text-green-700 tabular-nums">
                            {invoice.currency} {totalPaid.toFixed(2)}
                          </span>
                        </>
                      )}
                      {totalPaid === 0 && (
                        <span className="text-sm text-gray-500">-</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                        title="View"
                      >
                        <FaEye className="h-4 w-4" />
                      </Link>
                      {/* TODO: Add PDF download and send buttons */}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
