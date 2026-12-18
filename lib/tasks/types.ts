import type { AppState } from '../store';

/** A training / evaluation task for a computer-use agent. */
export interface LabTask {
  id: string;                 // e.g. 'parts-003'
  section: 'auth' | 'home' | 'new-sales' | 'warranty' | 'parts' | 'technical' | 'faults' | 'connect' | 'chassis';
  title: string;
  prompt: string;             // natural-language instruction given to the agent
  startUrl: string;
  account: string;            // username to sign in as
  difficulty: 'easy' | 'medium' | 'hard';
  edgeCases: string[];        // what makes this task tricky
  success: string;            // human-readable success criterion
  /** Optional machine check against the persisted app state (see /lab/state). */
  check?: (s: AppState) => boolean;
}
