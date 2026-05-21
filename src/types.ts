export interface ChatHistory {
  id: number;
  session_id: string;
  message: any;
  user_id: string | null;
  created_at?: string;
}

export interface ChatStatus {
  id: number;
  created_at: string;
  session_id: string;
  status: string;
  user_id: string | null;
}

export interface PromptSetting {
  id: string;
  name: string;
  content: string;
  agent_prompt: string;
  is_active: boolean;
  created_at: string;
}

export interface CustomerAsset {
  id: string;
  name: string;
  type: 'photo' | 'video';
  url: string;
  description: string;
  created_at: string;
}

export interface N8nUser {
  id: number;
  user_name?: string;
  user_id: string; // Assuming this is the unique identifier for login
  user_phone?: string;
  password?: string; // Should be hashed in real apps
  created_at?: string;
}
