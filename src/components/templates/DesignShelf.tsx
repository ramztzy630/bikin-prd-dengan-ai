'use client';

import React from 'react';
import Image from 'next/image';
import { DESIGNS, type DesignTemplate } from '@/lib/templates';

/** Endless row of designs. The list is doubled, so the loop has no visible seam. */
export function DesignShelf({ onOpen }: { onOpen: (design: DesignTemplate) => void }) {
  return (
    <section aria-labelledby="design-shelf-title" className="space-y-4">
      <h2 id="design-shelf-title" className="text-center text-lg font-medium text-white">
        Mulai dari desain yang sudah jadi
      </h2>
      <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] motion-reduce:overflow-x-auto">
        <ul className="flex w-max animate-shelf py-1 focus-within:[animation-play-state:paused] hover:[animation-play-state:paused] motion-reduce:animate-none">
          {[...DESIGNS, ...DESIGNS].map((design, index) => {
            const copy = index >= DESIGNS.length;
            return (
              <li
                key={index}
                aria-hidden={copy}
                className={`shrink-0 pr-4 ${copy ? 'motion-reduce:hidden' : ''}`}
              >
                <button
                  type="button"
                  tabIndex={copy ? -1 : undefined}
                  onClick={() => onOpen(design)}
                  className="group block rounded-xl text-left focus:outline-none"
                >
                  <Image
                    src={`/designs/${design.id}.webp`}
                    alt=""
                    width={design.phone ? 195 : 640}
                    height={400}
                    unoptimized
                    loading="eager"
                    className="h-48 w-auto rounded-xl border border-canvas-border group-hover:border-neutral-500 group-focus-visible:ring-2 group-focus-visible:ring-accent sm:h-56"
                  />
                  <span className="mt-2 block px-1 text-sm text-neutral-300">{design.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
