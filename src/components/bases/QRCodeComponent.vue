<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue';
import QRCode from 'qrcode';
import type { QRCodeProps } from '../../types/article';

const props = defineProps<{
  component: QRCodeProps;
  readonly?: boolean;
}>();

const qrDataUrl = ref('');

/** 圆角百分比（0-100） */
const borderRadius = computed(() => {
  const raw = props.component.borderRadius ?? 0;
  return `${Math.max(0, Math.min(100, raw))}%`;
});

async function generateQR(): Promise<void> {
  if (!props.component.url) {
    qrDataUrl.value = '';
    return;
  }
  try {
    const dataUrl = await QRCode.toDataURL(props.component.url, {
      width: props.component.size,
      margin: 1,
      color: {
        dark: props.component.color,
        light: props.component.bgColor,
      },
    });
    qrDataUrl.value = dataUrl;
  } catch {
    qrDataUrl.value = '';
  }
}

onMounted(generateQR);
watch(() => [props.component.url, props.component.size, props.component.color, props.component.bgColor], generateQR);
</script>

<template>
  <div
    class="qrcode-component"
    :style="{
      width: `${component.size}px`,
      height: `${component.size}px`,
      borderRadius,
    }"
  >
    <img
      v-if="qrDataUrl"
      :src="qrDataUrl"
      :alt="'二维码: ' + component.url"
      :width="component.size"
      :height="component.size"
    />
    <div v-else class="qrcode-placeholder">
      请输入链接地址
    </div>
  </div>
</template>

<style scoped>
.qrcode-component {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.qrcode-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 12px;
}

img {
  display: block;
}
</style>
