import { useState } from 'react';

export const ACADEMY_LOGO_PATH = '/assets/aistudio/WhatsApp_Image_2026-11-09_at_4.51.43_PM__1__82548d8d.jpeg';
export const ACADEMY_BANNER_PATH = '/src/assets/images/silambam_academy_banner_1796734870087.jpg';

interface AcademyLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

export function AcademyLogo({ size = 'md', className = '' }: AcademyLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-navy-900 text-white flex items-center justify-center border border-slate-200 shrink-0 ${className}`}
        aria-label="Kadalarasan Silambam Academy Crest"
      >
        <svg viewBox="0 0 40 40" className="w-3/4 h-3/4" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M20 4L33 9V19C33 27.5 27.2 34 20 36C12.8 34 7 27.5 7 19V9L20 4Z" />
          <path d="M13 28L27 12M27 28L13 12" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={ACADEMY_LOGO_PATH}
      alt="Kadalarasan Silambam Sports & Martial Arts Academy Logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_MAP[size]} rounded-full object-cover bg-white border border-slate-200 shrink-0 ${className}`}
    />
  );
}
