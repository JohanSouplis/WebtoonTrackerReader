import { ScanTitle } from '../../shared-kernel/scan-title';
import { ScanSnapshot } from '../domain/scan-snapshot';

export type TrackedScans = {
  snapshot(): ScanSnapshot[];
  trackedTitleOf(title: ScanTitle): ScanTitle | undefined;
};

export interface TrackedScansPort {
  load(): Promise<TrackedScans>;
}
