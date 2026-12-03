import { describe, expect, it } from 'vitest';
import { SAMPLE_STUDY } from '../../data/sampleStudy';
import type { Study } from '../../types/study';
import { buildDendrogram, computeStudyAnalytics, type DendrogramNode } from '../analytics';
import { parseImportedStudyJson } from '../storage';

function countLeaves(node: DendrogramNode | null): number {
  if (!node) return 0;
  if (!node.left && !node.right) return 1;
  return countLeaves(node.left ?? null) + countLeaves(node.right ?? null);
}

function assertBinaryTree(node: DendrogramNode | null): void {
  if (!node) return;
  const hasLeft = Boolean(node.left);
  const hasRight = Boolean(node.right);
  // Either a leaf (neither child) or an internal binary node (both children)
  expect(hasLeft).toBe(hasRight);
  if (node.left && node.right) {
    assertBinaryTree(node.left);
    assertBinaryTree(node.right);
  }
}

describe('computeStudyAnalytics', () => {
  it('returns 0 participants, 0% completion rate, and no fabricated data when responses are empty', () => {
    const emptyStudy: Study = {
      ...SAMPLE_STUDY,
      id: 'empty-study',
      origin: 'local',
      responses: [],
    };

    const analytics = computeStudyAnalytics(emptyStudy);

    expect(analytics.overview.totalParticipants).toBe(0);
    expect(analytics.overview.completedCount).toBe(0);
    expect(analytics.overview.incompleteCount).toBe(0);
    expect(analytics.overview.completionRate).toBe(0);
    expect(analytics.overview.avgDurationSeconds).toBe(0);
    expect(analytics.overview.totalCards).toBe(SAMPLE_STUDY.cards.length);
    expect(analytics.popularCategories).toEqual([]);
    expect(analytics.highAffinityPairs).toEqual([]);
    expect(analytics.divergentPairs).toEqual([]);
    for (const stat of analytics.cardStats) {
      expect(stat.timesCategorized).toBe(0);
      expect(stat.timesUncategorized).toBe(0);
      expect(stat.topCategory).toBeNull();
    }
  });

  it('computes accurate metrics and a symmetric 0-100 similarity matrix for SAMPLE_STUDY', () => {
    const analytics = computeStudyAnalytics(SAMPLE_STUDY);

    expect(analytics.overview.totalParticipants).toBe(12);
    expect(analytics.overview.completedCount).toBe(11);
    expect(analytics.overview.incompleteCount).toBe(1);
    expect(analytics.overview.totalCards).toBe(18);

    const matrix = analytics.similarityMatrix;
    expect(matrix).toHaveLength(18);
    for (let i = 0; i < 18; i += 1) {
      expect(matrix[i]).toHaveLength(18);
      expect(matrix[i][i]).toBe(100);
      for (let j = 0; j < 18; j += 1) {
        expect(matrix[i][j]).toBeGreaterThanOrEqual(0);
        expect(matrix[i][j]).toBeLessThanOrEqual(100);
        expect(matrix[i][j]).toBe(matrix[j][i]);
      }
    }
  });
});

describe('buildDendrogram', () => {
  it('produces a valid binary tree covering all 18 cards of SAMPLE_STUDY', () => {
    const analytics = computeStudyAnalytics(SAMPLE_STUDY);
    const root = buildDendrogram(SAMPLE_STUDY.cards, analytics.similarityMatrix);

    expect(root).not.toBeNull();
    assertBinaryTree(root);
    expect(root?.cardIds).toHaveLength(18);
    expect(new Set(root?.cardIds).size).toBe(18);
    expect(countLeaves(root)).toBe(18);
  });
});

describe('parseImportedStudyJson', () => {
  it('accepts valid study JSON and wrapped { study } JSON', () => {
    const directResult = parseImportedStudyJson(JSON.stringify(SAMPLE_STUDY));
    expect(directResult.ok).toBe(true);
    if (directResult.ok) {
      expect(directResult.study.title).toBe(SAMPLE_STUDY.title);
      expect(directResult.study.cards).toHaveLength(18);
      expect(directResult.study.origin).toBe('local');
    }

    const wrappedResult = parseImportedStudyJson(JSON.stringify({ study: SAMPLE_STUDY }));
    expect(wrappedResult.ok).toBe(true);
  });

  it('rejects malformed or invalid study JSON', () => {
    const badSyntax = parseImportedStudyJson('{not valid json');
    expect(badSyntax.ok).toBe(false);

    const missingFields = parseImportedStudyJson(
      JSON.stringify({ id: 'x', title: 'Missing cards and method' })
    );
    expect(missingFields.ok).toBe(false);
  });
});
