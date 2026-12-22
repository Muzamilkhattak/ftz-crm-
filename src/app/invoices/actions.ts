'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/server/db';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';

export async function getInvoices(filters?: {
  clientId?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;

  // Members cannot access invoices
  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const where: any = {};

  if (filters?.clientId) where.clientId = filters.clientId;
  if (filters?.status) where.status = filters.status;
  
  if (filters?.startDate || filters?.endDate) {
    where.issueDate = {};
    if (filters.startDate) where.issueDate.gte = filters.startDate;
    if (filters.endDate) where.issueDate.lte = filters.endDate;
  }

  const invoices = await db.invoice.findMany({
    where,
    include: {
      client: { select: { id: true, company: true } },
      createdBy: { select: { name: true } },
      items: true,
      payments: true,
    },
    orderBy: { number: 'desc' },
  });

  return invoices.map((inv) => ({
    ...inv,
    subtotal: Number(inv.subtotal),
    taxRate: Number(inv.taxRate),
    taxAmount: Number(inv.taxAmount),
    discount: Number(inv.discount),
    total: Number(inv.total),
    items: inv.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      amount: Number(item.amount),
    })),
    payments: inv.payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
  }));
}

export async function getInvoice(id: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const invoice = await db.invoice.findUnique({
    where: { id },
    include: {
      client: {
        include: {
          contacts: true,
        },
      },
      createdBy: { select: { id: true, name: true } },
      items: {
        include: {
          timeEntries: {
            include: {
              user: { select: { name: true } },
            },
          },
        },
        orderBy: { position: 'asc' },
      },
      payments: {
        orderBy: { paidDate: 'desc' },
      },
    },
  });

  if (!invoice) return null;

  return {
    ...invoice,
    subtotal: Number(invoice.subtotal),
    taxRate: Number(invoice.taxRate),
    taxAmount: Number(invoice.taxAmount),
    discount: Number(invoice.discount),
    total: Number(invoice.total),
    client: {
      ...invoice.client,
      retainerAmount:
        invoice.client.retainerAmount !== null
          ? Number(invoice.client.retainerAmount)
          : null,
    },
    items: invoice.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      amount: Number(item.amount),
      timeEntries: item.timeEntries.map((te) => ({
        ...te,
        hourlyRate: te.hourlyRate !== null ? Number(te.hourlyRate) : null,
      })),
    })),
    payments: invoice.payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
  };
}

export async function createInvoice(data: {
  clientId: string;
  issueDate: string;
  dueDate: string;
  currency?: string;
  taxRate?: number;
  discount?: number;
  notes?: string;
  terms?: string;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
  timeEntryIds?: string[];
}) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  // Calculate totals
  let subtotal = 0;
  const items = data.items.map((item, index) => {
    const amount = item.quantity * item.unitPrice;
    subtotal += amount;
    return {
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount,
      position: index,
    };
  });

  const taxRate = data.taxRate || 0;
  const discount = data.discount || 0;
  const taxAmount = (subtotal - discount) * (taxRate / 100);
  const total = subtotal - discount + taxAmount;

  const invoice = await db.invoice.create({
    data: {
      clientId: data.clientId,
      createdById: user.id,
      issueDate: new Date(data.issueDate),
      dueDate: new Date(data.dueDate),
      currency: data.currency || 'USD',
      taxRate,
      taxAmount,
      discount,
      subtotal,
      total,
      notes: data.notes,
      terms: data.terms,
      items: {
        create: items,
      },
    },
    include: {
      items: true,
    },
  });

  // Link time entries if provided
  if (data.timeEntryIds && data.timeEntryIds.length > 0 && invoice.items[0]) {
    await db.timeEntry.updateMany({
      where: {
        id: { in: data.timeEntryIds },
      },
      data: {
        invoiceItemId: invoice.items[0].id,
      },
    });
  }

  revalidatePath('/invoices');
  
  return { success: true, invoiceId: invoice.id };
}

export async function updateInvoice(
  id: string,
  data: {
    issueDate?: string;
    dueDate?: string;
    currency?: string;
    taxRate?: number;
    discount?: number;
    notes?: string;
    terms?: string;
    items?: Array<{
      id?: string;
      description: string;
      quantity: number;
      unitPrice: number;
    }>;
  }
) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const invoice = await db.invoice.findUnique({
    where: { id },
    select: { status: true },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  // Can only edit DRAFT invoices
  if (invoice.status !== 'DRAFT') {
    throw new Error('Cannot edit non-draft invoice');
  }

  const updateData: any = {};

  if (data.issueDate) updateData.issueDate = new Date(data.issueDate);
  if (data.dueDate) updateData.dueDate = new Date(data.dueDate);
  if (data.currency) updateData.currency = data.currency;
  if (data.taxRate !== undefined) updateData.taxRate = data.taxRate;
  if (data.discount !== undefined) updateData.discount = data.discount;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.terms !== undefined) updateData.terms = data.terms;

  // Update items if provided
  if (data.items) {
    // Delete existing items
    await db.invoiceItem.deleteMany({
      where: { invoiceId: id },
    });

    // Calculate new totals
    let subtotal = 0;
    const items = data.items.map((item, index) => {
      const amount = item.quantity * item.unitPrice;
      subtotal += amount;
      return {
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount,
        position: index,
      };
    });

    const taxRate = data.taxRate ?? invoice.status === 'DRAFT' ? 0 : updateData.taxRate;
    const discount = data.discount ?? 0;
    const taxAmount = (subtotal - discount) * (taxRate / 100);
    const total = subtotal - discount + taxAmount;

    updateData.subtotal = subtotal;
    updateData.taxAmount = taxAmount;
    updateData.total = total;

    updateData.items = {
      create: items,
    };
  }

  await db.invoice.update({
    where: { id },
    data: updateData,
  });

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);

  return { success: true };
}

export async function deleteInvoice(id: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role !== 'ceo' && role !== 'manager') {
    throw new Error('Unauthorized');
  }

  const invoice = await db.invoice.findUnique({
    where: { id },
    select: { status: true },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  // Can only delete DRAFT or CANCELLED invoices
  if (invoice.status !== 'DRAFT' && invoice.status !== 'CANCELLED') {
    throw new Error('Cannot delete sent or paid invoice');
  }

  await db.invoice.delete({
    where: { id },
  });

  revalidatePath('/invoices');

  return { success: true };
}

export async function sendInvoice(id: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const invoice = await db.invoice.findUnique({
    where: { id },
    select: { status: true },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  if (invoice.status !== 'DRAFT') {
    throw new Error('Invoice already sent');
  }

  await db.invoice.update({
    where: { id },
    data: {
      status: 'SENT',
      sentAt: new Date(),
    },
  });

  // TODO: Send email to client

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);

  return { success: true };
}

export async function markInvoiceStatus(id: string, status: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const validStatuses = ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED', 'PARTIAL'];
  if (!validStatuses.includes(status)) {
    throw new Error('Invalid status');
  }

  const updateData: any = { status };

  // Set paidDate when marking as PAID
  if (status === 'PAID') {
    updateData.paidDate = new Date();
  }

  await db.invoice.update({
    where: { id },
    data: updateData,
  });

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);

  return { success: true };
}

export async function addPayment(data: {
  invoiceId: string;
  amount: number;
  paidDate: string;
  method: string;
  reference?: string;
  notes?: string;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const invoice = await db.invoice.findUnique({
    where: { id: data.invoiceId },
    include: { payments: true },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  // Create payment
  await db.payment.create({
    data: {
      invoiceId: data.invoiceId,
      amount: data.amount,
      paidDate: new Date(data.paidDate),
      method: data.method,
      reference: data.reference,
      notes: data.notes,
    },
  });

  // Calculate total paid
  const totalPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0) + data.amount;
  const invoiceTotal = Number(invoice.total);

  // Update invoice status
  let newStatus = invoice.status;
  if (totalPaid >= invoiceTotal) {
    newStatus = 'PAID';
  } else if (totalPaid > 0) {
    newStatus = 'PARTIAL';
  }

  await db.invoice.update({
    where: { id: data.invoiceId },
    data: {
      status: newStatus,
      paidDate: newStatus === 'PAID' ? new Date() : null,
    },
  });

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${data.invoiceId}`);

  return { success: true };
}

export async function getUnbilledTimeEntries(clientId: string) {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const entries = await db.timeEntry.findMany({
    where: {
      clientId,
      billable: true,
      invoiceItemId: null,
      endedAt: { not: null },
    },
    include: {
      user: { select: { name: true } },
      task: { select: { title: true } },
    },
    orderBy: { startedAt: 'asc' },
  });

  return entries;
}

export async function getInvoiceStats() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === 'member') {
    throw new Error('Unauthorized');
  }

  const [total, draft, sent, overdue, paid] = await Promise.all([
    db.invoice.count(),
    db.invoice.count({ where: { status: 'DRAFT' } }),
    db.invoice.count({ where: { status: 'SENT' } }),
    db.invoice.count({ where: { status: 'OVERDUE' } }),
    db.invoice.count({ where: { status: 'PAID' } }),
  ]);

  const totalRevenue = await db.invoice.aggregate({
    where: { status: 'PAID' },
    _sum: { total: true },
  });

  const outstanding = await db.invoice.aggregate({
    where: { status: { in: ['SENT', 'OVERDUE', 'PARTIAL'] } },
    _sum: { total: true },
  });

  return {
    total,
    draft,
    sent,
    overdue,
    paid,
    totalRevenue: Number(totalRevenue._sum.total || 0),
    outstanding: Number(outstanding._sum.total || 0),
  };
}
