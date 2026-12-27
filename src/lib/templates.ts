export interface StarterTemplate {
  kind: 'starter';
  id: string;
  name: string;
  summary: string;
  stack: string[];
  /** Commands that start it after unzipping. */
  run: string[];
  note?: string;
  /** What the AI is told about it. */
  brief: string;
}

export interface DesignTemplate {
  kind: 'design';
  id: string;
  name: string;
  phone?: boolean;
  brief: string;
}

export type Template = StarterTemplate | DesignTemplate;

export interface TemplateSelection {
  starter?: StarterTemplate;
  design?: DesignTemplate;
}

const WEB_RUN = ['npm install', 'npm run dev'];
const WEB_BASE = 'login email dan kata sandi, contoh fitur Catatan per pengguna, dan tes';

export const STARTERS: StarterTemplate[] = [
  {
    kind: 'starter',
    id: 'saas',
    name: 'SaaS',
    summary: 'Paket Gratis dan Pro, batas pemakaian, dan pembayaran.',
    stack: ['Next.js', 'PostgreSQL', 'Midtrans'],
    run: WEB_RUN,
    note: 'Pembayaran aktif setelah kamu mengisi Server Key Midtrans milikmu.',
    brief: `Next.js, TypeScript, Tailwind, PostgreSQL, pembayaran Midtrans. Sudah ada ${WEB_BASE}, paket Gratis dan Pro, batas pemakaian, serta halaman langganan.`,
  },
  {
    kind: 'starter',
    id: 'mobile',
    name: 'Starter Mobile',
    summary: 'Aplikasi Android dan iOS beserta API-nya.',
    stack: ['Expo', 'Express', 'PostgreSQL'],
    run: ['cd api && npm install && npm run dev', 'cd app && npm install && npm start'],
    note: 'Jalankan keduanya di dua terminal, lalu pindai kode QR dengan Expo Go.',
    brief: `Expo (React Native) dan API Express dengan PostgreSQL, TypeScript. Sudah ada ${WEB_BASE}.`,
  },
  {
    kind: 'starter',
    id: 'nextjs',
    name: 'Starter Next JS',
    summary: 'Aplikasi web lengkap dengan login dan database.',
    stack: ['Next.js', 'PostgreSQL', 'Tailwind'],
    run: WEB_RUN,
    brief: `Next.js App Router, TypeScript, Tailwind, PostgreSQL. Sudah ada ${WEB_BASE}.`,
  },
  {
    kind: 'starter',
    id: 'tanstack',
    name: 'Starter Tanstack',
    summary: 'Aplikasi web dengan TanStack Start dan database.',
    stack: ['TanStack Start', 'PostgreSQL', 'Tailwind'],
    run: WEB_RUN,
    brief: `TanStack Start, Vite, TypeScript, Tailwind, PostgreSQL. Sudah ada ${WEB_BASE}.`,
  },
];

export const DESIGNS: DesignTemplate[] = [
  {
    kind: 'design',
    id: 'kasir',
    name: 'Kasir Warung',
    brief:
      'Layar kasir dua kolom: daftar produk di kiri, struk di kanan. Latar #eef1ec, hijau #14532d, kuning #f5c518, huruf sans tebal, angka besar.',
  },
  {
    kind: 'design',
    id: 'kopi',
    name: 'Kedai Kopi',
    brief:
      'Halaman promosi kedai dengan judul serif sangat besar dan daftar menu seperti papan harga. Latar #f3e9d8, merah bata #a63d2a, cokelat #2b1a12.',
  },
  {
    kind: 'design',
    id: 'keuangan',
    name: 'Buku Kas',
    brief:
      'Dasbor keuangan gelap: saldo besar, grafik batang masuk dan keluar, daftar transaksi rapat. Latar #10151c, biru muda #8ec5ff, oranye #ffb26b.',
  },
  {
    kind: 'design',
    id: 'belajar',
    name: 'Kelas Harian',
    phone: true,
    brief:
      'Aplikasi belajar di HP: pelajaran hari ini di atas, daftar bab bernomor, navigasi bawah. Kuning #ffd84d, hitam #17150f, garis tebal 2px.',
  },
  {
    kind: 'design',
    id: 'kos',
    name: 'Cari Kos',
    brief:
      'Daftar kos dengan bilah pencarian, saringan, dan kartu bergambar. Latar putih, biru tua #123c69, aksen koral #e4572e, sudut kecil 6px.',
  },
  {
    kind: 'design',
    id: 'klinik',
    name: 'Jadwal Klinik',
    brief:
      'Jadwal harian klinik berbentuk kisi jam dan dokter, dengan antrean di samping. Latar #f6f4fb, ungu #4b3f8f, hijau mint #bfe3d0, teks #221d3d.',
  },
];

const label = (template: Template) =>
  `${template.kind === 'starter' ? 'Template' : 'Desain'}: ${template.name}.`;

/** Stored in the project description, which the AI reads for chat, plan, and documents. */
export function describeSelection({ starter, design }: TemplateSelection): string | null {
  const lines = [starter, design].flatMap((t) => (t ? [`${label(t)} ${t.brief}`] : []));
  return lines.length > 0 ? lines.join('\n') : null;
}

export function selectionFrom(description: string | null): TemplateSelection {
  const text = description ?? '';
  return {
    starter: STARTERS.find((t) => text.includes(label(t))),
    design: DESIGNS.find((t) => text.includes(label(t))),
  };
}

export const templateFile = (template: Template) =>
  template.kind === 'starter' ? `/starters/${template.id}.zip` : `/designs/${template.id}.html`;
