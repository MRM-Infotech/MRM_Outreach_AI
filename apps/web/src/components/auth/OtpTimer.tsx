'use client';

export default function OtpTimer({
  secondsLeft,
  total = 60,
}: {
  secondsLeft: number;
  total?: number;
}) {
  const pct = Math.max(0, (secondsLeft / total) * 100);

  let barColor = 'bg-blue-600';
  let textColor = 'text-blue-600';
  if (secondsLeft <= 5) {
    barColor = 'bg-red-600 animate-pulse';
    textColor = 'text-red-600 font-bold animate-pulse';
  } else if (secondsLeft <= 15) {
    barColor = 'bg-orange-500';
    textColor = 'text-orange-600 font-semibold';
  } else if (secondsLeft <= 30) {
    barColor = 'bg-yellow-400';
    textColor = 'text-yellow-600 font-semibold';
  } else if (secondsLeft <= 45) {
    barColor = 'bg-emerald-500';
    textColor = 'text-emerald-600 font-semibold';
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">OTP expires in</span>
        <span className={textColor}>
          {secondsLeft > 0 ? `00:${String(secondsLeft).padStart(2, '0')}` : 'Expired'}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
