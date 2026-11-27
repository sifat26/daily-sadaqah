'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '../../lib/api-client';
import { useSiteContent } from '../../components/providers/SiteContentProvider';

interface PublicDonor {
  id: string;
  displayName: string;
  bloodGroup: string;
  district: string;
  area: string;
  contactPhone: string | null;
  maskedPhone: string;
  publicPhoneConsent: boolean;
  estimatedNextDate: string | null;
  isAvailable: boolean;
  medicalDisclaimer: string;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function BloodDonorsPage() {
  const content = useSiteContent();
  const [donors, setDonors] = useState<PublicDonor[]>([]);
  const [bloodGroup, setBloodGroup] = useState('');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDonors() {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (bloodGroup) params.set('bloodGroup', bloodGroup);
      if (district) params.set('district', district);
      if (area) params.set('area', area);
      const res = await apiRequest<PublicDonor[]>(`/blood-donors?${params.toString()}`);
      if (res.success) {
        setDonors(res.data);
      } else {
        setError(res.error?.message ?? 'রক্তদাতার তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।');
      }
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDonors();
  }, [bloodGroup, district, area]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-red-100 text-red-800 font-bold text-xs uppercase tracking-wider mb-2">
            {content['bloodDonorsPage.badge']}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-darkGreen tracking-tight">
            {content['bloodDonorsPage.title']}
          </h1>
          <p className="text-textMuted text-xs sm:text-sm mt-1 max-w-xl">
            {content['bloodDonorsPage.description']}
          </p>
        </div>
        <Link
          href="/account"
          className="px-5 py-2.5 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-sm shadow-xs transition-all shrink-0 self-start md:self-auto"
        >
          + {content['bloodDonorsPage.registerButton']}
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs space-y-4">
        {/* Quick Blood Group Filter Pills */}
        <div>
          <label className="block text-xs font-bold text-darkGreen uppercase tracking-wider mb-2">
            {content['bloodDonorsPage.groupFilterLabel']}
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBloodGroup('')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                bloodGroup === ''
                  ? 'bg-darkGreen text-white shadow-xs'
                  : 'bg-surfaceBg text-darkGreen border border-gray-200 hover:border-primary'
              }`}
            >
              {content['bloodDonorsPage.allGroups']}
            </button>
            {BLOOD_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setBloodGroup(g === bloodGroup ? '' : g)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  bloodGroup === g
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'bg-surfaceBg text-red-700 border border-gray-200 hover:border-red-400'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* District and Area inputs */}
        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
          <div>
            <label htmlFor="districtInput" className="block text-xs font-bold text-darkGreen mb-1">
              {content['bloodDonorsPage.districtLabel']}
            </label>
            <input
              id="districtInput"
              type="text"
              placeholder={content['bloodDonorsPage.districtPlaceholder']}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="areaInput" className="block text-xs font-bold text-darkGreen mb-1">
              {content['bloodDonorsPage.areaLabel']}
            </label>
            <input
              id="areaInput"
              type="text"
              placeholder={content['bloodDonorsPage.areaPlaceholder']}
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
            />
          </div>
        </div>
      </div>

      {/* Donors Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-textMuted text-sm">
          {content['bloodDonorsPage.loading']}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-white rounded-2xl p-8 border border-red-200 text-center space-y-3"
        >
          <div className="text-3xl" aria-hidden="true">
            ⚠️
          </div>
          <div className="font-bold text-darkGreen text-base">
            রক্তদাতার তালিকা লোড করা যায়নি
          </div>
          <p className="text-xs text-textMuted">{error}</p>
          <button
            type="button"
            onClick={() => void loadDonors()}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs shadow-xs transition-all"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : donors.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-gray-200 text-center space-y-2">
          <div className="text-3xl" aria-hidden="true">
            🩸
          </div>
          <div className="font-bold text-darkGreen text-base">
            {content['bloodDonorsPage.emptyTitle']}
          </div>
          <p className="text-xs text-textMuted">
            {content['bloodDonorsPage.emptyDescription']}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {donors.map((d) => (
            <div
              key={d.id}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between hover:border-red-300 hover:shadow-sm transition-all"
            >
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-red-600 text-white font-extrabold flex items-center justify-center text-lg shadow-xs shrink-0">
                    {d.bloodGroup}
                  </div>
                  <div>
                    <h2 className="font-bold text-darkGreen text-base leading-tight">
                      {d.displayName}
                    </h2>
                    <span className="text-xs text-textMuted block mt-0.5">
                      <span aria-hidden="true">📍</span> {d.area}, {d.district}
                    </span>
                  </div>
                </div>

                <div className="bg-surfaceBg p-3 rounded-xl border border-gray-100 space-y-2 mb-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-textMuted">{content['bloodDonorsPage.statusLabel']}:</span>
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ● {content['bloodDonorsPage.availableStatus']}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-textMuted">{content['bloodDonorsPage.contactLabel']}</span>
                    {d.publicPhoneConsent && d.contactPhone ? (
                      <a
                        href={`tel:${d.contactPhone}`}
                        className="font-mono font-bold text-primary hover:underline"
                      >
                        📞 {d.contactPhone}
                      </a>
                    ) : (
                      <span className="font-mono text-gray-500">
                        {d.maskedPhone} ({content['bloodDonorsPage.hiddenPhoneNote']})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] text-textMuted italic mb-3">
                  {d.medicalDisclaimer}
                </p>
                {d.publicPhoneConsent && d.contactPhone ? (
                  <a
                    href={`tel:${d.contactPhone}`}
                    className="w-full block text-center py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-xs"
                  >
                    {content['bloodDonorsPage.callButton']}
                  </a>
                ) : (
                  <div className="w-full text-center py-2 rounded-xl bg-gray-100 text-gray-600 font-semibold text-xs border border-gray-200">
                    {content['bloodDonorsPage.adminContactNote']}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
