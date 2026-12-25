<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { ElMessageBox } from 'element-plus';
import { ArrowDown, Plus, Postcard, Setting } from '@element-plus/icons-vue';
import type { ArticlePage } from '../../types/article';

type PageMenuCommand = 'rename' | 'duplicate' | 'moveLeft' | 'moveRight' | 'settings' | 'delete';

interface PageMenuItem {
  command: PageMenuCommand;
  label: string;
  disabled?: boolean;
  divided?: boolean;
  danger?: boolean;
}

const props = defineProps<{
  pages: ArticlePage[];
  activePageId: string;
  cover?: ArticlePage | null;
}>();

const emit = defineEmits<{
  select: [pageId: string];
  add: [];
  createCover: [];
  removeCover: [];
  rename: [pageId: string, title: string];
  duplicate: [pageId: string];
  move: [pageId: string, direction: -1 | 1];
  remove: [pageId: string];
  settings: [pageId: string];
}>();

const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  pageId: '',
});

function closeContextMenu(): void {
  contextMenu.value.visible = false;
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeContextMenu();
}

onMounted(() => {
  window.addEventListener('click', closeContextMenu);
  window.addEventListener('blur', closeContextMenu);
  window.addEventListener('resize', closeContextMenu);
  window.addEventListener('keydown', handleWindowKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('click', closeContextMenu);
  window.removeEventListener('blur', closeContextMenu);
  window.removeEventListener('resize', closeContextMenu);
  window.removeEventListener('keydown', handleWindowKeydown);
});

function menuItemsFor(pageId: string): PageMenuItem[] {
  const index = props.pages.findIndex((page) => page.id === pageId);
  return [
    { command: 'rename', label: '重命名页标题' },
    { command: 'duplicate', label: '复制当前页' },
    { command: 'moveLeft', label: '左移', disabled: index <= 0 },
    {
      command: 'moveRight',
      label: '右移',
      disabled: index < 0 || index >= props.pages.length - 1,
    },
    { command: 'settings', label: '页面设置' },
    {
      command: 'delete',
      label: '删除页面',
      disabled: props.pages.length <= 1,
      divided: true,
      danger: true,
    },
  ];
}

function openContextMenu(event: MouseEvent, pageId: string): void {
  const menuWidth = 168;
  const menuHeight = 250;
  const x = Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8));
  const y = Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8));
  contextMenu.value = { visible: true, x, y, pageId };
}

async function promptRename(pageId: string): Promise<void> {
  const target = props.pages.find((page) => page.id === pageId);
  if (!target) return;
  try {
    const { value } = await ElMessageBox.prompt('请输入页面标题', '重命名页标题', {
      inputValue: target.title || '',
      inputPlaceholder: '留空显示为「未命名页面」',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: (val: string) => {
        const text = String(val ?? '').trim();
        return text.length <= 80 || '页面标题不能超过 80 个字符';
      },
    });
    const nextTitle = String(value ?? '').trim();
    if (nextTitle !== target.title) {
      emit('rename', pageId, nextTitle);
    }
  } catch {
    // 用户取消重命名
  }
}

function dispatchCommand(command: string, pageId: string): void {
  const pageIndex = props.pages.findIndex((page) => page.id === pageId);
  if (pageIndex < 0) return;
  switch (command as PageMenuCommand) {
    case 'rename':
      void promptRename(pageId);
      break;
    case 'duplicate':
      emit('duplicate', pageId);
      break;
    case 'moveLeft':
      if (pageIndex > 0) emit('move', pageId, -1);
      break;
    case 'moveRight':
      if (pageIndex < props.pages.length - 1) emit('move', pageId, 1);
      break;
    case 'settings':
      emit('settings', pageId);
      break;
    case 'delete':
      if (props.pages.length > 1) emit('remove', pageId);
      break;
    default:
      break;
  }
}

function runContextCommand(command: PageMenuCommand): void {
  const pageId = contextMenu.value.pageId;
  closeContextMenu();
  dispatchCommand(command, pageId);
}

function dispatchCoverCommand(command: string): void {
  if (!props.cover) return;
  if (command === 'settings') {
    emit('settings', props.cover.id);
  } else if (command === 'delete') {
    emit('removeCover');
  }
}
</script>

<template>
  <div class="page-tab-strip" @contextmenu.prevent.stop>
    <div class="page-tabs-scroll" @scroll="closeContextMenu">
      <div
        v-if="cover"
        class="page-tab-item cover-tab-item"
        :class="{ 'is-active': cover.id === activePageId }"
      >
        <button
          type="button"
          class="page-tab cover-page-tab"
          :class="{ 'is-active': cover.id === activePageId }"
          :data-page-id="cover.id"
          data-testid="cover-tab"
          title="封面图编辑区（与正文分开保存）"
          @click="emit('select', cover.id)"
        >
          封面图
        </button>
        <el-dropdown
          v-if="cover.id === activePageId"
          class="page-tab-dropdown"
          trigger="click"
          placement="bottom-start"
          @command="dispatchCoverCommand"
        >
          <button
            type="button"
            class="page-tab-caret"
            title="封面图菜单"
            aria-label="封面图菜单"
          >
            <el-icon><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="settings">封面尺寸设置</el-dropdown-item>
              <el-dropdown-item command="delete" divided class="page-menu-danger-item">
                删除封面图
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <div
        v-for="(page, index) in pages"
        :key="page.id"
        class="page-tab-item"
        :class="{ 'is-active': page.id === activePageId }"
      >
        <button
          type="button"
          class="page-tab"
          :class="{ 'is-active': page.id === activePageId }"
          :data-page-id="page.id"
          data-testid="page-tab"
          :title="`第 ${index + 1} 页 · ${page.title || '未命名页面'}`"
          @click="emit('select', page.id)"
          @contextmenu.prevent.stop="openContextMenu($event, page.id)"
        >
          {{ index + 1 }}
        </button>
        <el-dropdown
          v-if="page.id === activePageId"
          class="page-tab-dropdown"
          trigger="click"
          placement="bottom-start"
          @command="(command: string) => dispatchCommand(command, page.id)"
        >
          <button
            type="button"
            class="page-tab-caret"
            title="页面菜单（也可右键页签）"
            aria-label="页面菜单"
          >
            <el-icon><ArrowDown /></el-icon>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="item in menuItemsFor(page.id)"
                :key="item.command"
                :command="item.command"
                :disabled="item.disabled"
                :divided="item.divided"
                :class="{ 'page-menu-danger-item': item.danger }"
              >
                {{ item.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <button
        type="button"
        class="page-add-btn"
        data-testid="page-add-btn"
        aria-label="新增页面"
        title="新增页面"
        @click="emit('add')"
      >
        <el-icon><Plus /></el-icon>
      </button>
      <button
        type="button"
        class="cover-create-btn"
        data-testid="cover-create-btn"
        aria-label="新建封面图"
        title="新建封面图（默认竖屏 320×540）"
        @click="emit('createCover')"
      >
        <el-icon><Postcard /></el-icon>
        <span>新建封面图</span>
      </button>
    </div>

    <div class="page-tab-strip-right">
      <span class="page-count-text">共 {{ pages.length }} 页</span>
      <button
        type="button"
        class="page-settings-btn"
        aria-label="页面设置"
        title="页面设置"
        @click="emit('settings', activePageId)"
      >
        <el-icon><Setting /></el-icon>
      </button>
    </div>

    <!-- 右键菜单（与下拉菜单共用同一 command 分发逻辑） -->
    <Teleport to="body">
      <div
        v-if="contextMenu.visible"
        class="page-tab-context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        role="menu"
        @click.stop
        @contextmenu.prevent.stop
      >
        <button
          v-for="item in menuItemsFor(contextMenu.pageId)"
          :key="item.command"
          type="button"
          class="page-context-item"
          :class="{ 'is-danger': item.danger, 'is-divided': item.divided }"
          :disabled="item.disabled"
          role="menuitem"
          @click.stop="runContextCommand(item.command)"
        >
          {{ item.label }}
        </button>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.page-tab-strip {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  width: 100%;
  height: 36px;
  margin: 0;
  padding: 0 8px;
  box-sizing: border-box;
  background-color: #fff;
  border-bottom: 1px solid #e5e7eb;
  user-select: none;
  z-index: 20;
}

.page-tabs-scroll {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  white-space: nowrap;
  scrollbar-width: thin;
}

.page-tabs-scroll::-webkit-scrollbar {
  height: 3px;
}

.page-tabs-scroll::-webkit-scrollbar-thumb {
  background-color: #d1d5db;
  border-radius: 3px;
}

.page-tab-item {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  height: 28px;
  border-radius: 5px;
}

.page-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  min-width: 34px;
  height: 28px;
  padding: 0;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  color: #4b5563;
  cursor: pointer;
  background-color: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 5px;
  box-sizing: border-box;
  transition:
    background-color 0.15s,
    color 0.15s,
    border-color 0.15s;
}

.page-tab:hover {
  color: #2f6bff;
  background-color: #f0f5ff;
  border-color: #c9d8ff;
}

.page-tab.is-active {
  color: #2f6bff;
  background-color: #eaf1ff;
  border-color: #2f6bff;
  box-shadow: 0 1px 3px rgba(47, 107, 255, 0.16);
}

.page-tab-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 28px;
  margin-left: 1px;
  padding: 0;
  font-size: 12px;
  color: #6b7280;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;
}

.page-tab-caret:hover {
  color: #2f6bff;
  background-color: #eef4ff;
}

.page-add-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin-left: 2px;
  padding: 0;
  font-size: 15px;
  color: #4b5563;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid transparent;
  border-radius: 5px;
  transition:
    background-color 0.15s,
    color 0.15s,
    border-color 0.15s;
}

.page-add-btn:hover {
  color: #2f6bff;
  background-color: #f0f5ff;
  border-color: #d8e4ff;
}

.cover-page-tab {
  width: auto;
  min-width: 58px;
  padding: 0 10px;
}

.cover-create-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  margin-left: 4px;
  padding: 0 8px;
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  color: #4b5563;
  white-space: nowrap;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 5px;
  transition:
    background-color 0.15s,
    color 0.15s,
    border-color 0.15s;
}

.cover-create-btn:hover {
  color: #2f6bff;
  background-color: #f0f5ff;
  border-color: #c9d8ff;
}

.page-tab-strip-right {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  padding-left: 8px;
}

.page-count-text {
  font-size: 11px;
  color: #9099ad;
  white-space: nowrap;
}

.page-settings-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  font-size: 15px;
  color: #4b5563;
  cursor: pointer;
  background-color: transparent;
  border: 1px solid transparent;
  border-radius: 5px;
}

.page-settings-btn:hover {
  color: #2f6bff;
  background-color: #f0f5ff;
  border-color: #d8e4ff;
}
</style>

<style>
.page-tab-context-menu {
  position: fixed;
  z-index: 30000;
  display: flex;
  flex-direction: column;
  min-width: 156px;
  padding: 5px;
  background-color: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
  box-sizing: border-box;
}

.page-tab-context-menu .page-context-item {
  display: flex;
  align-items: center;
  width: 100%;
  height: 32px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1;
  color: #374151;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 5px;
  box-sizing: border-box;
}

.page-tab-context-menu .page-context-item:hover:not(:disabled) {
  color: #2f6bff;
  background-color: #f0f5ff;
}

.page-tab-context-menu .page-context-item:disabled {
  color: #b8becb;
  cursor: not-allowed;
}

.page-tab-context-menu .page-context-item.is-divided {
  margin-top: 4px;
  border-top: 1px solid #eef1f6;
  border-radius: 0 0 5px 5px;
}

.page-tab-context-menu .page-context-item.is-danger:not(:disabled) {
  color: #dc2626;
}

.page-tab-context-menu .page-context-item.is-danger:hover:not(:disabled) {
  background-color: #fef2f2;
}

.page-menu-danger-item:not(.is-disabled) {
  color: #dc2626 !important;
}
</style>
