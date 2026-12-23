import type { Article, ArticleStatus } from '../types/article';

export type WorkflowAction = 'submit' | 'publish' | 'reject' | 'withdraw-review' | 'unpublish';

export const ARTICLE_STATUS_META: Record<
  ArticleStatus,
  { label: string; tagType: 'info' | 'warning' | 'success'; color: string }
> = {
  draft: { label: '草稿', tagType: 'info', color: '#64748b' },
  pending_review: { label: '待审核', tagType: 'warning', color: '#d97706' },
  published: { label: '已发布', tagType: 'success', color: '#16a34a' },
};

export function getArticleStatusMeta(
  status?: string,
): { label: string; tagType: 'info' | 'warning' | 'success'; color: string } {
  if (status === 'draft' || status === 'pending_review' || status === 'published') {
    return ARTICLE_STATUS_META[status];
  }
  return ARTICLE_STATUS_META.draft;
}

/**
 * 纯函数状态流转：深拷贝输入文章并返回新对象，不修改入参，也不直接操作存储。
 * 调用方负责在成功后调用 saveArticle 持久化。
 */
export function buildStatusTransition(
  article: Article,
  action: WorkflowAction,
  reviewComment?: string,
): Article {
  const next = JSON.parse(JSON.stringify(article)) as Article;
  const now = new Date().toISOString();

  switch (action) {
    case 'submit': {
      if (next.status !== 'draft') {
        throw new Error('仅草稿状态的文档可以提交审核');
      }
      next.status = 'pending_review';
      next.submittedAt = now;
      break;
    }
    case 'publish': {
      if (next.status !== 'pending_review') {
        throw new Error('请先提交审核，仅待审核状态的文档可以通过并发布');
      }
      next.status = 'published';
      next.reviewedAt = now;
      next.publishedAt = now;
      next.reviewComment = '';
      break;
    }
    case 'reject': {
      if (next.status !== 'pending_review') {
        throw new Error('仅待审核状态的文档可以驳回为草稿');
      }
      const comment = (reviewComment ?? '').trim();
      if (!comment) {
        throw new Error('驳回时必须填写非空的审核意见');
      }
      next.status = 'draft';
      next.reviewComment = comment;
      next.reviewedAt = now;
      delete next.publishedAt;
      break;
    }
    case 'withdraw-review': {
      if (next.status !== 'pending_review') {
        throw new Error('仅待审核状态的文档可以撤回送审');
      }
      next.status = 'draft';
      break;
    }
    case 'unpublish': {
      if (next.status !== 'published') {
        throw new Error('仅已发布状态的文档可以撤回发布');
      }
      next.status = 'draft';
      delete next.publishedAt;
      break;
    }
    default: {
      throw new Error('不支持的审核状态操作');
    }
  }

  next.updatedAt = now;
  return next;
}
