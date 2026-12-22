import { notFound } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';
import { InvoiceDetailWrapper } from './wrapper';
import { getInvoice } from '../actions';

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { id } = await params;

  if (role === 'member') {
    return (
      <AppShell role={role} userName={user.name}>
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600">You don't have permission to view invoices.</p>
        </div>
      </AppShell>
    );
  }

  const invoice = await getInvoice(id);

  if (!invoice) {
    notFound();
  }

  return (
    <AppShell role={role} userName={user.name}>
      <InvoiceDetailWrapper invoice={invoice} userRole={role} />
    </AppShell>
  );
}
