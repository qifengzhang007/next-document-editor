import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    dedupe: ['vue'],
  },
  optimizeDeps: {
    // 预览页/编辑器在运行时才会加载这些依赖；若不预先预构建，Vite 会在浏览中途发现新依赖并
    // 触发重新预构建，期间依赖请求返回 504 (Outdated Optimize Dep)，导致 /preview 路由懒加载失败。
    include: [
      'vue',
      'vue-router',
      'element-plus',
      '@element-plus/icons-vue',
      '@relation-graph/vue',
      'html2canvas',
      'dompurify',
      'uuid',
      'qrcode',
      'echarts/core',
      'echarts/charts',
      'echarts/components',
      'echarts/features',
      'echarts/renderers',
      'highlight.js/lib/core',
      'highlight.js/lib/languages/bash',
      'highlight.js/lib/languages/css',
      'highlight.js/lib/languages/go',
      'highlight.js/lib/languages/java',
      'highlight.js/lib/languages/javascript',
      'highlight.js/lib/languages/json',
      'highlight.js/lib/languages/markdown',
      'highlight.js/lib/languages/plaintext',
      'highlight.js/lib/languages/python',
      'highlight.js/lib/languages/rust',
      'highlight.js/lib/languages/sql',
      'highlight.js/lib/languages/typescript',
      'highlight.js/lib/languages/xml',
      'highlight.js/lib/languages/yaml',
    ],
  },
})
