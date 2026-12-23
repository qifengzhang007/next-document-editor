<script setup lang="ts">
import { computed } from 'vue';
import type { RelationGraphNode, RelationNodeShape } from '../../types/article';
import { getRelationNodeInitial, withColorAlpha } from '../../utils/relationGraph';

const props = defineProps<{
  node: RelationGraphNode;
  /** 外部指定的节点形态（优先于节点自身 shape） */
  shape?: RelationNodeShape;
}>();

const resolvedShape = computed<Exclude<RelationNodeShape, 'auto'>>(() => {
  const shape =
    props.shape && props.shape !== 'auto'
      ? props.shape
      : props.node.shape && props.node.shape !== 'auto'
        ? props.node.shape
        : 'circle';
  return shape as Exclude<RelationNodeShape, 'auto'>;
});

const accent = computed(() => props.node.color || '#2f6bff');
const borderAccent = computed(() => props.node.borderColor || accent.value);
const textColor = computed(() => props.node.fontColor || '#303133');
const titleColor = computed(() => props.node.titleColor || textColor.value);
const subtitleColor = computed(() => props.node.subtitleColor || '#606266');
const descriptionColor = computed(() => props.node.descriptionColor || subtitleColor.value);
const boxBgColor = computed(() => props.node.backgroundColor || '#ffffff');
const initial = computed(() => getRelationNodeInitial(props.node.text));
const tags = computed(() => (props.node.tags ?? []).filter((tag) => tag.trim() !== ''));
const badges = computed(() => (props.node.badges ?? []).filter((b) => b && b.text));
const fields = computed(() => (props.node.fields ?? []).filter((f) => f && f.text));
const hasDescription = computed(() => Boolean(props.node.description?.trim()));
const hasSubtitle = computed(() => Boolean(props.node.subtitle?.trim()));
const ariaLabel = computed(() => {
  const title = props.node.text?.trim() || '';
  const desc = (props.node.description || props.node.subtitle || '').trim();
  if (title && desc) return `${title}：${desc}`;
  return title || desc || '关系节点';
});

const isCircleLike = computed(() => resolvedShape.value === 'circle' || resolvedShape.value === 'photoRect');
const labelPosition = computed(() => {
  if (props.node.labelPosition) return props.node.labelPosition;
  return resolvedShape.value === 'heroBanner' ? 'inside' : 'bottom';
});


const rootClasses = computed(() => {
  const classes = [`is-${resolvedShape.value}`];
  if (isCircleLike.value) {
    classes.push(`label-${labelPosition.value}`);
    if (labelPosition.value === 'inside') classes.push('is-with-label');
  }
  return classes;
});

const circleFlexStyle = computed(() => {
  if (!isCircleLike.value) return {};
  switch (labelPosition.value) {
    case 'top':
      return { flexDirection: 'column-reverse' as const };
    case 'left':
      return { flexDirection: 'row-reverse' as const };
    case 'right':
      return { flexDirection: 'row' as const };
    default:
      return { flexDirection: 'column' as const };
  }
});

const avatarBoxStyle = computed(() => {
  const size = props.node.avatarSize;
  if (typeof size === 'number' && size > 0) {
    return { width: `${size}px`, height: `${size}px`, flex: '0 0 auto' };
  }
  return { flex: '1 1 auto', minHeight: '0', minWidth: '0', width: '100%' };
});

const avatarInnerStyle = computed(() => {
  const size = props.node.avatarSize;
  const borderWidth = props.node.avatarBorderWidth ?? 2;
  const style: Record<string, string> = {
    borderColor: borderAccent.value,
    borderWidth: `${borderWidth}px`,
  };
  if (typeof size === 'number' && size > 0) {
    style.width = `${size}px`;
    style.height = `${size}px`;
  } else if (resolvedShape.value === 'circle' || resolvedShape.value === 'photoRect') {
    if (labelPosition.value === 'left' || labelPosition.value === 'right') {
      style.height = '100%';
      style.width = '100%';
    } else {
      style.height = '100%';
      style.width = 'auto';
      style.aspectRatio = '1 / 1';
      style.maxWidth = '100%';
    }
  }
  if (props.node.avatarBorderRadius !== undefined) {
    style.borderRadius = `${props.node.avatarBorderRadius}px`;
  }
  return style;
});

const labelStyle = computed(() => {
  const width = props.node.labelWidth;
  return {
    color: props.node.labelFontColor || props.node.fontColor || '#303133',
    backgroundColor: props.node.labelBgColor !== undefined ? props.node.labelBgColor : 'rgba(255, 255, 255, 0.88)',
    fontSize: `${props.node.labelFontSize ?? 12}px`,
    borderRadius: `${props.node.labelRadius ?? 4}px`,
    border: props.node.labelBorderColor ? `1px solid ${props.node.labelBorderColor}` : 'none',
    maxWidth: width && width > 0 ? `${width}px` : '180px',
    width: width && width > 0 ? `${width}px` : undefined,
    whiteSpace: width && width > 0 ? 'normal' : 'nowrap',
    textAlign: 'center' as const,
  };
});

const tagStyle = computed(() => ({
  color: props.node.tagTextColor || accent.value,
  backgroundColor: props.node.tagBgColor || withColorAlpha(accent.value, 0.12),
  borderColor: withColorAlpha(accent.value, 0.35),
  fontSize: `${props.node.tagFontSize ?? 10}px`,
}));

const descClampStyle = computed(() => {
  const lines = props.node.maxLines ?? 3;
  if (lines <= 0) {
    return { WebkitLineClamp: 'unset', display: 'block' };
  }
  return { WebkitLineClamp: String(lines) };
});

const cardBoxStyle = computed(() => {
  const isRect = resolvedShape.value === 'rect';
  const bw = props.node.borderWidth;
  const style: Record<string, string> = {
    backgroundColor: boxBgColor.value,
    borderColor: borderAccent.value,
    color: textColor.value,
    borderRadius: `${props.node.borderRadius ?? (isRect ? 8 : 10)}px`,
    textAlign: props.node.textAlign ?? 'left',
  };
  if (bw !== undefined && bw >= 0) {
    style.borderWidth = `${bw}px`;
    style.borderLeftWidth = isRect && bw > 0 ? `${Math.max(bw, 4)}px` : `${bw}px`;
  } else if (isRect) {
    style.borderLeftColor = accent.value;
  }
  return style;
});

const cardTitleStyle = computed(() => ({
  color: titleColor.value,
  fontSize: `${props.node.titleFontSize ?? (resolvedShape.value === 'rect' ? 13 : 13)}px`,
  fontWeight: props.node.fontWeight ?? (resolvedShape.value === 'rect' ? 600 : 700),
}));

const cardSubtitleStyle = computed(() => ({
  color: subtitleColor.value,
  fontSize: `${Math.max(10, (props.node.fontSize ?? 12) - 2)}px`,
}));

const cardDescStyle = computed(() => ({
  color: descriptionColor.value,
  fontSize: `${props.node.fontSize ? props.node.fontSize - 1 : 11}px`,
  ...descClampStyle.value,
}));

const cardAvatarSize = computed(() => props.node.avatarSize ?? 30);
const cardAvatarStyle = computed(() => ({
  width: `${cardAvatarSize.value}px`,
  height: `${cardAvatarSize.value}px`,
  backgroundColor: accent.value,
  borderRadius: `${props.node.avatarBorderRadius ?? cardAvatarSize.value / 2}px`,
  border: props.node.avatarBorderWidth
    ? `${props.node.avatarBorderWidth}px solid ${borderAccent.value}`
    : props.node.ringColor
      ? `2px solid ${props.node.ringColor}`
      : 'none',
}));

const stackItems = computed(() => {
  const list: string[] = [];
  if (props.node.icon) list.push(props.node.icon);
  for (const item of props.node.avatars ?? []) {
    if (item && !list.includes(item)) list.push(item);
  }
  return list;
});

const stickerStyle = computed(() => ({
  backgroundColor: boxBgColor.value,
  borderColor: borderAccent.value,
  borderWidth: `${props.node.borderWidth ?? 2}px`,
  borderRadius: `${props.node.borderRadius ?? 10}px`,
  boxShadow: `3px 4px 0 ${withColorAlpha(accent.value, 0.85)}`,
}));
</script>

<template>
  <div
    class="relation-node-view"
    :class="rootClasses"
    :style="{ '--node-accent': accent }"
    :aria-label="ariaLabel"
  >
    <!-- 圆形头像 / 矩形照片 + 可配置方位标签 -->
    <template v-if="isCircleLike">
      <div class="node-avatar-frame" :style="circleFlexStyle">
        <div class="node-avatar-box" :style="avatarBoxStyle">
          <div
            v-if="node.ringColor"
            class="node-avatar-ring"
            :style="{
              borderColor: node.ringColor,
              padding: `${node.ringGap ?? 3}px`,
              borderRadius: resolvedShape === 'circle' ? '50%' : `${(node.avatarBorderRadius ?? 10) + 5}px`,
            }"
          >
            <div
              class="node-avatar node-avatar-inner"
              :class="{ 'is-photo': resolvedShape === 'photoRect' }"
              :style="avatarInnerStyle"
            >
              <img v-if="node.icon" class="node-image" :src="node.icon" alt="" draggable="false" />
              <span v-else class="node-initial">{{ initial }}</span>
            </div>
          </div>
          <div
            v-else
            class="node-avatar"
            :class="{ 'is-photo': resolvedShape === 'photoRect' }"
            :style="avatarInnerStyle"
          >
            <img v-if="node.icon" class="node-image" :src="node.icon" alt="" draggable="false" />
            <span v-else class="node-initial">{{ initial }}</span>
          </div>
        </div>
        <div
          v-if="node.text && labelPosition !== 'inside'"
          class="node-label"
          :style="labelStyle"
        >{{ node.text }}</div>
      </div>
      <div
        v-if="node.text && labelPosition === 'inside'"
        class="node-label is-inside"
        :style="labelStyle"
      >{{ node.text }}</div>
    </template>

    <!-- 纯色文字圆 -->
    <template v-else-if="resolvedShape === 'textCircle'">
      <div
        class="node-text-circle"
        :style="{
          backgroundColor: node.backgroundColor || accent,
          color: node.fontColor || '#ffffff',
          borderColor: borderAccent,
          fontSize: node.fontSize ? `${node.fontSize}px` : undefined,
        }"
      >
        <span class="node-text-circle-title">{{ node.text }}</span>
        <span v-if="hasSubtitle || hasDescription" class="node-text-circle-desc">
          {{ node.subtitle || node.description }}
        </span>
      </div>
    </template>

    <!-- 圆角矩形面板 / 信息卡片 -->
    <template v-else-if="resolvedShape === 'rect' || resolvedShape === 'card'">
      <div class="node-card node-box-common" :class="{ 'is-rect': resolvedShape === 'rect' }" :style="cardBoxStyle">
        <!-- rect 无头像紧凑头部（仅设置头像尺寸时带头像） -->
        <template v-if="resolvedShape === 'rect'">
          <div v-if="node.icon || node.avatarSize" class="node-card-head">
            <div v-if="node.icon || node.avatarSize" class="node-card-avatar" :style="cardAvatarStyle">
              <img v-if="node.icon" class="node-image" :src="node.icon" alt="" draggable="false" />
              <span v-else>{{ initial }}</span>
            </div>
            <div class="node-card-titles">
              <div class="node-card-title" :style="cardTitleStyle">{{ node.text }}</div>
              <div v-if="hasSubtitle" class="node-card-subtitle" :style="cardSubtitleStyle">{{ node.subtitle }}</div>
            </div>
          </div>
          <template v-else>
            <div class="node-card-title" :style="cardTitleStyle">{{ node.text }}</div>
            <div v-if="hasSubtitle" class="node-card-subtitle" :style="cardSubtitleStyle">{{ node.subtitle }}</div>
          </template>
        </template>
        <div v-else class="node-card-head">
          <div class="node-card-avatar" :style="cardAvatarStyle">
            <img v-if="node.icon" class="node-image" :src="node.icon" alt="" draggable="false" />
            <span v-else>{{ initial }}</span>
          </div>
          <div class="node-card-titles">
            <div class="node-card-title" :style="cardTitleStyle">{{ node.text }}</div>
            <div v-if="hasSubtitle" class="node-card-subtitle" :style="cardSubtitleStyle">{{ node.subtitle }}</div>
          </div>
        </div>

        <!-- 标签位于描述上方 -->
        <div v-if="tags.length && node.tagPosition === 'above'" class="node-tags">
          <span v-for="(tag, index) in tags" :key="index" class="node-tag" :style="tagStyle">{{ tag }}</span>
        </div>

        <div v-if="hasDescription" class="node-card-desc" :style="cardDescStyle">{{ node.description }}</div>

        <!-- 附加徽标行 -->
        <div v-if="badges.length" class="node-extra-badges">
          <span
            v-for="(b, i) in badges"
            :key="i"
            class="node-extra-badge"
            :style="{ backgroundColor: b.color || accent, color: b.textColor || '#ffffff' }"
          >{{ b.text }}</span>
        </div>

        <!-- 标签位于描述下方（默认） -->
        <div v-if="tags.length && node.tagPosition !== 'above'" class="node-tags">
          <span v-for="(tag, index) in tags" :key="index" class="node-tag" :style="tagStyle">{{ tag }}</span>
        </div>

        <!-- 字段信息行 -->
        <div v-if="fields.length" class="node-fields">
          <div
            v-for="(f, fi) in fields"
            :key="fi"
            class="node-field-row"
            :style="{ color: f.color || descriptionColor, fontSize: `${Math.max(10, (node.fontSize ?? 12) - 2)}px` }"
          >
            <span v-if="f.icon" class="node-field-icon">{{ f.icon }}</span>
            <span class="node-field-text">{{ f.text }}</span>
          </div>
        </div>
      </div>
    </template>

    <!-- 胶囊标签 -->
    <template v-else-if="resolvedShape === 'pill'">
      <div class="node-pill-wrap">
        <div
          class="node-pill"
          :style="{
            backgroundColor: node.backgroundColor || accent,
            color: node.fontColor || '#ffffff',
            borderRadius: `${node.borderRadius ?? 999}px`,
            fontSize: node.fontSize ? `${node.fontSize}px` : undefined,
            height: `${node.height && node.height < 44 ? node.height : 36}px`,
          }"
        >
          <span v-if="node.icon" class="node-pill-icon">
            <img class="node-image" :src="node.icon" alt="" draggable="false" />
          </span>
          <span class="node-pill-title">{{ node.text }}</span>
        </div>
        <div v-if="hasSubtitle" class="node-pill-subtitle" :style="{ color: subtitleColor }">
          {{ node.subtitle }}
        </div>
      </div>
    </template>

    <!-- 多头像层叠群体 -->
    <template v-else-if="resolvedShape === 'avatarStack'">
      <div class="node-avatar-stack">
        <div
          v-for="(url, idx) in stackItems"
          :key="idx"
          class="node-stack-avatar"
          :style="{
            width: `${node.avatarSize ?? 40}px`,
            height: `${node.avatarSize ?? 40}px`,
            marginLeft: idx === 0 ? '0' : '-12px',
            borderColor: node.ringColor || '#ffffff',
          }"
        >
          <img v-if="url" class="node-image" :src="url" alt="" draggable="false" />
          <span v-else>{{ initial }}</span>
        </div>
        <template v-if="stackItems.length === 0">
          <div
            v-for="n in 3"
            :key="`ph_${n}`"
            class="node-stack-avatar"
            :style="{
              width: `${node.avatarSize ?? 40}px`,
              height: `${node.avatarSize ?? 40}px`,
              marginLeft: n === 1 ? '0' : '-12px',
              backgroundColor: withColorAlpha(accent, 0.16 * n),
            }"
          >
            {{ initial }}
          </div>
        </template>
      </div>
      <div class="node-stack-title" :style="{ color: titleColor, fontSize: `${node.titleFontSize ?? 14}px` }">{{ node.text }}</div>
      <div v-if="hasSubtitle" class="node-stack-subtitle" :style="{ color: subtitleColor }">{{ node.subtitle }}</div>
      <div v-if="tags.length" class="node-tags is-centered">
        <span v-for="(tag, i) in tags" :key="i" class="node-tag" :style="tagStyle">{{ tag }}</span>
      </div>
    </template>

    <!-- 方形图标块 + 右侧文字 -->
    <template v-else-if="resolvedShape === 'iconRect'">
      <div
        class="node-icon-rect"
        :style="{
          backgroundColor: boxBgColor === '#ffffff' ? 'transparent' : boxBgColor,
          borderRadius: `${node.borderRadius ?? 8}px`,
          borderColor: borderAccent,
          borderWidth: node.borderWidth !== undefined ? `${node.borderWidth}px` : '0px',
        }"
      >
        <div
          class="node-icon-tile"
          :style="{
            width: `${node.avatarSize ?? 44}px`,
            height: `${node.avatarSize ?? 44}px`,
            backgroundColor: node.iconBgColor || withColorAlpha(accent, 0.14),
            borderRadius: `${node.avatarBorderRadius ?? 10}px`,
            color: accent,
          }"
        >
          <img v-if="node.icon" class="node-image" :src="node.icon" alt="" draggable="false" />
          <span v-else>{{ initial }}</span>
        </div>
        <div class="node-icon-titles">
          <div class="node-card-title" :style="cardTitleStyle">{{ node.text }}</div>
          <div v-if="hasSubtitle" class="node-card-subtitle" :style="cardSubtitleStyle">{{ node.subtitle }}</div>
          <div v-if="hasDescription" class="node-card-desc" :style="cardDescStyle">{{ node.description }}</div>
        </div>
      </div>
    </template>

    <!-- 贴纸风标签卡 -->
    <template v-else-if="resolvedShape === 'sticker'">
      <div class="node-sticker" :style="stickerStyle">
        <div class="node-sticker-title" :style="{ color: titleColor, fontSize: `${node.titleFontSize ?? 14}px` }">
          {{ node.text }}
        </div>
        <div v-if="hasDescription" class="node-card-desc" :style="cardDescStyle">{{ node.description }}</div>
        <div v-if="tags.length" class="node-tags">
          <span v-for="(tag, i) in tags" :key="i" class="node-tag" :style="tagStyle">{{ tag }}</span>
        </div>
        <div v-if="badges.length" class="node-extra-badges">
          <span
            v-for="(b, i) in badges"
            :key="i"
            class="node-extra-badge"
            :style="{ backgroundColor: b.color || accent, color: b.textColor || '#ffffff' }"
          >{{ b.text }}</span>
        </div>
      </div>
    </template>

    <!-- 横幅大图卡 -->
    <template v-else-if="resolvedShape === 'heroBanner'">
      <div class="node-hero" :style="{ backgroundColor: accent, borderRadius: `${node.borderRadius ?? 12}px` }">
        <img v-if="node.icon" class="node-hero-img" :src="node.icon" alt="" draggable="false" />
        <div class="node-hero-mask">
          <div class="node-hero-title" :style="{ fontSize: `${node.titleFontSize ?? 16}px` }">{{ node.text }}</div>
          <div v-if="hasSubtitle || hasDescription" class="node-hero-sub">{{ node.subtitle || node.description }}</div>
        </div>
      </div>
      <div
        v-if="labelPosition !== 'inside' && node.text"
        class="node-hero-out-label"
        :style="{ color: titleColor }"
      >{{ node.text }}</div>
    </template>

    <!-- 人物立绘档案卡 -->
    <template v-else-if="resolvedShape === 'portraitCard'">
      <div class="node-portrait-card" :style="{ backgroundColor: boxBgColor, borderColor: borderAccent, borderRadius: `${node.borderRadius ?? 12}px` }">
        <div class="node-portrait-photo" :style="{ backgroundColor: withColorAlpha(accent, 0.14) }">
          <img v-if="node.icon" class="node-portrait-img" :src="node.icon" alt="" draggable="false" />
          <span v-else class="node-portrait-initial" :style="{ color: accent }">{{ initial }}</span>
        </div>
        <div class="node-portrait-info">
          <div class="node-portrait-name" :style="{ color: titleColor, fontSize: `${node.titleFontSize ?? 14}px` }">{{ node.text }}</div>
          <div v-if="hasSubtitle" class="node-portrait-sub" :style="{ color: node.subtitleColor || accent }">{{ node.subtitle }}</div>
          <div v-if="tags.length" class="node-tags">
            <span v-for="(tag, i) in tags" :key="i" class="node-tag" :style="tagStyle">{{ tag }}</span>
          </div>
          <div v-if="hasDescription" class="node-card-desc" :style="cardDescStyle">{{ node.description }}</div>
          <div v-if="fields.length" class="node-fields">
            <div
              v-for="(f, fi) in fields"
              :key="fi"
              class="node-field-row"
              :style="{ color: f.color || descriptionColor, fontSize: '11px' }"
            >
              <span v-if="f.icon" class="node-field-icon">{{ f.icon }}</span>
              <span class="node-field-text">{{ f.text }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 纯文本叶子节点 -->
    <template v-else>
      <div
        class="node-plain"
        :style="{
          color: textColor,
          justifyContent: node.textAlign === 'center' ? 'center' : node.textAlign === 'right' ? 'flex-end' : 'flex-start',
          textAlign: node.textAlign || 'left',
          fontSize: node.fontSize ? `${node.fontSize}px` : undefined,
          fontWeight: node.fontWeight ?? undefined,
        }"
      >
        {{ node.text }}
      </div>
    </template>

    <!-- 右上角主徽标 -->
    <span
      v-if="node.badge"
      class="node-badge"
      :class="{ 'is-inside': resolvedShape === 'card' || resolvedShape === 'rect' || resolvedShape === 'portraitCard' || resolvedShape === 'sticker' }"
      :style="{ backgroundColor: node.badgeColor || '#f56c6c' }"
    >{{ node.badge }}</span>
  </div>
</template>

<style scoped>
.relation-node-view {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  user-select: none;
}

/* 圆形/矩形照片布局 */
.relation-node-view.is-circle,
.relation-node-view.is-photo-rect {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.node-avatar-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  min-height: 0;
}

.node-avatar-box {
  display: flex;
  align-items: center;
  justify-content: center;
}

.node-avatar-ring {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  border: 2px solid;
  box-sizing: border-box;
}

.node-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: #ffffff;
  font-size: 22px;
  font-weight: 600;
  border: 2px solid transparent;
  border-radius: 50%;
  box-sizing: border-box;
  box-shadow: 0 2px 8px rgba(31, 42, 68, 0.16);
  background-color: var(--node-accent);
}

.node-avatar.is-photo {
  border-radius: 10px;
}

.node-avatar-inner {
  box-shadow: none;
}

.node-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.node-initial {
  line-height: 1;
}

.node-label {
  flex-shrink: 0;
  max-width: 180px;
  padding: 1px 6px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
  background-color: rgba(255, 255, 255, 0.88);
  border-radius: 4px;
}

.node-label.is-inside {
  position: absolute;
  bottom: 6px;
  left: 50%;
  z-index: 2;
  transform: translateX(-50%);
}

.is-circle .node-label.is-inside,
.is-photo-rect .node-label.is-inside {
  max-width: calc(100% - 8px);
}

/* 文字圆 */
.node-text-circle {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  height: 100%;
  padding: 8px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  border: 2px solid;
  border-radius: 50%;
  box-sizing: border-box;
  box-shadow: 0 2px 8px rgba(31, 42, 68, 0.16);
}

.node-text-circle-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.node-text-circle-desc {
  font-size: 10px;
  font-weight: 400;
  opacity: 0.86;
}

/* 卡片与面板 */
.node-box-common {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 8px 10px;
  overflow: hidden;
  border: 1.5px solid;
  border-radius: 10px;
  box-sizing: border-box;
  box-shadow: 0 2px 10px rgba(31, 42, 68, 0.08);
}

.node-box-common.is-rect {
  justify-content: center;
  padding: 8px 12px;
  border-left-width: 4px;
  border-radius: 8px;
}

.node-card-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-shrink: 0;
}

.node-card-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  border-radius: 50%;
}

.node-card-titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.node-card-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
  word-break: break-word;
}

.node-box-common .node-card-title {
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-card-subtitle {
  overflow: hidden;
  font-size: 10px;
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-card-desc {
  display: -webkit-box;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-line;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.node-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  overflow: hidden;
}

.node-tags.is-centered {
  justify-content: center;
}

.node-tag {
  padding: 0 5px;
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  border: 1px solid transparent;
  border-radius: 3px;
  box-sizing: border-box;
}

.node-extra-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.node-extra-badge {
  padding: 0 6px;
  font-size: 10px;
  font-weight: 600;
  line-height: 17px;
  white-space: nowrap;
  border-radius: 9px;
}

.node-fields {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 2px;
  overflow: hidden;
}

.node-field-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 11px;
  line-height: 1.4;
  word-break: break-word;
}

.node-field-icon {
  flex-shrink: 0;
}

.node-field-text {
  min-width: 0;
}

/* 胶囊 */
.node-pill-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 100%;
  height: 100%;
}

.node-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  max-width: 100%;
  height: 36px;
  padding: 0 16px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  border-radius: 999px;
  box-sizing: border-box;
  box-shadow: 0 3px 8px rgba(31, 42, 68, 0.16);
}

.node-pill-icon {
  display: inline-flex;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  overflow: hidden;
  border-radius: 50%;
}

.node-pill-title {
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-pill-subtitle {
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 多头像层叠 */
.relation-node-view.is-avatar-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.node-avatar-stack {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 12px;
}

.node-stack-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  background-color: #7c93c4;
  border: 2px solid #ffffff;
  border-radius: 50%;
  box-sizing: border-box;
}

.node-stack-title {
  font-size: 14px;
  font-weight: 700;
  text-align: center;
}

.node-stack-subtitle {
  font-size: 11px;
  text-align: center;
}

/* 图标方块 */
.relation-node-view.is-icon-rect {
  display: flex;
  align-items: center;
}

.node-icon-rect {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 4px;
  border: 0 solid;
  box-sizing: border-box;
}

.node-icon-tile {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-size: 20px;
  font-weight: 700;
}

.node-icon-titles {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

/* 贴纸 */
.relation-node-view.is-sticker {
  display: flex;
}

.node-sticker {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 8px 10px;
  overflow: hidden;
  border: 2px solid;
  border-radius: 10px;
  box-sizing: border-box;
}

.node-sticker-title {
  font-size: 14px;
  font-weight: 800;
  line-height: 1.3;
}

/* 横幅 */
.relation-node-view.is-hero-banner {
  display: flex;
  flex-direction: column;
}

.node-hero {
  position: relative;
  flex: 1;
  width: 100%;
  min-height: 0;
  overflow: hidden;
}

.node-hero-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.node-hero-mask {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 28px 12px 10px;
  color: #ffffff;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.8) 100%);
}

.node-hero-title {
  font-size: 16px;
  font-weight: 800;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}

.node-hero-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  opacity: 0.9;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-hero-out-label {
  padding-top: 4px;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}

/* 立绘档案卡 */
.relation-node-view.is-portrait-card {
  display: flex;
}

.node-portrait-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 1.5px solid;
  border-radius: 12px;
  box-sizing: border-box;
  box-shadow: 0 3px 12px rgba(31, 42, 68, 0.12);
}

.node-portrait-photo {
  position: relative;
  display: flex;
  flex: 1 1 58%;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  overflow: hidden;
}

.node-portrait-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
}

.node-portrait-initial {
  font-size: 40px;
  font-weight: 800;
  opacity: 0.65;
}

.node-portrait-info {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 3px;
  max-height: 56%;
  padding: 8px 10px 10px;
  overflow: hidden;
  box-sizing: border-box;
}

.node-portrait-name {
  font-size: 14px;
  font-weight: 800;
}

.node-portrait-sub {
  font-size: 11px;
  font-weight: 600;
}

/* 纯文本 */
.node-plain {
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 0 4px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.35;
  box-sizing: border-box;
}

.node-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border-radius: 9px;
  box-sizing: border-box;
  pointer-events: none;
}

.node-badge.is-inside {
  top: 6px;
  right: 6px;
}
</style>
