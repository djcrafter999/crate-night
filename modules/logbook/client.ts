import { defineClient } from '@flagstone-engine/client';
import { logbookModule } from './shared.ts';

/** The logbook's browser part: the Logbook panel and the note reader arrive with M4 and M5. */
export const logbook = defineClient(logbookModule, () => ({}));
