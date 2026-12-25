import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  Flame,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ActiveView,
  FocusSessionRecord,
  TaskCategory,
  TaskHistoryMap,
} from '../types';
import { formatShortDate, getDateKeyOffset, TIMER_MODES } from '../utils/storage';

interface FocusAnalyticsProps {
  taskHistory: TaskHistoryMap;
  sessions: FocusSessionRecord[];
  todayKey: string;
  streakDays: number;
  onNavigate: (view: ActiveView) => void;
  onDeleteSession: (id: string) => void;
}

type LedgerTab = 'tasks' | 'sessions';
type CategoryFilter = 'all' | TaskCategory;

const DAILY_POINTS_GOAL = 90; // 3 Pro (45) + 2 Personal (20) + Balance Bonus (25)
const POINTS_RING_RADIUS = 56;
const POINTS_RING_CIRC = 2 * Math.PI * POINTS_RING_RADIUS;

export function FocusAnalytics({
  taskHistory,
  sessions,
  todayKey,
  streakDays,
  onNavigate,
  onDeleteSession,
}: FocusAnalyticsProps) {
  const [activeTab, setActiveTab] = useState<LedgerTab>('tasks');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const key = getDateKeyOffset(6 - i);
      const dayTasks = taskHistory[key] ?? [];
      const proDone = dayTasks.filter((t) => t.category !== 'personal').length;
      const perDone = dayTasks.filter((t) => t.category === 'personal').length;
      const ratioMet = proDone >= 3 && perDone >= 2;
      const points = proDone * 15 + perDone * 10 + (ratioMet ? 25 : 0);
      const focusMinutes = sessions
        .filter((s) => s.date === key && s.mode === 'focus')
        .reduce((acc, s) => acc + s.minutes, 0);
      const sessionCount = sessions.filter(
        (s) => s.date === key && s.mode === 'focus'
      ).length;

      const dt = new Date(
        Number(key.slice(0, 4)),
        Number(key.slice(5, 7)) - 1,
        Number(key.slice(8, 10))
      );
      const shortDay =
        key === todayKey
          ? 'Today'
          : dt.toLocaleDateString(undefined, { weekday: 'short' });

      return {
        key,
        shortDay,
        fullLabel: formatShortDate(key),
        proDone,
        perDone,
        ratioMet,
        points,
        focusMinutes,
        sessionCount,
      };
    });
  }, [taskHistory, sessions, todayKey]);

  // Lifetime Points Dashboard breakdown across ALL recorded history
  const pointsSummary = useMemo(() => {
    let proCount = 0;
    let perCount = 0;
    let bonusDays = 0;

    Object.values(taskHistory).forEach((entries) => {
      const dayPro = entries.filter((t) => t.category !== 'personal').length;
      const dayPer = entries.filter((t) => t.category === 'personal').length;
      proCount += dayPro;
      perCount += dayPer;
      if (dayPro >= 3 && dayPer >= 2) {
        bonusDays += 1;
      }
    });

    const proPoints = proCount * 15;
    const perPoints = perCount * 10;
    const bonusPoints = bonusDays * 25;
    const totalPoints = proPoints + perPoints + bonusPoints;

    const activeDaysCount = Math.max(
      1,
      Object.values(taskHistory).filter((arr) => arr.length > 0).length
    );

    // Scholar milestone ladder in 200-pt steps
    const milestoneStep = 200;
    const prevMilestone = Math.floor(totalPoints / milestoneStep) * milestoneStep;
    const nextMilestone = prevMilestone + milestoneStep;
    const milestonePct = Math.min(
      100,
      Math.round(((totalPoints - prevMilestone) / milestoneStep) * 100)
    );
    const pointsToNext = Math.max(0, nextMilestone - totalPoints);

    return {
      proCount,
      perCount,
      bonusDays,
      proPoints,
      perPoints,
      bonusPoints,
      totalPoints,
      dailyAverage: Math.round(totalPoints / activeDaysCount),
      prevMilestone,
      nextMilestone,
      milestonePct,
      pointsToNext,
    };
  }, [taskHistory]);

  const weeklyMinutes = last7Days.reduce((sum, d) => sum + d.focusMinutes, 0);
  const weeklyHours = (weeklyMinutes / 60).toFixed(1);
  const weeklyPoints = last7Days.reduce((sum, d) => sum + d.points, 0);
  const weeklySessions = last7Days.reduce((sum, d) => sum + d.sessionCount, 0);
  const balancedDays = last7Days.filter((d) => d.ratioMet).length;
  const maxMinutes = Math.max(120, ...last7Days.map((d) => d.focusMinutes));

  const todayStats = last7Days[last7Days.length - 1];
  const todayPoints = todayStats?.points ?? 0;
  const todayGoalPct = Math.min(100, Math.round((todayPoints / DAILY_POINTS_GOAL) * 100));
  const todayRingOffset = POINTS_RING_CIRC * (1 - todayGoalPct / 100);
  const proNeeded = Math.max(0, 3 - (todayStats?.proDone ?? 0));
  const perNeeded = Math.max(0, 2 - (todayStats?.perDone ?? 0));

  const flattenedTasks = useMemo(() => {
    const keys = Object.keys(taskHistory).sort((a, b) => (a < b ? 1 : -1));
    return keys.flatMap((dateKey) =>
      (taskHistory[dateKey] ?? []).map((entry) => ({
        ...entry,
        dateKey,
      }))
    );
  }, [taskHistory]);

  const filteredTasks = useMemo(() => {
    if (categoryFilter === 'all') return flattenedTasks;
    return flattenedTasks.filter((t) => t.category === categoryFilter);
  }, [flattenedTasks, categoryFilter]);

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.completedAt < b.completedAt ? 1 : -1;
    });
  }, [sessions]);

  const handleExportCsv = () => {
    const rows = [
      ['Type', 'Date', 'Title', 'Category/Mode', 'Value'],
      ...flattenedTasks.map((t) => [
        'Objective',
        t.dateKey,
        `"${t.text.replace(/"/g, '""')}"`,
        t.category === 'personal' ? 'Personal' : 'Professional',
        `${t.points} pts`,
      ]),
      ...sortedSessions.map((s) => [
        'Session',
        `${s.date} ${s.completedAt}`,
        `"${s.objective.replace(/"/g, '""')}"`,
        TIMER_MODES[s.mode].label,
        `${s.minutes} min`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reading-room-analytics-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeHoverData = hoveredDay
    ? last7Days.find((d) => d.key === hoveredDay) ?? todayStats
    : todayStats;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Intro Row */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={() => onNavigate('timer')}
            className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant hover:text-light-primary transition-colors w-fit cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Reading Room</span>
          </button>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Focus Analytics
          </h2>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-label text-label-md">Export CSV</span>
        </button>
      </div>

      {/* HERO SECTION: Points Dashboard */}
      <section
        aria-label="Points Dashboard"
        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant overflow-hidden"
      >
        {/* Triadic Signature Ribbon */}
        <div className="grid grid-cols-3 h-1.5 w-full" aria-hidden="true">
          <div className="triadic-bar-1" />
          <div className="triadic-bar-2" />
          <div className="triadic-bar-3" />
        </div>

        <div className="chrono-stage-bg p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          {/* Left 7 Cols: Total Lifetime Points Vault & Source Breakdown */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs text-light-primary">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase tracking-wider">
                  Points Dashboard · Lifetime Ledger
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-gutter-sm">
                <span className="font-display text-5xl sm:text-display-lg text-light-on-surface tabular-nums leading-none">
                  {pointsSummary.totalPoints}
                </span>
                <span className="font-headline text-headline-md text-light-on-surface-variant">
                  total points earned
                </span>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant max-w-xl">
                Every completed Professional objective earns 15 pts, Personal earns 10 pts, and hitting the daily 3:5 + 2:5 ratio unlocks a +25 pt balance bonus.
              </p>
            </div>

            {/* Points Breakdown Grid (3 Sources) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-primary uppercase tracking-wider">
                  Professional
                </span>
                <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                  {pointsSummary.proPoints} pts
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  {pointsSummary.proCount} tasks · +15 ea
                </span>
              </div>

              <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-secondary uppercase tracking-wider">
                  Personal
                </span>
                <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                  {pointsSummary.perPoints} pts
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  {pointsSummary.perCount} tasks · +10 ea
                </span>
              </div>

              <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-tertiary uppercase tracking-wider">
                  Balance Bonus
                </span>
                <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                  {pointsSummary.bonusPoints} pts
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  {pointsSummary.bonusDays} days · +25 ea
                </span>
              </div>
            </div>

            {/* Milestone Progress Bar */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm text-light-on-surface-variant font-label text-label-sm tabular-nums">
                <span>
                  Milestone progress: {pointsSummary.totalPoints} / {pointsSummary.nextMilestone} pts
                </span>
                <span className="text-light-primary font-bold">
                  {pointsSummary.pointsToNext} pts to next milestone
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                <div
                  className="h-full bg-light-primary transition-[width] duration-200 ease-out"
                  style={{ width: `${pointsSummary.milestonePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Today's Points Scorecard & Goal Ring */}
          <div className="lg:col-span-5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  Today&apos;s Points
                </span>
                <span className="font-headline text-headline-md text-light-on-surface">
                  Daily Target Ring
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-display text-label-sm tabular-nums whitespace-nowrap">
                {todayStats?.ratioMet ? 'Bonus Unlocked' : `${DAILY_POINTS_GOAL} pt Goal`}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-gutter-md">
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 132 132" className="w-full h-full" aria-hidden="true">
                  <circle
                    cx="66"
                    cy="66"
                    r={POINTS_RING_RADIUS}
                    fill="none"
                    stroke="#E3E3DB"
                    strokeWidth="10"
                  />
                  <circle
                    cx="66"
                    cy="66"
                    r={POINTS_RING_RADIUS}
                    fill="none"
                    stroke={todayStats?.ratioMet ? '#A800AB' : '#626200'}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={POINTS_RING_CIRC}
                    strokeDashoffset={todayRingOffset}
                    transform="rotate(-90 66 66)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display text-headline-md text-light-on-surface tabular-nums leading-none">
                    +{todayPoints}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums mt-0.5">
                    of {DAILY_POINTS_GOAL} pts
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full flex flex-col gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between font-label text-label-sm tabular-nums">
                    <span className="text-light-primary">Pro 3:5</span>
                    <span className="text-light-on-surface-variant">
                      {todayStats?.proDone ?? 0} / 3
                    </span>
                  </div>
                  <div className="h-2 rounded-sm bg-light-surface-container-highest overflow-hidden">
                    <div
                      className="h-full bg-light-primary transition-[width] duration-150"
                      style={{
                        width: `${Math.min(100, Math.round(((todayStats?.proDone ?? 0) / 3) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between font-label text-label-sm tabular-nums">
                    <span className="text-light-tertiary">Personal 2:5</span>
                    <span className="text-light-on-surface-variant">
                      {todayStats?.perDone ?? 0} / 2
                    </span>
                  </div>
                  <div className="h-2 rounded-sm bg-light-surface-container-highest overflow-hidden">
                    <div
                      className="h-full bg-light-tertiary transition-[width] duration-150"
                      style={{
                        width: `${Math.min(100, Math.round(((todayStats?.perDone ?? 0) / 2) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <p className="font-body text-label-sm text-light-on-surface-variant">
                  {todayStats?.ratioMet
                    ? 'Balance bonus (+25 pts) earned today.'
                    : `Complete ${proNeeded} more Pro and ${perNeeded} more Personal to unlock +25 pts.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant text-center">
              <div className="flex flex-col gap-0.5">
                <span className="font-display text-title-md text-light-primary tabular-nums">
                  +{todayPoints}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Today
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-display text-title-md text-light-on-surface tabular-nums">
                  +{weeklyPoints}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  7-Day
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-display text-title-md text-light-secondary tabular-nums">
                  {pointsSummary.dailyAverage}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Daily Avg
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Secondary Metric Strip */}
      <section
        aria-label="Weekly focus stats"
        className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md"
      >
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            7-Day Focus
          </span>
          <span className="font-display text-headline-lg text-light-on-surface tabular-nums">
            {weeklyHours}h
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
            {weeklyMinutes} total minutes
          </span>
        </div>

        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Focus Blocks
          </span>
          <span className="font-display text-headline-lg text-light-primary tabular-nums">
            {weeklySessions}
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
            Completed past 7 days
          </span>
        </div>

        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Current Streak
          </span>
          <span className="font-display text-headline-lg text-light-tertiary tabular-nums inline-flex items-center gap-2">
            {streakDays}d
            <Flame className="w-6 h-6" aria-hidden="true" />
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Consecutive study days
          </span>
        </div>

        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Balanced Days
          </span>
          <span className="font-display text-headline-lg text-light-secondary tabular-nums">
            {balancedDays} / 7
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            3:5 Pro &amp; 2:5 Personal met
          </span>
        </div>
      </section>

      {/* Main Analytics Split: 7-Day Focus Bar Chart + Daily Ratio Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left 7 Cols: 7-Day Deep Focus Chart */}
        <section
          aria-label="Seven-day focus duration chart"
          className="lg:col-span-7 rounded-lg bg-light-surface-container-low border border-light-outline-variant overflow-hidden flex flex-col"
        >
          <div className="p-gutter-lg flex flex-col gap-gutter-md flex-1 justify-between">
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
              <div>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  Daily Focus Minutes
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Hover or focus a day to inspect completed blocks and earned points.
                </p>
              </div>
              {activeHoverData && (
                <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-sm py-gutter-xs text-right">
                  <div className="font-label text-label-sm text-light-on-surface">
                    {activeHoverData.fullLabel}
                  </div>
                  <div className="font-display text-label-sm text-light-primary tabular-nums">
                    {activeHoverData.focusMinutes}m · {activeHoverData.sessionCount} blocks · +{activeHoverData.points} pts
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-gutter-sm items-end h-56 pt-gutter-md border-b border-light-outline-variant pb-gutter-sm">
              {last7Days.map((day) => {
                const heightPct = Math.max(
                  day.focusMinutes > 0 ? 8 : 2,
                  Math.round((day.focusMinutes / maxMinutes) * 100)
                );
                const isSelected = activeHoverData?.key === day.key;
                const barTone = day.ratioMet
                  ? 'bg-light-tertiary border-light-tertiary'
                  : day.key === todayKey
                    ? 'bg-light-primary border-light-primary'
                    : 'bg-light-secondary-container border-light-secondary';

                return (
                  <button
                    key={day.key}
                    type="button"
                    onMouseEnter={() => setHoveredDay(day.key)}
                    onFocus={() => setHoveredDay(day.key)}
                    onClick={() => setHoveredDay(day.key)}
                    className="flex flex-col items-center justify-end h-full gap-gutter-xs group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded"
                    aria-label={`${day.fullLabel}: ${day.focusMinutes} focus minutes, ${day.points} points`}
                  >
                    <span className="font-display text-[11px] sm:text-label-sm text-light-on-surface-variant tabular-nums">
                      {day.focusMinutes}m
                    </span>
                    <div className="w-full max-w-12 flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t border transition-all duration-150 ${barTone} ${
                          isSelected ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-gutter-sm text-center">
              {last7Days.map((day) => (
                <span
                  key={day.key}
                  className={`font-label text-label-sm ${
                    day.key === todayKey
                      ? 'text-light-primary font-bold'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {day.shortDay}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md font-label text-label-sm text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-primary" aria-hidden="true" />
                Today
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-secondary-container border border-light-secondary" aria-hidden="true" />
                Standard Day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-light-tertiary" aria-hidden="true" />
                3:5 + 2:5 Bonus Day
              </span>
            </div>
          </div>
        </section>

        {/* Right 5 Cols: Ratio Compliance Log */}
        <section
          aria-label="Daily ratio compliance"
          className="lg:col-span-5 rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h3 className="font-headline text-headline-md text-light-on-surface">
              3:5 / 2:5 Ratio Log
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Complete 3 professional and 2 personal objectives daily to earn the +25 pt balance bonus.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {[...last7Days].reverse().map((day) => {
              const proPct = Math.min(100, Math.round((day.proDone / 3) * 100));
              const perPct = Math.min(100, Math.round((day.perDone / 2) * 100));
              return (
                <div
                  key={day.key}
                  className="rounded bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-label-md text-light-on-surface">
                      {day.key === todayKey ? 'Today' : day.fullLabel}
                    </span>
                    <div className="flex items-center gap-gutter-xs tabular-nums">
                      {day.ratioMet && (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-light-tertiary shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-display text-label-sm ${
                          day.ratioMet ? 'text-light-tertiary font-bold' : 'text-light-on-surface-variant'
                        }`}
                      >
                        +{day.points} pts
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1 h-2" aria-hidden="true">
                    <div className="col-span-3 rounded-sm bg-light-surface-container-highest overflow-hidden">
                      <div
                        className="h-full bg-light-primary"
                        style={{ width: `${proPct}%` }}
                      />
                    </div>
                    <div className="col-span-2 rounded-sm bg-light-surface-container-highest overflow-hidden">
                      <div
                        className="h-full bg-light-tertiary"
                        style={{ width: `${perPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    <span>Pro {day.proDone}/3</span>
                    <span>Personal {day.perDone}/2</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Ledger: Completed Objectives & Focus Sessions */}
      <section
        aria-label="Study history ledger"
        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div
            className="flex items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container border border-light-outline-variant"
            role="tablist"
            aria-label="History view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tasks'}
              onClick={() => setActiveTab('tasks')}
              className={`px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                activeTab === 'tasks'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Completed Objectives ({flattenedTasks.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sessions'}
              onClick={() => setActiveTab('sessions')}
              className={`px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                activeTab === 'sessions'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Focus Sessions ({sortedSessions.length})
            </button>
          </div>

          {activeTab === 'tasks' && (
            <div className="flex items-center gap-gutter-xs" role="group" aria-label="Filter objectives by category">
              {(['all', 'professional', 'personal'] as CategoryFilter[]).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={categoryFilter === filter}
                  onClick={() => setCategoryFilter(filter)}
                  className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-sm whitespace-nowrap transition-colors duration-state-change cursor-pointer ${
                    categoryFilter === filter
                      ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                      : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-high'
                  }`}
                >
                  {filter === 'all' ? 'All' : filter === 'professional' ? 'Professional' : 'Personal'}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab === 'tasks' ? (
          filteredTasks.length === 0 ? (
            <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No completed objectives match this filter yet. Check off items in Reading Room to log them here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-light-outline-variant bg-light-surface-container-lowest">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container">
                    <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Objective</th>
                    <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Category</th>
                    <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Date</th>
                    <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredTasks.map((entry) => (
                    <tr key={`${entry.dateKey}-${entry.id}`} className="hover:bg-light-surface-container-low transition-colors">
                      <td className="py-2.5 px-4 font-body text-body-md text-light-on-surface">
                        {entry.text}
                      </td>
                      <td className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                        {entry.category === 'personal' ? 'Personal' : 'Professional'}
                      </td>
                      <td className="py-2.5 px-4 font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {entry.dateKey === todayKey ? 'Today' : formatShortDate(entry.dateKey)}
                      </td>
                      <td className="py-2.5 px-4 font-display text-label-sm text-light-primary tabular-nums text-right whitespace-nowrap">
                        +{entry.points} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : sortedSessions.length === 0 ? (
          <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No completed study sessions logged yet. Start a timer block in Reading Room to record it here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-light-outline-variant bg-light-surface-container-lowest">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container">
                  <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Objective</th>
                  <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Mode</th>
                  <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant">Completed</th>
                  <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant text-right">Duration</th>
                  <th className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {sortedSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-2.5 px-4 font-body text-body-md text-light-on-surface">
                      {session.objective}
                    </td>
                    <td className="py-2.5 px-4 font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                      {TIMER_MODES[session.mode].label}
                    </td>
                    <td className="py-2.5 px-4 font-display text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {session.date === todayKey ? 'Today' : formatShortDate(session.date)} · {session.completedAt}
                    </td>
                    <td className="py-2.5 px-4 font-display text-label-sm text-light-primary tabular-nums text-right whitespace-nowrap">
                      {session.minutes}m
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session.id)}
                        aria-label={`Delete session ${session.objective}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-error transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
