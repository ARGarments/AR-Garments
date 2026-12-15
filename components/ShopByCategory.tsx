'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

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

const MAX_VISIBLE_CATEGORIES = 5;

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
    <section data-reveal className="content-auto-section py-8 sm:py-12 bg-[#F5F1E8]/70">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#C9972B]" />
              <span className="text-[11px] uppercase tracking-wider font-bold text-[#8A6414]">
                Curated Selections
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight mt-0.5">
              Shop by Category
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Explore our handcrafted collections and premium wholesale ethnic wear.
            </p>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <Link
              href="/category"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white bg-[#083028] hover:bg-[#051e19] px-4 py-2 rounded-xl transition-all shadow-xs hover:shadow-md hover:-translate-y-0.5"
            >
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Category Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-5">
          {visibleCategories.map((category, index) => (
            <div
              key={category.id || `${category.name}-${index}`}
              className="group rounded-2xl bg-white border border-black/[0.06] hover:border-[#083028]/30 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 flex flex-col"
            >
              {/* Card Image Container */}
              <Link
                href={category.href}
                className="relative block w-full aspect-[4/5] bg-gradient-to-b from-gray-100 to-gray-200 overflow-hidden"
              >
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  className="object-cover object-top group-hover:scale-108 transition-transform duration-500 ease-out"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                />

                {/* Bottom subtle gradient shadow on image */}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
              </Link>

              {/* Card Text Info */}
              <div className="p-3 sm:p-3.5 flex flex-col justify-between flex-1 bg-white">
                <div>
                  <Link href={category.href} className="block">
                    <h3 className="font-extrabold text-gray-900 text-xs sm:text-sm tracking-tight uppercase leading-snug group-hover:text-[#083028] transition-colors line-clamp-1">
                      {category.name}
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                      {category.subtitle}
                    </p>
                  </Link>
                </div>

                <Link
                  href={category.href}
                  className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-[#8A6414] group-hover:text-[#083028] transition-colors"
                >
                  <span>Explore</span>
                  <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
