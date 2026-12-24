/** 本地图片与本地素材库支持工具：统一转为可持久化、可导出的 URL/DataURL 字符串 */

export interface LocalDemoAsset {
  name: string;
  url: string;
}

/** 扫描 src/assets/demo-img 下的本地演示素材（构建后由 Vite 自动内联/哈希为同源资源） */
const demoModules = import.meta.glob('../assets/demo-img/**/*.{png,jpg,jpeg,gif,svg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export const LOCAL_DEMO_IMAGES: LocalDemoAsset[] = Object.entries(demoModules)
  .map(([path, url]) => {
    const fileName = path.split('/').pop() ?? path;
    return { name: fileName.replace(/\.[^.]+$/, ''), url };
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('文件读取失败，请重试'));
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('文件内容解析失败'));
      }
    };
    reader.readAsDataURL(file);
  });
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败，请选择常见图片格式（JPG/PNG/WebP/SVG/GIF）'));
    img.src = url;
  });
}

/**
 * 读取本地图片文件并转为可存入 localStorage 的 DataURL：
 * - 小图（<=350KB 且尺寸适中）、SVG、GIF 动图原样保留，避免压缩破坏矢量/透明度/动效；
 * - 大图等比缩小至最长边 1600px 并编码为 WebP（不支持 WebP 的环境回退 JPEG/PNG）。
 */
export async function readImageFileAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件（JPG/PNG/WebP/SVG/GIF）');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('图片超过 20MB，请先压缩后再选择');
  }
  const rawUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return rawUrl;
  }
  const img = await loadImageFromUrl(rawUrl);
  const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
  if (file.size <= 350 * 1024 && maxSide <= 1600) {
    return rawUrl;
  }
  const scale = Math.min(1, 1600 / Math.max(1, maxSide));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawUrl;
  }
  ctx.drawImage(img, 0, 0, width, height);
  let compressed = canvas.toDataURL('image/webp', 0.85);
  if (!compressed.startsWith('data:image/webp')) {
    compressed = file.type === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.85);
  }
  // 若压缩后反而更大（极小尺寸图），保留原图
  return compressed.length < rawUrl.length ? compressed : rawUrl;
}

/**
 * 读取本地视频文件为 DataURL。
 * 受浏览器 localStorage 容量限制（文章以 JSON 保存在 localStorage），仅支持不超过 2.5MB 的小视频片段；
 * 更大的视频建议压缩后上传或填写网络视频 URL。
 */
export async function readVideoFileAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('video/')) {
    throw new Error('请选择视频文件（如 MP4/WebM）');
  }
  if (file.size > 2.5 * 1024 * 1024) {
    throw new Error('本地视频超过 2.5MB，内嵌后将超出浏览器 localStorage 保存上限；请压缩视频片段或填写网络视频链接');
  }
  return readFileAsDataUrl(file);
}

/**
 * 读取本地音频文件为 DataURL。
 * 受浏览器 localStorage 容量限制，仅支持不超过 2.5MB 的音频片段；更大音频建议使用网络 URL。
 */
export async function readAudioFileAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('audio/')) {
    throw new Error('请选择音频文件（如 MP3/WAV/OGG/M4A）');
  }
  if (file.size > 2.5 * 1024 * 1024) {
    throw new Error('本地音频超过 2.5MB，内嵌后将超出浏览器 localStorage 保存上限；请压缩音频或填写网络音频链接');
  }
  return readFileAsDataUrl(file);
}
