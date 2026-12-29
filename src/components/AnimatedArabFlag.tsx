import React from 'react';

export interface ArabFlagMeta {
  code: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  accentHex: string;
}

export const ARAB_COUNTRY_FLAGS: ArabFlagMeta[] = [
  { code: 'SA', nameAr: 'علم السعودية', nameEn: 'Saudi Arabia', emoji: '🇸🇦', accentHex: '#16A34A' },
  { code: 'YE', nameAr: 'علم اليمن', nameEn: 'Yemen', emoji: '🇾🇪', accentHex: '#DC2626' },
  { code: 'EG', nameAr: 'علم مصر', nameEn: 'Egypt', emoji: '🇪🇬', accentHex: '#C8102E' },
  { code: 'AE', nameAr: 'علم الإمارات', nameEn: 'UAE', emoji: '🇦🇪', accentHex: '#00732F' },
  { code: 'KW', nameAr: 'علم الكويت', nameEn: 'Kuwait', emoji: '🇰🇼', accentHex: '#007A3D' },
  { code: 'QA', nameAr: 'علم قطر', nameEn: 'Qatar', emoji: '🇶🇦', accentHex: '#8A1538' },
  { code: 'BH', nameAr: 'علم البحرين', nameEn: 'Bahrain', emoji: '🇧🇭', accentHex: '#CE1126' },
  { code: 'OM', nameAr: 'علم عُمان', nameEn: 'Oman', emoji: '🇴🇲', accentHex: '#DB161B' },
  { code: 'JO', nameAr: 'علم الأردن', nameEn: 'Jordan', emoji: '🇯🇴', accentHex: '#007A3D' },
  { code: 'PS', nameAr: 'علم فلسطين', nameEn: 'Palestine', emoji: '🇵🇸', accentHex: '#007A3D' },
  { code: 'LB', nameAr: 'علم لبنان', nameEn: 'Lebanon', emoji: '🇱🇧', accentHex: '#ED1C24' },
  { code: 'SY', nameAr: 'علم سوريا', nameEn: 'Syria', emoji: '🇸🇾', accentHex: '#007A3D' },
  { code: 'IQ', nameAr: 'علم العراق', nameEn: 'Iraq', emoji: '🇮🇶', accentHex: '#CE1126' },
  { code: 'MA', nameAr: 'علم المغرب', nameEn: 'Morocco', emoji: '🇲🇦', accentHex: '#C1272D' },
  { code: 'DZ', nameAr: 'علم الجزائر', nameEn: 'Algeria', emoji: '🇩🇿', accentHex: '#006233' },
  { code: 'TN', nameAr: 'علم تونس', nameEn: 'Tunisia', emoji: '🇹🇳', accentHex: '#E70013' },
  { code: 'LY', nameAr: 'علم ليبيا', nameEn: 'Libya', emoji: '🇱🇾', accentHex: '#239E46' },
  { code: 'SD', nameAr: 'علم السودان', nameEn: 'Sudan', emoji: '🇸🇩', accentHex: '#007229' },
  { code: 'MR', nameAr: 'علم موريتانيا', nameEn: 'Mauritania', emoji: '🇲🇷', accentHex: '#00A95C' },
  { code: 'SO', nameAr: 'علم الصومال', nameEn: 'Somalia', emoji: '🇸🇴', accentHex: '#4189DD' },
  { code: 'DJ', nameAr: 'علم جيبوتي', nameEn: 'Djibouti', emoji: '🇩🇯', accentHex: '#6AB2E7' },
  { code: 'KM', nameAr: 'علم جزر القمر', nameEn: 'Comoros', emoji: '🇰🇲', accentHex: '#3A75C4' },
];

const renderFlagSvg = (code: string) => {
  switch (code.toUpperCase()) {
    case 'SA':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#165B33" />
          <path d="M12 16h36M14 21h32" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 2 5 2" />
          <path d="M15 28h28l4-2-3 4H15z" fill="#fff" />
        </svg>
      );
    case 'YE':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#CE1126" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#111111" />
        </svg>
      );
    case 'EG':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#CE1126" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#111111" />
          <path d="M30 15.5l2.8 4.5-1.2 4.5h-3.2l-1.2-4.5z" fill="#C09300" />
        </svg>
      );
    case 'AE':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect x="16" width="44" height="13.34" fill="#00732F" />
          <rect x="16" y="13.34" width="44" height="13.34" fill="#FFFFFF" />
          <rect x="16" y="26.68" width="44" height="13.34" fill="#111111" />
          <rect width="16" height="40" fill="#FF0000" />
        </svg>
      );
    case 'KW':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#007A3D" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#CE1126" />
          <polygon points="0,0 16,13.34 16,26.68 0,40" fill="#111111" />
        </svg>
      );
    case 'QA':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#8A1538" />
          <polygon points="0,0 16,0 22,2.5 16,5 22,7.5 16,10 22,12.5 16,15 22,17.5 16,20 22,22.5 16,25 22,27.5 16,30 22,32.5 16,35 22,37.5 16,40 0,40" fill="#FFFFFF" />
        </svg>
      );
    case 'BH':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#CE1126" />
          <polygon points="0,0 16,0 24,4 16,8 24,12 16,16 24,20 16,24 24,28 16,32 24,36 16,40 0,40" fill="#FFFFFF" />
        </svg>
      );
    case 'OM':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect x="16" width="44" height="13.34" fill="#FFFFFF" />
          <rect x="16" y="13.34" width="44" height="13.34" fill="#DB161B" />
          <rect x="16" y="26.68" width="44" height="13.34" fill="#008000" />
          <rect width="16" height="40" fill="#DB161B" />
          <circle cx="8" cy="9" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );
    case 'JO':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#111111" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#007A3D" />
          <polygon points="0,0 26,20 0,40" fill="#CE1126" />
          <polygon points="9,16.5 10,19 12.6,19 10.5,20.6 11.3,23 9,21.5 6.7,23 7.5,20.6 5.4,19 8,19" fill="#FFFFFF" />
        </svg>
      );
    case 'PS':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#111111" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#007A3D" />
          <polygon points="0,0 24,20 0,40" fill="#CE1126" />
        </svg>
      );
    case 'LB':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="10" fill="#ED1C24" />
          <rect y="10" width="60" height="20" fill="#FFFFFF" />
          <rect y="30" width="60" height="10" fill="#ED1C24" />
          <polygon points="30,12 24,24 36,24" fill="#00A651" />
          <rect x="28.7" y="24" width="2.6" height="4" fill="#00A651" />
        </svg>
      );
    case 'SY':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#007A3D" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#111111" />
          <circle cx="20" cy="20" r="2.7" fill="#CE1126" />
          <circle cx="30" cy="20" r="2.7" fill="#CE1126" />
          <circle cx="40" cy="20" r="2.7" fill="#CE1126" />
        </svg>
      );
    case 'IQ':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#CE1126" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#111111" />
          <text x="30" y="23" textAnchor="middle" fill="#007A3D" fontSize="8" fontWeight="900">الله أكبر</text>
        </svg>
      );
    case 'MA':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#C1272D" />
          <polygon points="30,11 32.8,19.4 41.6,19.4 34.4,24.6 37.2,33 30,27.8 22.8,33 25.6,24.6 18.4,19.4 27.2,19.4" fill="none" stroke="#006233" strokeWidth="2.2" />
        </svg>
      );
    case 'DZ':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="30" height="40" fill="#006233" />
          <rect x="30" width="30" height="40" fill="#FFFFFF" />
          <circle cx="30" cy="20" r="9.5" fill="#D21034" />
          <circle cx="32.8" cy="20" r="7.5" fill="#FFFFFF" />
          <polygon points="34,15.5 35.1,18.8 38.6,18.8 35.8,20.8 36.9,24.1 34,22 31.1,24.1 32.2,20.8 29.4,18.8 32.9,18.8" fill="#D21034" />
        </svg>
      );
    case 'TN':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#E70013" />
          <circle cx="30" cy="20" r="11" fill="#FFFFFF" />
          <circle cx="30" cy="20" r="7.8" fill="#E70013" />
          <circle cx="32" cy="20" r="6.2" fill="#FFFFFF" />
          <circle cx="33.5" cy="20" r="2.6" fill="#E70013" />
        </svg>
      );
    case 'LY':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="10" fill="#E70013" />
          <rect y="10" width="60" height="20" fill="#111111" />
          <rect y="30" width="60" height="10" fill="#239E46" />
          <circle cx="29" cy="20" r="6" fill="#FFFFFF" />
          <circle cx="30.8" cy="20" r="4.8" fill="#111111" />
          <circle cx="34.5" cy="20" r="1.6" fill="#FFFFFF" />
        </svg>
      );
    case 'SD':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" fill="#D21034" />
          <rect y="13.34" width="60" height="13.34" fill="#FFFFFF" />
          <rect y="26.68" width="60" height="13.34" fill="#111111" />
          <polygon points="0,0 24,20 0,40" fill="#007229" />
        </svg>
      );
    case 'MR':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="7" fill="#D01C1F" />
          <rect y="7" width="60" height="26" fill="#00A95C" />
          <rect y="33" width="60" height="7" fill="#D01C1F" />
          <circle cx="30" cy="19" r="9" fill="#FFD700" />
          <circle cx="30" cy="16" r="8.2" fill="#00A95C" />
          <polygon points="30,11.5 31,14.5 34,14.5 31.6,16.2 32.5,19 30,17.2 27.5,19 28.4,16.2 26,14.5 29,14.5" fill="#FFD700" />
        </svg>
      );
    case 'SO':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#4189DD" />
          <polygon points="30,9 32.8,17.6 41.8,17.6 34.5,22.9 37.3,31.5 30,26.2 22.7,31.5 25.5,22.9 18.2,17.6 27.2,17.6" fill="#FFFFFF" />
        </svg>
      );
    case 'DJ':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="20" fill="#6AB2E7" />
          <rect y="20" width="60" height="20" fill="#12AD2B" />
          <polygon points="0,0 26,20 0,40" fill="#FFFFFF" />
          <polygon points="9.5,14.5 11,18.8 15.5,18.8 11.9,21.4 13.3,25.6 9.5,23 5.7,25.6 7.1,21.4 3.5,18.8 8,18.8" fill="#D7141A" />
        </svg>
      );
    case 'KM':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="10" fill="#FFC61E" />
          <rect y="10" width="60" height="10" fill="#FFFFFF" />
          <rect y="20" width="60" height="10" fill="#CE1126" />
          <rect y="30" width="60" height="10" fill="#3A75C4" />
          <polygon points="0,0 26,20 0,40" fill="#3D8E33" />
          <circle cx="9.5" cy="20" r="6" fill="#FFFFFF" />
          <circle cx="11.5" cy="20" r="5" fill="#3D8E33" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#165B33" />
        </svg>
      );
  }
};

export const AnimatedArabFlag: React.FC<{
  code: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ code, size = 'md' }) => {
  const wrapClass =
    size === 'lg'
      ? 'h-16 w-24'
      : size === 'sm'
        ? 'h-7 w-10'
        : 'h-9 w-14';
  const poleHeight =
    size === 'lg' ? 'h-20' : size === 'sm' ? 'h-8' : 'h-11';

  return (
    <div className="relative inline-flex items-start select-none" aria-label={code}>
      {/* Golden flag pole */}
      <span
        className={`${poleHeight} w-[2.5px] shrink-0 rounded-full bg-gradient-to-b from-[#FDE68A] via-[#D4AF37] to-[#78520E] shadow-[0_0_6px_rgba(253,230,138,0.65)]`}
      />
      {/* Waving fabric container */}
      <div
        className={`${wrapClass} relative overflow-hidden rounded-e-[5px] border border-[#FDE68A]/40 shadow-[0_4px_12px_rgba(0,0,0,0.45)] animate-flag-wave`}
      >
        {renderFlagSvg(code)}
        {/* Fabric wave shading */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0.28) 0%, rgba(0,0,0,0.25) 28%, rgba(255,255,255,0.22) 56%, rgba(0,0,0,0.28) 84%, rgba(255,255,255,0.18) 100%)',
          }}
        />
        {/* Moving sheen highlight */}
        <div className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-flag-gloss" />
      </div>
    </div>
  );
};
