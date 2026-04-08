export type Database = {
  public: {
    Tables: {
      questions: {
        Row: { id: string; question: string; options: string[] };
        Insert: { question: string; options: string[]; id?: string };
        Update: { question?: string; options?: string[] };
      };
      votes: {
        Row: {
          id: string;
          question_id: string;
          user_id: string;
          answer: string;
          created_at: string;
        };
        Insert: {
          question_id: string;
          user_id: string;
          answer: string;
        };
        Update: { answer?: string };
      };
      session_state: {
        Row: { id: number; current_question_id: string | null };
        Insert: { id: number; current_question_id?: string | null };
        Update: { current_question_id?: string | null };
      };
    };
    Views: {};
    Functions: {};
  };
};
