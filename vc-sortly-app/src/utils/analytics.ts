import type { CardItem, ParticipantResponse, Study } from '../types/study';

export interface OverviewMetrics {
  totalParticipants: number;
  completedCount: number;
  incompleteCount: number;
  completionRate: number;
  totalCards: number;
  totalCategories: number;
  avgDurationSeconds: number;
}

export interface CategoryTopCard {
  cardId: string;
  label: string;
  count: number;
  percentage: number;
}

export interface PopularCategoryStat {
  name: string;
  participantCount: number;
  totalCardsPlaced: number;
  avgCardsPerParticipant: number;
  isPredefined: boolean;
  topCards: CategoryTopCard[];
}

export interface CardStat {
  cardId: string;
  label: string;
  timesCategorized: number;
  timesUncategorized: number;
  uniqueCategoriesCount: number;
  topCategory: string | null;
  topCategoryCount: number;
  consensusScore: number;
  avgSimilarity: number;
  categoryBreakdown: { categoryName: string; count: number; percentage: number }[];
}

export interface CardPairSimilarity {
  cardAId: string;
  cardALabel: string;
  cardBId: string;
  cardBLabel: string;
  similarity: number;
  coOccurrenceCount: number;
}

export interface DendrogramNode {
  id: string;
  label: string;
  height: number;
  left?: DendrogramNode;
  right?: DendrogramNode;
  cardIds: string[];
}

export interface StudyInsights {
  keyFindings: string[];
  recommendations: string[];
}

export interface StudyAnalytics {
  overview: OverviewMetrics;
  similarityMatrix: number[][];
  coOccurrenceCounts: number[][];
  popularCategories: PopularCategoryStat[];
  cardStats: CardStat[];
  mostGroupedCards: CardStat[];
  struggledCards: CardStat[];
  highAffinityPairs: CardPairSimilarity[];
  divergentPairs: CardPairSimilarity[];
  dendrogram: DendrogramNode | null;
  insights: StudyInsights;
}

function normalizeCategoryKey(name: string): string {
  return name.trim().toLowerCase();
}

function resolveDisplayName(variants: Map<string, number>, fallback: string): string {
  let bestName = fallback;
  let bestCount = -1;
  for (const [name, count] of variants.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestName = name;
    }
  }
  return bestName;
}

/**
 * Computes pairwise co-occurrence similarity matrix (0-100%) across completed responses.
 */
function computeSimilarityData(
  cards: CardItem[],
  completedResponses: ParticipantResponse[]
): { similarityMatrix: number[][]; coOccurrenceCounts: number[][] } {
  const n = cards.length;
  const coOccurrenceCounts: number[][] = Array.from({ length: n }, () =>
    Array<number>(n).fill(0)
  );
  const similarityMatrix: number[][] = Array.from({ length: n }, () =>
    Array<number>(n).fill(0)
  );

  if (n === 0 || completedResponses.length === 0) {
    return { similarityMatrix, coOccurrenceCounts };
  }

  const cardIndexMap = new Map<string, number>();
  cards.forEach((card, idx) => cardIndexMap.set(card.id, idx));

  for (const response of completedResponses) {
    for (const category of response.categories) {
      const indices: number[] = [];
      for (const cardId of category.cardIds) {
        const idx = cardIndexMap.get(cardId);
        if (idx !== undefined) {
          indices.push(idx);
        }
      }

      for (let i = 0; i < indices.length; i++) {
        const idxA = indices[i];
        coOccurrenceCounts[idxA][idxA] += 1;
        for (let j = i + 1; j < indices.length; j++) {
          const idxB = indices[j];
          coOccurrenceCounts[idxA][idxB] += 1;
          coOccurrenceCounts[idxB][idxA] += 1;
        }
      }
    }
  }

  const denom = completedResponses.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        similarityMatrix[i][j] = 100;
      } else {
        similarityMatrix[i][j] = Math.round((coOccurrenceCounts[i][j] / denom) * 100);
      }
    }
  }

  return { similarityMatrix, coOccurrenceCounts };
}

/**
 * Implements UPGMA (average-linkage) agglomerative hierarchical clustering
 * on distance = 100 - similarity.
 */
export function buildDendrogram(
  cards: CardItem[],
  similarityMatrix: number[][]
): DendrogramNode | null {
  const n = cards.length;
  if (n === 0) return null;
  if (n === 1) {
    return {
      id: cards[0].id,
      label: cards[0].label,
      height: 0,
      cardIds: [cards[0].id],
    };
  }

  interface ActiveCluster {
    node: DendrogramNode;
    size: number;
    index: number;
  }

  const clusters: ActiveCluster[] = cards.map((card, idx) => ({
    node: {
      id: card.id,
      label: card.label,
      height: 0,
      cardIds: [card.id],
    },
    size: 1,
    index: idx,
  }));

  // Distance matrix indexed by cluster slot IDs
  const dist = new Map<string, number>();
  const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const sim = similarityMatrix[i]?.[j] ?? 0;
      dist.set(pairKey(i, j), Math.max(0, 100 - sim));
    }
  }

  let nextId = n;
  let step = 1;

  while (clusters.length > 1) {
    let bestI = 0;
    let bestJ = 1;
    let minDist = Infinity;

    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const d = dist.get(pairKey(clusters[i].index, clusters[j].index)) ?? 100;
        if (d < minDist) {
          minDist = d;
          bestI = i;
          bestJ = j;
        }
      }
    }

    const clusterA = clusters[bestI];
    const clusterB = clusters[bestJ];
    const mergedIndex = nextId++;
    const mergedHeight = Math.max(
      clusterA.node.height,
      clusterB.node.height,
      Math.round(minDist * 10) / 10
    );

    const mergedNode: DendrogramNode = {
      id: `cluster-${step++}`,
      label: `${clusterA.node.label} + ${clusterB.node.label}`,
      height: Math.min(100, mergedHeight),
      left: clusterA.node,
      right: clusterB.node,
      cardIds: [...clusterA.node.cardIds, ...clusterB.node.cardIds],
    };

    const mergedCluster: ActiveCluster = {
      node: mergedNode,
      size: clusterA.size + clusterB.size,
      index: mergedIndex,
    };

    // Update UPGMA distances to all remaining clusters
    const remaining = clusters.filter((_, idx) => idx !== bestI && idx !== bestJ);
    for (const other of remaining) {
      const dA = dist.get(pairKey(clusterA.index, other.index)) ?? 100;
      const dB = dist.get(pairKey(clusterB.index, other.index)) ?? 100;
      const upgmaDist =
        (clusterA.size * dA + clusterB.size * dB) / (clusterA.size + clusterB.size);
      dist.set(pairKey(mergedIndex, other.index), upgmaDist);
    }

    clusters.splice(bestJ, 1);
    clusters.splice(bestI, 1);
    clusters.push(mergedCluster);
  }

  return clusters[0].node;
}

/**
 * Cuts a dendrogram at the given similarity threshold (0-100%) and returns
 * the resulting cluster groups.
 */
export function getClustersAtThreshold(
  root: DendrogramNode | null,
  similarityThreshold: number
): DendrogramNode[] {
  if (!root) return [];
  const distanceCutoff = 100 - similarityThreshold;
  const result: DendrogramNode[] = [];

  function traverse(node: DendrogramNode) {
    if (!node.left && !node.right) {
      result.push(node);
      return;
    }
    if (node.height <= distanceCutoff) {
      result.push(node);
      return;
    }
    if (node.left) traverse(node.left);
    if (node.right) traverse(node.right);
  }

  traverse(root);
  return result;
}

/**
 * Generates concise, data-backed key findings and recommendations
 * strictly from computed analytics.
 */
export function generateInsights(
  study: Study,
  analytics: StudyAnalytics
): StudyInsights {
  const { overview, popularCategories, cardStats, struggledCards, highAffinityPairs } =
    analytics;

  if (overview.totalParticipants === 0 || overview.completedCount === 0) {
    return {
      keyFindings: [],
      recommendations: [],
    };
  }

  const keyFindings: string[] = [];
  const recommendations: string[] = [];

  keyFindings.push(
    `${overview.completedCount} of ${overview.totalParticipants} participants completed the sort (${overview.completionRate}% completion rate) across ${overview.totalCards} cards and ${overview.totalCategories} unique categories.`
  );

  if (popularCategories.length > 0) {
    const topCat = popularCategories[0];
    const pct = Math.round((topCat.participantCount / overview.completedCount) * 100);
    keyFindings.push(
      `Most used category: "${topCat.name}" was created/used by ${topCat.participantCount} of ${overview.completedCount} completed participants (${pct}%), averaging ${topCat.avgCardsPerParticipant} cards per participant.`
    );
  }

  const topConsensusCard = [...cardStats].sort(
    (a, b) => b.consensusScore - a.consensusScore
  )[0];
  if (topConsensusCard && topConsensusCard.topCategory) {
    keyFindings.push(
      `Highest consensus card: "${topConsensusCard.label}" achieved ${topConsensusCard.consensusScore}% agreement under "${topConsensusCard.topCategory}".`
    );
  }

  if (highAffinityPairs.length > 0) {
    const topPair = highAffinityPairs[0];
    keyFindings.push(
      `Strongest card pairing: "${topPair.cardALabel}" and "${topPair.cardBLabel}" were grouped together ${topPair.similarity}% of the time (${highAffinityPairs.length} total high-affinity pairs ≥ 60%).`
    );
    recommendations.push(
      `Co-locate "${topPair.cardALabel}" and "${topPair.cardBLabel}" within the same navigation section, as ${topPair.similarity}% of participants expect them together.`
    );
  }

  if (struggledCards.length > 0) {
    const names = struggledCards
      .slice(0, 3)
      .map((c) => `"${c.label}" (${c.consensusScore}% consensus, ${c.timesUncategorized} uncategorized)`)
      .join(', ');
    keyFindings.push(
      `${struggledCards.length} card${struggledCards.length === 1 ? '' : 's'} showed low consensus or high uncategorized rates: ${names}.`
    );
    recommendations.push(
      `Review and clarify the wording of ${struggledCards
        .slice(0, 3)
        .map((c) => `"${c.label}"`)
        .join(', ')}—participants struggled to assign them consistently.`
    );
  } else {
    recommendations.push(
      `All ${overview.totalCards} cards achieved solid placement consistency; validate the top ${Math.min(5, popularCategories.length)} categories with a follow-up tree test.`
    );
  }

  if (study.method === 'open' && popularCategories.length > 0) {
    const topNames = popularCategories
      .slice(0, 3)
      .map((c) => `"${c.name}"`)
      .join(', ');
    recommendations.push(
      `Consider adopting participant-generated labels ${topNames} as primary top-level navigation labels.`
    );
  }

  if (overview.completionRate < 70 && overview.incompleteCount > 0) {
    recommendations.push(
      `Completion rate is ${overview.completionRate}% (${overview.incompleteCount} incomplete). Consider reducing card count or clarifying instructions for future rounds.`
    );
  }

  return { keyFindings, recommendations };
}

/**
 * Computes comprehensive UX research analytics for a Study.
 * Returns zeroed/empty metrics when responses.length === 0.
 */
export function computeStudyAnalytics(study: Study): StudyAnalytics {
  const responses = study.responses ?? [];
  const totalParticipants = responses.length;
  const completedResponses = responses.filter((r) => r.completed);
  const completedCount = completedResponses.length;
  const incompleteCount = totalParticipants - completedCount;
  const completionRate =
    totalParticipants === 0 ? 0 : Math.round((completedCount / totalParticipants) * 100);

  const avgDurationSeconds =
    completedCount === 0
      ? 0
      : Math.round(
          completedResponses.reduce((acc, r) => acc + (r.durationSeconds || 0), 0) /
            completedCount
        );

  // Count unique category names across all responses
  const allUniqueCatKeys = new Set<string>();
  for (const r of responses) {
    for (const cat of r.categories) {
      const key = normalizeCategoryKey(cat.categoryName);
      if (key) allUniqueCatKeys.add(key);
    }
  }

  const overview: OverviewMetrics = {
    totalParticipants,
    completedCount,
    incompleteCount,
    completionRate,
    totalCards: study.cards.length,
    totalCategories: allUniqueCatKeys.size,
    avgDurationSeconds,
  };

  const { similarityMatrix, coOccurrenceCounts } = computeSimilarityData(
    study.cards,
    completedResponses
  );

  // Category aggregation across completed responses
  interface CatAccumulator {
    variants: Map<string, number>;
    participantIds: Set<string>;
    totalCardsPlaced: number;
    isPredefined: boolean;
    cardCounts: Map<string, number>;
  }

  const catAccumulators = new Map<string, CatAccumulator>();
  const cardLabelById = new Map<string, string>();
  for (const card of study.cards) {
    cardLabelById.set(card.id, card.label);
  }

  // Card aggregation
  const cardCategoryCounts = new Map<string, Map<string, number>>();
  const cardCategorizedCount = new Map<string, number>();
  const cardUncategorizedCount = new Map<string, number>();
  for (const card of study.cards) {
    cardCategoryCounts.set(card.id, new Map());
    cardCategorizedCount.set(card.id, 0);
    cardUncategorizedCount.set(card.id, 0);
  }

  for (const response of completedResponses) {
    for (const cat of response.categories) {
      const trimmed = cat.categoryName.trim() || 'Untitled Category';
      const key = normalizeCategoryKey(trimmed);

      let acc = catAccumulators.get(key);
      if (!acc) {
        acc = {
          variants: new Map(),
          participantIds: new Set(),
          totalCardsPlaced: 0,
          isPredefined: cat.isPredefined,
          cardCounts: new Map(),
        };
        catAccumulators.set(key, acc);
      }

      acc.variants.set(trimmed, (acc.variants.get(trimmed) ?? 0) + 1);
      acc.participantIds.add(response.id);
      acc.totalCardsPlaced += cat.cardIds.length;
      if (cat.isPredefined) acc.isPredefined = true;

      for (const cardId of cat.cardIds) {
        acc.cardCounts.set(cardId, (acc.cardCounts.get(cardId) ?? 0) + 1);
        if (cardCategoryCounts.has(cardId)) {
          const cMap = cardCategoryCounts.get(cardId)!;
          cMap.set(key, (cMap.get(key) ?? 0) + 1);
          cardCategorizedCount.set(cardId, (cardCategorizedCount.get(cardId) ?? 0) + 1);
        }
      }
    }

    for (const uncatId of response.uncategorizedCardIds) {
      if (cardUncategorizedCount.has(uncatId)) {
        cardUncategorizedCount.set(uncatId, (cardUncategorizedCount.get(uncatId) ?? 0) + 1);
      }
    }
  }

  // Build resolved display names for each normalized category key
  const keyToDisplayName = new Map<string, string>();
  for (const [key, acc] of catAccumulators.entries()) {
    keyToDisplayName.set(key, resolveDisplayName(acc.variants, key));
  }

  const popularCategories: PopularCategoryStat[] = Array.from(catAccumulators.entries())
    .map(([key, acc]) => {
      const participantCount = acc.participantIds.size;
      const name = keyToDisplayName.get(key) ?? key;
      const topCards: CategoryTopCard[] = Array.from(acc.cardCounts.entries())
        .map(([cardId, count]) => ({
          cardId,
          label: cardLabelById.get(cardId) ?? cardId,
          count,
          percentage:
            participantCount > 0 ? Math.round((count / participantCount) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

      return {
        name,
        participantCount,
        totalCardsPlaced: acc.totalCardsPlaced,
        avgCardsPerParticipant:
          participantCount > 0
            ? Math.round((acc.totalCardsPlaced / participantCount) * 10) / 10
            : 0,
        isPredefined: acc.isPredefined,
        topCards,
      };
    })
    .sort(
      (a, b) =>
        b.participantCount - a.participantCount ||
        b.totalCardsPlaced - a.totalCardsPlaced ||
        a.name.localeCompare(b.name)
    );

  // Build CardStats
  const cardStats: CardStat[] = study.cards.map((card, idx) => {
    const cMap = cardCategoryCounts.get(card.id) ?? new Map<string, number>();
    const timesCategorized = cardCategorizedCount.get(card.id) ?? 0;
    const timesUncategorized = cardUncategorizedCount.get(card.id) ?? 0;

    const breakdown = Array.from(cMap.entries())
      .map(([key, count]) => ({
        categoryName: keyToDisplayName.get(key) ?? key,
        count,
        percentage:
          completedCount > 0 ? Math.round((count / completedCount) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.categoryName.localeCompare(b.categoryName));

    const topEntry = breakdown[0] ?? null;
    const topCategory = topEntry ? topEntry.categoryName : null;
    const topCategoryCount = topEntry ? topEntry.count : 0;
    const consensusScore =
      completedCount > 0 ? Math.round((topCategoryCount / completedCount) * 100) : 0;

    // Average similarity with all other cards
    let avgSimilarity = 0;
    if (study.cards.length > 1 && completedCount > 0) {
      let sum = 0;
      for (let j = 0; j < study.cards.length; j++) {
        if (j !== idx) sum += similarityMatrix[idx][j];
      }
      avgSimilarity = Math.round(sum / (study.cards.length - 1));
    }

    return {
      cardId: card.id,
      label: card.label,
      timesCategorized,
      timesUncategorized,
      uniqueCategoriesCount: cMap.size,
      topCategory,
      topCategoryCount,
      consensusScore,
      avgSimilarity,
      categoryBreakdown: breakdown,
    };
  });

  const mostGroupedCards =
    completedCount === 0
      ? []
      : [...cardStats].sort(
          (a, b) =>
            b.consensusScore - a.consensusScore ||
            b.timesCategorized - a.timesCategorized ||
            a.label.localeCompare(b.label)
        );

  const struggledCards =
    completedCount === 0
      ? []
      : cardStats
          .filter((c) => {
            const uncatRate = c.timesUncategorized / completedCount;
            return uncatRate >= 0.25 || c.consensusScore < 40;
          })
          .sort(
            (a, b) =>
              b.timesUncategorized - a.timesUncategorized ||
              a.consensusScore - b.consensusScore
          );

  // Pairwise affinity & divergence
  const highAffinityPairs: CardPairSimilarity[] = [];
  const divergentPairs: CardPairSimilarity[] = [];

  if (completedCount > 0) {
    for (let i = 0; i < study.cards.length; i++) {
      for (let j = i + 1; j < study.cards.length; j++) {
        const sim = similarityMatrix[i][j];
        const coCount = coOccurrenceCounts[i][j];
        const pair: CardPairSimilarity = {
          cardAId: study.cards[i].id,
          cardALabel: study.cards[i].label,
          cardBId: study.cards[j].id,
          cardBLabel: study.cards[j].label,
          similarity: sim,
          coOccurrenceCount: coCount,
        };

        if (sim >= 60) {
          highAffinityPairs.push(pair);
        } else if (
          sim <= 15 &&
          (cardCategorizedCount.get(study.cards[i].id) ?? 0) > 0 &&
          (cardCategorizedCount.get(study.cards[j].id) ?? 0) > 0
        ) {
          divergentPairs.push(pair);
        }
      }
    }
  }

  highAffinityPairs.sort(
    (a, b) => b.similarity - a.similarity || a.cardALabel.localeCompare(b.cardALabel)
  );
  divergentPairs.sort(
    (a, b) => a.similarity - b.similarity || a.cardALabel.localeCompare(b.cardALabel)
  );

  const dendrogram =
    completedCount > 0 ? buildDendrogram(study.cards, similarityMatrix) : null;

  const partialAnalytics: StudyAnalytics = {
    overview,
    similarityMatrix,
    coOccurrenceCounts,
    popularCategories,
    cardStats,
    mostGroupedCards,
    struggledCards,
    highAffinityPairs,
    divergentPairs,
    dendrogram,
    insights: { keyFindings: [], recommendations: [] },
  };

  partialAnalytics.insights = generateInsights(study, partialAnalytics);
  return partialAnalytics;
}
