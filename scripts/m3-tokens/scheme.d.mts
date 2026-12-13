export declare const SEED: string;
export declare const ROLES: readonly string[];
export declare function buildTokens(seed?: string): {
  light: Record<string, string>;
  dark: Record<string, string>;
};
