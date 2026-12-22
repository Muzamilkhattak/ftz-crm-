import {
  FaClipboardList,
  FaClock,
  FaDollarSign,
  FaFileInvoiceDollar,
  FaFileLines,
  FaLock,
  FaPlus,
  FaTriangleExclamation,
} from 'react-icons/fa6';
import { AppShell } from '@/components/app-shell';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';
import { InvoicesWrapper } from './wrapper';
import { getInvoices, getInvoiceStats } from './actions';
import { db } from '@/server/db';

export default async function InvoicesPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  // Redirect members
  if (role === 'member') {
    return (
      <AppShell role={role} userName={user.name}>
        <div className="text-center py-16 px-6">
          <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-12 shadow-lg inline-block">
            <FaLock className="w-20 h-20 mx-auto mb-6 text-red-400" />
            <h1 className="text-[32px] font-bold text-red-800 mb-4">Access Denied</h1>
            <p className="text-lg font-semibold text-red-600">You don't have permission to view invoices.</p>
          </div>
        </div>
      </AppShell>
    );
  }

  const [invoices, stats, clients] = await Promise.all([
    getInvoices(),
    getInvoiceStats(),
    db.client.findMany({
      select: { id: true, company: true, status: true },
      orderBy: { company: 'asc' },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[36px] font-bold text-green-600 flex items-center gap-3">
              <FaFileInvoiceDollar className="w-9 h-9" />
              Invoices
            </h1>
            <p className="text-lg font-semibold text-gray-600 mt-2 flex items-center gap-2">
              <FaClipboardList className="w-5 h-5" />
              Manage invoices and track payments
            </p>
          </div>
          <a
            href="/invoices/new"
            className="px-8 py-4 bg-green-600 text-white text-lg font-bold rounded-xl hover:bg-green-700 transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
          >
            <FaPlus className="w-5 h-5" />
            Create Invoice
          </a>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="rounded-2xl border-2 border-blue-600 bg-blue-50 p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <FaFileLines className="w-6 h-6 text-blue-600" />
              <div className="text-base font-bold text-blue-700">Total Invoices</div>
            </div>
            <div className="text-[32px] font-bold text-blue-600">{stats.total}</div>
          </div>
          
          <div className="rounded-2xl border-2 border-green-600 bg-green-50 p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <FaDollarSign className="w-6 h-6 text-green-600" />
              <div className="text-base font-bold text-green-700">Total Revenue</div>
            </div>
            <div className="text-[32px] font-bold text-green-600">
              ${stats.totalRevenue.toFixed(2)}
            </div>
          </div>
          
          <div className="rounded-2xl border-2 border-orange-600 bg-orange-50 p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <FaClock className="w-6 h-6 text-orange-600" />
              <div className="text-base font-bold text-orange-700">Outstanding</div>
            </div>
            <div className="text-[32px] font-bold text-orange-600">
              ${stats.outstanding.toFixed(2)}
            </div>
          </div>
          
          <div className="rounded-2xl border-2 border-red-600 bg-red-50 p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-2">
              <FaTriangleExclamation className="w-6 h-6 text-red-600" />
              <div className="text-base font-bold text-red-700">Overdue</div>
            </div>
            <div className="text-[32px] font-bold text-red-600">{stats.overdue}</div>
          </div>
        </div>

        {/* Invoice List */}
        <InvoicesWrapper invoices={invoices} clients={clients} />
      </div>
    </AppShell>
  );
}
