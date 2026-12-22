import { ComponentType } from '../types/article';
import type { ComponentProps, ContainerProps } from '../types/article';

/** 支持 autoHeight 自动测量高度的组件类型 */
const AUTO_HEIGHT_COMPONENT_TYPES: ComponentType[] = [
  ComponentType.RichText,
  ComponentType.Table,
  ComponentType.EventStream,
  ComponentType.ComparisonBoard,
  ComponentType.SocialPostCard,
  ComponentType.Timeline,
];

/** 容器是否为自动高度模式：高度为 0 表示未设置 */
export function isContainerAutoHeight(container: ContainerProps): boolean {
  return container.height <= 0;
}

/** 计算容器实际渲染高度（高度与最小高度同时设置时取较大值） */
export function getContainerEffectiveHeight(container: ContainerProps): number {
  const minHeight = container.minHeight > 0 ? container.minHeight : 0;
  if (container.height > 0) {
    return Math.max(container.height, minHeight);
  }
  return Math.max(minHeight, container.autoHeight ?? 0);
}

/** 组件在布局计算中的高度（非容器 0 高度沿用 100 的估算口径） */
export function getComponentLayoutHeight(component: ComponentProps): number {
  if (component.type === ComponentType.Container) {
    return getContainerEffectiveHeight(component as ContainerProps);
  }
  if (AUTO_HEIGHT_COMPONENT_TYPES.includes(component.type)) {
    const autoHeight = (component as ComponentProps & { autoHeight?: number }).autoHeight ?? 0;
    return component.height > 0 ? component.height : autoHeight > 0 ? autoHeight : 100;
  }
  return component.height > 0 ? component.height : 100;
}

/** 高度与最小高度同时设置时，强制高度不小于最小高度 */
export function normalizeContainerHeight(component: ComponentProps): void {
  if (component.type !== ComponentType.Container) {
    return;
  }
  const container = component as ContainerProps;
  if (container.height > 0 && container.minHeight > 0 && container.height < container.minHeight) {
    container.height = container.minHeight;
  }
}

/**
 * 判断容器是否包含指定组件：
 * 容器横向必须完全包含组件；自动高度容器纵向向下不设限，固定高度容器要求组件顶部仍在容器范围内
 */
export function containerContains(container: ContainerProps, component: ComponentProps): boolean {
  if (container.id === component.id) {
    return false;
  }
  const horizontallyInside =
    component.x >= container.x &&
    component.x + component.width <= container.x + container.width;
  if (!horizontallyInside || component.y < container.y) {
    return false;
  }
  if (isContainerAutoHeight(container)) {
    return true;
  }
  return component.y < container.y + getContainerEffectiveHeight(container);
}

/** 非容器组件是否在四角上完全包含指定组件 */
function componentFullyContains(parent: ComponentProps, component: ComponentProps): boolean {
  const parentLeft = parent.x;
  const parentRight = parent.x + parent.width;
  const parentTop = parent.y;
  const parentBottom = parent.y + (parent.height > 0 ? parent.height : 99999);
  const compLeft = component.x;
  const compRight = component.x + component.width;
  const compTop = component.y;
  const compBottom = component.y + (component.height > 0 ? component.height : 100);
  return (
    compLeft >= parentLeft &&
    compRight <= parentRight &&
    compTop >= parentTop &&
    compBottom <= parentBottom
  );
}

/** 父组件候选的面积权重（自动高度容器视为无限高） */
function getParentArea(component: ComponentProps): number {
  if (component.type === ComponentType.Container) {
    const container = component as ContainerProps;
    const height = isContainerAutoHeight(container) ? 99999 : getContainerEffectiveHeight(container);
    return component.width * height;
  }
  return component.width * (component.height > 0 ? component.height : 99999);
}

/** 查找组件的父组件（面积最小的包含者） */
export function findParentComponent(
  component: ComponentProps,
  allComponents: ComponentProps[],
): ComponentProps | null {
  if (allComponents.length <= 1) {
    return null;
  }
  const candidates = allComponents.filter((candidate) => {
    if (candidate.id === component.id) {
      return false;
    }
    if (candidate.type === ComponentType.Container) {
      return containerContains(candidate as ContainerProps, component);
    }
    return componentFullyContains(candidate, component);
  });
  if (candidates.length === 0) {
    return null;
  }
  return candidates.reduce((smallest, current) =>
    getParentArea(current) < getParentArea(smallest) ? current : smallest,
  );
}

/** 查找组件最近的页面容器父级（用于嵌套渲染） */
export function findContainerParent(
  component: ComponentProps,
  allComponents: ComponentProps[],
): ContainerProps | null {
  if (allComponents.length <= 1) {
    return null;
  }
  const candidates = allComponents.filter(
    (candidate) =>
      candidate.id !== component.id &&
      candidate.type === ComponentType.Container &&
      containerContains(candidate as ContainerProps, component),
  ) as ContainerProps[];
  if (candidates.length === 0) {
    return null;
  }
  return candidates.reduce((smallest, current) =>
    getParentArea(current) < getParentArea(smallest) ? current : smallest,
  );
}

/** 获取画布顶层渲染组件（不在任何页面容器内的组件） */
export function getTopLevelComponents(allComponents: ComponentProps[]): ComponentProps[] {
  return allComponents.filter((component) => !findContainerParent(component, allComponents));
}

/** 获取容器的直接子组件（用于嵌套渲染） */
export function getDirectContainerChildren(
  container: ContainerProps,
  allComponents: ComponentProps[],
): ComponentProps[] {
  return allComponents.filter(
    (component) =>
      component.id !== container.id &&
      findContainerParent(component, allComponents)?.id === container.id,
  );
}

/** 获取组件包含的所有后代组件（用于拖拽同步移动、删除确认） */
export function getContainedComponents(
  component: ComponentProps,
  allComponents: ComponentProps[],
): ComponentProps[] {
  if (allComponents.length <= 1) {
    return [];
  }
  if (component.type === ComponentType.Container) {
    const container = component as ContainerProps;
    return allComponents.filter((child) => containerContains(container, child));
  }
  return allComponents.filter(
    (child) => child.id !== component.id && componentFullyContains(component, child),
  );
}

export interface AutoHeightUpdate {
  containerId: string;
  height: number;
}

/** 容器溢出扩展时，底部额外保留的空白区域高度（px） */
const AUTO_HEIGHT_BOTTOM_RESERVE = 50;

/**
 * 计算容器因直接子组件溢出底部而需要扩展的高度（固定高度与自动高度容器均适用）。
 * 容器扩展后的高度 = 子组件最低点 + 底部保留区域（50px），保证底边不与被包含的子组件重叠。
 * baselineHeights 为拖拽/缩放开始时的有效高度快照，用于避免过程中重复叠加。
 */
export function computeAutoHeightUpdates(
  components: ComponentProps[],
  baselineHeights?: Map<string, number>,
): AutoHeightUpdate[] {
  const updates: AutoHeightUpdate[] = [];
  for (const item of components) {
    if (item.type !== ComponentType.Container) {
      continue;
    }
    const container = item as ContainerProps;
    const baseline = baselineHeights?.get(container.id) ?? getContainerEffectiveHeight(container);
    const currentHeight = getContainerEffectiveHeight(container);
    const children = getDirectContainerChildren(container, components);
    let maxBottom = container.y;
    for (const child of children) {
      const bottom = child.y + getComponentLayoutHeight(child);
      if (bottom > maxBottom) {
        maxBottom = bottom;
      }
    }
    const overflow = maxBottom - (container.y + baseline);
    if (overflow > 0) {
      const nextHeight = Math.ceil(baseline + overflow + AUTO_HEIGHT_BOTTOM_RESERVE);
      if (nextHeight > currentHeight) {
        updates.push({
          containerId: container.id,
          height: nextHeight,
        });
      }
    }
  }
  return updates;
}
