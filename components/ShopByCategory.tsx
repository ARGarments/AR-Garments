'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, LayoutGrid } from 'lucide-react';

interface ChildCategoryItem {
  id: string;
  name: string;
  href: string;
  children?: ChildCategoryItem[];
}

interface CategoryItem {
  id?: string;
  name: string;
  subtitle?: string;
  image: string;
  href: string;
  children?: ChildCategoryItem[];
}

interface CategoryApiRow {
  id?: string;
  name: string;
  description?: string;
  image?: string;
  children?: Array<{
    id: string;
    name: string;
    children?: Array<{ id: string; name: string }>;
  }>;
}

const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    name: 'KURTI & SETS',
    subtitle: 'Exclusive Collection',
    image: '/home-images/Rayon Kurti Set.jpg',
    href: '/category?category=KURTI+%26+SETS',
  },
  {
    name: 'TOP & T-SHIRT',
    subtitle: 'Exclusive Collection',
    image: '/home-images/Men Fashion.jpg',
    href: '/category?category=TOP+%26+T-SHIRT',
  },
  {
    name: 'GIRLS BOTTOMWEAR',
    subtitle: 'Exclusive Collection',
    image: '/home-images/Kids Fashion.jpg',
    href: '/category?category=GIRLS+BOTTOMWEAR',
  },
  {
    name: 'BLOUSE',
    subtitle: 'All Blouse',
    image: '/home-images/Suits & Dress Materia.jpg',
    href: '/category?category=BLOUSE',
  },
  {
    name: 'DUPATTA',
    subtitle: 'Exclusive Collection',
    image: '/home-images/Dupatta Sets.jpg',
    href: '/category?category=DUPATTA',
  },
];

// 3 categories per row × 3 rows = 9 categories
const MAX_VISIBLE_CATEGORIES = 9;

export default function ShopByCategory() {
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);

  useEffect(() => {
    fetch('/api/categories?active=true&tree=true', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CategoryApiRow[] | null) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped: CategoryItem[] = data.map((c) => ({
            id: c.id,
            name: c.name,
            subtitle: c.description || 'Exclusive Collection',
            image: c.image || '/home-images/Sarees.jpg',
            href: `/category?category=${encodeURIComponent(c.name)}`,
            children: (c.children || []).map((sub) => ({
              id: sub.id,
              name: sub.name,
              href: `/category?category=${encodeURIComponent(c.name)}&subcategory=${encodeURIComponent(sub.name)}`,
              children: (sub.children || []).map((grand) => ({
                id: grand.id,
                name: grand.name,
                href: `/category?category=${encodeURIComponent(c.name)}&subcategory=${encodeURIComponent(sub.name)}&type=${encodeURIComponent(grand.name)}`,
              })),
            })),
          }));
          setCategories(mapped);
        }
      })
      .catch(() => {});
  }, []);

  const visibleCategories = categories.slice(0, MAX_VISIBLE_CATEGORIES);

  return (
    <section data-reveal className="content-auto-section py-4 sm:py-6 md:py-7 bg-[#F5F1E8]/70">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Header Bar matching reference UI */}
        <div className="flex items-center justify-between gap-2 rounded-full bg-gradient-to-r from-[#083028] via-[#0B4A3D] to-[#083028] px-3.5 py-2 sm:px-5 sm:py-2.5 shadow-md mb-4 sm:mb-5">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <LayoutGrid size={18} className="text-[#F6CE6C] shrink-0 sm:w-5 sm:h-5" />
            <h2 className="text-sm sm:text-lg md:text-xl font-extrabold text-white tracking-tight truncate">
              Shop by Category
            </h2>
          </div>

          <Link
            href="/category"
            className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/60 bg-[#0D4D3F] hover:bg-[#146150] px-3 py-1 sm:px-3.5 sm:py-1 text-[11px] sm:text-xs font-bold text-[#F7DA7A] transition-colors shrink-0 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 3x3 on mobile, balanced 4/5 columns on tablet & desktop */}
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3.5 md:gap-4">
          {visibleCategories.map((category, index) => (
            <Link
              key={category.id || `${category.name}-${index}`}
              href={category.href}
              className="group rounded-xl sm:rounded-2xl bg-white border border-black/[0.06] hover:border-[#083028]/35 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 hover:-translate-y-1 flex flex-col"
            >
              {/* Card Image */}
              <div className="relative w-full aspect-square bg-gradient-to-b from-gray-100 to-gray-200 overflow-hidden">
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  className="object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                  sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 20vw"
                />
              </div>

              {/* Centered Category Name Bar */}
              <div className="px-1.5 py-1.5 sm:px-2.5 sm:py-2 bg-white text-center">
                <h3 className="font-extrabold text-gray-900 text-[9.5px] min-[380px]:text-[10.5px] sm:text-xs tracking-tight uppercase truncate group-hover:text-[#083028] transition-colors">
                  {category.name}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
