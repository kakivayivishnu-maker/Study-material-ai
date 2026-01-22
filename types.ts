
export enum StudentClass {
  C6 = 'Class 6',
  C7 = 'Class 7',
  C8 = 'Class 8',
  C9 = 'Class 9',
  C10 = 'Class 10',
  C11 = 'Class 11',
  C12 = 'Class 12',
}

export enum Board {
  CBSE = 'CBSE',
  ICSE = 'ICSE',
  STATE_MAHARASHTRA = 'Maharashtra State Board',
  STATE_UP = 'UP Board',
  STATE_KARNATAKA = 'Karnataka State Board',
}

export interface UserProfile {
  name: string;
  studentClass: StudentClass;
  board: Board;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: string[];
}

export interface StudyMaterial {
  title: string;
  content: string;
  category: 'Notes' | 'Formula' | 'QA';
}

export type AppTab = 'dashboard' | 'math' | 'qa' | 'notes' | 'live';
