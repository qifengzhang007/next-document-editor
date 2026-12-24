import type { InjectionKey } from 'vue';
import { ComponentType } from '../types/article';
import type { ComponentProps, NoteItem, NoteListProps, RichTextProps } from '../types/article';

/** 推断/未核实说明宿主（由编辑器 provide，负责说明查询与新增落库） */
export interface NoteHost {
  getNotes(): NoteItem[];
  ensureNote(draft: Omit<NoteItem, 'id'> & { id?: string }): string;
}

export const NOTE_HOST_KEY: InjectionKey<NoteHost> = Symbol('note-host');

/** 按组件顺序收集全篇 NoteList.items，并按 id 首次出现去重 */
export function collectArticleNotes(components: ComponentProps[]): NoteItem[] {
  const result: NoteItem[] = [];
  const seen = new Set<string>();
  const visit = (list: ComponentProps[]) => {
    for (const component of list) {
      if (!component) continue;
      if (component.type === ComponentType.NoteList) {
        const items = (component as NoteListProps).items ?? [];
        for (const item of items) {
          if (!item || !item.id || seen.has(item.id)) continue;
          seen.add(item.id);
          result.push(item);
        }
      }
      if (component.type === ComponentType.RichText) {
        const embeds = (component as RichTextProps).embeds;
        if (Array.isArray(embeds) && embeds.length > 0) visit(embeds);
      }
    }
  };
  visit(components ?? []);
  return result;
}

/** 说明全局编号 Map（1..N，按传入 notes 顺序） */
export function getNoteNumberMap(notes: NoteItem[]): Map<string, number> {
  const map = new Map<string, number>();
  (notes ?? []).forEach((note, index) => {
    if (note && note.id && !map.has(note.id)) map.set(note.id, index + 1);
  });
  return map;
}

/** 角标短标签：优先自定义 label，其次按 kind 回退「推断」/「未核实」 */
export function getNoteShortLabel(item: NoteItem): string {
  const custom = typeof item?.label === 'string' ? item.label.trim() : '';
  if (custom) return custom;
  return item?.kind === 'inference' ? '推断' : '未核实';
}

interface NoteRenderContext {
  byId: Map<string, NoteItem>;
  numberMap: Map<string, number>;
}

function createContext(notes: NoteItem[]): NoteRenderContext {
  const list = notes ?? [];
  const byId = new Map<string, NoteItem>();
  for (const note of list) {
    if (note && note.id && !byId.has(note.id)) byId.set(note.id, note);
  }
  return { byId, numberMap: getNoteNumberMap(list) };
}

function computeNoteState(
  noteId: string,
  ctx: NoteRenderContext,
): { text: string; kindClass: string; dangling: boolean; title: string } {
  const note = noteId ? ctx.byId.get(noteId) : undefined;
  const num = noteId ? ctx.numberMap.get(noteId) : undefined;
  if (note && num !== undefined) {
    const shortLabel = getNoteShortLabel(note);
    return {
      text: `[${shortLabel} ${num}]`,
      kindClass: note.kind === 'inference' ? 'is-inference' : 'is-unverified',
      dangling: false,
      title: `${shortLabel} ${num}${note.content ? `：${note.content.slice(0, 80)}` : ''}`,
    };
  }
  return {
    text: '[!]',
    kindClass: '',
    dangling: true,
    title: '对应推断/未核实说明已删除',
  };
}

function applyNoteStateToDom(el: Element, ctx: NoteRenderContext): void {
  const id = (el as HTMLElement).dataset?.noteId ?? '';
  const state = computeNoteState(id, ctx);
  if (el.textContent !== state.text) el.textContent = state.text;
  if (!el.classList.contains('rich-text-note')) el.classList.add('rich-text-note');
  el.classList.remove('is-inference', 'is-unverified', 'is-dangling');
  if (state.kindClass) el.classList.add(state.kindClass);
  if (state.dangling) el.classList.add('is-dangling');
  el.setAttribute('title', state.title);
  el.setAttribute('contenteditable', 'false');
}

/** 构建一个正文说明角标 DOM（调用方负责插入与后续 syncNoteDom） */
export function createNoteSupElement(noteId: string, notes: NoteItem[]): HTMLElement {
  const sup = document.createElement('sup');
  sup.className = 'rich-text-note';
  sup.dataset.noteId = noteId;
  sup.setAttribute('contenteditable', 'false');
  applyNoteStateToDom(sup, createContext(notes));
  return sup;
}

function readNoteTagAttr(tagHtml: string, attr: string): string | null {
  const re = new RegExp(`${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i');
  const match = tagHtml.match(re);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? '';
}

function removeNoteTagAttr(tagHtml: string, attr: string): string {
  const re = new RegExp(`\\s+${attr}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>"']+))?`, 'gi');
  return tagHtml.replace(re, '');
}

function setNoteTagAttr(tagHtml: string, attr: string, value: string): string {
  const stripped = removeNoteTagAttr(tagHtml, attr);
  const escaped = value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return stripped.replace(/\/?>$/, (end) => ` ${attr}="${escaped}"${end}`);
}

/** 离屏刷新 HTML 字符串中的说明角标（支持无 DOM 的 Node 环境正则回退） */
export function normalizeNoteHtml(html: string, notes: NoteItem[]): string {
  if (!html || !html.includes('data-note-id')) return html || '';
  const ctx = createContext(notes);
  if (typeof document !== 'undefined') {
    const container = document.createElement('div');
    container.innerHTML = html;
    container.querySelectorAll('sup[data-note-id], .rich-text-note[data-note-id]').forEach((sup) => {
      applyNoteStateToDom(sup, ctx);
    });
    return container.innerHTML;
  }
  return html.replace(
    /<sup\b([^>]*)>([\s\S]*?)<\/sup\s*>/gi,
    (fullMatch: string, attrs: string) => {
      const openTag = `<sup${attrs}>`;
      const noteId = readNoteTagAttr(openTag, 'data-note-id');
      if (noteId === null) return fullMatch;
      const state = computeNoteState(noteId, ctx);
      let nextTag = setNoteTagAttr(openTag, 'contenteditable', 'false');
      const cls = readNoteTagAttr(nextTag, 'class') || '';
      const classList = cls
        .split(/\s+/)
        .filter((c) => c && c !== 'is-inference' && c !== 'is-unverified' && c !== 'is-dangling');
      if (!classList.includes('rich-text-note')) classList.push('rich-text-note');
      if (state.kindClass) classList.push(state.kindClass);
      if (state.dangling) classList.push('is-dangling');
      nextTag = setNoteTagAttr(nextTag, 'class', classList.join(' '));
      nextTag = setNoteTagAttr(nextTag, 'title', state.title);
      return `${nextTag}${state.text}</sup>`;
    },
  );
}

/** 同步已渲染 DOM 中的说明角标编号/类型/断链状态（不触发 input 事件） */
export function syncNoteDom(root: HTMLElement | null, notes: NoteItem[]): void {
  if (!root) return;
  const ctx = createContext(notes);
  root.querySelectorAll('sup[data-note-id], .rich-text-note[data-note-id]').forEach((sup) => {
    applyNoteStateToDom(sup, ctx);
  });
}
