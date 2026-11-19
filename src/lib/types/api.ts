/**
 * Shared API types — derived from docs/API_CONTRACT.md v1.0.0
 *
 * These mirror the contract exactly. Do not add fields that the
 * contract does not define. If the UI needs something new, write
 * the request in docs/FRONTEND_REQUESTS.md.
 */

export type UUID = string;
export type ISODateString = string;

// ── Enums / unions ──────────────────────────────────────────────

export type ProjectStatus = 'draft' | 'active' | 'archived' | 'completed';
export type MessageRole = 'user' | 'assistant';
export type NodeType = 'idea' | 'decision' | 'task' | 'document' | 'milestone';

export type DocumentType =
  | 'PRD.md'
  | 'BRIEF.md'
  | 'AGENTS.md'
  | 'ARCHITECTURE.md'
  | 'DATA_MODEL.md'
  | 'SECURITY.md'
  | 'IMPLEMENTATION_PLAN.md'
  | '.env.example'
  | '.gitignore';

// ── Core entities ───────────────────────────────────────────────

export interface WorkflowViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Project {
  id: UUID;
  user_id: UUID;
  name: string;
  idea: string | null;
  description: string | null;
  status: ProjectStatus;
  workflow_viewport: WorkflowViewport | null;
  created_at: ISODateString;
  updated_at: ISODateString;
}

export interface ProjectMessage {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  role: MessageRole;
  content: string;
  created_at: ISODateString;
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface WorkflowNode {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  node_key: string;
  node_type: NodeType;
  title: string;
  description: string | null;
  phase: string | null;
  position: NodePosition;
  data: Record<string, unknown>;
  created_at: ISODateString;
  updated_at: ISODateString;
}

export interface WorkflowEdge {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  edge_key: string;
  source_node_key: string;
  target_node_key: string;
  data: Record<string, unknown>;
  created_at: ISODateString;
}

export interface PlanContent {
  title: string;
  summary: string;
  goals: string[];
  non_goals: string[];
  target_users: string[];
  features: Array<{
    key: string;
    title: string;
    description: string;
    priority: 'must' | 'should' | 'could';
  }>;
  phases: Array<{
    key: string;
    name: string;
    description: string;
    tasks: Array<{
      key: string;
      title: string;
      description: string;
      type: NodeType;
    }>;
  }>;
  open_questions: string[];
}

export interface Plan {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  version: number;
  content: PlanContent;
  assumptions: string[];
  created_at: ISODateString;
}

export interface ProjectDocument {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  file_name: string;
  content: string;
  version: number;
  updated_at: ISODateString;
}

// ── Request types ───────────────────────────────────────────────

export interface CreateProjectRequest {
  name: string;
  idea?: string | null;
  description?: string | null;
  status?: ProjectStatus;
}

export interface SendMessageRequest {
  content: string;
}

export interface UpdateProjectRequest {
  name?: string;
  idea?: string | null;
  description?: string | null;
  status?: ProjectStatus;
  workflow_viewport?: WorkflowViewport | null;
}

export interface GeneratePlanRequest {
  instructions?: string;
}

export interface WorkflowNodeInput {
  node_key: string;
  node_type: NodeType;
  title: string;
  description?: string | null;
  phase?: string | null;
  position: NodePosition;
  data?: Record<string, unknown>;
}

export interface WorkflowEdgeInput {
  edge_key: string;
  source_node_key: string;
  target_node_key: string;
  data?: Record<string, unknown>;
}

export interface SaveWorkflowRequest {
  nodes: WorkflowNodeInput[];
  edges: WorkflowEdgeInput[];
}

export interface WorkflowFromPlanRequest {
  version: number;
}

export interface GenerateDocumentsRequest {
  types?: DocumentType[];
}

export interface UpdateDocumentRequest {
  content?: string;
  file_name?: DocumentType;
}

export interface ExportDocumentsQuery {
  fileNames?: string;
}

// ── Response types ──────────────────────────────────────────────

export interface ListProjectsResponse {
  projects: Project[];
  nextOffset: number | null;
}

export type ProjectsListResponse = ListProjectsResponse;

export interface CreateProjectResponse {
  project: Project;
}

export interface GetProjectResponse {
  project: Project;
}

export interface UpdateProjectResponse {
  project: Project;
}

export interface ListMessagesResponse {
  messages: ProjectMessage[];
}

export interface SendMessageResponse {
  userMessage: ProjectMessage;
  assistantMessage: ProjectMessage;
}

export interface GetWorkflowResponse {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport: WorkflowViewport | null;
}

export interface GeneratePlanResponse {
  plan: Plan;
}

export interface PlanSummary {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  version: number;
  created_at: ISODateString;
}

export interface ListPlansResponse {
  plans: PlanSummary[];
}

export interface GetPlanVersionResponse {
  plan: Plan;
}

export interface DocumentSummary {
  id: UUID;
  project_id: UUID;
  user_id: UUID;
  file_name: string;
  version: number;
  updated_at: ISODateString;
}

export interface ListDocumentsResponse {
  documents: DocumentSummary[];
}

export interface GetDocumentResponse {
  document: ProjectDocument;
}

export interface GenerateDocumentsResponse {
  documents: ProjectDocument[];
}

export interface UpdateDocumentResponse {
  document: ProjectDocument;
}

// ── Error types ─────────────────────────────────────────────────

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'AI_PROVIDER_ERROR'
  | 'AI_TIMEOUT'
  | 'AI_INVALID_OUTPUT'
  | 'CONFIGURATION_ERROR'
  | 'INTERNAL_ERROR';

export interface ApiError {
  error: {
    code: ApiErrorCode;
    message: string;
    requestId: string;
    details?: Array<{ path: string; message: string }>;
    retryAfterSeconds?: number;
  };
}
