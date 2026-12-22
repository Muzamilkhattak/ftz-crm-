'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FaClock, FaPlus, FaTrash } from 'react-icons/fa6';
import { Button } from '@/components/ui/button';
import { createInvoice, getUnbilledTimeEntries } from '../actions';

interface InvoiceFormWrapperProps {
  clients: Array<{ id: string; company: string }>;
}

export function InvoiceFormWrapper({ clients }: InvoiceFormWrapperProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  
  const [clientId, setClientId] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [currency, setCurrency] = useState('USD');
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('Payment due within 30 days.');
  
  const [items, setItems] = useState([
    { description: '', quantity: 1, unitPrice: 0 },
  ]);

  const [timeEntries, setTimeEntries] = useState<any[]>([]);
  const [showTimeEntries, setShowTimeEntries] = useState(false);

  const handleLoadTimeEntries = async () => {
    if (!clientId) {
      alert('Please select a client first');
      return;
    }
    
    startTransition(async () => {
      const entries = await getUnbilledTimeEntries(clientId);
      setTimeEntries(entries);
      setShowTimeEntries(true);
    });
  };

  const handleImportTimeEntries = () => {
    if (timeEntries.length === 0) return;

    // Calculate total hours and amount
    const totalSeconds = timeEntries.reduce((sum, e) => sum + (e.duration || 0), 0);
    const totalHours = totalSeconds / 3600;
    
    // Get average hourly rate or use a default
    const avgRate = timeEntries.some(e => e.hourlyRate)
      ? timeEntries.reduce((sum, e) => sum + (Number(e.hourlyRate) || 0), 0) / timeEntries.length
      : 50; // Default rate

    const amount = totalHours * avgRate;

    // Create description with breakdown
    const description = `Professional Services - ${totalHours.toFixed(2)} hours\n` +
      timeEntries.map(e => `• ${e.user?.name}: ${e.description || e.task?.title || 'Work'}`).join('\n');

    setItems([
      {
        description,
        quantity: totalHours,
        unitPrice: avgRate,
      },
    ]);

    setShowTimeEntries(false);
  };

  const addItem = () => {
    setItems([...items, { description: '', quantity: 1, unitPrice: 0 }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  };

  const calculateTax = () => {
    return (calculateSubtotal() - discount) * (taxRate / 100);
  };

  const calculateTotal = () => {
    return calculateSubtotal() - discount + calculateTax();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!clientId) {
      alert('Please select a client');
      return;
    }

    if (items.length === 0 || items.some(i => !i.description)) {
      alert('Please add at least one item with description');
      return;
    }

    startTransition(async () => {
      const result = await createInvoice({
        clientId,
        issueDate,
        dueDate,
        currency,
        taxRate,
        discount,
        notes: notes || undefined,
        terms: terms || undefined,
        items,
      });

      if (result.success) {
        router.push(`/invoices/${result.invoiceId}`);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Info */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Basic Information</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Client *
            </label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.company}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="USD">USD - US Dollar</option>
              <option value="EUR">EUR - Euro</option>
              <option value="GBP">GBP - British Pound</option>
              <option value="PKR">PKR - Pakistani Rupee</option>
              <option value="INR">INR - Indian Rupee</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Issue Date *
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Due Date *
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Time Entries Import */}
        {clientId && (
          <div className="pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={handleLoadTimeEntries}
              disabled={isPending}
            >
              <FaClock className="h-4 w-4 mr-2" />
              Import Unbilled Time
            </Button>
          </div>
        )}
      </div>

      {/* Time Entries Modal */}
      {showTimeEntries && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-blue-900">
              Unbilled Time Entries ({timeEntries.length})
            </h3>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleImportTimeEntries}
                disabled={timeEntries.length === 0}
              >
                Import All
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowTimeEntries(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
          {timeEntries.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {timeEntries.map((entry) => {
                const hours = (entry.duration || 0) / 3600;
                return (
                  <div key={entry.id} className="bg-white rounded p-3 text-sm">
                    <div className="flex justify-between mb-1">
                      <span className="font-medium">{entry.user?.name}</span>
                      <span className="text-blue-700">{hours.toFixed(2)}h</span>
                    </div>
                    <p className="text-gray-600 text-xs">
                      {entry.description || entry.task?.title || 'Work'}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-blue-700">No unbilled time entries found for this client.</p>
          )}
        </div>
      )}

      {/* Line Items */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Line Items</h2>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <FaPlus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>

        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-3 items-start">
              <div className="col-span-5">
                <textarea
                  value={item.description}
                  onChange={(e) => updateItem(index, 'description', e.target.value)}
                  placeholder="Description"
                  rows={2}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="col-span-2">
                <input
                  type="number"
                  value={item.quantity}
                  onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value))}
                  placeholder="Qty"
                  step="0.01"
                  min="0"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="col-span-2">
                <input
                  type="number"
                  value={item.unitPrice}
                  onChange={(e) => updateItem(index, 'unitPrice', parseFloat(e.target.value))}
                  placeholder="Rate"
                  step="0.01"
                  min="0"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="col-span-2 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900 tabular-nums">
                  {currency} {(item.quantity * item.unitPrice).toFixed(2)}
                </span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <FaTrash className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="pt-4 border-t border-gray-200 space-y-2">
          <div className="flex justify-between">
            <span className="text-sm text-gray-600">Subtotal</span>
            <span className="text-sm font-medium text-gray-900 tabular-nums">
              {currency} {calculateSubtotal().toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-600 mb-1">
                Discount ({currency})
              </label>
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                step="0.01"
                min="0"
                className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">
                Tax Rate (%)
              </label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                step="0.01"
                min="0"
                max="100"
                className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {discount > 0 && (
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Discount</span>
              <span className="text-sm font-medium text-red-700 tabular-nums">
                -{currency} {discount.toFixed(2)}
              </span>
            </div>
          )}

          {taxRate > 0 && (
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Tax ({taxRate}%)</span>
              <span className="text-sm font-medium text-gray-900 tabular-nums">
                {currency} {calculateTax().toFixed(2)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-lg font-semibold pt-2 border-t border-gray-200">
            <span className="text-gray-900">Total</span>
            <span className="text-gray-900 tabular-nums">
              {currency} {calculateTotal().toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Additional Info */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Additional Information</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Any additional notes or instructions"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Terms & Conditions
          </label>
          <textarea
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            rows={3}
            placeholder="Payment terms and conditions"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push('/invoices')}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Creating...' : 'Create Invoice'}
        </Button>
      </div>
    </form>
  );
}
