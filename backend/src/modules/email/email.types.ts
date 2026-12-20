export interface CreateEmailAutomationInput {
  name: string;
  trigger: string;
  description?: string | null;
  templateId: string;
  targetYear?: unknown;
  targetSection?: string | null;
  targetAll?: boolean;
}
