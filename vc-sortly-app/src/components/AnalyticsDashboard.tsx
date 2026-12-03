import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  GitBranch,
  Grid3X3,
  Info,
  Layers,
  Lightbulb,
  Search,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ParticipantResponse, Study } from '../types/study';
import {
  computeStudyAnalytics,
  getClustersAtThreshold,
  type DendrogramNode,
} from '../utils/analytics';
import {
  exportElementAsPNG,
  exportParticipantCSV,
  exportParticipantJSON,
  exportSimilarityMatrixCSV,
} from '../utils/exporters';

interface AnalyticsDashboardProps {
  study: Study;
}

type AnalyticsSubTab =
  | 'overview'
  | 'similarity'
  | 'categories'
  | 'dendrogram'
  | 'participants';

type MatrixSortMode = 'original' | 'name' | 'similarity';

const CLUSTER_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#f97316',
  '#14b8a6',
];

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function getHeatmapCellStyle(value: number, isDiagonal: boolean): string {
  if (isDiagonal) {
    return 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold';
  }
  if (value >= 75) {
    return 'bg-indigo-600 text-white font-semibold';
  }
  if (value >= 50) {
    return 'bg-indigo-400/80 dark:bg-indigo-500/70 text-white font-medium';
  }
  if (value >= 25) {
    return 'bg-indigo-200 dark:bg-indigo-900/60 text-indigo-950 dark:text-indigo-100';
  }
  if (value > 0) {
    return 'bg-indigo-50 dark:bg-indigo-950/40 text-slate-700 dark:text-slate-300';
  }
  return 'bg-slate-50 dark:bg-slate-900/50 text-slate-400 dark:text-slate-600';
}

interface DendrogramLayout {
  width: number;
  height: number;
  leafOrder: string[];
  nodePositions: Map<string, { x: number; y: number }>;
  edges: { x1: number; y1: number; x2: number; y2: number; nodeId: string }[];
}

function computeDendrogramLayout(
  root: DendrogramNode,
  cardLabelById: Map<string, string>
): DendrogramLayout {
  const leaves: string[] = [];
  function collectLeaves(node: DendrogramNode) {
    if (!node.left && !node.right) {
      leaves.push(node.id);
      return;
    }
    if (node.left) collectLeaves(node.left);
    if (node.right) collectLeaves(node.right);
  }
  collectLeaves(root);

  const rowHeight = 32;
  const topPad = 28;
  const bottomPad = 28;
  const leftLabelWidth = 180;
  const chartWidth = 520;
  const rightPad = 24;
  const totalWidth = leftLabelWidth + chartWidth + rightPad;
  const totalHeight = Math.max(220, topPad + leaves.length * rowHeight + bottomPad);

  const leafY = new Map<string, number>();
  leaves.forEach((id, idx) => {
    leafY.set(id, topPad + idx * rowHeight + rowHeight / 2);
  });

  // x maps height 0 (right, 100% similarity) -> leftLabelWidth + chartWidth
  // height 100 (left, 0% similarity) -> leftLabelWidth
  const heightToX = (h: number) =>
    leftLabelWidth + chartWidth - (Math.max(0, Math.min(100, h)) / 100) * chartWidth;

  const nodePositions = new Map<string, { x: number; y: number }>();
  const edges: { x1: number; y1: number; x2: number; y2: number; nodeId: string }[] = [];

  function placeNode(node: DendrogramNode): { x: number; y: number } {
    if (!node.left && !node.right) {
      const pos = { x: heightToX(0), y: leafY.get(node.id) ?? topPad };
      nodePositions.set(node.id, pos);
      return pos;
    }

    const leftPos = node.left ? placeNode(node.left) : { x: heightToX(0), y: topPad };
    const rightPos = node.right ? placeNode(node.right) : { x: heightToX(0), y: topPad };
    const x = heightToX(node.height);
    const y = (leftPos.y + rightPos.y) / 2;

    nodePositions.set(node.id, { x, y });

    // Horizontal segment from left child to parent x, then vertical connector, then horizontal to right child
    edges.push({ x1: leftPos.x, y1: leftPos.y, x2: x, y2: leftPos.y, nodeId: node.id });
    edges.push({ x1: rightPos.x, y1: rightPos.y, x2: x, y2: rightPos.y, nodeId: node.id });
    edges.push({ x1: x, y1: leftPos.y, x2: x, y2: rightPos.y, nodeId: node.id });

    return { x, y };
  }

  placeNode(root);

  // Ensure labels map is referenced cleanly
  void cardLabelById;

  return {
    width: totalWidth,
    height: totalHeight,
    leafOrder: leaves,
    nodePositions,
    edges,
  };
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ study }) => {
  const [activeTab, setActiveTab] = useState<AnalyticsSubTab>('overview');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixSort, setMatrixSort] = useState<MatrixSortMode>('original');
  const [selectedPair, setSelectedPair] = useState<{ i: number; j: number } | null>(null);
  const [similarityThreshold, setSimilarityThreshold] = useState<number>(50);
  const [expandedParticipantId, setExpandedParticipantId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const categoryChartRef = useRef<HTMLDivElement>(null);
  const completionChartRef = useRef<HTMLDivElement>(null);
  const matrixRef = useRef<HTMLDivElement>(null);
  const dendrogramRef = useRef<HTMLDivElement>(null);

  const analytics = useMemo(() => computeStudyAnalytics(study), [study]);

  const cardLabelById = useMemo(() => {
    const map = new Map<string, string>();
    study.cards.forEach((c) => map.set(c.id, c.label));
    return map;
  }, [study.cards]);

  const handlePngExport = async (
    ref: React.RefObject<HTMLDivElement | null>,
    filename: string,
    label: string
  ) => {
    if (!ref.current) return;
    try {
      setExportStatus(`Exporting ${label}...`);
      await exportElementAsPNG(ref.current, filename);
      setExportStatus(`Exported ${label} PNG`);
      setTimeout(() => setExportStatus(null), 2500);
    } catch {
      setExportStatus(`Failed to export ${label}`);
      setTimeout(() => setExportStatus(null), 3000);
    }
  };

  // Matrix sorted & filtered indices
  const sortedCardIndices = useMemo(() => {
    const indices = study.cards.map((_, idx) => idx);
    if (matrixSort === 'name') {
      indices.sort((a, b) =>
        study.cards[a].label.localeCompare(study.cards[b].label)
      );
    } else if (matrixSort === 'similarity') {
      indices.sort((a, b) => {
        const avgA = analytics.cardStats[a]?.avgSimilarity ?? 0;
        const avgB = analytics.cardStats[b]?.avgSimilarity ?? 0;
        return avgB - avgA;
      });
    }
    if (!matrixSearch.trim()) return indices;
    const q = matrixSearch.trim().toLowerCase();
    return indices.filter((idx) =>
      study.cards[idx].label.toLowerCase().includes(q)
    );
  }, [study.cards, matrixSort, matrixSearch, analytics.cardStats]);

  // Dendrogram layout and threshold clusters
  const dendrogramLayout = useMemo(() => {
    if (!analytics.dendrogram) return null;
    return computeDendrogramLayout(analytics.dendrogram, cardLabelById);
  }, [analytics.dendrogram, cardLabelById]);

  const thresholdClusters = useMemo(() => {
    return getClustersAtThreshold(analytics.dendrogram, similarityThreshold);
  }, [analytics.dendrogram, similarityThreshold]);

  const cardClusterColorMap = useMemo(() => {
    const map = new Map<string, string>();
    thresholdClusters.forEach((cluster, idx) => {
      const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
      cluster.cardIds.forEach((cid) => map.set(cid, color));
    });
    return map;
  }, [thresholdClusters]);

  // Inspect shared categories for selected pair
  const inspectedPairDetails = useMemo(() => {
    if (!selectedPair) return null;
    const cardA = study.cards[selectedPair.i];
    const cardB = study.cards[selectedPair.j];
    if (!cardA || !cardB) return null;

    const similarity =
      analytics.similarityMatrix[selectedPair.i]?.[selectedPair.j] ?? 0;
    const coCount =
      analytics.coOccurrenceCounts[selectedPair.i]?.[selectedPair.j] ?? 0;

    const sharedCategories = new Map<string, number>();
    for (const r of study.responses) {
      if (!r.completed) continue;
      for (const cat of r.categories) {
        if (cat.cardIds.includes(cardA.id) && cat.cardIds.includes(cardB.id)) {
          const name = cat.categoryName.trim() || 'Untitled Category';
          sharedCategories.set(name, (sharedCategories.get(name) ?? 0) + 1);
        }
      }
    }

    return {
      cardA,
      cardB,
      similarity,
      coCount,
      completedCount: analytics.overview.completedCount,
      sharedCategories: Array.from(sharedCategories.entries()).sort(
        (a, b) => b[1] - a[1]
      ),
    };
  }, [selectedPair, study.cards, study.responses, analytics]);

  const completionChartData = [
    { name: 'Completed', value: analytics.overview.completedCount, color: '#10b981' },
    { name: 'Incomplete', value: analytics.overview.incompleteCount, color: '#f59e0b' },
  ];

  const categoryChartData = analytics.popularCategories.slice(0, 10).map((c) => ({
    name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
    fullName: c.name,
    Participants: c.participantCount,
    'Cards Placed': c.totalCardsPlaced,
  }));

  const subTabs: { id: AnalyticsSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'similarity', label: 'Similarity Matrix', icon: <Grid3X3 className="w-4 h-4" /> },
    { id: 'categories', label: 'Category Analysis', icon: <Layers className="w-4 h-4" /> },
    { id: 'dendrogram', label: 'Cluster Dendrogram', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'participants', label: 'Participants', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Demo Data Banner */}
      {study.origin === 'demo' && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-amber-900 dark:text-amber-200">
          <Sparkles className="w-5 h-5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-sm">
            <span className="font-semibold">Demo Data — Sample E-commerce Study.</span>{' '}
            You are viewing pre-populated sample participant data to explore VC-Sortly’s
            analytics engine. Create your own study to collect real participant results.
          </div>
        </div>
      )}

      {/* Export toast */}
      {exportStatus && (
        <div className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-4 py-2 text-sm text-indigo-800 dark:text-indigo-200">
          {exportStatus}
        </div>
      )}

      {/* Empty State when 0 responses */}
      {study.responses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            <BarChart3 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            No Participant Responses Yet
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Analytics, similarity matrices, and hierarchical clustering are computed strictly
            from real responses. Open the <span className="font-medium">Participate</span>{' '}
            tab to test a sort yourself, or <span className="font-medium">Share</span>{' '}
            this study with participants.
          </p>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto text-left">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Participants</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">0</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Completion</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">0%</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Cards</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {analytics.overview.totalCards}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Categories</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100">0</div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Sub-navigation */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            {subTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
                    <span>Participants</span>
                    <Users className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {analytics.overview.totalParticipants}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {analytics.overview.completedCount} completed •{' '}
                    {analytics.overview.incompleteCount} incomplete
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
                    <span>Completion Rate</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {analytics.overview.completionRate}%
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Avg duration: {formatDuration(analytics.overview.avgDurationSeconds)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
                    <span>Total Cards</span>
                    <Grid3X3 className="w-4 h-4 text-violet-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {analytics.overview.totalCards}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {analytics.highAffinityPairs.length} high-affinity pairs (≥60%)
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider">
                    <span>Unique Categories</span>
                    <Layers className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {analytics.overview.totalCategories}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Method: {study.method.toUpperCase()} sort
                  </div>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Category Popularity BarChart */}
                <div
                  ref={categoryChartRef}
                  className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Category Popularity
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Top categories by participant usage across completed sorts
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handlePngExport(
                          categoryChartRef,
                          `${study.title}-category-popularity`,
                          'Category Popularity'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export PNG
                    </button>
                  </div>

                  {categoryChartData.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                      Complete at least one sort to view category popularity.
                    </div>
                  ) : (
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={categoryChartData}
                          margin={{ top: 8, right: 16, left: 0, bottom: 28 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            angle={-20}
                            textAnchor="end"
                            interval={0}
                          />
                          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar dataKey="Participants" fill="#6366f1" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Completion Status Pie/Donut */}
                <div
                  ref={completionChartRef}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Completion Status
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {analytics.overview.completedCount} of{' '}
                        {analytics.overview.totalParticipants} completed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handlePngExport(
                          completionChartRef,
                          `${study.title}-completion-status`,
                          'Completion Status'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export PNG
                    </button>
                  </div>

                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={completionChartData}
                          cx="50%"
                          cy="45%"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {completionChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Key Findings & Recommendations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    <Info className="w-4 h-4 text-indigo-500" />
                    Key Findings
                  </h3>
                  {analytics.insights.keyFindings.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Complete at least one participant sort to generate findings.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {analytics.insights.keyFindings.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-indigo-500 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    UX Recommendations
                  </h3>
                  {analytics.insights.recommendations.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Recommendations will appear once completed responses are recorded.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {analytics.insights.recommendations.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-amber-500 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. SIMILARITY MATRIX */}
          {activeTab === 'similarity' && (
            <div className="space-y-4">
              {analytics.overview.completedCount === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Similarity matrix requires at least one completed participant response.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={matrixSearch}
                          onChange={(e) => setMatrixSearch(e.target.value)}
                          placeholder="Filter cards..."
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <select
                        value={matrixSort}
                        onChange={(e) => setMatrixSort(e.target.value as MatrixSortMode)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="original">Sort: Original Order</option>
                        <option value="name">Sort: Card Name (A–Z)</option>
                        <option value="similarity">Sort: Avg Similarity (High–Low)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportSimilarityMatrixCSV(study, analytics)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Export Matrix CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handlePngExport(
                            matrixRef,
                            `${study.title}-similarity-matrix`,
                            'Similarity Matrix'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export Matrix PNG
                      </button>
                    </div>
                  </div>

                  {/* Inspected Pair Detail Panel */}
                  {inspectedPairDetails && (
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-4 flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                          Pairwise Relationship Inspector
                        </div>
                        <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                          {inspectedPairDetails.cardA.label} ↔{' '}
                          {inspectedPairDetails.cardB.label}
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                          Grouped together in{' '}
                          <span className="font-bold">
                            {inspectedPairDetails.similarity}%
                          </span>{' '}
                          of completed sorts ({inspectedPairDetails.coCount} of{' '}
                          {inspectedPairDetails.completedCount} participants).
                        </p>
                        {inspectedPairDetails.sharedCategories.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {inspectedPairDetails.sharedCategories.map(([cat, count]) => (
                              <span
                                key={cat}
                                className="rounded-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-300"
                              >
                                {cat} ({count})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPair(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  )}

                  {/* Heatmap Table */}
                  <div
                    ref={matrixRef}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto"
                  >
                    <table className="border-collapse text-xs w-full">
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-10 bg-white dark:bg-slate-900 p-2 text-left font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 min-w-[160px]">
                            Card
                          </th>
                          {sortedCardIndices.map((colIdx) => (
                            <th
                              key={study.cards[colIdx].id}
                              className="p-2 text-center font-medium text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 min-w-[64px] max-w-[90px]"
                              title={study.cards[colIdx].label}
                            >
                              <div className="truncate">{study.cards[colIdx].label}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sortedCardIndices.map((rowIdx) => (
                          <tr key={study.cards[rowIdx].id}>
                            <td
                              className="sticky left-0 z-10 bg-white dark:bg-slate-900 p-2 font-medium text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80 truncate max-w-[180px]"
                              title={study.cards[rowIdx].label}
                            >
                              {study.cards[rowIdx].label}
                            </td>
                            {sortedCardIndices.map((colIdx) => {
                              const val =
                                analytics.similarityMatrix[rowIdx]?.[colIdx] ?? 0;
                              const isDiag = rowIdx === colIdx;
                              const isSelected =
                                selectedPair &&
                                ((selectedPair.i === rowIdx && selectedPair.j === colIdx) ||
                                  (selectedPair.i === colIdx && selectedPair.j === rowIdx));
                              return (
                                <td
                                  key={study.cards[colIdx].id}
                                  onClick={() => {
                                    if (!isDiag) {
                                      setSelectedPair({ i: rowIdx, j: colIdx });
                                    }
                                  }}
                                  title={`${study.cards[rowIdx].label} ↔ ${study.cards[colIdx].label}: ${val}%`}
                                  className={`p-2 text-center border border-slate-100 dark:border-slate-800/70 transition-all ${
                                    isDiag ? '' : 'cursor-pointer hover:ring-2 hover:ring-indigo-400'
                                  } ${isSelected ? 'ring-2 ring-amber-400' : ''} ${getHeatmapCellStyle(
                                    val,
                                    isDiag
                                  )}`}
                                >
                                  {val}%
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3. CATEGORY ANALYSIS */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              {analytics.overview.completedCount === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Category analysis requires at least one completed participant response.
                </div>
              ) : (
                <>
                  {/* Popular Categories Table */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                      Popular Categories
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                            <th className="py-2 pr-4">Category</th>
                            <th className="py-2 pr-4">Participants</th>
                            <th className="py-2 pr-4">Total Cards</th>
                            <th className="py-2 pr-4">Avg / Participant</th>
                            <th className="py-2">Top Placed Cards</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {analytics.popularCategories.map((cat) => (
                            <tr key={cat.name}>
                              <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                                {cat.name}
                                {cat.isPredefined && (
                                  <span className="ml-2 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-400">
                                    Predefined
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                                {cat.participantCount}
                              </td>
                              <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                                {cat.totalCardsPlaced}
                              </td>
                              <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                                {cat.avgCardsPerParticipant}
                              </td>
                              <td className="py-2.5 text-xs text-slate-600 dark:text-slate-400">
                                {cat.topCards
                                  .slice(0, 3)
                                  .map((t) => `${t.label} (${t.percentage}%)`)
                                  .join(', ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Most Grouped vs Struggled Cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                        Most Consistently Grouped Cards
                      </h3>
                      <div className="space-y-2.5">
                        {analytics.mostGroupedCards.slice(0, 8).map((card) => (
                          <div
                            key={card.cardId}
                            className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2 text-sm"
                          >
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {card.label}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                Top: {card.topCategory ?? '—'}
                              </div>
                            </div>
                            <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              {card.consensusScore}% consensus
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                        Struggled & Uncategorized Cards
                      </h3>
                      {analytics.struggledCards.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No struggled cards detected (all cards had &lt;25% uncategorized
                          and ≥40% consensus).
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {analytics.struggledCards.map((card) => (
                            <div
                              key={card.cardId}
                              className="flex items-center justify-between rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-2 text-sm"
                            >
                              <div>
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {card.label}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {card.uniqueCategoriesCount} categories •{' '}
                                  {card.timesUncategorized} uncategorized
                                </div>
                              </div>
                              <span className="rounded-full bg-amber-100 dark:bg-amber-900/60 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                                {card.consensusScore}% consensus
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* High-Affinity vs Divergent Pairs */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                        High-Affinity Pairs (≥ 60% Similarity)
                      </h3>
                      {analytics.highAffinityPairs.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No card pairs reached 60% co-occurrence.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {analytics.highAffinityPairs.slice(0, 15).map((p) => (
                            <div
                              key={`${p.cardAId}-${p.cardBId}`}
                              className="flex items-center justify-between text-sm rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                            >
                              <span className="text-slate-800 dark:text-slate-200">
                                {p.cardALabel} ↔ {p.cardBLabel}
                              </span>
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                {p.similarity}%
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                        Divergent Pairs (≤ 15% Similarity)
                      </h3>
                      {analytics.divergentPairs.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No divergent pairs found.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {analytics.divergentPairs.slice(0, 15).map((p) => (
                            <div
                              key={`${p.cardAId}-${p.cardBId}`}
                              className="flex items-center justify-between text-sm rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                            >
                              <span className="text-slate-800 dark:text-slate-200">
                                {p.cardALabel} ↔ {p.cardBLabel}
                              </span>
                              <span className="font-semibold text-rose-600 dark:text-rose-400">
                                {p.similarity}%
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 4. CLUSTER ANALYSIS (DENDROGRAM) */}
          {activeTab === 'dendrogram' && (
            <div className="space-y-5">
              {!analytics.dendrogram || !dendrogramLayout ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Hierarchical clustering requires at least one completed participant response.
                </div>
              ) : (
                <>
                  {/* Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="flex-1 min-w-[240px]">
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          Similarity Threshold Cut-off:{' '}
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                            {similarityThreshold}%
                          </span>
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {thresholdClusters.length} cluster
                          {thresholdClusters.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={similarityThreshold}
                        onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handlePngExport(
                          dendrogramRef,
                          `${study.title}-dendrogram`,
                          'Dendrogram'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Dendrogram PNG
                    </button>
                  </div>

                  {/* SVG Dendrogram */}
                  <div
                    ref={dendrogramRef}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto"
                  >
                    <div className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                      UPGMA (Average-Linkage) Hierarchical Clustering — Horizontal axis
                      shows similarity (0% left → 100% right)
                    </div>
                    <svg
                      width={dendrogramLayout.width}
                      height={dendrogramLayout.height}
                      className="block select-none"
                    >
                      {/* Similarity grid lines */}
                      {[0, 25, 50, 75, 100].map((sim) => {
                        const x = 180 + (sim / 100) * 520;
                        return (
                          <g key={sim}>
                            <line
                              x1={x}
                              y1={16}
                              x2={x}
                              y2={dendrogramLayout.height - 20}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-slate-800"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={x}
                              y={dendrogramLayout.height - 5}
                              textAnchor="middle"
                              className="fill-slate-400 text-[10px]"
                            >
                              {sim}%
                            </text>
                          </g>
                        );
                      })}

                      {/* Threshold cut line */}
                      {(() => {
                        const cutX = 180 + (similarityThreshold / 100) * 520;
                        return (
                          <line
                            x1={cutX}
                            y1={14}
                            x2={cutX}
                            y2={dendrogramLayout.height - 20}
                            stroke="#f59e0b"
                            strokeWidth={2}
                            strokeDasharray="5 4"
                          />
                        );
                      })()}

                      {/* Tree edges */}
                      {dendrogramLayout.edges.map((edge, idx) => (
                        <line
                          key={`${edge.nodeId}-${idx}`}
                          x1={edge.x1}
                          y1={edge.y1}
                          x2={edge.x2}
                          y2={edge.y2}
                          stroke="currentColor"
                          className="text-indigo-500 dark:text-indigo-400"
                          strokeWidth={1.75}
                        />
                      ))}

                      {/* Leaf labels & colored nodes */}
                      {dendrogramLayout.leafOrder.map((cardId) => {
                        const pos = dendrogramLayout.nodePositions.get(cardId);
                        if (!pos) return null;
                        const label = cardLabelById.get(cardId) ?? cardId;
                        const color = cardClusterColorMap.get(cardId) ?? '#6366f1';
                        return (
                          <g key={cardId}>
                            <circle cx={pos.x} cy={pos.y} r={4} fill={color} />
                            <text
                              x={170}
                              y={pos.y + 4}
                              textAnchor="end"
                              className="fill-slate-800 dark:fill-slate-200 text-xs font-medium"
                            >
                              {label.length > 24 ? `${label.slice(0, 22)}…` : label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Suggested Cluster Groups */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                      Suggested Clusters at {similarityThreshold}% Similarity
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {thresholdClusters.map((cluster, idx) => {
                        const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
                        return (
                          <div
                            key={cluster.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                            style={{ borderLeftWidth: 4, borderLeftColor: color }}
                          >
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                              Cluster {idx + 1} ({cluster.cardIds.length} card
                              {cluster.cardIds.length === 1 ? '' : 's'})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {cluster.cardIds.map((cid) => (
                                <span
                                  key={cid}
                                  className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-800 dark:text-slate-200"
                                >
                                  {cardLabelById.get(cid) ?? cid}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 5. PARTICIPANT RESULTS */}
          {activeTab === 'participants' && (
            <div className="space-y-3">
              {study.responses.map((response: ParticipantResponse) => {
                const totalAssigned = response.categories.reduce(
                  (sum, c) => sum + c.cardIds.length,
                  0
                );
                const isExpanded = expandedParticipantId === response.id;
                return (
                  <div
                    key={response.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            response.completed
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {response.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {response.completed ? 'Completed' : 'Incomplete'}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                            {response.participantLabel}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDuration(response.durationSeconds)}
                            </span>
                            <span>{response.categories.length} categories</span>
                            <span>{totalAssigned} cards assigned</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedParticipantId(isExpanded ? null : response.id)
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {isExpanded ? 'Hide Details' : 'View Sort'}
                        </button>
                        <button
                          type="button"
                          onClick={() => exportParticipantCSV(study, response)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => exportParticipantJSON(study, response)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          JSON
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {response.categories.map((cat) => (
                          <div
                            key={cat.categoryId}
                            className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3"
                          >
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                              {cat.categoryName} ({cat.cardIds.length})
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {cat.cardIds.map((cid) => (
                                <span
                                  key={cid}
                                  className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs text-slate-700 dark:text-slate-300"
                                >
                                  {cardLabelById.get(cid) ?? cid}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                        {response.uncategorizedCardIds.length > 0 && (
                          <div className="rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-3">
                            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1.5">
                              Uncategorized ({response.uncategorizedCardIds.length})
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {response.uncategorizedCardIds.map((cid) => (
                                <span
                                  key={cid}
                                  className="rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 px-2 py-0.5 text-xs text-amber-900 dark:text-amber-200"
                                >
                                  {cardLabelById.get(cid) ?? cid}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
