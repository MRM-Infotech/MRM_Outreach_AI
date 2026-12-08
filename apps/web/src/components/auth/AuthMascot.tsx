'use client';

export type MascotMood = 'idle' | 'email' | 'password' | 'peek' | 'otp' | 'error';

export default function AuthMascot({ mood }: { mood: MascotMood }) {
  const isCoveringEyes = mood === 'password';
  const isLookingAway = mood === 'peek';
  const isHappy = mood === 'otp';
  const isError = mood === 'error';

  return (
    <div className="mx-auto flex flex-col items-center">
      <div
        className={`relative flex h-28 w-28 items-center justify-center rounded-full border-4 border-blue-100 bg-gradient-to-b from-blue-50 to-indigo-100 shadow-inner transition-transform duration-300 ${
          isError ? 'animate-bounce border-red-200 bg-red-50' : ''
        }`}
      >
        <svg viewBox="0 0 120 120" className="h-24 w-24 overflow-visible" aria-hidden="true">
          {/* Ears */}
          <circle cx="28" cy="34" r="14" fill="#3B82F6" />
          <circle cx="28" cy="34" r="7" fill="#93C5FD" />
          <circle cx="92" cy="34" r="14" fill="#3B82F6" />
          <circle cx="92" cy="34" r="7" fill="#93C5FD" />

          {/* Head Group (turns away when Show Password is clicked) */}
          <g
            className="transition-transform duration-300"
            style={{
              transformOrigin: '60px 62px',
              transform: isLookingAway
                ? 'translateX(14px) rotate(12deg)'
                : 'translateX(0px) rotate(0deg)',
            }}
          >
            {/* Face */}
            <circle cx="60" cy="62" r="36" fill="#2563EB" />
            <ellipse cx="60" cy="70" rx="28" ry="22" fill="#EFF6FF" />

            {/* Blush cheeks when looking away or happy */}
            {(isLookingAway || isHappy) && (
              <>
                <ellipse cx="38" cy="72" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.8" />
                <ellipse cx="82" cy="72" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.8" />
              </>
            )}

            {/* Eyes */}
            {isLookingAway ? (
              <>
                <path
                  d="M40 56 Q46 51 52 56"
                  stroke="#0F172A"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M68 56 Q74 51 80 56"
                  stroke="#0F172A"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <circle cx="46" cy="56" r="6.5" fill="#FFFFFF" />
                <circle cx="74" cy="56" r="6.5" fill="#FFFFFF" />
                <circle
                  cx={46}
                  cy={mood === 'email' ? 58.5 : 56}
                  r="3.2"
                  fill="#0F172A"
                  className="transition-all duration-200"
                />
                <circle
                  cx={74}
                  cy={mood === 'email' ? 58.5 : 56}
                  r="3.2"
                  fill="#0F172A"
                  className="transition-all duration-200"
                />
              </>
            )}

            {/* Nose */}
            <ellipse cx="60" cy="66" rx="4.5" ry="3" fill="#1E293B" />

            {/* Mouth */}
            {isError ? (
              <path
                d="M51 78 Q60 72 69 78"
                stroke="#DC2626"
                strokeWidth="2.8"
                fill="none"
                strokeLinecap="round"
              />
            ) : isHappy ? (
              <path
                d="M48 73 Q60 85 72 73"
                stroke="#0F172A"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
            ) : isLookingAway ? (
              <circle cx="60" cy="76" r="3.5" fill="#0F172A" />
            ) : (
              <path
                d="M52 75 Q60 80 68 75"
                stroke="#0F172A"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Left & Right Paws (slide up to cover eyes during hidden password entry) */}
          <ellipse
            cx="42"
            cy={isCoveringEyes ? 58 : 102}
            rx="12"
            ry="10"
            fill="#1D4ED8"
            className="transition-all duration-300"
          />
          <ellipse
            cx="78"
            cy={isCoveringEyes ? 58 : 102}
            rx="12"
            ry="10"
            fill="#1D4ED8"
            className="transition-all duration-300"
          />
        </svg>
      </div>
      <p className="mt-2 text-xs font-medium text-slate-500">
        {mood === 'password' && "Shh! I'm covering my eyes 🙈"}
        {mood === 'peek' && 'Whoa! Looking away, promise! 😅'}
        {mood === 'otp' && 'Check your email for the 6-digit code! 📩'}
        {mood === 'error' && "Oops! Something didn't match 😵"}
        {(mood === 'idle' || mood === 'email') && 'Ready to launch your B2B outreach 🚀'}
      </p>
    </div>
  );
}
