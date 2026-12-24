<script setup lang="ts">
import { computed, ref } from 'vue';
import { FolderOpened, Plus } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { LOCAL_DEMO_IMAGES, readAudioFileAsDataUrl, readImageFileAsDataUrl, readVideoFileAsDataUrl } from '../../utils/localMedia';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    mediaType?: 'image' | 'video' | 'audio';
    /** 仅用于向多值字段追加资源（隐藏 URL 输入框，选中后触发 picked） */
    appendOnly?: boolean;
  }>(),
  {
    modelValue: '',
    placeholder: '支持网络 URL 或选择本地文件',
    mediaType: 'image',
    appendOnly: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  picked: [value: string];
}>();

const fileInputRef = ref<HTMLInputElement | null>(null);
const loading = ref(false);
const demoPopoverVisible = ref(false);

const accept = computed(() =>
  props.mediaType === 'video' ? 'video/*' : props.mediaType === 'audio' ? 'audio/*' : 'image/*',
);
const isEmbedded = computed(() => (props.modelValue ?? '').startsWith('data:'));
const mediaLabel = computed(() =>
  props.mediaType === 'video' ? '视频' : props.mediaType === 'audio' ? '音频' : '图片',
);
const embeddedHint = computed(() => {
  const len = (props.modelValue ?? '').length;
  const kb = Math.max(1, Math.round((len * 3) / 4 / 1024));
  return `已内嵌本地${mediaLabel.value}（约 ${kb} KB），可直接预览与导出`;
});

function applyPicked(url: string): void {
  if (!props.appendOnly) {
    emit('update:modelValue', url);
  }
  emit('picked', url);
}

function triggerLocalFile(): void {
  fileInputRef.value?.click();
}

async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  loading.value = true;
  try {
    const url = props.mediaType === 'video'
      ? await readVideoFileAsDataUrl(file)
      : props.mediaType === 'audio'
        ? await readAudioFileAsDataUrl(file)
        : await readImageFileAsDataUrl(file);
    applyPicked(url);
    ElMessage.success('本地文件已载入');
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '本地文件读取失败');
  } finally {
    loading.value = false;
  }
}

function selectDemoAsset(url: string): void {
  applyPicked(url);
  demoPopoverVisible.value = false;
}
</script>

<template>
  <div class="media-url-picker">
    <template v-if="!appendOnly">
      <el-input
        v-if="!isEmbedded"
        :model-value="modelValue"
        :placeholder="placeholder"
        clearable
        @update:model-value="(value: string) => emit('update:modelValue', value)"
      />
      <div v-else class="embedded-file-bar">
        <img
          v-if="mediaType === 'image'"
          class="embedded-thumb"
          :src="modelValue"
          alt=""
        />
        <span class="embedded-text">{{ embeddedHint }}</span>
        <el-button link type="danger" size="small" @click="emit('update:modelValue', '')">清除</el-button>
      </div>
    </template>

    <div class="media-url-actions" :class="{ 'is-append-only': appendOnly }">
      <el-button size="small" :loading="loading" @click="triggerLocalFile">
        <el-icon><Plus /></el-icon>
        <span>选择本地{{ mediaLabel }}</span>
      </el-button>

      <el-popover
        v-if="mediaType === 'image' && LOCAL_DEMO_IMAGES.length > 0"
        v-model:visible="demoPopoverVisible"
        placement="bottom-start"
        width="292"
        trigger="click"
      >
        <template #reference>
          <el-button size="small">
            <el-icon><FolderOpened /></el-icon>
            <span>本地素材库</span>
          </el-button>
        </template>
        <div class="demo-asset-title">src/assets/demo-img（点击选用）</div>
        <div class="demo-asset-grid">
          <button
            v-for="asset in LOCAL_DEMO_IMAGES"
            :key="asset.url"
            type="button"
            class="demo-asset-item"
            :title="asset.name"
            @click="selectDemoAsset(asset.url)"
          >
            <img :src="asset.url" :alt="asset.name" />
            <span class="demo-asset-name">{{ asset.name }}</span>
          </button>
        </div>
      </el-popover>

      <input
        ref="fileInputRef"
        type="file"
        :accept="accept"
        style="display: none"
        @change="handleFileChange"
      >
    </div>
  </div>
</template>

<style scoped>
.media-url-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.media-url-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.media-url-actions .el-button + .el-button {
  margin-left: 0;
}

.embedded-file-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 5px 8px;
  background-color: #f0f7ff;
  border: 1px solid #c3d4ff;
  border-radius: 4px;
  box-sizing: border-box;
}

.embedded-thumb {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 3px;
}

.embedded-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 11px;
  color: #2f6bff;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.demo-asset-title {
  margin-bottom: 8px;
  font-size: 12px;
  color: #606266;
}

.demo-asset-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  max-height: 280px;
  overflow-y: auto;
}

.demo-asset-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 4px;
  cursor: pointer;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  transition: border-color 0.2s;
}

.demo-asset-item:hover {
  border-color: #409eff;
}

.demo-asset-item img {
  width: 100%;
  height: 56px;
  object-fit: cover;
  background: #f5f7fa;
  border-radius: 4px;
}

.demo-asset-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  color: #303133;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
