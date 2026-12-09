export interface AppRef {
  id: string;
  rev: string;
  entry: string;
  name: string;
  preview?: string;
}
export interface AppCard extends AppRef {
  category: string;
  favorite: boolean;
}
export interface ApplicationLibrary {
  permissions(callback: (token: string, types: string[]) => void): () => void;
  list(): Promise<AppCard[]>;
  choose(
    kind: "file" | "folder" | "zip",
  ): Promise<{ rev: string; pages: string[]; name: string } | null>;
  card(card: AppCard): Promise<void>;
  usage(id: string): Promise<string[]>;
  remove(id: string): Promise<void>;
  start(ref: AppRef): Promise<{ token: string; url: string }>;
  stop(token: string): Promise<void>;
  project(file: File): Promise<unknown>;
}
