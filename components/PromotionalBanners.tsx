import Image from 'next/image';
import Link from 'next/link';
import {
  DEFAULT_PROMOTIONAL_BANNERS,
  type PromotionalBannerItem,
} from '@/lib/promotionalBanners';

export default function PromotionalBanners({
  banners,
}: {
  banners?: PromotionalBannerItem[];
}) {
  const source = banners !== undefined ? banners : DEFAULT_PROMOTIONAL_BANNERS;
  const visible = source.filter((b) => b.active);

  if (visible.length === 0) return null;

  const gridColsClass =
    visible.length === 1
      ? 'grid-cols-1'
      : visible.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-3';

  return (
    <section data-reveal className="content-auto-section py-8 sm:py-10 bg-white">
      <div className="container mx-auto px-4">
        <div className={`grid ${gridColsClass} gap-3 sm:gap-4`}>
          {visible.map((banner) => {
            const desktopImage = banner.image || '/home-images/hero-image3.jpg';
            const mobileImage = banner.mobileImage?.trim();
            const rawBtn = banner.buttonText || 'Shop Now';
            const buttonLabel = rawBtn.includes('→') ? rawBtn : `${rawBtn} →`;

            return (
              <Link
                key={banner.id}
                href={banner.buttonLink || '/category'}
                className="premium-card relative rounded-xl sm:rounded-2xl overflow-hidden group cursor-pointer block bg-[#1e1d1a]"
              >
                {mobileImage ? (
                  <>
                    <Image
                      src={mobileImage}
                      alt={banner.title}
                      width={1200}
                      height={650}
                      sizes="100vw"
                      className="premium-image block sm:hidden w-full h-auto min-h-[155px] max-h-[280px] object-cover object-top"
                    />
                    <Image
                      src={desktopImage}
                      alt={banner.title}
                      width={1600}
                      height={853}
                      sizes="(max-width: 768px) 50vw, 33vw"
                      className="premium-image hidden sm:block w-full sm:h-[190px] md:h-[230px] object-cover object-top"
                    />
                  </>
                ) : (
                  <Image
                    src={desktopImage}
                    alt={banner.title}
                    width={1600}
                    height={853}
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="premium-image w-full h-auto min-h-[155px] max-h-[260px] sm:max-h-none sm:h-[190px] md:h-[230px] object-cover object-top"
                  />
                )}

                {/* Minimal left gradient only for text readability */}
                <div className="absolute inset-0 w-[78%] sm:w-full bg-gradient-to-r from-black/60 via-black/20 to-transparent pointer-events-none" />

                <div className="absolute inset-0 p-3.5 sm:p-4 lg:p-5 flex flex-col justify-between">
                  <div className="max-w-[64%] sm:max-w-[60%]">
                    <h3 className="text-base sm:text-lg lg:text-xl font-bold text-white mb-0.5 drop-shadow line-clamp-2">
                      {banner.title}
                    </h3>
                    {banner.subtitle && (
                      <p className="text-gray-200 text-[11px] sm:text-xs drop-shadow line-clamp-2">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 bg-[#083028] hover:bg-[#051e19] border border-white/30 text-white px-3 sm:px-4 py-1.5 rounded-lg font-semibold transition-colors text-[11px] sm:text-xs shadow-md">
                      {buttonLabel}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
