'use client';

import { useId } from 'react';

interface GoldBadgeProps {
  sizeClass?: string;
}

export function YouTubeGoldBadge({ sizeClass = 'w-5 h-5 sm:w-6 sm:h-6' }: GoldBadgeProps) {
  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105`}
    >
      <svg className="w-full h-full" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="1.5" y="4" width="21" height="16" rx="4.5" fill="#FF0000" />
        <path d="M9.8 8.4L16 12L9.8 15.6V8.4Z" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

export function FacebookGoldBadge({ sizeClass = 'w-5 h-5 sm:w-6 sm:h-6' }: GoldBadgeProps) {
  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105`}
    >
      <svg className="w-full h-full" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10.8" fill="#1877F2" />
        <path
          d="M13.6 12.8H15.4L15.9 10H13.6V8.6C13.6 7.8 13.9 7.2 15 7.2H16V4.9C15.5 4.8 14.7 4.7 13.9 4.7C11.7 4.7 10.4 6 10.4 8.4V10H8.2V12.8H10.4V19.6H13.6V12.8Z"
          fill="#FFFFFF"
        />
      </svg>
    </span>
  );
}

export function InstagramGoldBadge({ sizeClass = 'w-5 h-5 sm:w-6 sm:h-6' }: GoldBadgeProps) {
  const gradId = useId();
  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105`}
    >
      <svg className="w-full h-full" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F58529" />
            <stop offset="45%" stopColor="#DD2A7B" />
            <stop offset="100%" stopColor="#8134AF" />
          </linearGradient>
        </defs>
        <rect x="1.8" y="1.8" width="20.4" height="20.4" rx="6" fill={`url(#${gradId})`} />
        <rect
          x="5.8"
          y="5.8"
          width="12.4"
          height="12.4"
          rx="3.6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <circle cx="12" cy="12" r="2.9" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="16.1" cy="7.9" r="1" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

interface SocialChannelsBarProps {
  youtubeUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  compact?: boolean;
}

export default function SocialChannelsBar({
  youtubeUrl,
  facebookUrl,
  instagramUrl,
  compact = true,
}: SocialChannelsBarProps) {
  const ytHref = youtubeUrl && youtubeUrl.trim() ? youtubeUrl : 'https://www.youtube.com';
  const fbHref = facebookUrl && facebookUrl.trim() ? facebookUrl : 'https://www.facebook.com';
  const igHref = instagramUrl && instagramUrl.trim() ? instagramUrl : 'https://www.instagram.com';

  const iconSize = compact ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-6 h-6 sm:w-7 sm:h-7';

  return (
    <div className="grid grid-cols-3 divide-x divide-[#E8DEC8] overflow-hidden rounded-xl border border-[#EFE6D5] bg-[#FFFDF7] py-1.5 px-1 sm:px-2 shadow-2xs">
      {/* YouTube */}
      <a
        href={ytHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex min-w-0 items-center justify-center gap-1.5 px-1.5 text-left transition-opacity hover:opacity-85 sm:gap-2 sm:px-2.5"
        title="Watch on YouTube"
      >
        <YouTubeGoldBadge sizeClass={iconSize} />
        <div className="min-w-0">
          <p className="truncate text-[10px] sm:text-xs font-bold leading-tight text-gray-900">
            YouTube
          </p>
          <p className="truncate text-[8px] sm:text-[9px] leading-tight text-gray-500">
            Subscribe
          </p>
        </div>
      </a>

      {/* Facebook */}
      <a
        href={fbHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex min-w-0 items-center justify-center gap-1.5 px-1.5 text-left transition-opacity hover:opacity-85 sm:gap-2 sm:px-2.5"
        title="Follow on Facebook"
      >
        <FacebookGoldBadge sizeClass={iconSize} />
        <div className="min-w-0">
          <p className="truncate text-[10px] sm:text-xs font-bold leading-tight text-gray-900">
            Facebook
          </p>
          <p className="truncate text-[8px] sm:text-[9px] leading-tight text-gray-500">
            Follow Us
          </p>
        </div>
      </a>

      {/* Instagram */}
      <a
        href={igHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex min-w-0 items-center justify-center gap-1.5 px-1.5 text-left transition-opacity hover:opacity-85 sm:gap-2 sm:px-2.5"
        title="Join on Instagram"
      >
        <InstagramGoldBadge sizeClass={iconSize} />
        <div className="min-w-0">
          <p className="truncate text-[10px] sm:text-xs font-bold leading-tight text-gray-900">
            Instagram
          </p>
          <p className="truncate text-[8px] sm:text-[9px] leading-tight text-gray-500">
            Community
          </p>
        </div>
      </a>
    </div>
  );
}
