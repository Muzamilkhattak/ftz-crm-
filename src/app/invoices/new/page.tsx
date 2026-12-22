import { AppShell } from '@/components/app-shell';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';
import { db } from '@/server/db';
import { InvoiceFormWrapper } from './wrapper';

export default async function NewInvoicePage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    return (
      <AppShell role={role} userName={user.name}>
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to create invoices.</p>
        </div>
      </AppShell>
    );
  }

  const clients = await db.client.findMany({
    where: { status: { in: ['ACTIVE', 'LEAD'] } },
    select: { id: true, company: true },
    orderBy: { company: 'asc' },
  });

  return (
    <AppShell role={role} userName={user.name}>
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Create New Invoice</h1>
          <p className="text-sm text-gray-600 mt-1">
            Fill in the details to generate an invoice
          </p>
        </div>

        <InvoiceFormWrapper clients={clients} />
      </div>
    </AppShell>
  );
}
