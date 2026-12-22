'use client';

function SparkleAccent({ side }: { side: 'left' | 'right' }) {
  const flip = side === 'left' ? 'scale-x-[-1]' : '';
  return (
    <svg
      className={`w-2 h-4 sm:w-3 sm:h-6 md:w-4 md:h-7 text-[#D4AF37] flex-shrink-0 ${flip}`}
      viewBox="0 0 18 32"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 8L12 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4 16H15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 24L12 28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function FeatureIconCircle({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative inline-flex items-center justify-center">
      <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full bg-gradient-to-b from-[#EDF6F0] via-[#F4F8F2] to-[#FBF7E8] border border-[#E2ECE5] flex items-center justify-center shadow-2xs relative">
        <span className="absolute -left-1 sm:-left-1.5 top-1/2 -translate-y-1/2">
          <SparkleAccent side="left" />
        </span>
        <span className="relative z-10 text-[#083028] flex items-center justify-center">{children}</span>
        <span className="absolute -right-1 sm:-right-1.5 top-1/2 -translate-y-1/2">
          <SparkleAccent side="right" />
        </span>
      </div>
    </div>
  );
}

function WholesaleCenterBadge() {
  return (
    <div className="flex flex-col items-center justify-center text-center px-0.5 sm:px-2 md:px-3">
      {/* Crown + Gold Ribbon */}
      <div className="flex flex-col items-center -mb-0.5 sm:-mb-1">
        <svg className="w-3.5 h-3 sm:w-4 sm:h-3.5 md:w-5 md:h-4 text-[#D9A72A] mb-0.5" viewBox="0 0 28 22" fill="currentColor" aria-hidden="true">
          <path d="M2 18L4.5 7L9.5 12L14 4L18.5 12L23.5 7L26 18H2ZM3 19.5H25V21.5H3V19.5Z" />
        </svg>
        <div className="relative inline-flex items-center justify-center px-1.5 sm:px-3 py-[1px] sm:py-0.5 rounded-full bg-gradient-to-r from-[#E6B83A] via-[#F7DA7A] to-[#DFA928] border border-[#C69216] shadow-xs">
          <span className="text-[6.5px] sm:text-[9px] md:text-[10px] font-extrabold text-[#1C2A24] tracking-tight whitespace-nowrap leading-none">
            Best for Business
          </span>
        </div>
      </div>

      {/* Storefront icon with gold sparkles */}
      <div className="flex items-center justify-center gap-0.5 sm:gap-1 md:gap-1.5 my-1">
        <SparkleAccent side="left" />
        <svg className="w-6 h-6 sm:w-8 sm:h-8 md:w-9 md:h-9 text-[#083028]" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          {/* Roof / Awning */}
          <path
            d="M8 15L11 9H37L40 15"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M7 15H41V19C41 21 39.2 22.5 37.2 22.5C35.3 22.5 34 21 34 19.5C34 21 32.5 22.5 30.6 22.5C28.7 22.5 27.3 21 27.3 19.5C27.3 21 25.9 22.5 24 22.5C22.1 22.5 20.7 21 20.7 19.5C20.7 21 19.3 22.5 17.4 22.5C15.5 22.5 14 21 14 19.5C14 21 12.7 22.5 10.8 22.5C8.8 22.5 7 21 7 19V15Z"
            fill="#CFE6DA"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Awning stripes */}
          <path d="M14 15V19.5M20.7 15V19.5M27.3 15V19.5M34 15V19.5" stroke="currentColor" strokeWidth="1.8" />
          {/* Shop body */}
          <path
            d="M10 22.5V39H38V22.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Door */}
          <rect x="14.5" y="28" width="7.5" height="11" rx="1" fill="#083028" />
          {/* Parcel Box */}
          <rect x="26" y="29" width="9" height="8" rx="1" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
          <path d="M29 29V33L30.5 32L32 33V29" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <SparkleAccent side="right" />
      </div>

      {/* Wholesale Pill: outer animated single-color (#D4AF37) rounded ring -> white gap -> solid #083028 button */}
      <div className="wholesale-ring-outer mt-0.5">
        <div className="relative z-10 rounded-full bg-white p-[2.5px] sm:p-[3px]">
          <div className="px-2.5 sm:px-4 md:px-5 py-[2.5px] sm:py-1 rounded-full bg-[#083028]">
            <span className="text-[8.5px] sm:text-xs md:text-sm font-extrabold text-white tracking-wide whitespace-nowrap leading-none block">
              Wholesale
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section data-reveal className="py-2.5 sm:py-3.5 md:py-4 bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-1 sm:px-6 lg:px-10">
        {/* Single horizontal responsive line across ALL screens: Mobile, Tablet & Desktop */}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.22fr)_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-5 items-stretch divide-x divide-black">
          {/* 1. Premium Quality */}
          <div className="group flex flex-col items-center justify-center text-center px-1 sm:px-3 py-1">
            <FeatureIconCircle>
              <svg className="w-5 h-5 sm:w-7 sm:h-7 md:w-8 md:h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path
                  d="M16 4L6.5 8V15.5C6.5 21.8 10.6 27.1 16 29C21.4 27.1 25.5 21.8 25.5 15.5V8L16 4Z"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 16.2L14.8 19L20.5 13"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </FeatureIconCircle>
            <h3 className="mt-1.5 sm:mt-2.5 font-extrabold text-[#083028] text-[6.8px] min-[375px]:text-[7.4px] min-[425px]:text-[8.5px] sm:text-xs md:text-sm leading-tight tracking-[-0.02em] sm:tracking-tight whitespace-nowrap">
              Premium Quality
            </h3>
          </div>

          {/* 2. Lowest Price */}
          <div className="group flex flex-col items-center justify-center text-center px-1 sm:px-3 py-1">
            <FeatureIconCircle>
              <svg className="w-5 h-5 sm:w-7 sm:h-7 md:w-8 md:h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <path
                  d="M17.2 5.2H24.8C25.9 5.2 26.8 6.1 26.8 7.2V14.8C26.8 15.4 26.6 15.9 26.2 16.3L16.3 26.2C15.5 27 14.2 27 13.4 26.2L5.8 18.6C5 17.8 5 16.5 5.8 15.7L15.7 5.8C16.1 5.4 16.6 5.2 17.2 5.2Z"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <circle cx="22.3" cy="9.7" r="1.4" fill="currentColor" />
                <path d="M12.2 19.5L18.2 13.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="12.5" cy="14" r="1.2" fill="currentColor" />
                <circle cx="17.8" cy="19.2" r="1.2" fill="currentColor" />
              </svg>
            </FeatureIconCircle>
            <h3 className="mt-1.5 sm:mt-2.5 font-extrabold text-[#083028] text-[6.8px] min-[375px]:text-[7.4px] min-[425px]:text-[8.5px] sm:text-xs md:text-sm leading-tight tracking-[-0.02em] sm:tracking-tight whitespace-nowrap">
              Lowest Price
            </h3>
          </div>

          {/* 3. Center Highlight: Best for Business / Wholesale */}
          <div className="flex items-center justify-center px-1.5 sm:px-3 md:px-4 py-1">
            <WholesaleCenterBadge />
          </div>

          {/* 4. Cash on Delivery */}
          <div className="group flex flex-col items-center justify-center text-center px-1 sm:px-3 py-1">
            <FeatureIconCircle>
              <svg className="w-5 h-5 sm:w-7 sm:h-7 md:w-9 md:h-9" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                {/* Top hand */}
                <path
                  d="M15 8H24.5C26 8 27 9 27 10.3C27 11.4 26.1 12.2 24.9 12.2H20.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                {/* Rupee Note */}
                <rect
                  x="11"
                  y="13"
                  width="14"
                  height="9.5"
                  rx="1.5"
                  fill="#FFFFFF"
                  stroke="currentColor"
                  strokeWidth="2.1"
                />
                <text
                  x="18"
                  y="20.2"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="7.5"
                  fontWeight="800"
                  fontFamily="sans-serif"
                >
                  ₹
                </text>
                {/* Bottom hand */}
                <path
                  d="M7.5 23.5H13.5L17.5 26.2H24.5C25.8 26.2 26.8 27 26.8 28C26.8 29.1 25.8 29.8 24.5 29.8H14.5L9.5 27.2H7.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </FeatureIconCircle>
            <h3 className="mt-1.5 sm:mt-2.5 font-extrabold text-[#083028] text-[6.8px] min-[375px]:text-[7.4px] min-[425px]:text-[8.5px] sm:text-xs md:text-sm leading-tight tracking-[-0.02em] sm:tracking-tight whitespace-nowrap">
              Cash on Delivery
            </h3>
          </div>

          {/* 5. Fast Delivery */}
          <div className="group flex flex-col items-center justify-center text-center px-1 sm:px-3 py-1">
            <FeatureIconCircle>
              <svg className="w-5 h-5 sm:w-7 sm:h-7 md:w-9 md:h-9" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                {/* Speed lines */}
                <path d="M4 13H9.5M3 17H8M5.5 21H9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                {/* Truck body */}
                <path
                  d="M11 10.5H23.5V23H11V10.5Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Cab */}
                <path
                  d="M23.5 14H28.5L31.5 17.8V23H23.5V14Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Wheels */}
                <circle cx="15.5" cy="24.5" r="2.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
                <circle cx="27.2" cy="24.5" r="2.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.2" />
              </svg>
            </FeatureIconCircle>
            <h3 className="mt-1.5 sm:mt-2.5 font-extrabold text-[#083028] text-[6.8px] min-[375px]:text-[7.4px] min-[425px]:text-[8.5px] sm:text-xs md:text-sm leading-tight tracking-[-0.02em] sm:tracking-tight whitespace-nowrap">
              Fast Delivery
            </h3>
          </div>
        </div>
      </div>
    </section>
  );
}
