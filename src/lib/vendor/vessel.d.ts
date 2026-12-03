export type VesselHullAttributesAtDraft = {
  Vs: number; Awp: number; Cwp: number; Cb: number; Cp: number; Cm: number; As: number;
  KB: number; BMt: number; BMl: number; LCB: number; LCF: number; LWL: number; BWL: number;
};
export type VesselHullSpec = {
  halfBreadths: { waterlines: number[]; stations: number[]; table: (number | null)[][] };
  attributes: { LOA: number; BOA: number; Depth: number };
};
export declare const Vessel: {
  Hull: new (spec: VesselHullSpec) => { calculateAttributesAtDraft(T: number): VesselHullAttributesAtDraft };
};
