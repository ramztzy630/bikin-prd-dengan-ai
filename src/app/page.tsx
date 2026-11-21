import React from 'react';
import Link from 'next/link';
import { 
  CheckCircle2, 
  ShieldCheck, 
  Cpu, 
  Workflow, 
  FileCode2, 
  ArrowRight, 
  Terminal,
  Lock,
  Layers
} from 'lucide-react';

const phase0Checklist = [
  {
    title: 'Next.js App Router & TypeScript',
    description: 'Fondasi Next.js 15 yang rapi dengan konfigurasi TypeScript ketat dan path alias.',
  },
  {
    title: 'Tailwind CSS & Token Kanvas',
    description: 'Ruang kerja navy gelap (#080c14), grid kanvas bertitik, dan aksen oranye yang terkendali.',
  },
  {
    title: 'Validasi Lingkungan Khusus Server',
    description: 'Konfigurasi CIORA divalidasi Zod agar kredensial tidak pernah bocor ke klien.',
  },
  {
    title: 'Perlindungan Rahasia & .gitignore',
    description: '.gitignore dipastikan mengecualikan .env.local dan semua berkas rahasia lokal.',
  },
  {
    title: 'Shell Aplikasi Responsif',
    description: 'Navigasi mobile-first yang nyaman di Android Termux maupun layar desktop.',
  },
];

const roadmapPhases = [
  {
    phase: 'Fase 0',
    name: 'Fondasi',
    status: 'Siap',
    active: true,
    desc: 'App router, token desain, validasi lingkungan, shell responsif.',
  },
  {
    phase: 'Fase 1',
    name: 'Autentikasi & Proyek',
    status: 'Mendatang',
    active: false,
    desc: 'Autentikasi Supabase SSR, CRUD proyek, isolasi RLS.',
  },
  {
    phase: 'Fase 2',
    name: 'Perencanaan AI',
    status: 'Mendatang',
    active: false,
    desc: 'Route server CIORA, go/gemini-3.8-flash, plan terstruktur.',
  },
  {
    phase: 'Fase 3',
    name: 'Kanvas Alur Kerja',
    status: 'Mendatang',
    active: false,
    desc: 'Editor graf node/edge, penyimpanan viewport, fallback mobile.',
  },
  {
    phase: 'Fase 4',
    name: 'Dokumen & ZIP',
    status: 'Mendatang',
    active: false,
    desc: 'Generator PRD, brief, instruksi agen, ekspor ZIP tanpa rahasia.',
  },
  {
    phase: 'Fase 5',
    name: 'Pengerasan Rilis',
    status: 'Mendatang',
    active: false,
    desc: 'Pemeriksaan keamanan, audit aksesibilitas, deploy Vercel.',
  },
];

export default function HomePage() {
  return (
    <div className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-12">
      {/* Hero Header */}
      <section className="text-center sm:text-left space-y-6">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs font-mono bg-brand-orange-muted border border-brand-orange/40 text-brand-orange">
          <span className="w-2 h-2 rounded-full bg-brand-orange" />
          <span>FONDASI FASE 0 SELESAI</span>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            BIKIN PRD DENGAN AI
          </h1>
          <p className="text-base sm:text-xl text-slate-400 max-w-3xl leading-relaxed">
            Ruang kerja AI yang mengubah ide aplikasi menjadi rencana proyek yang jelas,
            kanvas alur kerja yang saling terhubung, dan dokumen Markdown siap pakai.
          </p>
        </div>

        {/* Quick Spec Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="flex items-center space-x-3 p-3.5 rounded-lg bg-canvas-card border border-canvas-border">
            <Cpu className="w-5 h-5 text-brand-orange shrink-0" />
            <div className="text-left text-xs">
              <span className="block font-semibold text-slate-200">Penyedia AI</span>
              <span className="text-slate-400 font-mono">CIORA (go/gemini-3.8-flash)</span>
            </div>
          </div>

          <div className="flex items-center space-x-3 p-3.5 rounded-lg bg-canvas-card border border-canvas-border">
            <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-left text-xs">
              <span className="block font-semibold text-slate-200">Batas Keamanan</span>
              <span className="text-slate-400 font-mono">Route API khusus server</span>
            </div>
          </div>

          <div className="flex items-center space-x-3 p-3.5 rounded-lg bg-canvas-card border border-canvas-border">
            <Workflow className="w-5 h-5 text-brand-accent shrink-0" />
            <div className="text-left text-xs">
              <span className="block font-semibold text-slate-200">Kanvas Visual</span>
              <span className="text-slate-400 font-mono">Graf alur kerja terhubung</span>
            </div>
          </div>
        </div>
      </section>

      {/* Hasil Fase 0 Card */}
      <section className="rounded-xl border border-canvas-border bg-canvas-surface/80 p-6 sm:p-8 backdrop-blur-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-canvas-border pb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center space-x-2">
              <Layers className="w-5 h-5 text-brand-orange" />
              <span>Hasil Fase 0</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Fondasi platform dan keamanan inti yang disusun sesuai AGENTS.md dan PRD.md.
            </p>
          </div>
          <div className="self-start sm:self-auto px-3 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-medium">
            100% Terverifikasi
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {phase0Checklist.map((item) => (
            <div 
              key={item.title}
              className="flex items-start space-x-3 p-3.5 rounded-lg bg-canvas-card/70 border border-canvas-border/80"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-200">{item.title}</h3>
                <p className="text-xs text-slate-400 leading-normal">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Peta Jalan Implementasi */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-brand-orange" />
            <span>Peta Jalan Implementasi</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono">Fase 0 dari 5</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {roadmapPhases.map((r) => (
            <div 
              key={r.phase}
              className={`p-4 rounded-lg border transition-colors ${
                r.active 
                  ? 'bg-canvas-card border-brand-orange/50 shadow-sm shadow-brand-orange/10' 
                  : 'bg-canvas-card/40 border-canvas-border opacity-70'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-bold text-brand-orange">{r.phase}</span>
                <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded ${
                  r.active 
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold' 
                    : 'bg-slate-800 text-slate-500 border border-slate-700'
                }`}>
                  {r.status}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white mb-1">{r.name}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
