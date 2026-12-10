// The scripts project has no Node types (there is no @types/node at the root, and adding one is a
// dependency change). Declare just what its tests use.
declare module "node:fs" {
  export function readFileSync(path: string | URL, encoding: "utf8"): string;
  export function readdirSync(path: string | URL): string[];
}
declare class URL {
  constructor(input: string, base?: string | URL);
  readonly protocol: string;
  readonly username: string;
  readonly password: string;
  readonly host: string;
}
interface ImportMeta {
  readonly url: string;
}
