'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ArrowRight, Sparkles } from 'lucide-react';
import { fetchJson } from '@/lib/clientRequest';

interface CategoryItem {
  id?: string;
  name: string;
  subtitle?: string;
  image: string;
  href: string;
  subcategoriesCount?: number;
}

interface CategoryApiRow {
  id?: string;
  name: string;
  description?: string;
  image?: string;
  children?: any[];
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

const ITEMS_PER_PAGE = 5;

export default function ShopByCategory() {
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    fetchJson<CategoryApiRow[]>('/api/categories?active=true&tree=true')
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped: CategoryItem[] = data.map((c) => ({
            id: c.id,
            name: c.name,
            subtitle: c.description || 'Exclusive Collection',
            image: c.image || '/home-images/Sarees.jpg',
            href: `/category?category=${encodeURIComponent(c.name)}`,
            subcategoriesCount: Array.isArray(c.children) ? c.children.length : undefined,
          }));
          setCategories(mapped);
        }
      })
      .catch(() => {});
  }, []);

  const totalPages = Math.ceil(categories.length / ITEMS_PER_PAGE);

  const nextPage = () => {
    setCurrentPage((prev) => (prev + 1 < totalPages ? prev + 1 : 0));
  };

  const prevPage = () => {
    setCurrentPage((prev) => (prev - 1 >= 0 ? prev - 1 : totalPages - 1));
  };

  const visibleCategories = categories.slice(
    currentPage * ITEMS_PER_PAGE,
    (currentPage + 1) * ITEMS_PER_PAGE
  );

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
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-gray-200/80 shadow-2xs">
                <button
                  type="button"
                  onClick={prevPage}
                  aria-label="Previous categories"
                  className="p-1.5 rounded-lg text-gray-600 hover:text-[#083028] hover:bg-gray-100 transition disabled:opacity-30"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs font-semibold text-gray-600 px-1 font-mono">
                  {currentPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={nextPage}
                  aria-label="Next categories"
                  className="p-1.5 rounded-lg text-gray-600 hover:text-[#083028] hover:bg-gray-100 transition disabled:opacity-30"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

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
            <Link
              key={category.id || `${category.name}-${index}`}
              href={category.href}
              className="group cursor-pointer rounded-2xl block bg-white border border-black/[0.06] hover:border-[#083028]/30 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 flex flex-col"
            >
              {/* Card Image Container */}
              <div className="relative w-full aspect-[4/5] bg-gradient-to-b from-gray-100 to-gray-200 overflow-hidden">
                <Image
                  src={category.image}
                  alt={category.name}
                  fill
                  className="object-cover object-top group-hover:scale-108 transition-transform duration-500 ease-out"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                />

                {/* Subtle top badge for subcategories count */}
                {typeof category.subcategoriesCount === 'number' && category.subcategoriesCount > 0 && (
                  <div className="absolute top-2.5 right-2.5 bg-white/90 backdrop-blur-xs text-[#083028] text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs border border-white/60">
                    {category.subcategoriesCount} styles
                  </div>
                )}

                {/* Bottom subtle gradient shadow on image */}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
              </div>

              {/* Card Text Info */}
              <div className="p-3 sm:p-3.5 flex flex-col justify-between flex-1 bg-white">
                <div>
                  <h3 className="font-extrabold text-gray-900 text-xs sm:text-sm tracking-tight uppercase leading-snug group-hover:text-[#083028] transition-colors line-clamp-1">
                    {category.name}
                  </h3>
                  <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                    {category.subtitle}
                  </p>
                </div>

                <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-[#8A6414] group-hover:text-[#083028] transition-colors">
                  <span>Explore</span>
                  <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom Pagination Dots Indicator */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-6">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentPage(i)}
                aria-label={`Go to page ${i + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  currentPage === i
                    ? 'w-6 bg-[#083028]'
                    : 'w-2 bg-gray-300 hover:bg-gray-400'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
