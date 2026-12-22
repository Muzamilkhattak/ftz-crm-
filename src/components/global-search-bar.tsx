"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FaMagnifyingGlass } from "react-icons/fa6";

type SearchHit = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

type SearchResults = {
  clients: SearchHit[];
  tasks: SearchHit[];
  projects: SearchHit[];
  notes: SearchHit[];
};

const EMPTY: SearchResults = {
  clients: [],
  tasks: [],
  projects: [],
  notes: [],
};

export function GlobalSearchBar() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) return;
        const data = (await res.json()) as SearchResults;
        setResults(data);
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const total =
    results.clients.length +
    results.tasks.length +
    results.projects.length +
    results.notes.length;

  const sections: { label: string; items: SearchHit[] }[] = [
    { label: "Clients", items: results.clients },
    { label: "Tasks", items: results.tasks },
    { label: "Projects", items: results.projects },
    { label: "Notes", items: results.notes },
  ].filter((s) => s.items.length > 0);

  return (
    <div ref={wrapRef} className="relative w-full max-w-xl">
      <FaMagnifyingGlass className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={query}
        onFocus={() => {
          if (query.trim().length >= 2) setOpen(true);
        }}
        onChange={(e) => {
          const val = e.target.value;
          setQuery(val);
          if (val.trim().length < 2) {
            setResults(EMPTY);
            setOpen(false);
          }
        }}
        placeholder="Search clients, tasks, projects, notes..."
        className="h-11 w-full rounded-xl border-2 border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      />

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-50 max-h-96 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {loading ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500">
              Searching...
            </div>
          ) : total === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500">
              No results found for &ldquo;{query.trim()}&rdquo;
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.label} className="mb-2 last:mb-0">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {section.label}
                </div>
                {section.items.map((item) => (
                  <Link
                    key={`${section.label}-${item.id}`}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    <span className="truncate font-medium text-slate-900 dark:text-white">
                      {item.title}
                    </span>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {item.subtitle}
                    </span>
                  </Link>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
