/** Everything about releases comes from releases.json at the top of the project. */
import data from "../../releases.json";

export interface Release {
  version: string;
  build?: number;
  date: string;
  title: string;
  kind: string;
  summary: string;
  changes: [string, string][];
}
export const RELEASES = data.releases as unknown as Release[];
export const VERSION = RELEASES[0]!.version;
