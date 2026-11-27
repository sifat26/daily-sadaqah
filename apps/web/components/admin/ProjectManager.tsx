'use client';

import React, { useState } from 'react';
import { apiRequest } from '../../lib/api-client';
import { CATEGORY_LABELS_BN, formatBdt } from '../../lib/format';

export interface AdminProjectItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  imageUrl: string;
  targetAmountBdt: number;
  collectedBdt: number;
  status: string;
}

const PROJECT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'চালু আছে',
  PAUSED: 'সাময়িক বন্ধ',
  COMPLETED: 'সম্পন্ন হয়েছে',
  ARCHIVED: 'আর্কাইভ (লুকানো)',
};

const CATEGORY_ORDER = [
  'MEDICAL',
  'FOOD',
  'CLEAN_WATER',
  'ORPHAN_CHILD',
  'EDUCATION',
  'HOUSING',
  'EMERGENCY',
  'RAMADAN_IFTAR',
  'GENERAL_SADAQAH',
];

const emptyForm = {
  id: '',
  name: '',
  description: '',
  category: 'MEDICAL',
  targetAmountBdt: '',
  status: 'ACTIVE',
  imageUrl: '',
};

interface Props {
  projects: AdminProjectItem[];
  onReload: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function ProjectManager({ projects, onReload, onNotice, onError }: Props) {
  const [form, setForm] = useState({ ...emptyForm });
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  function openCreate() {
    setForm({ ...emptyForm });
    setIsOpen(true);
  }

  function openEdit(project: AdminProjectItem) {
    setForm({
      id: project.id,
      name: project.name,
      description: project.description,
      category: project.category,
      targetAmountBdt: String(project.targetAmountBdt || ''),
      status: project.status,
      imageUrl: project.imageUrl || '',
    });
    setIsOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      onError('প্রকল্পের নাম অবশ্যই লিখতে হবে।');
      return;
    }
    setIsSaving(true);
    const res = await apiRequest<{ message: string }>('/admin/projects', {
      method: 'POST',
      body: JSON.stringify({
        id: form.id || undefined,
        name: form.name,
        description: form.description,
        category: form.category,
        targetAmountBdt: Number(form.targetAmountBdt) || 0,
        status: form.status,
        imageUrl: form.imageUrl,
      }),
    });
    setIsSaving(false);

    if (res.success) {
      onNotice(res.data?.message || 'প্রকল্প সংরক্ষণ হয়েছে।');
      setIsOpen(false);
      setForm({ ...emptyForm });
      onReload();
    } else {
      onError(res.error?.message || 'প্রকল্প সংরক্ষণ করা যায়নি।');
    }
  }

  async function handleDelete(project: AdminProjectItem) {
    const ok = window.confirm(
      `"${project.name}" প্রকল্পটি মুছে ফেলতে চান?\n\nযদি এই প্রকল্পে আগে কোনো দান বা খরচ থেকে থাকে, তাহলে মুছে না ফেলে ওয়েবসাইট থেকে লুকিয়ে রাখা হয় — যাতে হিসাব নষ্ট না হয়।`
    );
    if (!ok) return;

    const res = await apiRequest<{ message: string }>('/admin/projects/delete', {
      method: 'POST',
      body: JSON.stringify({ id: project.id }),
    });
    if (res.success) {
      onNotice(res.data?.message || 'প্রকল্প মুছে ফেলা হয়েছে।');
      onReload();
    } else {
      onError(res.error?.message || 'প্রকল্প মোছা যায়নি।');
    }
  }

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-darkGreen">কল্যাণমূলক প্রকল্পসমূহ</h2>
          <p className="text-xs text-textMuted mt-1">
            এখানে যে প্রকল্পগুলো যোগ করবেন, সেগুলোই ওয়েবসাইটের <strong>“চলমান কল্যাণমূলক প্রকল্পসমূহ”</strong> অংশে
            দেখা যাবে এবং দাতারা এগুলোতে দান করতে পারবেন। নাম বাংলায় লিখুন — ভিজিটররাই এগুলো পড়বে।
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-lg bg-primary text-white font-semibold text-xs hover:bg-darkGreen"
        >
          + নতুন প্রকল্প যোগ করুন
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="border border-dashed border-gray-300 rounded-xl p-8 text-center space-y-2">
          <div className="text-3xl">🌱</div>
          <p className="text-sm font-bold text-darkGreen">এখনো কোনো প্রকল্প যোগ করা হয়নি</p>
          <p className="text-xs text-textMuted">
            উপরে <strong>“+ নতুন প্রকল্প যোগ করুন”</strong> বাটনে চাপ দিয়ে প্রথম প্রকল্পটি তৈরি করুন।
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {projects.map((project) => (
            <div key={project.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-darkGreen text-sm">{project.name}</div>
                  <div className="text-[11px] text-textMuted">
                    {CATEGORY_LABELS_BN[project.category] || project.category}
                    {' • '}
                    {PROJECT_STATUS_LABELS[project.status] || project.status}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-textMuted">সংগ্রহ হয়েছে</div>
                  <div className="text-sm font-bold text-primary">{formatBdt(project.collectedBdt)}</div>
                </div>
              </div>

              <p className="text-xs text-textMuted line-clamp-2">{project.description || '—'}</p>

              <div className="text-[11px] text-textMuted">
                লক্ষ্য: <strong className="text-darkGreen">{formatBdt(project.targetAmountBdt)}</strong>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openEdit(project)}
                  className="px-3 py-1.5 rounded-lg border border-primary text-primary text-[11px] font-bold hover:bg-primary hover:text-white"
                >
                  ✏️ সম্পাদনা
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(project)}
                  className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-[11px] font-bold hover:bg-red-50"
                >
                  🗑️ মুছুন
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-gray-200 pb-3">
              <h3 className="text-lg font-bold text-darkGreen">
                {form.id ? 'প্রকল্পের তথ্য সম্পাদনা' : 'নতুন কল্যাণমূলক প্রকল্প'}
              </h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-gray-500 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label htmlFor="prjName" className="block text-xs font-semibold mb-1">
                  প্রকল্পের নাম *
                </label>
                <input
                  id="prjName"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="যেমন: শীতবস্ত্র বিতরণ"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-xs"
                  required
                />
                <p className="text-[11px] text-textMuted mt-1">এটাই ওয়েবসাইটে বড় করে দেখা যাবে।</p>
              </div>

              <div>
                <label htmlFor="prjDesc" className="block text-xs font-semibold mb-1">
                  সংক্ষিপ্ত বর্ণনা
                </label>
                <textarea
                  id="prjDesc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="এই প্রকল্পে কী কাজ করা হবে, কাদের সাহায্য করা হবে — সহজ ভাষায় লিখুন।"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prjCat" className="block text-xs font-semibold mb-1">
                    ক্যাটাগরি
                  </label>
                  <select
                    id="prjCat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white"
                  >
                    {CATEGORY_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS_BN[cat] || cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="prjTarget" className="block text-xs font-semibold mb-1">
                    লক্ষ্যমাত্রা (৳)
                  </label>
                  <input
                    id="prjTarget"
                    type="number"
                    min={0}
                    value={form.targetAmountBdt}
                    onChange={(e) => setForm({ ...form, targetAmountBdt: e.target.value })}
                    placeholder="যেমন: 100000"
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prjStatus" className="block text-xs font-semibold mb-1">
                    অবস্থা
                  </label>
                  <select
                    id="prjStatus"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white"
                  >
                    <option value="ACTIVE">চালু আছে (ওয়েবসাইটে দেখাবে)</option>
                    <option value="PAUSED">সাময়িক বন্ধ (দান নেওয়া বন্ধ)</option>
                    <option value="COMPLETED">সম্পন্ন হয়েছে</option>
                    <option value="ARCHIVED">আর্কাইভ (ওয়েবসাইটে দেখাবে না)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prjImg" className="block text-xs font-semibold mb-1">
                    ছবির লিংক (ঐচ্ছিক)
                  </label>
                  <input
                    id="prjImg"
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="/assets/banner.jpg"
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2 rounded-lg bg-primary text-white font-bold text-xs hover:bg-darkGreen disabled:opacity-60"
                >
                  {isSaving ? 'সংরক্ষণ হচ্ছে...' : form.id ? 'পরিবর্তন সংরক্ষণ করুন' : 'প্রকল্প যোগ করুন'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold"
                >
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
