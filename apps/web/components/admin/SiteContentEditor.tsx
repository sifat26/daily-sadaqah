'use client';

import React, { useMemo, useState } from 'react';
import {
  CONTENT_SECTIONS,
  ContentFieldDef,
  contentFieldsBySection,
} from '../../../../packages/shared/src/content/registry';

interface SiteContentEditorProps {
  draft: Record<string, string>;
  saved: Record<string, string>;
  isSaving: boolean;
  onChange: (key: string, value: string) => void;
  onSave: (keys?: string[]) => void;
  onReset: () => void;
}

function FieldRow({
  field,
  value,
  savedValue,
  onChange,
}: {
  field: ContentFieldDef;
  value: string;
  savedValue: string;
  onChange: (key: string, value: string) => void;
}) {
  const isDirty = value !== savedValue;
  const isTooLong = value.length > field.maxLength;
  const isEmpty = value.trim().length === 0;

  const baseClass =
    'w-full border rounded-lg px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary';
  const stateClass = isTooLong
    ? 'border-red-400 bg-red-50'
    : isEmpty
      ? 'border-amber-300 bg-amber-50'
      : 'border-gray-300 bg-white';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={`content-${field.key}`} className="text-sm font-bold text-darkGreen">
          {field.label}
          {isDirty && (
            <span className="ml-2 text-[10px] font-bold text-amber-700 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
              হয়নি
            </span>
          )}
        </label>
        <span
          className={`text-[11px] font-mono ${
            isTooLong ? 'text-red-600 font-bold' : 'text-textMuted'
          }`}
        >
          {value.length} / {field.maxLength}
        </span>
      </div>

      {field.multiline ? (
        <textarea
          id={`content-${field.key}`}
          value={value}
          rows={Math.min(6, Math.max(2, Math.ceil(value.length / 70)))}
          onChange={(e) => onChange(field.key, e.target.value)}
          className={`${baseClass} ${stateClass} resize-y`}
        />
      ) : (
        <input
          id={`content-${field.key}`}
          type="text"
          value={value}
          onChange={(e) => onChange(field.key, e.target.value)}
          className={`${baseClass} ${stateClass}`}
        />
      )}

      <p className="text-[11px] text-textMuted">{field.help}</p>
      {isTooLong && (
        <p className="text-[11px] font-bold text-red-600">
          আরও {value.length - field.maxLength} অক্ষর কমাতে হবে।
        </p>
      )}
      {isEmpty && !isTooLong && (
        <p className="text-[11px] font-bold text-amber-700">
          খালি রাখা যাবে না — কিছু লেখা দিন।
        </p>
      )}
    </div>
  );
}

export function SiteContentEditor({
  draft,
  saved,
  isSaving,
  onChange,
  onSave,
  onReset,
}: SiteContentEditorProps) {
  const [openSection, setOpenSection] = useState<string>(CONTENT_SECTIONS[0]?.id ?? 'site');

  const fieldsBySection = useMemo(() => {
    const map: Record<string, ContentFieldDef[]> = {};
    for (const section of CONTENT_SECTIONS) {
      map[section.id] = contentFieldsBySection(section.id);
    }
    return map;
  }, []);

  const dirtyKeys = useMemo(
    () => Object.keys(draft).filter((key) => (draft[key] ?? '') !== (saved[key] ?? '')),
    [draft, saved]
  );

  function sectionDirtyCount(sectionId: string): number {
    return (fieldsBySection[sectionId] ?? []).filter(
      (f) => (draft[f.key] ?? '') !== (saved[f.key] ?? '')
    ).length;
  }

  return (
    <div className="space-y-5">
      <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-darkGreen">৬. ওয়েবসাইটের লেখা সম্পাদনা</h2>
          <p className="text-xs text-textMuted mt-1 leading-relaxed">
            এখানে যা লিখবেন, সঙ্গে সঙ্গে ওয়েবসাইটে সেই লেখাই দেখা যাবে। কোনো কোড জানার দরকার নেই —
            শুধু নিচের ঘরে লেখা বদলে <strong>সংরক্ষণ করুন</strong> চাপুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-surfaceBg border border-gray-200">
          <button
            type="button"
            onClick={() => onSave(dirtyKeys)}
            disabled={isSaving || dirtyKeys.length === 0}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-darkGreen disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold text-sm shadow-xs transition-colors"
          >
            {isSaving
              ? 'সংরক্ষণ হচ্ছে...'
              : `💾 সংরক্ষণ করুন${dirtyKeys.length > 0 ? ` (${dirtyKeys.length}টি বদল)` : ''}`}
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-50 font-bold text-sm transition-colors"
          >
            ↩️ আগের অবস্থায় ফিরুন
          </button>
          <span className="text-[11px] text-textMuted">
            “আগের অবস্থায় ফিরুন” চাপলে সব লেখা শুরুর লেখায় ফিরে যাবে।
          </span>
        </div>

        {dirtyKeys.length > 0 && (
          <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
            {dirtyKeys.length}টি লেখা এখনো সংরক্ষণ করা হয়নি।
          </p>
        )}
      </div>

      <div className="space-y-3">
        {CONTENT_SECTIONS.map((section) => {
          const fields = fieldsBySection[section.id] ?? [];
          const isOpen = openSection === section.id;
          const dirtyCount = sectionDirtyCount(section.id);

          return (
            <div
              key={section.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenSection(isOpen ? '' : section.id)}
                className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-surfaceBg/60 transition-colors"
                aria-expanded={isOpen}
              >
                <span className="flex items-center gap-3">
                  <span className="text-xl" aria-hidden="true">
                    {section.icon}
                  </span>
                  <span>
                    <span className="block font-bold text-darkGreen text-sm">
                      {section.label}
                    </span>
                    <span className="block text-[11px] text-textMuted mt-0.5">
                      {section.description}
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  {dirtyCount > 0 && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                      {dirtyCount}টি বদল
                    </span>
                  )}
                  <span className="text-[11px] text-textMuted">{fields.length}টি ঘর</span>
                  <span className="text-textMuted text-xs">{isOpen ? '▲' : '▼'}</span>
                </span>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-1 border-t border-gray-100 space-y-5">
                  <div className="grid md:grid-cols-2 gap-5">
                    {fields.map((field) => (
                      <FieldRow
                        key={field.key}
                        field={field}
                        value={draft[field.key] ?? field.defaultValue}
                        savedValue={saved[field.key] ?? field.defaultValue}
                        onChange={onChange}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() =>
                        onSave(
                          fields
                            .filter((f) => (draft[f.key] ?? '') !== (saved[f.key] ?? ''))
                            .map((f) => f.key)
                        )
                      }
                      disabled={isSaving || dirtyCount === 0}
                      className="px-4 py-2 rounded-lg bg-darkGreen hover:bg-primary disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors"
                    >
                      এই অংশটুকু সংরক্ষণ করুন
                    </button>
                    <span className="text-[11px] text-textMuted">
                      শুধু এই অংশের লেখা সংরক্ষণ হবে।
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
