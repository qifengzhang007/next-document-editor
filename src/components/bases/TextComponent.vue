<script setup lang="ts">
import type { TextProps } from '../../types/article';

const props = defineProps<{
  component: TextProps;
  readonly?: boolean;
}>();
</script>

<template>
  <div
    class="text-component"
    :style="{
      fontFamily: component.fontFamily,
      fontSize: `${component.fontSize}px`,
      color: component.color,
      backgroundColor: component.backgroundColor !== 'transparent' ? component.backgroundColor : undefined,
      fontWeight: component.fontWeight ?? (component.bold ? 700 : 400),
      lineHeight: component.lineHeight,
      textAlign: component.textAlign,
      letterSpacing: typeof component.letterSpacing === 'number' ? `${component.letterSpacing}px` : undefined,
      whiteSpace: 'pre-line',
      width: '100%',
      minHeight: component.height > 0 ? `${component.height}px` : undefined,
    }"
  >
    {{ component.content || '请输入文本内容' }}
  </div>
</template>

<style scoped>
.text-component {
  box-sizing: border-box;
  word-break: break-word;
}
</style>
