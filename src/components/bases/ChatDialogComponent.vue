<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type {
  ChatDialogMessage,
  ChatDialogMessageType,
  ChatDialogProps,
  ChatDialogTheme,
} from '../../types/article';

const props = defineProps<{
  component: ChatDialogProps;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  autoHeight: [height: number];
}>();

interface TextSegment {
  text: string;
  kind: 'text' | 'bold' | 'code';
}

interface ContentBlock {
  key: string;
  kind: 'paragraph' | 'bullet' | 'ordered' | 'heading' | 'code';
  marker?: string;
  segments: TextSegment[];
  code?: string;
  language?: string;
}

const rootRef = ref<HTMLElement | null>(null);
const failedImages = ref<Set<string>>(new Set());
const activeVoiceId = ref('');
let resizeObserver: ResizeObserver | null = null;
let voiceTimer: ReturnType<typeof setTimeout> | null = null;
let lastMeasuredHeight = 0;

const messages = computed(() => (Array.isArray(props.component.messages) ? props.component.messages : []));
const theme = computed<ChatDialogTheme>(() => {
  const value = props.component.theme;
  return value === 'dark' || value === 'wechat' ? value : 'light';
});

const themeDefaults = computed(() => {
  if (theme.value === 'dark') {
    return {
      chatBg: '#0f172a',
      headerBg: '#182235',
      border: '#2b374d',
      muted: '#94a3b8',
      text: '#e5e7eb',
      selfBg: props.component.accentColor || '#3b82f6',
      otherBg: '#1e293b',
      otherText: '#e5e7eb',
      selfText: '#ffffff',
    };
  }
  if (theme.value === 'wechat') {
    return {
      chatBg: '#f1f2f4',
      headerBg: '#f8f9fa',
      border: '#e5e7eb',
      muted: '#8b93a1',
      text: '#1f2328',
      selfBg: '#95ec69',
      otherBg: '#ffffff',
      otherText: '#1f2328',
      selfText: '#17210f',
    };
  }
  return {
    chatBg: '#f6f8fc',
    headerBg: '#ffffff',
    border: '#e6eaf2',
    muted: '#86909c',
    text: '#1f2937',
    selfBg: props.component.accentColor || '#2f6bff',
    otherBg: '#ffffff',
    otherText: '#1f2937',
    selfText: '#ffffff',
  };
});

function readableTextColor(background: string, fallback: string): string {
  const hex = background.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return fallback;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.64 ? '#17210f' : '#ffffff';
}

const selfBubbleColor = computed(() => props.component.selfBubbleColor || themeDefaults.value.selfBg);
const selfBubbleTextColor = computed(() =>
  readableTextColor(selfBubbleColor.value, themeDefaults.value.selfText),
);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, num));
}

const rootStyle = computed<CSSProperties>(() => {
  const defaults = themeDefaults.value;
  const avatarW = clampNumber(props.component.avatarWidth, 12, 200, 38);
  const avatarH = clampNumber(props.component.avatarHeight, 12, 200, 38);
  return {
    '--cd-accent': props.component.accentColor || 'var(--article-accent, #2f6bff)',
    '--cd-chat-bg': props.component.chatBackgroundColor || defaults.chatBg,
    '--cd-header-bg': defaults.headerBg,
    '--cd-border': defaults.border,
    '--cd-muted': defaults.muted,
    '--cd-text': defaults.text,
    '--cd-self-bg': selfBubbleColor.value,
    '--cd-self-text': selfBubbleTextColor.value,
    '--cd-other-bg': props.component.otherBubbleColor || defaults.otherBg,
    '--cd-other-text': props.component.otherBubbleColor
      ? readableTextColor(props.component.otherBubbleColor, defaults.otherText)
      : defaults.otherText,
    '--cd-avatar-width': `${avatarW}px`,
    '--cd-avatar-height': `${avatarH}px`,
    '--cd-avatar-radius': `${clampNumber(props.component.avatarRadius, 0, 100, 25)}%`,
    '--cd-avatar-font': `${clampNumber(Math.round(Math.min(avatarW, avatarH) * 0.4), 10, 48, 15)}px`,
    '--cd-radius': `${Math.max(0, props.component.bubbleRadius ?? 12)}px`,
    '--cd-bubble-max': `${Math.min(92, Math.max(30, props.component.bubbleMaxWidth ?? 72))}%`,
    '--cd-font-size': `${Math.min(24, Math.max(11, props.component.fontSize ?? 14))}px`,
    '--cd-gap': `${Math.max(4, props.component.messageGap ?? 16)}px`,
  } as CSSProperties;
});

const headerAvatars = computed(() => {
  const result: Array<{ key: string; name: string; avatar: string; color: string }> = [];
  const seen = new Set<string>();
  for (const msg of messages.value) {
    if (resolveDirection(msg) === 'center') continue;
    const name = messageSender(msg) || '成员';
    if (seen.has(name)) continue;
    seen.add(name);
    result.push({
      key: `${msg.id}_${name}`,
      name,
      avatar: msg.avatar || '',
      color: msg.avatarColor || avatarPaletteColor(name),
    });
    if (result.length >= 3) break;
  }
  return result;
});

function resolveDirection(msg: ChatDialogMessage): 'left' | 'right' | 'center' {
  if (msg.role === 'system' || msg.side === 'center') return 'center';
  if (msg.side === 'left' || msg.side === 'right') return msg.side;
  return msg.role === 'user' ? 'right' : 'left';
}

function messageKind(msg: ChatDialogMessage): ChatDialogMessageType {
  if (msg.type === 'image' || msg.imageUrl) return 'image';
  if (msg.type === 'voice') return 'voice';
  if (msg.type === 'file') return 'file';
  return 'text';
}

function messageSender(msg: ChatDialogMessage): string {
  return (msg.senderName || msg.sender || (msg.role === 'user' ? '我' : '对方')).trim();
}

function messageText(msg: ChatDialogMessage): string {
  return msg.content || msg.text || '';
}

function messageTime(msg: ChatDialogMessage): string {
  return (msg.time || msg.timestamp || '').trim();
}

function avatarPaletteColor(name: string): string {
  const palette = ['#5b7cfa', '#0f9f8f', '#e07a5f', '#8b5cf6', '#d97706', '#3b82f6'];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}

function avatarInitial(name: string): string {
  const clean = name.trim();
  return clean ? Array.from(clean)[0].toUpperCase() : '?';
}

function imageKey(msg: ChatDialogMessage): string {
  return `image_${msg.id}_${msg.imageUrl || 'placeholder'}`;
}

function avatarKey(msg: ChatDialogMessage): string {
  return `avatar_${msg.id}_${msg.avatar || ''}`;
}

function handleImageError(msg: ChatDialogMessage): void {
  const next = new Set(failedImages.value);
  next.add(imageKey(msg));
  failedImages.value = next;
}

function handleAvatarError(msg: ChatDialogMessage): void {
  const next = new Set(failedImages.value);
  next.add(avatarKey(msg));
  failedImages.value = next;
}

function parseInline(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, index), kind: 'text' });
    }
    const token = match[0];
    if (token.startsWith('**')) {
      segments.push({ text: token.slice(2, -2), kind: 'bold' });
    } else {
      segments.push({ text: token.slice(1, -1), kind: 'code' });
    }
    lastIndex = index + token.length;
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), kind: 'text' });
  }
  return segments.length > 0 ? segments : [{ text, kind: 'text' }];
}

function parseBlocks(text: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let codeLines: string[] = [];
  let inCodeBlock = false;
  let language = '';

  const pushTextLine = (rawLine: string, lineIndex: number): void => {
    const line = rawLine.trim();
    if (!line) return;
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      blocks.push({
        key: `h_${lineIndex}`,
        kind: 'heading',
        segments: parseInline(heading[1]),
      });
      return;
    }
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      blocks.push({
        key: `b_${lineIndex}`,
        kind: 'bullet',
        marker: '•',
        segments: parseInline(bullet[1]),
      });
      return;
    }
    const ordered = line.match(/^(\d+)[.、)]\s+(.+)$/);
    if (ordered) {
      blocks.push({
        key: `o_${lineIndex}`,
        kind: 'ordered',
        marker: `${ordered[1]}.`,
        segments: parseInline(ordered[2]),
      });
      return;
    }
    blocks.push({
      key: `p_${lineIndex}`,
      kind: 'paragraph',
      segments: parseInline(rawLine.trimEnd()),
    });
  };

  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      if (!inCodeBlock) {
        codeLines = [];
        inCodeBlock = true;
        language = line.trim().slice(3).trim();
      } else {
        blocks.push({
          key: `code_${index}`,
          kind: 'code',
          code: codeLines.join('\n'),
          language,
          segments: [],
        });
        codeLines = [];
        inCodeBlock = false;
        language = '';
      }
      return;
    }
    if (inCodeBlock) codeLines.push(line);
    else pushTextLine(line, index);
  });

  if (inCodeBlock) {
    blocks.push({
      key: 'code_tail',
      kind: 'code',
      code: codeLines.join('\n'),
      language,
      segments: [],
    });
  }

  return blocks;
}

function formatDuration(value: number | undefined): string {
  return `${Math.max(1, Math.round(value || 1))}"`;
}

function toggleVoice(msg: ChatDialogMessage): void {
  if (voiceTimer) {
    clearTimeout(voiceTimer);
    voiceTimer = null;
  }
  if (activeVoiceId.value === msg.id) {
    activeVoiceId.value = '';
    return;
  }
  activeVoiceId.value = msg.id;
  voiceTimer = setTimeout(() => {
    activeVoiceId.value = '';
    voiceTimer = null;
  }, Math.min(6000, Math.max(1200, (msg.duration || 3) * 250)));
}

function measureHeight(): void {
  const root = rootRef.value;
  if (!root) return;
  const height = Math.ceil(root.getBoundingClientRect().height);
  if (height > 0 && Math.abs(height - lastMeasuredHeight) >= 1) {
    lastMeasuredHeight = height;
    emit('autoHeight', height);
  }
}

onMounted(() => {
  nextTick(() => {
    measureHeight();
    if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
      resizeObserver = new ResizeObserver(() => measureHeight());
      resizeObserver.observe(rootRef.value);
    }
  });
});

watch(
  () => props.component,
  () => {
    void nextTick(measureHeight);
  },
  { deep: true },
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (voiceTimer) clearTimeout(voiceTimer);
});
</script>

<template>
  <div
    ref="rootRef"
    class="chat-dialog-root"
    :class="[`is-${theme}`, { 'is-fixed-height': component.height > 0, 'is-readonly': readonly }]"
    :style="rootStyle"
  >
    <header v-if="component.showHeader !== false" class="cd-header">
      <span class="cd-back" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </span>
      <div v-if="headerAvatars.length" class="cd-header-avatars" aria-hidden="true">
        <span
          v-for="item in headerAvatars"
          :key="item.key"
          class="cd-header-avatar"
          :style="{ backgroundColor: item.color }"
        >
          <img v-if="item.avatar" :src="item.avatar" :alt="item.name" draggable="false" />
          <template v-else>{{ avatarInitial(item.name) }}</template>
        </span>
      </div>
      <div class="cd-header-copy">
        <div class="cd-title">{{ component.title || '聊天对话' }}</div>
        <div v-if="component.subtitle" class="cd-subtitle">
          <span class="cd-online-dot" aria-hidden="true" />
          {{ component.subtitle }}
        </div>
      </div>
      <span class="cd-more" aria-hidden="true">
        <i /><i /><i />
      </span>
    </header>

    <div class="cd-messages">
      <div v-if="messages.length === 0" class="cd-empty">
        <span class="cd-empty-icon">💬</span>
        <span>暂无对话内容</span>
        <small v-if="!readonly">可在右侧「聊天对话属性」中添加消息</small>
      </div>

      <template v-for="msg in messages" :key="msg.id">
        <div v-if="resolveDirection(msg) === 'center'" class="cd-system-row">
          <span class="cd-system-pill">{{ messageText(msg) || '系统消息' }}</span>
        </div>

        <div
          v-else
          class="cd-message-row"
          :class="[`is-${resolveDirection(msg)}`]"
        >
          <div
            v-if="component.showAvatar !== false"
            class="cd-avatar"
            :style="{ backgroundColor: msg.avatarColor || avatarPaletteColor(messageSender(msg)) }"
          >
            <img
              v-if="msg.avatar && !failedImages.has(avatarKey(msg))"
              :src="msg.avatar"
              :alt="messageSender(msg)"
              draggable="false"
              @error="handleAvatarError(msg)"
            />
            <span v-else>{{ avatarInitial(messageSender(msg)) }}</span>
          </div>
          <div v-else-if="component.showAvatar === false" class="cd-avatar-spacer" />

          <div class="cd-message-main">
            <div v-if="component.showSenderName !== false" class="cd-sender-line">
              <span class="cd-sender-name">{{ messageSender(msg) }}</span>
              <span v-if="msg.badge" class="cd-sender-badge">{{ msg.badge }}</span>
            </div>

            <div class="cd-bubble-line">
              <div
                class="cd-bubble"
                :class="[
                  `is-${resolveDirection(msg)}`,
                  `is-kind-${messageKind(msg)}`,
                  { 'is-voice-playing': activeVoiceId === msg.id },
                ]"
              >
                <div v-if="msg.replyTo" class="cd-quote">
                  <span class="cd-quote-bar" />
                  <span>{{ msg.replyTo }}</span>
                </div>

                <template v-if="messageKind(msg) === 'image'">
                  <div class="cd-image-wrap">
                    <img
                      v-if="msg.imageUrl && !failedImages.has(imageKey(msg))"
                      :src="msg.imageUrl"
                      :alt="msg.imageCaption || '聊天图片'"
                      draggable="false"
                      @error="handleImageError(msg)"
                    />
                    <div v-else class="cd-image-placeholder" aria-label="图片预览占位">
                      <svg viewBox="0 0 360 210" width="100%" height="100%" role="img" aria-label="数据趋势示意图">
                        <defs>
                          <linearGradient id="cd-chart-bg" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stop-color="#eef4ff" />
                            <stop offset="100%" stop-color="#e5f7f4" />
                          </linearGradient>
                        </defs>
                        <rect width="360" height="210" fill="url(#cd-chart-bg)" />
                        <rect x="22" y="20" width="120" height="10" rx="5" fill="#b9c8e8" />
                        <rect x="22" y="38" width="76" height="7" rx="3.5" fill="#d4def2" />
                        <line x1="34" y1="168" x2="332" y2="168" stroke="#cbd5e1" stroke-width="1.5" />
                        <rect x="48" y="116" width="32" height="52" rx="6" fill="#9bb9ff" />
                        <rect x="96" y="94" width="32" height="74" rx="6" fill="#80a4ff" />
                        <rect x="144" y="106" width="32" height="62" rx="6" fill="#9bb9ff" />
                        <rect x="192" y="70" width="32" height="98" rx="6" fill="#4f83f8" />
                        <rect x="240" y="52" width="32" height="116" rx="6" fill="#2f6bff" />
                        <path d="M64 105 C105 92, 135 110, 160 92 S235 48, 286 38" fill="none" stroke="#0f9f8f" stroke-width="4" stroke-linecap="round" />
                        <circle cx="64" cy="105" r="5" fill="#0f9f8f" />
                        <circle cx="160" cy="92" r="5" fill="#0f9f8f" />
                        <circle cx="286" cy="38" r="6" fill="#0f9f8f" />
                      </svg>
                    </div>
                  </div>
                  <div v-if="msg.imageCaption || messageText(msg)" class="cd-image-caption">
                    {{ msg.imageCaption || messageText(msg) }}
                  </div>
                </template>

                <template v-else-if="messageKind(msg) === 'voice'">
                  <button
                    type="button"
                    class="cd-voice-btn rich-text-no-drag"
                    :aria-label="`播放语音 ${formatDuration(msg.duration)}`"
                    @mousedown.stop
                    @click.stop="toggleVoice(msg)"
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
                    </svg>
                    <span class="cd-wave" aria-hidden="true">
                      <i /><i /><i /><i /><i />
                    </span>
                    <span class="cd-voice-duration">{{ formatDuration(msg.duration) }}</span>
                  </button>
                  <div v-if="messageText(msg)" class="cd-voice-transcript">
                    {{ messageText(msg) }}
                  </div>
                </template>

                <template v-else-if="messageKind(msg) === 'file'">
                  <component
                    :is="msg.fileUrl ? 'a' : 'div'"
                    :href="msg.fileUrl || undefined"
                    :target="msg.fileUrl ? '_blank' : undefined"
                    :rel="msg.fileUrl ? 'noopener noreferrer' : undefined"
                    class="cd-file-card rich-text-no-drag"
                    @mousedown.stop
                    @click.stop
                  >
                    <span class="cd-file-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                        <path d="M14 2v6h6M8 13h8M8 17h5" />
                      </svg>
                    </span>
                    <span class="cd-file-info">
                      <span class="cd-file-name">{{ msg.fileName || '未命名文件' }}</span>
                      <span class="cd-file-meta">{{ msg.fileSize || '文件附件' }}</span>
                    </span>
                    <span class="cd-file-arrow" aria-hidden="true">↗</span>
                  </component>
                  <div v-if="messageText(msg)" class="cd-file-caption">{{ messageText(msg) }}</div>
                </template>

                <div v-else class="cd-text-content">
                  <div
                    v-for="block in parseBlocks(messageText(msg))"
                    :key="block.key"
                    class="cd-content-block"
                    :class="[`is-${block.kind}`]"
                  >
                    <pre v-if="block.kind === 'code'" class="cd-code-block"><code>{{ block.code }}</code></pre>
                    <template v-else>
                      <span v-if="block.marker" class="cd-block-marker">{{ block.marker }}</span>
                      <span class="cd-block-text">
                        <span
                          v-for="(segment, segIndex) in block.segments"
                          :key="segIndex"
                          :class="{
                            'is-bold': segment.kind === 'bold',
                            'is-inline-code': segment.kind === 'code',
                          }"
                        >{{ segment.text }}</span>
                      </span>
                    </template>
                  </div>
                </div>
              </div>
            </div>

            <div class="cd-message-meta">
              <span v-if="component.showTimestamp !== false && messageTime(msg)" class="cd-time">
                {{ messageTime(msg) }}
              </span>
              <span v-if="msg.reaction" class="cd-reaction">{{ msg.reaction }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div v-if="component.footerNote" class="cd-footer-note">{{ component.footerNote }}</div>

    <div v-if="component.showInputBar" class="cd-input-bar">
      <span class="cd-input-action" aria-hidden="true">＋</span>
      <div class="cd-input-mock">{{ component.inputPlaceholder || '输入消息…' }}</div>
      <span class="cd-input-action" aria-hidden="true">☺</span>
      <span class="cd-send-btn">发送</span>
    </div>
  </div>
</template>

<style scoped>
.chat-dialog-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  color: var(--cd-text);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  line-height: 1.5;
  background: var(--cd-chat-bg);
  border: 1px solid var(--cd-border);
  border-radius: inherit;
  box-sizing: border-box;
  user-select: none;
}

.chat-dialog-root.is-readonly {
  user-select: text;
}

.chat-dialog-root.is-fixed-height {
  height: 100%;
}

.cd-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  min-height: 66px;
  padding: 12px 18px;
  background: var(--cd-header-bg);
  border-bottom: 1px solid var(--cd-border);
  box-sizing: border-box;
}

.cd-back {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  color: var(--cd-text);
  opacity: 0.8;
}

.cd-header-avatars {
  display: flex;
  flex-shrink: 0;
  padding-left: 4px;
}

.cd-header-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  margin-left: -7px;
  overflow: hidden;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  border: 2px solid var(--cd-header-bg);
  border-radius: 50%;
  box-sizing: border-box;
}

.cd-header-avatar:first-child {
  margin-left: 0;
}

.cd-header-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cd-header-copy {
  flex: 1;
  min-width: 0;
}

.cd-title {
  overflow: hidden;
  color: var(--cd-text);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cd-subtitle {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  overflow: hidden;
  color: var(--cd-muted);
  font-size: 11px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cd-online-dot {
  width: 6px;
  height: 6px;
  background: #22c55e;
  border-radius: 50%;
}

.cd-more {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
  align-items: center;
  padding: 6px 2px;
}

.cd-more i {
  width: 4px;
  height: 4px;
  background: var(--cd-muted);
  border-radius: 50%;
}

.cd-messages {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--cd-gap);
  min-height: 0;
  padding: 22px 20px;
  overflow-y: auto;
  background: var(--cd-chat-bg);
}

.chat-dialog-root.is-fixed-height .cd-messages {
  flex: 1 1 auto;
}

.cd-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 150px;
  padding: 24px;
  color: var(--cd-muted);
  font-size: 13px;
  text-align: center;
  border: 1px dashed var(--cd-border);
  border-radius: 12px;
}

.cd-empty-icon {
  font-size: 28px;
}

.cd-empty small {
  font-size: 11px;
  opacity: 0.8;
}

.cd-system-row {
  display: flex;
  justify-content: center;
  padding: 2px 0 4px;
}

.cd-system-pill {
  max-width: 86%;
  padding: 4px 11px;
  color: var(--cd-muted);
  font-size: 11px;
  line-height: 1.45;
  text-align: center;
  background: rgba(127, 139, 156, 0.12);
  border-radius: 999px;
}

.cd-message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.cd-message-row.is-right {
  flex-direction: row-reverse;
}

.cd-avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--cd-avatar-width, 38px);
  height: var(--cd-avatar-height, 38px);
  overflow: hidden;
  color: #ffffff;
  font-size: var(--cd-avatar-font, 15px);
  font-weight: 700;
  border-radius: var(--cd-avatar-radius, 25%);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
  user-select: none;
}

.cd-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cd-avatar-spacer {
  flex-shrink: 0;
  width: 0;
}

.cd-message-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: var(--cd-bubble-max);
}

.cd-message-row.is-right .cd-message-main {
  align-items: flex-end;
}

.cd-message-row.is-left .cd-message-main {
  align-items: flex-start;
}

.cd-sender-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  padding: 0 2px;
  color: var(--cd-muted);
  font-size: 11px;
  line-height: 1.3;
}

.cd-sender-name {
  overflow: hidden;
  max-width: 240px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cd-sender-badge {
  padding: 1px 5px;
  color: var(--cd-accent);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.4;
  background: rgba(47, 107, 255, 0.1);
  border-radius: 4px;
}

.cd-bubble-line {
  display: flex;
  max-width: 100%;
}

.cd-bubble {
  position: relative;
  max-width: 100%;
  min-width: 44px;
  padding: 10px 13px;
  font-size: var(--cd-font-size);
  line-height: 1.65;
  overflow-wrap: anywhere;
  box-sizing: border-box;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
}

.cd-bubble.is-left {
  color: var(--cd-other-text);
  background: var(--cd-other-bg);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: var(--cd-radius) var(--cd-radius) var(--cd-radius) 4px;
}

.cd-bubble.is-right {
  color: var(--cd-self-text);
  background: var(--cd-self-bg);
  border-radius: var(--cd-radius) 4px var(--cd-radius) var(--cd-radius);
}

.cd-bubble.is-kind-image {
  padding: 5px;
  overflow: hidden;
}

.cd-bubble.is-kind-file {
  padding: 12px 13px;
}

.cd-quote {
  display: flex;
  align-items: stretch;
  gap: 7px;
  margin-bottom: 8px;
  padding: 5px 8px;
  color: inherit;
  font-size: 11.5px;
  line-height: 1.45;
  background: rgba(127, 139, 156, 0.13);
  border-radius: 5px;
  opacity: 0.84;
}

.cd-quote-bar {
  flex-shrink: 0;
  width: 3px;
  background: currentColor;
  border-radius: 2px;
  opacity: 0.55;
}

.cd-image-wrap {
  width: min(300px, 100%);
  min-width: 210px;
  overflow: hidden;
  border-radius: calc(max(2px, var(--cd-radius) - 4px));
  background: #eef4ff;
}

.cd-image-wrap img {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: cover;
}

.cd-image-placeholder {
  aspect-ratio: 12 / 7;
}

.cd-image-caption {
  padding: 7px 7px 4px;
  font-size: 12px;
  line-height: 1.45;
}

.cd-voice-btn {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 126px;
  padding: 2px 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.cd-voice-duration {
  margin-left: auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.cd-wave {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
}

.cd-wave i {
  width: 3px;
  height: 9px;
  background: currentColor;
  border-radius: 2px;
  opacity: 0.85;
}

.cd-wave i:nth-child(2),
.cd-wave i:nth-child(4) {
  height: 16px;
}

.cd-wave i:nth-child(3) {
  height: 20px;
}

.is-voice-playing .cd-wave i {
  animation: cd-wave-pulse 0.7s ease-in-out infinite alternate;
}

.is-voice-playing .cd-wave i:nth-child(2) { animation-delay: 0.12s; }
.is-voice-playing .cd-wave i:nth-child(3) { animation-delay: 0.24s; }
.is-voice-playing .cd-wave i:nth-child(4) { animation-delay: 0.36s; }
.is-voice-playing .cd-wave i:nth-child(5) { animation-delay: 0.48s; }

@keyframes cd-wave-pulse {
  from { transform: scaleY(0.45); opacity: 0.5; }
  to { transform: scaleY(1.1); opacity: 1; }
}

.cd-voice-transcript {
  margin-top: 7px;
  padding-top: 7px;
  font-size: calc(var(--cd-font-size) - 1px);
  line-height: 1.55;
  border-top: 1px dashed rgba(148, 163, 184, 0.35);
  opacity: 0.88;
}

.cd-file-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 215px;
  max-width: 310px;
  color: inherit;
  text-decoration: none;
}

.cd-file-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 44px;
  color: #e05b4f;
  background: rgba(224, 91, 79, 0.12);
  border-radius: 8px;
}

.cd-file-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.cd-file-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cd-file-meta {
  margin-top: 2px;
  font-size: 11px;
  opacity: 0.7;
}

.cd-file-arrow {
  font-size: 13px;
  opacity: 0.55;
}

.cd-file-caption {
  margin-top: 8px;
  font-size: 12px;
  opacity: 0.85;
}

.cd-content-block {
  display: flex;
  align-items: flex-start;
  gap: 5px;
}

.cd-content-block + .cd-content-block {
  margin-top: 4px;
}

.cd-content-block.is-heading {
  margin-top: 4px;
  font-weight: 700;
}

.cd-block-marker {
  flex-shrink: 0;
  min-width: 12px;
  font-weight: 600;
  opacity: 0.85;
}

.cd-block-text {
  min-width: 0;
  white-space: pre-wrap;
}

.cd-block-text .is-bold {
  font-weight: 700;
}

.cd-block-text .is-inline-code {
  padding: 1px 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.9em;
  background: rgba(127, 139, 156, 0.16);
  border-radius: 4px;
}

.cd-code-block {
  width: 100%;
  margin: 0;
  padding: 10px 11px;
  overflow-x: auto;
  color: #e5edf9;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  background: #172033;
  border-radius: 7px;
  box-sizing: border-box;
}

.cd-code-block code {
  display: block;
  font: inherit;
  color: inherit;
  background: transparent;
  padding: 0;
  border-radius: 0;
  white-space: pre;
}

.cd-message-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  min-height: 0;
  margin-top: 4px;
  padding: 0 2px;
}

.cd-time {
  color: var(--cd-muted);
  font-size: 10px;
  line-height: 1.3;
}

.cd-reaction {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  color: var(--cd-accent);
  font-size: 11px;
  line-height: 1.5;
  background: var(--cd-other-bg);
  border: 1px solid var(--cd-border);
  border-radius: 999px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
}

.cd-footer-note {
  flex-shrink: 0;
  padding: 10px 18px;
  color: var(--cd-muted);
  font-size: 11px;
  text-align: center;
  background: var(--cd-header-bg);
  border-top: 1px solid var(--cd-border);
}

.cd-input-bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: var(--cd-header-bg);
  border-top: 1px solid var(--cd-border);
}

.cd-input-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  color: var(--cd-muted);
  font-size: 20px;
  line-height: 1;
}

.cd-input-mock {
  flex: 1;
  min-height: 34px;
  padding: 7px 12px;
  color: var(--cd-muted);
  font-size: 12px;
  background: var(--cd-other-bg);
  border: 1px solid var(--cd-border);
  border-radius: 8px;
  box-sizing: border-box;
}

.cd-send-btn {
  padding: 5px 11px;
  color: var(--cd-self-text);
  font-size: 12px;
  font-weight: 600;
  background: var(--cd-self-bg);
  border-radius: 7px;
}

@media (max-width: 520px) {
  .cd-messages {
    padding: 18px 13px;
  }

  .cd-header-avatars {
    display: none;
  }

  .cd-message-main {
    max-width: 80%;
  }
}

@media print {
  .chat-dialog-root,
  .chat-dialog-root.is-fixed-height,
  .cd-messages {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }
}
</style>
