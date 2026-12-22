"use client";

import { useState } from "react";
import { FaPlus, FaTrash } from "react-icons/fa6";
import {
  PROPOSAL_TEMPLATES,
  type ProposalTemplateItem,
} from "@/lib/proposal-templates";
import { Button } from "@/components/ui/button";

export function ProposalBuilder({
  clients,
  action,
}: {
  clients: { id: string; company: string }[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    PROPOSAL_TEMPLATES[0].id,
  );
  const [title, setTitle] = useState(PROPOSAL_TEMPLATES[0].title);
  const [terms, setTerms] = useState(PROPOSAL_TEMPLATES[0].terms);
  const [items, setItems] = useState<ProposalTemplateItem[]>(
    PROPOSAL_TEMPLATES[0].items,
  );
  const [clientId, setClientId] = useState("");
  const [prospectCompany, setProspectCompany] = useState("");

  function applyTemplate(templateId: string) {
    const tpl = PROPOSAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.title);
    setTerms(tpl.terms);
    setItems(tpl.items.map((i) => ({ ...i })));
  }

  function updateItem(
    idx: number,
    field: keyof ProposalTemplateItem,
    value: string,
  ) {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  }

  function addRow() {
    setItems((prev) => [
      ...prev,
      { description: "", quantity: "1", unitPrice: "0.00" },
    ]);
  }

  function removeRow(idx: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  return (
    <form
      id="add-proposal"
      action={action}
      className="space-y-5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
    >
      {/* Template Picker */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-[var(--muted-foreground)]">
          Choose professional template
        </div>
        <div className="flex flex-wrap gap-2">
          {PROPOSAL_TEMPLATES.map((tpl) => (
            <Button
              key={tpl.id}
              type="button"
              size="sm"
              variant={selectedTemplateId === tpl.id ? "default" : "outline"}
              onClick={() => applyTemplate(tpl.id)}
            >
              {tpl.name}
            </Button>
          ))}
        </div>
      </div>

      {/* Client or Any Random Prospect */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--muted-foreground)]">
            Existing client (optional)
          </label>
          <select
            name="clientId"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="h-9 w-full rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">— New / Random prospect —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.company}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--muted-foreground)]">
            Or enter any client / prospect name
          </label>
          <input
            name="prospectCompany"
            value={prospectCompany}
            onChange={(e) => setProspectCompany(e.target.value)}
            required={!clientId}
            placeholder="e.g. Horizon Textiles"
            className="h-9 w-full rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--muted-foreground)]">
            Proposal title
          </label>
          <input
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="h-9 w-full rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
        </div>
      </div>

      {/* Line Items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--muted-foreground)]">
            Scope & line items
          </span>
          <Button type="button" size="sm" variant="outline" onClick={addRow}>
            <FaPlus className="mr-1 h-3.5 w-3.5" />
            Add item
          </Button>
        </div>

        <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />

        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="grid gap-2 md:grid-cols-12">
              <input
                value={item.description}
                onChange={(e) => updateItem(idx, "description", e.target.value)}
                required
                placeholder="Deliverable description"
                className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm md:col-span-7"
              />
              <input
                value={item.quantity}
                onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                required
                placeholder="Qty"
                className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm tabular-nums md:col-span-2"
              />
              <input
                value={item.unitPrice}
                onChange={(e) => updateItem(idx, "unitPrice", e.target.value)}
                required
                placeholder="Unit price"
                className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm tabular-nums md:col-span-2"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => removeRow(idx)}
                aria-label="Remove line item"
                className="md:col-span-1"
              >
                <FaTrash className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-[var(--muted-foreground)]">
          Terms & conditions
        </label>
        <textarea
          name="terms"
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
          rows={2}
          className="w-full rounded-[6px] border border-[var(--input)] p-2.5 text-sm"
        />
      </div>

      <Button type="submit" size="sm">
        Generate proposal
      </Button>
    </form>
  );
}
