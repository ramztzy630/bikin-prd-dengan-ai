/**
 * MOCK DATA — clearly marked.
 *
 * This module provides typed mock data for frontend development
 * while the backend API is not yet implemented. Every export is
 * prefixed with MOCK_ so call-sites are obvious.
 *
 * Do NOT import this in production API calls. Replace with real
 * fetches against docs/API_CONTRACT.md endpoints once available.
 */

import type {
  Project,
  ProjectMessage,
  WorkflowNode,
  WorkflowEdge,
  DocumentSummary,
  ProjectDocument,
  ListProjectsResponse,
  ListMessagesResponse,
  GetWorkflowResponse,
  ListDocumentsResponse,
} from '@/lib/types/api';

const MOCK_USER_ID = 'mock-user-00000000-0000-0000-0000-000000000001';
const MOCK_PROJECT_ID = 'mock-proj-00000000-0000-0000-0000-000000000001';

// ── Projects ────────────────────────────────────────────────────

export const MOCK_PROJECTS: Project[] = [
  {
    id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    name: 'E-Commerce Mobile App',
    idea: 'A mobile-first e-commerce platform for local artisans to sell handmade crafts directly to consumers.',
    description: 'Full-stack app with payment integration, inventory management, and real-time chat between buyers and sellers.',
    status: 'active',
    workflow_viewport: { x: 0, y: 0, zoom: 1 },
    created_at: '2026-11-15T08:00:00Z',
    updated_at: '2026-11-17T14:30:00Z',
  },
  {
    id: 'mock-proj-00000000-0000-0000-0000-000000000002',
    user_id: MOCK_USER_ID,
    name: 'Recipe Sharing Platform',
    idea: 'Social platform where home cooks share recipes with step-by-step photos.',
    description: null,
    status: 'draft',
    workflow_viewport: null,
    created_at: '2026-11-16T10:00:00Z',
    updated_at: '2026-11-16T10:00:00Z',
  },
  {
    id: 'mock-proj-00000000-0000-0000-0000-000000000003',
    user_id: MOCK_USER_ID,
    name: 'Fitness Tracker Dashboard',
    idea: 'Dashboard that aggregates fitness data from multiple wearable devices.',
    description: 'Supports Garmin, Fitbit, and Apple Health data sources.',
    status: 'completed',
    workflow_viewport: null,
    created_at: '2026-11-10T06:00:00Z',
    updated_at: '2026-11-14T18:00:00Z',
  },
];

export const MOCK_PROJECTS_RESPONSE: ListProjectsResponse = {
  projects: MOCK_PROJECTS,
  nextOffset: null,
};

// ── Messages ────────────────────────────────────────────────────

export const MOCK_MESSAGES: ProjectMessage[] = [
  {
    id: 'mock-msg-001',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    role: 'user',
    content: 'I want to build an e-commerce app for local artisans. They should be able to list their handmade products, set prices, and handle orders.',
    created_at: '2026-11-15T08:05:00Z',
  },
  {
    id: 'mock-msg-002',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    role: 'assistant',
    content: 'That sounds like a great project! Let me help you plan it out.\n\nA few questions to clarify the scope:\n\n1. **Payment processing** — Do you want to handle payments within the app, or redirect to an external payment gateway?\n2. **User roles** — Will there be separate buyer and seller accounts, or can any user both buy and sell?\n3. **Shipping** — Should the app handle shipping logistics, or just connect buyer and seller?\n\nThese answers will shape the architecture significantly.',
    created_at: '2026-11-15T08:05:30Z',
  },
  {
    id: 'mock-msg-003',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    role: 'user',
    content: 'Payments should be in-app using Stripe. Any user can be both buyer and seller. For shipping, just let the seller mark items as shipped with a tracking number.',
    created_at: '2026-11-15T08:10:00Z',
  },
  {
    id: 'mock-msg-004',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    role: 'assistant',
    content: 'Perfect, that simplifies the user model. Here is what I am thinking for the initial scope:\n\n**Core features:**\n- Unified user accounts (buy + sell)\n- Product listings with photos, description, price\n- Stripe payment integration\n- Order tracking with seller-provided shipping info\n- In-app messaging between buyer and seller\n\n**Out of scope for MVP:**\n- Reviews and ratings\n- Automated shipping label generation\n- Multi-currency support\n\nShall I generate a structured plan based on this?',
    created_at: '2026-11-15T08:10:45Z',
  },
];

export const MOCK_MESSAGES_RESPONSE: ListMessagesResponse = {
  messages: MOCK_MESSAGES,
};

// ── Workflow ────────────────────────────────────────────────────

export const MOCK_WORKFLOW_NODES: WorkflowNode[] = [
  {
    id: 'mock-node-001',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'phase-foundation',
    node_type: 'milestone',
    title: 'Fondasi',
    description: 'Penyiapan struktur proyek, autentikasi, dan basis data',
    phase: 'foundation',
    position: { x: 0, y: 0 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-002',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'task-foundation-auth',
    node_type: 'task',
    title: 'Sistem Autentikasi',
    description: 'Siapkan Supabase Auth dengan email/kata sandi dan penyedia OAuth',
    phase: 'foundation',
    position: { x: 0, y: 160 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-003',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'task-foundation-db',
    node_type: 'task',
    title: 'Skema Basis Data',
    description: 'Rancang tabel inti basis data beserta kebijakan RLS',
    phase: 'foundation',
    position: { x: 0, y: 320 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-004',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'phase-marketplace',
    node_type: 'milestone',
    title: 'Lokapasar',
    description: 'Daftar produk, pencarian, dan keranjang belanja',
    phase: 'marketplace',
    position: { x: 360, y: 0 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-005',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'task-marketplace-listings',
    node_type: 'task',
    title: 'Daftar Produk',
    description: 'Kelola data produk dengan fitur unggah foto',
    phase: 'marketplace',
    position: { x: 360, y: 160 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-006',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'task-marketplace-cart',
    node_type: 'task',
    title: 'Keranjang Belanja',
    description: 'Kelola keranjang, ubah jumlah, dan hapus barang',
    phase: 'marketplace',
    position: { x: 360, y: 320 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-007',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'phase-payments',
    node_type: 'milestone',
    title: 'Pembayaran',
    description: 'Integrasi Stripe dan pengelolaan pesanan',
    phase: 'payments',
    position: { x: 720, y: 0 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-node-008',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    node_key: 'decision-payment-flow',
    node_type: 'decision',
    title: 'Alur Pembayaran',
    description: 'Pilih antara halaman Stripe Checkout atau formulir pembayaran tersemat',
    phase: 'payments',
    position: { x: 720, y: 160 },
    data: {},
    created_at: '2026-11-15T09:00:00Z',
    updated_at: '2026-11-15T09:00:00Z',
  },
];

export const MOCK_WORKFLOW_EDGES: WorkflowEdge[] = [
  {
    id: 'mock-edge-001',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-foundation-auth',
    source_node_key: 'phase-foundation',
    target_node_key: 'task-foundation-auth',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-002',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-foundation-db',
    source_node_key: 'phase-foundation',
    target_node_key: 'task-foundation-db',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-003',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-marketplace-listings',
    source_node_key: 'phase-marketplace',
    target_node_key: 'task-marketplace-listings',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-004',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-marketplace-cart',
    source_node_key: 'phase-marketplace',
    target_node_key: 'task-marketplace-cart',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-005',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-payments-decision',
    source_node_key: 'phase-payments',
    target_node_key: 'decision-payment-flow',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-006',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-db-to-marketplace',
    source_node_key: 'task-foundation-db',
    target_node_key: 'phase-marketplace',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
  {
    id: 'mock-edge-007',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    edge_key: 'edge-cart-to-payments',
    source_node_key: 'task-marketplace-cart',
    target_node_key: 'phase-payments',
    data: {},
    created_at: '2026-11-15T09:00:00Z',
  },
];

export const MOCK_WORKFLOW_RESPONSE: GetWorkflowResponse = {
  nodes: MOCK_WORKFLOW_NODES,
  edges: MOCK_WORKFLOW_EDGES,
  viewport: { x: 0, y: 0, zoom: 1 },
};

// ── Documents ───────────────────────────────────────────────────

export const MOCK_DOCUMENT_SUMMARIES: DocumentSummary[] = [
  {
    id: 'mock-doc-001',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    file_name: 'PRD.md',
    version: 2,
    updated_at: '2026-11-17T10:00:00Z',
  },
  {
    id: 'mock-doc-002',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    file_name: 'BRIEF.md',
    version: 1,
    updated_at: '2026-11-16T12:00:00Z',
  },
  {
    id: 'mock-doc-003',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    file_name: 'ARCHITECTURE.md',
    version: 1,
    updated_at: '2026-11-16T12:30:00Z',
  },
  {
    id: 'mock-doc-004',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    file_name: 'AGENTS.md',
    version: 1,
    updated_at: '2026-11-16T12:45:00Z',
  },
  {
    id: 'mock-doc-005',
    project_id: MOCK_PROJECT_ID,
    user_id: MOCK_USER_ID,
    file_name: 'SECURITY.md',
    version: 1,
    updated_at: '2026-11-17T09:00:00Z',
  },
];

export const MOCK_DOCUMENTS_RESPONSE: ListDocumentsResponse = {
  documents: MOCK_DOCUMENT_SUMMARIES,
};

export const MOCK_DOCUMENT_CONTENT: ProjectDocument = {
  id: 'mock-doc-001',
  project_id: MOCK_PROJECT_ID,
  user_id: MOCK_USER_ID,
  file_name: 'PRD.md',
  content: `# Product Requirements Document — E-Commerce Mobile App

## 1. Overview

A mobile-first e-commerce platform connecting local artisans with consumers.

## 2. Goals

- Enable artisans to list and sell handmade products
- Provide a smooth purchasing experience for buyers
- Handle payments securely through Stripe

## 3. Non-Goals

- Automated shipping label generation
- Multi-currency support in MVP
- Review and rating system (post-MVP)

## 4. Core Features

### Product Listings
Sellers can create listings with photos, descriptions, and pricing.

### Shopping Cart
Buyers can add items, update quantities, and proceed to checkout.

### Payments
Stripe integration for secure payment processing.

### Order Tracking
Sellers mark orders as shipped with tracking numbers.
`,
  version: 2,
  updated_at: '2026-11-17T10:00:00Z',
};
