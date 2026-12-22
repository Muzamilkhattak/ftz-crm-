'use client';

import { useState } from 'react';
import { InvoiceList } from '@/components/invoices/invoice-list';

interface InvoicesWrapperProps {
  invoices: any[];
  clients: any[];
}

export function InvoicesWrapper({ invoices, clients }: InvoicesWrapperProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [clientFilter, setClientFilter] = useState<string>('ALL');

  const filteredInvoices = invoices.filter((invoice) => {
    if (statusFilter !== 'ALL' && invoice.status !== statusFilter) return false;
    if (clientFilter !== 'ALL' && invoice.clientId !== clientFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">All Status</option>
          <option value="DRAFT">Draft</option>
          <option value="SENT">Sent</option>
          <option value="PAID">Paid</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PARTIAL">Partial</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">All Clients</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.company}
            </option>
          ))}
        </select>
      </div>

      {/* Invoice List */}
      <InvoiceList invoices={filteredInvoices} />
    </div>
  );
}
