import type { LabTask } from './types';
import { TASKS as parts } from './parts';
import { TASKS as warranty } from './warranty';
import { TASKS as sales } from './sales';
import { TASKS as technical } from './technical';
export type { LabTask };
export const ALL_TASKS: LabTask[] = [...technical, ...sales, ...warranty, ...parts];
