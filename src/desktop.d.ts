import type { Workspace, Entry, Folder } from "./model";
export interface Delta {
  recent?: Record<string, number>;
  changes: {
    type: "project" | "folder";
    id: string;
    value: Entry | Folder | null;
  }[];
  active: string;
  reuseLiveDoc?: boolean;
  live: Workspace["live"] | Omit<NonNullable<Workspace["live"]>, "doc">;
}
declare global {
  interface Window {
    folioFlushForClose?: () => Promise<boolean>;
    folioDesktop?: {
      finderNext(): Promise<null | {error:string} | {id:string} | {key:string,doc:unknown}>;
      onFinderOpen?(callback: () => void): () => void;
      onOtherWindowFocus?(callback: () => void): () => void;
      presentationScreen?: (
        mode: "enter" | "leave" | "toggle",
      ) => Promise<boolean>;
      decodeHEIF?(data: ArrayBuffer): Promise<Uint8Array<ArrayBuffer>>;
      recognizeText?(data: ArrayBuffer, token?:string): Promise<string[]>;
      cancelRecognition?(token:string):Promise<boolean>;
      generateQR?(value: string): Promise<Uint8Array<ArrayBuffer>>;
      pasteImages?(): Promise<
        { name: string; mime: string; data: Uint8Array<ArrayBuffer> }[]
      >;
      collection(
        action: string,
        payload?: Record<string, unknown>,
      ): Promise<import("./Collection").Collection | string>;
      camera: {
        acquire(): Promise<string>;
        release(token: string): Promise<void>;
      };
      apps: import("./app-types").ApplicationLibrary;
      onVerify(
        callback: (
          kind: "project" | "workspace" | "cover",
          value: unknown,
        ) => Promise<void | { preview: string }>,
      ): void;
      saveProject(name: string, data: string): Promise<void>;
      savePDF(name: string, bytes?: Uint8Array): Promise<boolean>;
      printLayers(): Promise<Uint8Array>;
      renderPDF(): Promise<Uint8Array>;
      project(id: string, key?: string): Promise<Entry>;
      summary(id: string): Promise<Entry>;
      open(lazy?: boolean): Promise<{
        workspace: Workspace & { issues: string[] };
        first: boolean;
        tree?:boolean;
        icloud?:boolean;
        emergency?:boolean;
        path: string;
      }>;
      init(w: Workspace): Promise<Workspace & { issues: string[] }>;
      preserve(raw: unknown): Promise<void>;
      save(delta: Delta): Promise<void | { needLiveDoc: true }>;
      changed(): Promise<boolean>;
      finder(type?:"folder"|"project",id?:string):Promise<void>;
      emergency():Promise<string|null>;
      manage(
        action: "open" | "backup" | "salvage" | "restore" | "transfer" | "create" | "icloud" | "local",
        cloud?:boolean,
      ): Promise<
        | string
        | { token: string; workspace: Workspace & { issues: string[] } }
        | null
      >;
      protect(ids: string[]): Promise<void>;
      restored(token: string): Promise<string>;
      catalog(): Promise<{ id: string; name: string }[]>;
      versions(id: string): Promise<{ key: string; time: number }[]>;
      recover(id: string, key: string): Promise<unknown>;
    };
  }
}
