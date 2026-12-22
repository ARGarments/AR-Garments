'use client';

import { useState } from 'react';
import { Image as ImageIcon, LayoutTemplate, ShoppingBag, Sparkles, TrendingUp } from 'lucide-react';
import HeroManager from '@/components/admin/homepage/HeroManager';
import HomepageBannersManager from '@/components/admin/homepage/HomepageBannersManager';
import PromoBannersManager from '@/components/admin/homepage/PromoBannersManager';
import NewArrivalsManager from '@/components/admin/homepage/NewArrivalsManager';
import BestSellersManager from '@/components/admin/homepage/BestSellersManager';

const tabs = [
  { id: 'hero', label: 'Hero Section', icon: ImageIcon },
  { id: 'banners', label: 'Section Banners', icon: LayoutTemplate },
  { id: 'promo-banners', label: 'Promo Banners', icon: Sparkles },
  { id: 'new-arrivals', label: 'New Arrivals', icon: ShoppingBag },
  { id: 'best-sellers', label: 'Best Sellers', icon: TrendingUp },
];

export default function HomepageAdminPage() {
  const [activeTab, setActiveTab] = useState('hero');

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Home Page Management</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">Manage what visitors see on your homepage.</p>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="grid grid-cols-2 sm:flex sm:overflow-x-auto border-b border-gray-100 p-2 sm:px-2 sm:pt-2 sm:pb-0 gap-1.5 sm:gap-1 scrollbar-none">
          {tabs.map(({ id, label, icon: Icon }, idx) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 py-2.5 sm:px-5 sm:py-3 text-xs sm:text-sm font-semibold rounded-xl sm:rounded-b-none sm:rounded-t-xl whitespace-nowrap transition-all sm:border-b-2 sm:-mb-px ${
                idx === tabs.length - 1 && tabs.length % 2 === 1 ? 'col-span-2 sm:col-span-1' : ''
              } ${
                activeTab === id
                  ? 'bg-[#083028] text-white sm:bg-[#083028]/5 sm:text-[#083028] sm:border-[#083028]'
                  : 'bg-gray-50 sm:bg-transparent text-gray-600 sm:text-gray-500 sm:border-transparent hover:text-gray-800 hover:bg-gray-100 sm:hover:bg-gray-50'
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="p-3.5 sm:p-6">
          {activeTab === 'hero' && <HeroManager />}
          {activeTab === 'banners' && <HomepageBannersManager />}
          {activeTab === 'promo-banners' && <PromoBannersManager />}
          {activeTab === 'new-arrivals' && <NewArrivalsManager />}
          {activeTab === 'best-sellers' && <BestSellersManager />}
        </div>
      </div>
    </div>
  );
}
