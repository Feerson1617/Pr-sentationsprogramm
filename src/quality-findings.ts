export type QualityFinding={
  severity:"problem"|"hint";
  message:string;
  slideId?:string;
  itemId?:string;
};
export type QualityReview=
  | {status:"checking"}
  | {status:"error";message:string}
  | {status:"ready";findings:QualityFinding[]};
