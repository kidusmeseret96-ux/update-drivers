import React, {useMemo, useState, useRef, useEffect} from 'react';
import {Check, ChevronDown, Search, X} from 'lucide-react';
import type {AdaMember, LanguageCode} from '../types/ada';
import {translate} from '../i18n/translations';

interface SearchableMemberSelectProps {
  members: AdaMember[];
  selectedMemberId: string;
  onSelect: (memberId: string) => void;
  language: LanguageCode;
  label?: string;
  placeholder?: string;
  activeOnly?: boolean;
  required?: boolean;
}

export const SearchableMemberSelect: React.FC<SearchableMemberSelectProps> = ({
  members,
  selectedMemberId,
  onSelect,
  language,
  label,
  placeholder,
  activeOnly = false,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const candidateMembers = useMemo(() => {
    if (activeOnly) {
      return members.filter((m) => !m.deletedAt && m.status === 'Active');
    }
    return members.filter((m) => !m.deletedAt);
  }, [members, activeOnly]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId),
    [members, selectedMemberId]
  );

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidateMembers;

    const digitsOnly = q.replace(/\D/g, '');

    return candidateMembers.filter((m) => {
      const name = m.fullName.toLowerCase();
      const code = m.memberId.toLowerCase();
      const codeDigits = m.memberId.replace(/\D/g, '');
      const plate = (m.vehiclePlate || '').toLowerCase();
      const phoneDigits = (m.phone || '').replace(/\D/g, '');
      const licence = (m.licenseNumber || '').toLowerCase();
      const employer = (m.employer || '').toLowerCase();
      const location = (m.location || '').toLowerCase();

      // Check text inclusion
      if (name.includes(q)) return true;
      if (code.includes(q)) return true;
      if (plate.includes(q)) return true;
      if (licence.includes(q)) return true;
      if (employer.includes(q)) return true;
      if (location.includes(q)) return true;

      // Check numeric matching (e.g. typing "5" or "0005" matches "ADA-0005")
      if (digitsOnly) {
        if (codeDigits.includes(digitsOnly)) return true;
        if (phoneDigits.includes(digitsOnly)) return true;
        if (plate.replace(/\D/g, '').includes(digitsOnly)) return true;
      }

      return false;
    });
  }, [candidateMembers, query]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="relative space-y-1" ref={containerRef}>
      {label && (
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs text-slate-900 shadow-xs hover:border-[#034EA2] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      >
        <span className="truncate">
          {selectedMember ? (
            <span className="inline-flex items-center gap-2">
              <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#034EA2] dark:bg-sky-950/60 dark:text-sky-300">
                {selectedMember.memberId}
              </span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {selectedMember.fullName}
              </strong>
              {selectedMember.vehiclePlate && (
                <span className="font-mono text-[11px] text-slate-500">
                  ({selectedMember.vehiclePlate})
                </span>
              )}
            </span>
          ) : (
            <span className="text-slate-400">
              {placeholder || translate(language, 'filterMembersPlaceholder') || 'Search or select member...'}
            </span>
          )}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {/* Search bar inside dropdown */}
          <div className="border-b border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type member ID, name, plate, or phone..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#034EA2] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-1 px-1 text-[10px] text-slate-500 dark:text-slate-400">
              Search by ADA ID, driver name, truck plate, or phone number
            </p>
          </div>

          {/* Member items list */}
          <div className="max-h-60 overflow-y-auto p-1 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMembers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {translate(language, 'noMembersMatch') || 'No members match your search.'}
              </div>
            ) : (
              filteredMembers.map((member) => {
                const isSelected = member.id === selectedMemberId;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      onSelect(member.id);
                      setIsOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-sky-50 font-semibold text-[#0B2C5D] dark:bg-sky-950/60 dark:text-sky-200'
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#0B2C5D] dark:bg-slate-800 dark:text-sky-300">
                          {member.memberId}
                        </span>
                        <span className="truncate font-semibold">{member.fullName}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-slate-400">
                        {member.vehiclePlate ? `Plate: ${member.vehiclePlate}` : 'No plate'} ·{' '}
                        {member.phone ? `Tel: ${member.phone}` : 'No phone'} · {member.role}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[#034EA2] dark:text-sky-400" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
