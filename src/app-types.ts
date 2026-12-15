export interface AppRef {
  id: string;
  rev: string;
  entry: string;
  name: string;
  preview?: string;
}
export interface AppCard extends AppRef {
  cardVersion?: string;
  conflict?: boolean;
  conflictSet?: string;
  resolveConflict?: boolean;
  category: string;
  favorite: boolean;
}
export interface ApplicationLibrary {
  permissions(callback: (token: string, types: string[]) => void): () => void;
  check(refs: AppRef[]): Promise<string[]>;
  cancel(token: string): Promise<void>;
  catalog(): Promise<{ items: AppCard[]; issues: string[] }>;
  list(): Promise<AppCard[]>;
  startMedia(ref: AppRef): Promise<{ token: string; url: string }>;
  fromFile(
    file: File,
    media?: boolean,
  ): ReturnType<ApplicationLibrary["choose"]>;
  builtin?(name: string): ReturnType<ApplicationLibrary["choose"]>;
  embed(selections: { token: string; entry: string }[]): Promise<void>;
  choose(kind: "file" | "folder" | "zip"): Promise<{
    token: string;
    rev: string;
    pages: string[];
    name: string;
  } | null>;
  card(card: AppCard, token?: string): Promise<void>;
  usage(id: string): Promise<string[]>;
  remove(id: string, version?: string): Promise<void>;
  start(ref: AppRef): Promise<{ token: string; url: string; keyboard?: boolean }>;
  stop(token: string): Promise<void>;
  project(file: File): Promise<unknown>;
}
