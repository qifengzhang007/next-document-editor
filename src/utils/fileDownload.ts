/**
 * 浏览器文件下载共享工具（Blob + ObjectURL + 临时 <a download>）
 */

/** 清理 Windows / 浏览器不允许的文件名字符与控制字符 */
function sanitizeDownloadFilename(filename: string, fallback: string): string {
  const cleaned = String(filename ?? '')
    .replace(/[\/\\?%*:|"<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned || fallback;
}

/** 触发浏览器下载文本内容 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeDownloadFilename(filename, 'download.txt');
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // 延迟回收 ObjectURL，避免部分浏览器同步 revoke 导致下载失败
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** 触发浏览器下载格式化 JSON 文件（默认文件名 article.json） */
export function downloadJsonFile(data: unknown, filename?: string): void {
  const targetName =
    filename && filename.trim().length > 0 ? filename : 'article.json';
  downloadTextFile(
    JSON.stringify(data, null, 2),
    targetName,
    'application/json;charset=utf-8',
  );
}
