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
  type?: string;
  selected?: boolean;
  isFakeLine?: boolean;
  fromType?: string;
  toType?: string;
  lineWidth?: number;
  dashType?: number;
  animation?: number;
  opacity?: number;
  fontSize?: number;
  className?: string;
  showStartArrow?: boolean;
  showEndArrow?: boolean;
  disablePointEvent?: boolean;
  junctionOffset?: number;
  textOffsetX?: number;
  textOffsetY?: number;
  hidden?: boolean;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface RGJsonData {
  rootId?: string;
  nodes: JsonNode[];
  lines?: JsonLine[];
  fakeLines?: RGFakeLine[];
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

  /* ---- 数据增删改（地图组件：锚点节点 / fake line） ---- */
  addNode(node: JsonNode): void;
  addNodes(nodes: JsonNode[]): void;
  addLine(line: JsonLine): void;
  addLines(lines: JsonLine[]): void;
  addFakeLines(lines: RGFakeLine[]): void;
  clearFakeLines(): void;
  updateFakeLine(lineOrId: string | RGLine, lineProperties: Partial<RGFakeLine>): void;
  updateFakeLineData(lineOrId: string | RGLine, lineData: Record<string, unknown>): void;
  removeFakeLine(line: RGFakeLine): void;
  removeFakeLineById(lineId: string): void;
  updateNode(nodeOrId: string | RGNode, nodeProperties: Partial<RGNode>): void;
  updateNodePosition(nodeOrId: string | RGNode, x: number, y: number): void;
  updateNodeData(nodeOrId: string | RGNode, nodeData: Record<string, unknown>): void;
  removeNodeById(nodeId: string): void;
  removeLineById(lineId: string): void;
  removeLineByIds(lineIds: string[]): void;

  /* ---- 读取 ---- */
  getOptions(): RGOptionsFull;
  getNodeById(nodeId: string): RGNode | undefined;
  getFakeLines(): RGFakeLine[];
  getFakeLineById(lineId: string): RGFakeLine | undefined;
  getLinks(): RGLink[];
  getNodesRectBox(nodes?: (RGNode | RGRectTarget)[]): RGNodesRectBox;
  getConnectTargets(): RGConnectTargetData[];
  getConnectTargetById(targetId: string): RGConnectTargetData | undefined;
  getCanvasSlotRectItems(): RGRectTarget[];
  getGraphJsonData(): RGJsonData;

  /* ---- 视图 ---- */
  setZoom(finalZoom: number, userZoomCenter?: RGCoordinate): void;
  setCanvasOffset(x: number, y: number): void;

  /* ---- 坐标换算（client / view / canvas） ---- */
  getCanvasXyByClientXy(clientXy: RGCoordinate): RGCoordinate;
  getViewXyByClientXy(clientXy: RGCoordinate): RGCoordinate;
  getCanvasXyByViewXy(viewXy: RGCoordinate): RGCoordinate;
  getViewXyByCanvasXy(canvasXy: RGCoordinate): RGCoordinate;
  getViewXyByEvent(event: RGUserEvent): RGCoordinate;

  /* ---- 连接点（RGConnectTarget）几何刷新 / 自定义 fake line 端点 ---- */
  updateCanvasConnectTargetsPosition(reson?: string): void;
  setFakeLineTargetRender(render: RGFakeLineTargetRender): void;
  stopCreatingLinePlot(): void;
  appendJsonData(jsonData: RGJsonData, isRelayout?: boolean): Promise<void>;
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

/* ================= 地图组件补充声明（fake line / 画布内 DOM 端点） ================= */

export declare const RGConnectTarget: unknown;
export declare const RGConnectSource: unknown;
export declare const RGHooks: {
  useGraphInstance(): RelationGraphInstance;
};

export interface RGCoordinate {
  x: number;
  y: number;
}

export type RGUserEvent = MouseEvent | TouchEvent;

export type RGEventTargetType = 'canvas' | 'node' | 'line';

export interface RGRectTarget {
  x: number;
  y: number;
  nodeShape: number | string;
  el_W: number;
  el_H: number;
}

export interface RGLineTarget extends RGRectTarget {
  id?: string;
  text?: string;
  targetType: string;
  targetData?: Record<string, unknown>;
  junctionPoint?: string;
  hidden?: boolean;
}

export interface RGNodesRectBox {
  width: number;
  height: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface RGLink {
  lineId: string;
  line: RGLine;
  fromNode: RGNode;
  toNode: RGNode;
  totalLinesBetweenNodes: number;
  currentLineIndex: number;
  rgShouldRender?: boolean;
  rgCalcedVisibility?: boolean;
}

/**
 * fake line 端点类型。3.1.2 实际支持：Node / NodePoint / CanvasPoint，
 * HTMLElementId 已废弃（运行时报错），ViewPoint 需配合 setFakeLineTargetRender。
 */
export type RGInnerConnectTargetType = 'node' | 'NodePoint' | 'HTMLElementId' | 'CanvasPoint' | 'ViewPoint';
export declare const RGInnerConnectTargetType: {
  readonly Node: 'node';
  readonly NodePoint: 'NodePoint';
  readonly HTMLElementId: 'HTMLElementId';
  readonly CanvasPoint: 'CanvasPoint';
  readonly ViewPoint: 'ViewPoint';
};

export interface RGFakeLine extends JsonLine {
  id: string;
  fromType: string;
  toType: string;
}

export type RGFakeLineTargetRender = (
  targetType: string,
  targetId: string,
  fakeLine: RGFakeLine,
) => RGLineTarget;

export interface RGConnectTargetData {
  targetId: string;
  targetType: string;
  nodeId?: string;
  junctionPoint: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  offsetPercentX: number;
  offsetPercentY: number;
  targetData: Record<string, unknown>;
}

export type RGConnectTargetDomMode = 'wrap' | 'contents';

export type RGLineConnectEventHandler = (
  fromNode: RGNode | RGLineTarget | RGCoordinate,
  toNode: RGNode | RGLineTarget | RGCoordinate,
  newLineJson?: JsonLine,
) => void;

export type RGLineVertexBeDroppedEventHandler = RGLineConnectEventHandler;

/** <RGConnectSource> props（3.1.2 运行时 emit 为 onConnectStart / onLineConnectEnd） */
export interface RGConnectSourceProps {
  lineTemplate: Partial<JsonLine>;
  onConnectStart?: (newLineTemplate?: Partial<JsonLine>, event?: RGUserEvent) => void;
  onConnectEnd?: RGLineConnectEventHandler;
  onLineConnectEnd?: RGLineConnectEventHandler;
  className?: string;
  style?: Record<string, string | number | undefined>;
}

/** <RGConnectTarget> props（3.1.2：junctionPoint / targetId 必填，默认 targetType=NodePoint） */
export interface RGConnectTargetProps {
  junctionPoint: string;
  targetId: string;
  targetType?: string;
  targetData?: Record<string, unknown>;
  lineTemplate?: Partial<JsonLine>;
  disableDrop?: boolean;
  disableDrag?: boolean;
  domMode?: RGConnectTargetDomMode;
  measureSelector?: string;
  strictMeasureTarget?: boolean;
  forSvg?: boolean;
  onLineVertexBeDropped?: RGLineVertexBeDroppedEventHandler;
  onDragConnectStart?: (newLineTemplate?: Partial<JsonLine>, event?: RGUserEvent) => void;
  onDragConnectEnd?: RGLineConnectEventHandler;
  className?: string;
  style?: Record<string, string | number | undefined>;
}

export interface RGLineCreateInfo {
  lineJson: JsonLine;
  fromNode: RGNode | RGLineTarget | RGCoordinate;
  toNode: RGNode | RGLineTarget | RGCoordinate;
}

export interface RGLineVertexDroppedInfo {
  newLineTemplate: JsonLine;
  fromNode: RGNode | RGLineTarget | RGCoordinate;
  toNode: RGNode | RGLineTarget | RGCoordinate;
}

/** <RelationGraph> 组件事件签名（组件本身仍声明为 unknown，便于按需断言） */
export interface RGRelationGraphEvents {
  onReady: (graphInstance: RelationGraphInstance) => void;
  onNodeClick: (node: RGNode, event: RGUserEvent) => void;
  onCanvasClick: (event: RGUserEvent) => void;
  onLineClick: (line: RGLine, link: RGLink, event: RGUserEvent) => void;
  onNodeDragStart: (node: RGNode, event: RGUserEvent) => void;
  onNodeDragEnd: (node: RGNode, event: RGUserEvent, xBuff: number, yBuff: number) => void;
  onNodeDragging: (
    node: RGNode,
    newX: number,
    newY: number,
    buffX: number,
    buffY: number,
    event: RGUserEvent,
  ) => void;
  onCanvasDragEnd: (event: RGUserEvent) => void;
  onCanvasDragging: (newX: number, newY: number, buffX: number, buffY: number) => void;
  onContextmenu: (
    event: RGUserEvent,
    objectType: RGEventTargetType,
    object: RGNode | RGLine | undefined,
    eventPositionOnCanvas: RGCoordinate,
    eventPositionOnView: RGCoordinate,
  ) => void;
  onLineVertexDropped: (lineInfo: RGLineVertexDroppedInfo) => void;
  beforeCreateLine: (lineInfo: RGLineCreateInfo) => void;
  onLineBeCreated: (lineInfo: RGLineCreateInfo) => void;
  beforeAddNodes: (nodes: JsonNode[]) => void;
  beforeAddLines: (lines: JsonLine[]) => void;
  onZoomEnd: () => void;
  onViewResize: () => void;
  onForceLayoutFinish: () => void;
}

export interface RGOptionsFull extends RGOptions {
  instanceId: string;
  canvasZoom: number;
  canvasOffset: RGCoordinate;
  viewSize: { width: number; height: number };
  canvasSize: { width: number; height: number };
  creatingLinePlot: boolean;
  newLineTemplate: JsonLine;
  checkedNodeId: string;
  checkedLineId: string;
  draggingNodeId: string;
  layout: { layoutName?: string; [key: string]: unknown };
}
