export interface Sources {
  primary: string;
  neutral: string;
  ink: string;
}
export declare const SOURCES: Sources;
export declare const ROLES: readonly string[];
export declare const TUNED: { light: Record<string, string>; dark: Record<string, string> };
export declare function buildTokens(sources?: Sources): {
  light: Record<string, string>;
  dark: Record<string, string>;
};
