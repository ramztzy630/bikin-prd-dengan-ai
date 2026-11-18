'use client';

import React from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Users,
  Layers,
  HelpCircle,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import type { Plan } from '@/lib/types/api';

const MOCK_PLAN: Plan = {
  id: 'mock-plan-001',
  project_id: 'mock-proj-00000000-0000-0000-0000-000000000001',
  user_id: 'mock-user-00000000-0000-0000-0000-000000000001',
  version: 1,
  assumptions: [
    'Artisans will handle their own product photography and shipping packaging.',
    'Stripe is supported in the primary operating regions of initial sellers.',
    'Orders will initially be domestic only.',
  ],
  created_at: '2026-11-15T09:00:00Z',
  content: {
    title: 'E-Commerce Mobile Marketplace Plan',
    summary: 'A direct-to-consumer marketplace enabling indie artisans to create storefronts and sell handmade goods with zero upfront fees.',
    goals: [
      'Empower local creators with easy product listing and inventory tools.',
      'Provide buyers with a delightful, discoverable mobile shopping experience.',
      'Ensure frictionless checkout and transparent order status tracking.',
    ],
    non_goals: [
      'Automated warehouse fulfillment or label printing in MVP.',
      'Cryptocurrency payments or multi-currency exchange rates.',
      'Live video shopping streams.',
    ],
    target_users: [
      'Indie crafters & artisans seeking mobile-first direct selling.',
      'Conscious consumers looking for unique, handmade items.',
    ],
    features: [
      {
        key: 'feat-storefront',
        title: 'Artisan Storefront & Listings',
        description: 'Profile page with customizable banner, bio, and paginated product grid.',
        priority: 'must',
      },
      {
        key: 'feat-stripe',
        title: 'Stripe In-App Checkout',
        description: 'Secure credit card payments with automatic seller payout splitting.',
        priority: 'must',
      },
      {
        key: 'feat-messaging',
        title: 'Buyer-Seller Chat',
        description: 'Direct messaging for custom commission inquiries and order support.',
        priority: 'should',
      },
      {
        key: 'feat-reviews',
        title: 'Verified Buyer Reviews',
        description: 'Post-purchase 5-star ratings with photo upload.',
        priority: 'could',
      },
    ],
    phases: [
      {
        key: 'foundation',
        name: 'Foundation & Auth',
        description: 'Scaffolding, Supabase database, RLS, and authentication.',
        tasks: [
          {
            key: 'auth-setup',
            title: 'Supabase Auth Integration',
            description: 'Email and OAuth sign-in with session cookies.',
            type: 'task',
          },
          {
            key: 'db-schema',
            title: 'Database Schema Design',
            description: 'Profiles, products, orders, and messages tables.',
            type: 'task',
          },
        ],
      },
      {
        key: 'marketplace',
        name: 'Marketplace Core',
        description: 'Product catalog, search, and shopping cart.',
        tasks: [
          {
            key: 'product-crud',
            title: 'Product Management UI',
            description: 'Create, edit, and upload product listings.',
            type: 'task',
          },
          {
            key: 'cart-engine',
            title: 'Shopping Cart State',
            description: 'Persistent local cart with quantity management.',
            type: 'task',
          },
        ],
      },
      {
        key: 'payments',
        name: 'Payments & Delivery',
        description: 'Stripe integration and order fulfillment.',
        tasks: [
          {
            key: 'payment-decision',
            title: 'Stripe Integration Architecture',
            description: 'Select between Stripe Connect Custom vs Express.',
            type: 'decision',
          },
        ],
      },
    ],
    open_questions: [
      'What commission percentage should the platform charge on transactions?',
      'Do we need return/refund dispute resolution workflows in MVP?',
    ],
  },
};

export function PlanView() {
  const plan = MOCK_PLAN;
  const { content } = plan;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-8">
      {/* Plan Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-canvas-border">
        <div className="space-y-1">
          <div className="flex items-center space-x-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {content.title}
            </h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-brand-orange-muted text-brand-orange border border-brand-orange/40 font-semibold">
              Version {plan.version}
            </span>
          </div>
          <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
            {content.summary}
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-canvas-card border border-canvas-border hover:border-brand-orange/50 text-slate-200 transition-colors min-h-[44px]"
            onClick={() => alert('Plan generation is triggered via CIORA in Phase 2.')}
          >
            <RefreshCw className="w-3.5 h-3.5 text-brand-orange" />
            <span>Generate New Version</span>
          </button>
        </div>
      </div>

      {/* Goals & Non-goals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Goals */}
        <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Goals</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {content.goals.map((g, i) => (
              <li key={i} className="flex items-start space-x-2">
                <span className="text-emerald-400 mt-0.5">•</span>
                <span className="leading-relaxed">{g}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Non-goals */}
        <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <XCircle className="w-4 h-4 text-rose-400" />
            <span>Non-Goals</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {content.non_goals.map((ng, i) => (
              <li key={i} className="flex items-start space-x-2">
                <span className="text-rose-400 mt-0.5">•</span>
                <span className="leading-relaxed">{ng}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Target Users */}
      <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center space-x-2">
          <Users className="w-4 h-4 text-brand-accent" />
          <span>Target Users</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {content.target_users.map((u, i) => (
            <div
              key={i}
              className="p-3 rounded-lg bg-canvas-surface/80 border border-canvas-border text-xs text-slate-300"
            >
              {u}
            </div>
          ))}
        </div>
      </div>

      {/* Feature List */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-brand-orange" />
          <span>Features & Scope</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {content.features.map((feat) => {
            const priorityColor =
              feat.priority === 'must'
                ? 'bg-red-500/10 text-red-400 border-red-500/30'
                : feat.priority === 'should'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700';

            return (
              <div
                key={feat.key}
                className="p-4 rounded-xl bg-canvas-card border border-canvas-border space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-white">{feat.title}</h4>
                  <span
                    className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded border ${priorityColor}`}
                  >
                    {feat.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phases and Tasks */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center space-x-2">
          <Layers className="w-4 h-4 text-brand-accent" />
          <span>Phases & Milestones</span>
        </h3>
        <div className="space-y-3">
          {content.phases.map((ph) => (
            <div
              key={ph.key}
              className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">{ph.name}</h4>
                  <p className="text-xs text-slate-400">{ph.description}</p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-brand-orange border border-slate-700">
                  {ph.key}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {ph.tasks.map((task) => (
                  <div
                    key={task.key}
                    className="p-3 rounded-lg bg-canvas-surface/80 border border-canvas-border space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">
                        {task.title}
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {task.type}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{task.description}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Assumptions & Open Questions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Assumptions */}
        <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span>Assumptions</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {plan.assumptions.map((a, i) => (
              <li key={i} className="flex items-start space-x-2">
                <span className="text-amber-400 mt-0.5">•</span>
                <span className="leading-relaxed">{a}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Open Questions */}
        <div className="p-5 rounded-xl bg-canvas-card border border-canvas-border space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <HelpCircle className="w-4 h-4 text-brand-accent" />
            <span>Open Questions</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {content.open_questions.map((q, i) => (
              <li key={i} className="flex items-start space-x-2">
                <span className="text-brand-accent mt-0.5">•</span>
                <span className="leading-relaxed">{q}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
