import { transform } from "sucrase";

/** Remove type-only syntax, never evaluate third-party source or rewrite strings. */
export function extenderJavaScript(source: string): string {
  return transform(source, {
    transforms: ["typescript"],
    disableESTransforms: true,
  }).code;
}