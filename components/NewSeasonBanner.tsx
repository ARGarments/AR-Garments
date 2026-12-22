import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_HOMEPAGE_BANNERS, type HomepageBannerItem } from '@/lib/homepageBanners';

const DEFAULT_PRIMARY = DEFAULT_HOMEPAGE_BANNERS[0];

export default function NewSeasonBanner({ banner }: { banner?: HomepageBannerItem }) {
  const data = banner || DEFAULT_PRIMARY;
  if (data.deleted) return null;

  const desktopImage = data.image || DEFAULT_PRIMARY.image;
  const mobileImage = data.mobileImage?.trim();
  const altText = data.title.replace(/\n/g, ' ');

  return (
    <section data-reveal className="content-auto-section py-6 sm:py-10 bg-secondary">
      <div className="container mx-auto px-4 sm:px-8 lg:px-12">
        <div className="premium-card group relative rounded-2xl overflow-hidden shadow-lg bg-[#1e1d1a]">
          {/* Responsive Background Image: preserves natural aspect on mobile so subjects aren't cropped */}
          {mobileImage ? (
            <>
              <Image
                src={mobileImage}
                alt={altText}
                width={1200}
                height={700}
                sizes="100vw"
                className="premium-image block sm:hidden w-full h-auto min-h-[145px] max-h-[320px] object-cover object-top"
              />
              <Image
                src={desktopImage}
                alt={altText}
                width={1600}
                height={600}
                sizes="(max-width: 1024px) 100vw, 1280px"
                className="premium-image hidden sm:block w-full sm:h-[300px] md:h-[400px] object-cover object-top"
              />
            </>
          ) : (
            <Image
              src={desktopImage}
              alt={altText}
              width={1600}
              height={600}
              sizes="(max-width: 768px) 100vw, 1280px"
              className="premium-image w-full h-auto min-h-[140px] max-h-[300px] sm:max-h-none sm:h-[300px] md:h-[400px] object-cover object-top"
            />
          )}

          {/* Left-side gradient for crisp text contrast while keeping models bright */}
          <div className="absolute inset-0 w-[75%] sm:w-full bg-gradient-to-r from-black/65 via-black/25 to-transparent pointer-events-none" />

          {/* Content */}
          <div className="absolute inset-0 flex items-center">
            <div className="px-4 sm:px-10 md:px-16 w-full">
              <div className="max-w-[58%] sm:max-w-sm md:max-w-xl">
                <h2 className="text-base min-[390px]:text-lg sm:text-3xl md:text-4xl font-extrabold text-white leading-tight mb-2 sm:mb-3 drop-shadow-md whitespace-pre-line">
                  {data.title}
                </h2>
                {data.subtitle && (
                  <p className="text-gray-200 mb-3 sm:mb-5 hidden sm:block text-xs sm:text-sm md:text-base max-w-sm">
                    {data.subtitle}
                  </p>
                )}
                <Link
                  href={data.buttonLink || '/category'}
                  className="premium-button inline-flex items-center gap-1.5 bg-[#083028] hover:-translate-y-0.5 hover:bg-[#051e19] hover:shadow-xl border border-white/30 text-white rounded-lg font-semibold transition-all shadow-lg px-3 py-1.5 sm:px-5 sm:py-2.5 text-[11px] sm:text-sm whitespace-nowrap"
                >
                  {data.buttonText || 'Shop Collection →'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
