'use client';

import React, { use } from 'react';
import { ProjectWorkspace } from '@/components/projects/ProjectWorkspace';

export default function ProjectDocumentsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const resolvedParams = use(params);
  return <ProjectWorkspace projectId={resolvedParams.projectId} initialTab="documents" />;
}
