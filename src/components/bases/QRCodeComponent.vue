<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue';
import QRCode from 'qrcode';
import type { QRCodeProps } from '../../types/article';

const props = defineProps<{
  component: QRCodeProps;
  readonly?: boolean;
}>();

const qrDataUrl = ref('');
const logoFailed = ref(false);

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

function handleLogoError(): void {
  logoFailed.value = true;
}

function handleDownload(): void {
  if (!qrDataUrl.value) {
    return;
  }
  const link = document.createElement('a');
  link.href = qrDataUrl.value;
  link.download = 'qrcode.png';
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

onMounted(generateQR);
watch(() => [props.component.url, props.component.size, props.component.color, props.component.bgColor], generateQR);
watch(() => props.component.logo, () => {
  logoFailed.value = false;
});
</script>

<template>
  <div
    class="qrcode-component"
    :style="{
      width: '100%',
      height: 'auto',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    }"
  >
    <div
      class="qrcode-image-wrap"
      :style="{
        position: 'relative',
        display: 'inline-block',
        width: `${component.size}px`,
        height: `${component.size}px`,
        flexShrink: 0,
      }"
    >
      <img
        v-if="qrDataUrl"
        class="qrcode-image"
        :src="qrDataUrl"
        :alt="'二维码: ' + component.url"
        :width="component.size"
        :height="component.size"
        :style="{
          display: 'block',
          width: `${component.size}px`,
          height: `${component.size}px`,
          borderRadius,
          backgroundColor: component.bgColor || '#FFFFFF',
        }"
      />
      <div
        v-else
        class="qrcode-placeholder"
        :style="{
          borderRadius,
        }"
      >
        请输入链接地址
      </div>
      <div
        v-if="component.logo && !logoFailed"
        class="qrcode-logo-wrap"
        :style="{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          padding: '6%',
          width: '24%',
          height: '24%',
          boxSizing: 'border-box',
          background: component.bgColor || '#fff',
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 0 2px rgba(255,255,255,0.8)',
        }"
      >
        <img
          :src="component.logo"
          :alt="'二维码 logo'"
          :style="{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }"
          @error="handleLogoError"
        />
      </div>
    </div>

    <div
      v-if="component.caption"
      class="qrcode-caption"
      :style="{
        marginTop: '8px',
        fontSize: '13px',
        color: 'var(--article-ink, #303133)',
        textAlign: 'center',
        lineHeight: '1.5',
      }"
    >
      {{ component.caption }}
    </div>

    <button
      v-if="component.downloadable"
      type="button"
      class="qrcode-download-btn export-hide rich-text-no-drag"
      @click.stop="handleDownload"
      @mousedown.stop
    >
      下载二维码
    </button>
  </div>
</template>

<style scoped>
.qrcode-component {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.qrcode-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background-color: #f5f7fa;
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #909399;
  font-size: 12px;
  text-align: center;
}

.qrcode-caption {
  max-width: 100%;
  margin-top: 8px;
  color: var(--article-ink, #303133);
  font-size: 13px;
  line-height: 1.5;
  text-align: center;
  word-break: break-word;
}

.qrcode-download-btn {
  margin-top: 10px;
  padding: 4px 12px;
  color: var(--article-accent, #2f6bff);
  font-size: 12px;
  line-height: 1.4;
  background-color: #ffffff;
  border: 1px solid var(--article-accent, #2f6bff);
  border-radius: 4px;
  cursor: pointer;
}

.qrcode-download-btn:hover {
  opacity: 0.88;
}

img {
  display: block;
}
</style>
