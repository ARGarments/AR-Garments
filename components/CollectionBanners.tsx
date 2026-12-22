import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_HOMEPAGE_BANNERS, type HomepageBannerItem } from '@/lib/homepageBanners';

const DEFAULT_COLLECTION_BANNERS = DEFAULT_HOMEPAGE_BANNERS.filter(
  (b) => b.slotGroup === 'collection'
);

export default function CollectionBanners({ banners }: { banners?: HomepageBannerItem[] }) {
  const source = banners && banners.length > 0 ? banners : DEFAULT_COLLECTION_BANNERS;
  const visible = source.filter((b) => !b.deleted);

  if (visible.length === 0) return null;

  return (
    <section data-reveal className="content-auto-section py-8 sm:py-10 bg-white">
      <div className="container mx-auto px-4">
        <div
          className={`grid grid-cols-1 ${
            visible.length > 1 ? 'md:grid-cols-2' : ''
          } gap-4 sm:gap-6`}
        >
          {visible.map((item) => {
            const desktopImage = item.image || '/home-images/hero-image6.jpg';
            const mobileImage = item.mobileImage?.trim();
            const altText = item.title.replace(/\n/g, ' ');

            return (
              <Link
                key={item.id}
                href={item.buttonLink || '/category'}
                className="premium-card relative rounded-xl sm:rounded-2xl overflow-hidden group cursor-pointer block bg-[#1e1d1a]"
              >
                {mobileImage ? (
                  <>
                    <Image
                      src={mobileImage}
                      alt={altText}
                      width={1200}
                      height={650}
                      sizes="100vw"
                      className="premium-image block sm:hidden w-full h-auto min-h-[150px] max-h-[280px] object-cover object-top"
                    />
                    <Image
                      src={desktopImage}
                      alt={altText}
                      width={1600}
                      height={688}
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="premium-image hidden sm:block w-full sm:h-[240px] md:h-[300px] object-cover object-top"
                    />
                  </>
                ) : (
                  <Image
                    src={desktopImage}
                    alt={altText}
                    width={1600}
                    height={688}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="premium-image w-full h-auto min-h-[150px] max-h-[260px] sm:max-h-none sm:h-[240px] md:h-[300px] object-cover object-top"
                  />
                )}

                {/* Minimal left gradient only for text readability */}
                <div className="absolute inset-0 w-[78%] sm:w-full bg-gradient-to-r from-black/60 via-black/25 to-transparent pointer-events-none" />
                <div className="absolute inset-0 p-4 sm:p-6 flex flex-col justify-between">
                  <div className="max-w-[64%] sm:max-w-[70%]">
                    <h3 className="text-base min-[390px]:text-lg sm:text-2xl md:text-3xl font-bold text-white mb-0.5 sm:mb-1 drop-shadow whitespace-pre-line">
                      {item.title}
                    </h3>
                    {item.subtitle && (
                      <p className="text-gray-200 text-[11px] sm:text-sm drop-shadow line-clamp-2">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 bg-[#083028] hover:bg-[#051e19] border border-white/30 text-white px-3 sm:px-5 py-1.5 sm:py-2 rounded-lg font-semibold transition-colors text-[11px] sm:text-sm shadow-md">
                      {item.buttonText || 'Shop Collection →'}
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
