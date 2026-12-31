'use client';

import { useState } from 'react';
import {
  FaCheck,
  FaCopy,
  FaEye,
  FaEyeSlash,
  FaWandMagicSparkles,
} from 'react-icons/fa6';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*';
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

function pickRandomChar(alphabet: string): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return alphabet[buf[0] % alphabet.length];
}

export function generateStrongPassword(length = 14): string {
  const chars = [
    pickRandomChar(UPPER),
    pickRandomChar(LOWER),
    pickRandomChar(DIGITS),
    pickRandomChar(SYMBOLS),
  ];
  while (chars.length < length) {
    chars.push(pickRandomChar(ALL));
  }
  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function PasswordField({
  name,
  value,
  onChange,
  placeholder = 'Minimum 8 characters',
  required = false,
  minLength = 8,
  ariaLabel = 'Password',
  className = '',
}: {
  name?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  ariaLabel?: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  }

  function handleGenerate() {
    onChange(generateStrongPassword(14));
    setVisible(true);
    setCopied(false);
  }

  return (
    <div className="flex items-stretch gap-1.5">
      <div className="relative flex-1">
        <input
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          aria-label={ariaLabel}
          autoComplete="new-password"
          className={`h-10 w-full rounded-xl border border-gray-300 bg-white pl-3 pr-9 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          title={visible ? 'Hide password' : 'Show password'}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
        >
          {visible ? (
            <FaEyeSlash className="h-3.5 w-3.5" />
          ) : (
            <FaEye className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={handleGenerate}
        title="Generate strong password"
        aria-label="Generate strong password"
        className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
      >
        <FaWandMagicSparkles className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Generate</span>
      </button>

      <button
        type="button"
        onClick={handleCopy}
        disabled={!value}
        title="Copy password"
        aria-label="Copy password"
        className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-gray-200 bg-white px-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {copied ? (
          <>
            <FaCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span className="hidden text-emerald-700 sm:inline">Copied</span>
          </>
        ) : (
          <>
            <FaCopy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
