import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Calculator,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileSpreadsheet,
  Hexagon,
  Menu,
  Radar,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import heroRealTeamOffice from '../assets/images/hero_real_team_office_1796481211194.jpg';
import heroRealCollaboration from '../assets/images/hero_real_collaboration_1796481212972.jpg';

const HERO_BACKDROPS = [
  {
    src: heroRealTeamOffice,
    alt: 'Diverse professionals working collaboratively on laptops in a modern glass-walled office',
  },
  {
    src: heroRealCollaboration,
    alt: 'Engineering and HR team members collaborating around a bright conference table',
  },
];

function TiltBentoCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.matchMedia('(pointer: coarse)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(1000px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg) translate3d(0, -2px, 0)`;
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease' }}
      className={`min-w-0 bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 hover:border-cyan-400/50 rounded-2xl p-5 sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}

type ShiftPreset = 'Morning' | 'Remote' | 'Night';
const SHIFT_OPTIONS: Record<ShiftPreset, { window: string; late: number; overtime: string; netHours: string }> = {
  Morning: { window: '09:00 – 17:00', late: 0, overtime: '1.2 hrs', netHours: '9.2 hrs' },
  Remote: { window: '09:30 – 18:00', late: 14, overtime: '0.0 hrs', netHours: '8.3 hrs' },
  Night: { window: '22:00 – 06:00', late: 0, overtime: '0.8 hrs', netHours: '8.8 hrs' },
};

const VAULT_FILES = [
  { name: 'clinic_certificate_nov.pdf', type: 'PDF Document', size: '412 KB', note: 'Outpatient recovery clearance verified' },
  { name: 'transit_delay_receipt.png', type: 'PNG Image', size: '1.2 MB', note: 'Timestamped rail disruption proof' },
];

const RADAR_STAFF = [
  { name: 'Amina Patel', shift: 'Morning', status: 'Present', time: '08:56' },
  { name: 'Marcus Chen', shift: 'Remote', status: 'Late (+12m)', time: '09:42' },
  { name: 'David Okafor', shift: 'Night', status: 'Present', time: '21:57' },
  { name: 'Liam Gallagher', shift: 'Remote', status: 'On Leave', time: 'Approved' },
];

const REPORT_VIEWS = {
  Weekly: { label: 'Current Week', rate: 96.2, overtime: '14.5h', payroll: '$28,420' },
  Monthly: { label: 'Current Month', rate: 94.8, overtime: '58.0h', payroll: '$112,960' },
  Yearly: { label: 'Fiscal Year', rate: 95.4, overtime: '684.0h', payroll: '$1.34M' },
} as const;

export function LandingPage() {
  const [clockNow, setClockNow] = useState(() => new Date());
  const [simClockedIn, setSimClockedIn] = useState(true);
  const [shiftTab, setShiftTab] = useState<ShiftPreset>('Morning');
  const [vaultIdx, setVaultIdx] = useState(0);
  const [radarFilter, setRadarFilter] = useState<'All' | 'On Shift' | 'Late'>('All');
  const [reportPeriod, setReportPeriod] = useState<'Weekly' | 'Monthly' | 'Yearly'>('Monthly');
  const [syncApproved, setSyncApproved] = useState(false);
  const [rolePreview, setRolePreview] = useState<'employee' | 'employer'>('employee');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backdropIdx, setBackdropIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setClockNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      setBackdropIdx((prev) => (prev + 1) % HERO_BACKDROPS.length);
    }, 7000);
    return () => clearInterval(id);
  }, []);

  const activeShiftData = SHIFT_OPTIONS[shiftTab];
  const activeVaultFile = VAULT_FILES[vaultIdx];
  const activeReport = REPORT_VIEWS[reportPeriod];
  const filteredRadar = RADAR_STAFF.filter((s) => {
    if (radarFilter === 'On Shift') return s.status === 'Present';
    if (radarFilter === 'Late') return s.status.startsWith('Late');
    return true;
  });

  const quotaRemaining = syncApproved ? 16.0 : 18.0;
  const quotaCircumference = 2 * Math.PI * 36;
  const quotaOffset = quotaCircumference * (1 - quotaRemaining / 20);

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col overflow-x-clip">
      {/* Top Bar Contract (3 clean zones) */}
      <header className="sticky top-0 z-40 bg-[#090D16]/95 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 md:gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6366F1] to-[#06B6D4] text-white flex items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.35)] shrink-0">
              <Hexagon className="w-4 h-4" />
            </span>
            <span>GizeX</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it Works
            </a>
            <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Employee Login
            </Link>
            <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Employer Portal
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/login"
              className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#6366F1] to-indigo-500 hover:from-indigo-500 hover:to-[#06B6D4] rounded-lg transition-all shadow-[0_0_20px_rgba(99,102,241,0.35)] whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-800/80 bg-[#090D16] px-4 py-3 flex flex-col gap-1"
          >
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/60 rounded-lg"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/60 rounded-lg"
            >
              How it Works
            </a>
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/60 rounded-lg"
            >
              Employee Login
            </Link>
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-[#06B6D4] hover:bg-slate-800/60 rounded-lg"
            >
              Employer Portal
            </Link>
          </nav>
        )}
      </header>

      {/* Hero Section with Centered Focal Alignment & Real Workplace Photography */}
      <section className="relative overflow-hidden border-b border-slate-800/80 min-h-[580px] sm:min-h-[640px] lg:min-h-[700px] flex items-center justify-center bg-gradient-to-br from-[#090D16] via-[#0F172A] to-[#0B1120]">
        <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
          {HERO_BACKDROPS.map((bg, idx) => (
            <img
              key={bg.alt}
              src={bg.src}
              alt={bg.alt}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ${
                backdropIdx === idx ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
        </div>
        <div
          className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,rgba(9,13,22,0.82)_0%,rgba(9,13,22,0.72)_54%,rgba(9,13,22,0.94)_100%)] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 z-[2] bg-gradient-to-t from-[#090D16] via-transparent to-[#090D16]/65 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-20 w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="text-center flex flex-col items-center justify-center max-w-4xl mx-auto space-y-6"
          >
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-balance bg-gradient-to-r from-white via-indigo-100 to-[#06B6D4] bg-clip-text text-transparent drop-shadow-[0_2px_18px_rgba(9,13,22,0.75)]">
              Time, Shifts &amp; Payroll — Perfected.
            </h1>

            <p className="text-sm sm:text-lg text-slate-200 leading-relaxed max-w-2xl mx-auto drop-shadow-[0_1px_12px_rgba(9,13,22,0.8)]">
              One-click shift clock-ins, automated 1.5x overtime math, paperless medical leave approvals, and instant payroll exports in one intelligent workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 w-full sm:w-auto pt-1">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-gradient-to-r from-[#6366F1] to-[#06B6D4] hover:opacity-95 rounded-xl transition-opacity shadow-[0_0_28px_rgba(6,182,212,0.32)] whitespace-nowrap"
              >
                <span>Employee Portal</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-slate-100 bg-[#090D16]/85 hover:bg-[#1E293B] border border-slate-600/80 hover:border-[#06B6D4]/60 rounded-xl transition-colors whitespace-nowrap backdrop-blur-md"
              >
                <span>Employer Command Center</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Interactive Live Stats & Role Preview Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 w-full">
        <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6 tabular-nums">
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#10B981]">99.9%</p>
              <p className="mt-1 text-xs text-slate-300">Accurate Payroll Data</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#06B6D4]">0 Sec</p>
              <p className="mt-1 text-xs text-slate-300">Manual Overtime Math</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#6366F1]">100%</p>
              <p className="mt-1 text-xs text-slate-300">Paperless Leave Approvals</p>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-700/60 lg:pl-6">
            <div className="text-xs text-slate-300">
              <p className="font-semibold text-white">Quick Role Preview</p>
              <p className="text-slate-400 mt-0.5">
                {rolePreview === 'employee'
                  ? 'Live clock-in, leave uploads & payslip estimator'
                  : 'Workforce radar, attendance CRUD & payroll CSV'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#090D16]/80 border border-slate-700/70 rounded-lg shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setRolePreview('employee')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  rolePreview === 'employee'
                    ? 'bg-[#6366F1] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Employee
              </button>
              <button
                type="button"
                onClick={() => setRolePreview('employer')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  rolePreview === 'employer'
                    ? 'bg-[#06B6D4] text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Employer
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Card Asymmetrical Interactive 3D-Tilting Bento Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full space-y-10">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
            Six connected engines for attendance, leave, and shift intelligence
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-400">
            Hover or interact with each module below to inspect how GizeX automates daily workforce operations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {/* Card 1: One-Click Shift Clock-In/Out */}
          <TiltBentoCard className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  01. One-Click Shift Clock-In &amp; Out
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Server-verified timestamps prevent proxy punches and run live elapsed timers.
                </p>
              </div>
              <Clock3 className="w-5 h-5 text-[#06B6D4] shrink-0" />
            </div>

            <div className="bg-[#090D16]/75 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">Live Shift Terminal</p>
                <p className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {clockNow.toLocaleTimeString('en-US', { hour12: false })}
                </p>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {simClockedIn ? 'Active session · Elapsed 04h 18m' : 'Ready to start shift'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimClockedIn((v) => !v)}
                className={`px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  simClockedIn
                    ? 'bg-[#F59E0B]/20 text-amber-300 border border-[#F59E0B]/40 hover:bg-[#F59E0B]/30'
                    : 'bg-[#10B981] text-slate-950 hover:bg-emerald-400'
                }`}
              >
                {simClockedIn ? 'Simulate Clock-Out' : 'Simulate Clock-In'}
              </button>
            </div>
          </TiltBentoCard>

          {/* Card 2: Automated Late & Overtime Engine */}
          <TiltBentoCard className="lg:col-span-5 flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  02. Automated Late &amp; Overtime Engine
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Instant grace-window and 1.5x overtime evaluation per shift rule.
                </p>
              </div>
              <Calculator className="w-5 h-5 text-[#6366F1] shrink-0" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#090D16]/80 border border-slate-800 rounded-lg">
                {(['Morning', 'Remote', 'Night'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setShiftTab(tab)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      shiftTab === tab ? 'bg-[#6366F1] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="bg-[#090D16]/75 border border-slate-800 rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-400">Late</p>
                  <p className={`font-mono text-sm font-bold ${activeShiftData.late > 0 ? 'text-[#F59E0B]' : 'text-[#10B981]'}`}>
                    {activeShiftData.late}m
                  </p>
                </div>
                <div className="bg-[#090D16]/75 border border-slate-800 rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-400">Overtime</p>
                  <p className="font-mono text-sm font-bold text-[#06B6D4]">{activeShiftData.overtime}</p>
                </div>
                <div className="bg-[#090D16]/75 border border-slate-800 rounded-lg p-2.5">
                  <p className="text-[11px] text-slate-400">Net Shift</p>
                  <p className="font-mono text-sm font-bold text-white">{activeShiftData.netHours}</p>
                </div>
              </div>
            </div>
          </TiltBentoCard>

          {/* Card 3: Paperless Medical & Leave Vault */}
          <TiltBentoCard className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  03. Paperless Medical &amp; Leave Vault
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Multi-file PDF, JPG, and PNG uploads with secure HR previewing.
                </p>
              </div>
              <FileCheck2 className="w-5 h-5 text-[#10B981] shrink-0" />
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VAULT_FILES.map((file, idx) => (
                  <button
                    key={file.name}
                    type="button"
                    onClick={() => setVaultIdx(idx)}
                    className={`min-w-0 px-2.5 py-2 text-left rounded-lg border text-xs transition-colors ${
                      vaultIdx === idx
                        ? 'bg-[#06B6D4]/15 border-[#06B6D4]/50 text-white'
                        : 'bg-[#090D16]/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="font-mono truncate">{file.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{file.size}</p>
                  </button>
                ))}
              </div>
              <div className="bg-[#090D16]/75 border border-slate-800 rounded-lg px-3 py-2.5 text-xs flex items-center justify-between gap-2">
                <span className="text-slate-300 truncate">{activeVaultFile.note}</span>
                <span className="text-[#10B981] font-medium whitespace-nowrap shrink-0">Verified</span>
              </div>
            </div>
          </TiltBentoCard>

          {/* Card 4: Live Workforce Radar */}
          <TiltBentoCard className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  04. Live Workforce Radar
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Instant visibility into who is clocked in, late, or on leave today.
                </p>
              </div>
              <Radar className="w-5 h-5 text-[#06B6D4] shrink-0" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#090D16]/80 border border-slate-800 rounded-lg">
                {(['All', 'On Shift', 'Late'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRadarFilter(f)}
                    className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      radarFilter === f ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="divide-y divide-slate-800/80 text-xs">
                {filteredRadar.map((person) => (
                  <div key={person.name} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200 truncate">
                      {person.name} <span className="text-slate-500">· {person.shift}</span>
                    </span>
                    <span
                      className={`font-mono whitespace-nowrap shrink-0 ${
                        person.status === 'Present'
                          ? 'text-[#10B981]'
                          : person.status.startsWith('Late')
                          ? 'text-[#F59E0B]'
                          : 'text-indigo-300'
                      }`}
                    >
                      {person.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </TiltBentoCard>

          {/* Card 5: Payroll-Ready Reports */}
          <TiltBentoCard className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  05. Payroll-Ready Reports
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Weekly, monthly, and yearly rollups ready for CSV or print PDF.
                </p>
              </div>
              <FileSpreadsheet className="w-5 h-5 text-[#F59E0B] shrink-0" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#090D16]/80 border border-slate-800 rounded-lg">
                {(['Weekly', 'Monthly', 'Yearly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setReportPeriod(p)}
                    className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      reportPeriod === p ? 'bg-[#6366F1] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="bg-[#090D16]/75 border border-slate-800 rounded-lg p-3 space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{activeReport.label} Attendance</span>
                  <span className="font-mono font-semibold text-[#10B981]">{activeReport.rate}%</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#6366F1] to-[#06B6D4] rounded-full transition-all duration-300"
                    style={{ width: `${activeReport.rate}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>OT: {activeReport.overtime}</span>
                  <span>Est. Gross: {activeReport.payroll}</span>
                </div>
              </div>
            </div>
          </TiltBentoCard>

          {/* Card 6: Smart Leave Balance Sync */}
          <TiltBentoCard className="md:col-span-2 lg:col-span-12 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-[#06B6D4]">
                <RefreshCw className="w-4 h-4" />
                <span>Transactional Leave &amp; Calendar Sync</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                06. Smart Leave Balance Sync
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                When HR approves a 2-day leave request, GizeX automatically marks those dates as On Leave in the attendance ledger and deducts the balance inside a single atomic database transaction.
              </p>
              <button
                type="button"
                onClick={() => setSyncApproved((v) => !v)}
                className="mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg transition-colors w-full sm:w-auto"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{syncApproved ? 'Reset Balance Preview' : 'Simulate 2-Day Leave Approval'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-5 sm:gap-6 bg-[#090D16]/75 border border-slate-800 rounded-xl px-5 sm:px-6 py-4 shrink-0">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="#1E293B" strokeWidth="8" />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="#06B6D4"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={quotaCircumference}
                    strokeDashoffset={quotaOffset}
                    style={{ transition: 'stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                  <span className="font-mono text-lg font-bold text-white">{quotaRemaining.toFixed(0)}d</span>
                  <span className="text-[10px] text-slate-400">of 20d</span>
                </div>
              </div>
              <div className="space-y-1 text-xs tabular-nums">
                <p className="text-slate-400">Status</p>
                <p className={`font-semibold ${syncApproved ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}>
                  {syncApproved ? 'Approved · Calendar Synced' : 'Pending 2-Day Request'}
                </p>
                <p className="text-slate-400 font-mono">
                  {syncApproved ? 'Attendance marked: On Leave' : 'No deduction applied yet'}
                </p>
              </div>
            </div>
          </TiltBentoCard>
        </div>
      </section>

      {/* How It Works & Portal Launch */}
      <section id="how-it-works" className="border-t border-slate-800/80 bg-[#0B101B] py-16 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <Briefcase className="w-6 h-6 text-[#10B981]" />
                <h3 className="font-display text-xl font-bold text-white">Employee Portal</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  One-click shift clock-in/out, real-time monthly punctuality ring, multi-file medical leave requests, calendar attendance history, and instant monthly payslip estimates.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  Employee Sign In
                </Link>
                <Link
                  to="/login?tab=register"
                  className="px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Create Employee Account
                </Link>
              </div>
            </div>

            <div className="bg-[rgba(30,41,59,0.55)] backdrop-blur-xl border border-slate-700/60 rounded-2xl p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <ShieldCheck className="w-6 h-6 text-[#06B6D4]" />
                <h3 className="font-display text-xl font-bold text-white">Employer Command Center</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Monitor live daily presence, inspect department punctuality analytics, manage attendance CRUD with automatic shift rules, approve leave documents, and export payroll reports.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-[#06B6D4] hover:bg-cyan-400 rounded-lg transition-colors whitespace-nowrap"
                >
                  Employer / HR Sign In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-800/80 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>GizeX · Modern Workforce &amp; Shift Intelligence</span>
          </div>
          <span>Attendance · Leave Vault · Overtime &amp; Payroll Reporting</span>
        </div>
      </footer>
    </div>
  );
}
