/**
 * `@relation-graph/vue@3.1.2` 的 npm 包同时发布了 `types.ts` 与 `types.d.ts`，
 * 在开启 `erasableSyntaxOnly` / `verbatimModuleSyntax` 的项目中会误解析到源码 `.ts` 从而报错。
 * 这里通过 tsconfig paths 将类型解析指向本精简声明文件，运行时仍使用真实依赖包。
 */

export interface JsonNode {
  id: string;
  text?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fixed?: boolean;
  expanded?: boolean;
  nodeShape?: number | string;
  color?: string;
  borderColor?: string;
  borderWidth?: number;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface JsonLine {
  id?: string;
  from: string;
  to: string;
  text?: string;
  color?: string;
  fontColor?: string;
  lineShape?: number | string;
  fromJunctionPoint?: string;
  toJunctionPoint?: string;
  fromJunctionPointOffsetX?: number;
  fromJunctionPointOffsetY?: number;
  toJunctionPointOffsetX?: number;
  toJunctionPointOffsetY?: number;
  useTextOnPath?: boolean;
  lineRadius?: number;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface RGJsonData {
  rootId?: string;
  nodes: JsonNode[];
  lines?: JsonLine[];
  [key: string]: unknown;
}

export interface RGNode extends JsonNode {
  data?: Record<string, unknown>;
}

export interface RGLine extends JsonLine {
  id: string;
  from: string;
  to: string;
}

export interface RGOptions {
  backgroundColor?: string;
  viewHeight?: string | number;
  showToolBar?: boolean;
  disableDragLine?: boolean;
  disableDragNode?: boolean;
  debug?: boolean;
  defaultExpandHolderPosition?: string;
  disableWheelEvent?: boolean;
  wheelEventAction?: 'zoom' | 'scroll' | 'none';
  showMiniView?: boolean;
  reLayoutWhenExpandedOrCollapsed?: boolean;
  defaultNodeShape?: number | string;
  defaultNodeWidth?: number;
  defaultNodeHeight?: number;
  defaultNodeBorderWidth?: number;
  defaultLineShape?: number | string;
  defaultJunctionPoint?: string;
  defaultLineTextOnPath?: boolean;
  lineTextMaxLength?: number;
  multiLineDistance?: number;
  defaultLineColor?: string;
  defaultLineWidth?: number;
  defaultPolyLineRadius?: number;
  layout?: {
    layoutName?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface RelationGraphInstance {
  setJsonData(data: RGJsonData): Promise<void>;
  updateOptions(options: RGOptions): void;
  getLines(): RGLine[];
  getNodes(): RGNode[];
  updateLine(id: string, patch: Partial<RGLine>): void;
  moveToCenter(): void;
  zoomToFit(): void;
  zoom(buff: number, userZoomCenter?: { x: number; y: number }): void;
  doLayout(): Promise<void>;
  updateNodesVisibleProperty(nodes?: RGNode[]): void;
  clearGraph(): void;
}

export declare const RelationGraph: unknown;
export declare const RGMiniView: unknown;
export declare const RGProvider: unknown;
export declare const RGUtils: unknown;

export type RGLineShape = number;
export declare const RGLineShape: {
  readonly StandardStraight: number;
  readonly StandardCurve: number;
  readonly Curve2: number;
  readonly Curve3: number;
  readonly Curve5: number;
  readonly Curve7: number;
  readonly Curve8: number;
  readonly StandardOrthogonal: number;
  readonly StandardDoubleCurve: number;
  readonly StandardDoubleOrthogonal: number;
  readonly StandardPolyline: number;
};

export type RGJunctionPoint = string;
export declare const RGJunctionPoint: {
  readonly border: string;
  readonly ltrb: string;
  readonly lr: string;
  readonly tb: string;
  readonly left: string;
  readonly right: string;
  readonly top: string;
  readonly bottom: string;
};

export type RGNodeShape = number | string;
export declare const RGNodeShape: {
  readonly circle: string;
  readonly rect: string;
  readonly roundRect: string;
};
