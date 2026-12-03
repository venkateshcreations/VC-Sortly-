import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ParticipantResponse, Study } from '../types/study';
import type { StudyAnalytics } from './analytics';

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'vc-sortly-export'
  );
}

function escapeCSV(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCSVString(rows: (string | number | boolean | null | undefined)[][]): string {
  return rows.map((row) => row.map(escapeCSV).join(',')).join('\r\n');
}

function triggerBlobDownload(content: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function resolveCardLabel(study: Study, response: ParticipantResponse, cardId: string): string {
  const renamed = response.renamedCards?.[cardId];
  const base = study.cards.find((c) => c.id === cardId)?.label ?? cardId;
  return renamed && renamed.trim() && renamed !== base ? `${renamed} (orig: ${base})` : base;
}

function buildParticipantRows(
  study: Study,
  responses: ParticipantResponse[]
): (string | number)[][] {
  const rows: (string | number)[][] = [
    ['Participant', 'Status', 'Duration (s)', 'Duration', 'Category', 'Card'],
  ];

  for (const response of responses) {
    const status = response.completed ? 'Completed' : 'Incomplete';
    const durSec = response.durationSeconds ?? 0;
    const durFmt = formatDuration(durSec);

    let hasAnyRow = false;
    for (const cat of response.categories) {
      if (cat.cardIds.length === 0) {
        rows.push([
          response.participantLabel,
          status,
          durSec,
          durFmt,
          cat.categoryName,
          '(empty category)',
        ]);
        hasAnyRow = true;
      } else {
        for (const cardId of cat.cardIds) {
          rows.push([
            response.participantLabel,
            status,
            durSec,
            durFmt,
            cat.categoryName,
            resolveCardLabel(study, response, cardId),
          ]);
          hasAnyRow = true;
        }
      }
    }

    for (const uncatId of response.uncategorizedCardIds) {
      rows.push([
        response.participantLabel,
        status,
        durSec,
        durFmt,
        'Uncategorized',
        resolveCardLabel(study, response, uncatId),
      ]);
      hasAnyRow = true;
    }

    if (!hasAnyRow) {
      rows.push([response.participantLabel, status, durSec, durFmt, 'None', 'None']);
    }
  }

  return rows;
}

export function exportStudyCSV(study: Study): void {
  const rows = buildParticipantRows(study, study.responses);
  const csv = toCSVString(rows);
  triggerBlobDownload(
    csv,
    `${sanitizeFilename(study.title)}-results.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function exportParticipantCSV(study: Study, response: ParticipantResponse): void {
  const rows = buildParticipantRows(study, [response]);
  const csv = toCSVString(rows);
  triggerBlobDownload(
    csv,
    `${sanitizeFilename(study.title)}-${sanitizeFilename(response.participantLabel)}.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function exportSimilarityMatrixCSV(study: Study, analytics: StudyAnalytics): void {
  const labels = study.cards.map((c) => c.label);
  const header = ['Card', ...labels];
  const rows: (string | number)[][] = [header];

  study.cards.forEach((card, i) => {
    const row: (string | number)[] = [card.label];
    for (let j = 0; j < study.cards.length; j++) {
      row.push(`${analytics.similarityMatrix[i]?.[j] ?? 0}%`);
    }
    rows.push(row);
  });

  const csv = toCSVString(rows);
  triggerBlobDownload(
    csv,
    `${sanitizeFilename(study.title)}-similarity-matrix.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function exportStudyXLSX(study: Study, analytics: StudyAnalytics): void {
  const wb = XLSX.utils.book_new();

  // 1. Overview Sheet
  const overviewData: (string | number)[][] = [
    ['VC-Sortly UX Research Report'],
    ['Study Title', study.title],
    ['Method', study.method.toUpperCase()],
    ['Origin', study.origin],
    ['Description', study.description || '—'],
    ['Created At', new Date(study.createdAt).toLocaleString()],
    [],
    ['Metric', 'Value'],
    ['Total Participants', analytics.overview.totalParticipants],
    ['Completed Responses', analytics.overview.completedCount],
    ['Incomplete Responses', analytics.overview.incompleteCount],
    ['Completion Rate', `${analytics.overview.completionRate}%`],
    ['Total Cards', analytics.overview.totalCards],
    ['Unique Categories Created', analytics.overview.totalCategories],
    ['Average Duration (Completed)', formatDuration(analytics.overview.avgDurationSeconds)],
  ];
  const overviewSheet = XLSX.utils.aoa_to_sheet(overviewData);
  XLSX.utils.book_append_sheet(wb, overviewSheet, 'Overview');

  // 2. Participant Responses Sheet
  const participantRows = buildParticipantRows(study, study.responses);
  const responsesSheet = XLSX.utils.aoa_to_sheet(participantRows);
  XLSX.utils.book_append_sheet(wb, responsesSheet, 'Participant Responses');

  // 3. Similarity Matrix Sheet
  const matrixRows: (string | number)[][] = [
    ['Card', ...study.cards.map((c) => c.label)],
    ...study.cards.map((card, i) => [
      card.label,
      ...study.cards.map((_, j) => analytics.similarityMatrix[i]?.[j] ?? 0),
    ]),
  ];
  const matrixSheet = XLSX.utils.aoa_to_sheet(matrixRows);
  XLSX.utils.book_append_sheet(wb, matrixSheet, 'Similarity Matrix');

  // 4. Category Analysis Sheet
  const catRows: (string | number)[][] = [
    ['Category', 'Type', 'Participants', 'Total Cards Placed', 'Avg Cards / Participant', 'Top Cards'],
    ...analytics.popularCategories.map((cat) => [
      cat.name,
      cat.isPredefined ? 'Predefined' : 'Participant-Created',
      cat.participantCount,
      cat.totalCardsPlaced,
      cat.avgCardsPerParticipant,
      cat.topCards
        .slice(0, 5)
        .map((c) => `${c.label} (${c.percentage}%)`)
        .join(', '),
    ]),
  ];
  const catSheet = XLSX.utils.aoa_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, catSheet, 'Category Analysis');

  XLSX.writeFile(wb, `${sanitizeFilename(study.title)}-analytics.xlsx`);
}

export function exportStudyJSON(study: Study): void {
  const payload = JSON.stringify(study, null, 2);
  triggerBlobDownload(
    payload,
    `${sanitizeFilename(study.title)}.json`,
    'application/json;charset=utf-8;'
  );
}

export function exportParticipantJSON(study: Study, response: ParticipantResponse): void {
  const payload = JSON.stringify(
    {
      studyId: study.id,
      studyTitle: study.title,
      method: study.method,
      response,
    },
    null,
    2
  );
  triggerBlobDownload(
    payload,
    `${sanitizeFilename(study.title)}-${sanitizeFilename(response.participantLabel)}.json`,
    'application/json;charset=utf-8;'
  );
}

export async function exportElementAsPNG(
  element: HTMLElement,
  filename: string
): Promise<string> {
  const isDark = document.documentElement.classList.contains('dark');
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
  });
  const finalName = filename.endsWith('.png') ? filename : `${filename}.png`;
  triggerDataUrlDownload(dataUrl, finalName);
  return dataUrl;
}

export async function captureElementPNGDataUrl(element: HTMLElement): Promise<string> {
  const isDark = document.documentElement.classList.contains('dark');
  return toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
  });
}

function getLastAutoTableY(doc: jsPDF, fallbackY: number): number {
  const docWithTable = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return docWithTable.lastAutoTable?.finalY ?? fallbackY;
}

export function exportStudyPDF(
  study: Study,
  analytics: StudyAnalytics,
  chartImages?: { name: string; dataUrl: string }[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(30, 41, 59);
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 36, y);
    y += 6;
  };

  // Header Banner
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text(study.title, margin, 13, { maxWidth });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(224, 231, 255);
  doc.text(
    `VC-Sortly UX Research Report  •  Generated ${new Date().toLocaleDateString()}  •  ${study.method.toUpperCase()} Card Sort`,
    margin,
    21
  );
  y = 36;

  // 1. Study Information & Methodology
  addSectionHeading('1. Study Information & Methodology');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);

  const methodDesc: Record<Study['method'], string> = {
    open: 'Open Card Sort — participants grouped cards and created their own category labels.',
    closed: 'Closed Card Sort — participants sorted cards into predefined categories.',
    hybrid:
      'Hybrid Card Sort — participants used predefined categories or created new ones as needed.',
  };

  const infoLines = doc.splitTextToSize(
    `Description: ${study.description || 'No description provided.'}\nMethodology: ${methodDesc[study.method]} Similarity is calculated as pairwise co-occurrence percentage across completed responses, and hierarchical clustering uses UPGMA (average-linkage) on distance = 100 - similarity.`,
    maxWidth
  );
  doc.text(infoLines, margin, y);
  y += infoLines.length * 4.8 + 4;

  // 2. Participant Count & Overview
  addSectionHeading('2. Participant Summary');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Metric', 'Value']],
    body: [
      ['Total Participants', String(analytics.overview.totalParticipants)],
      ['Completed Sorts', String(analytics.overview.completedCount)],
      ['Incomplete Sorts', String(analytics.overview.incompleteCount)],
      ['Completion Rate', `${analytics.overview.completionRate}%`],
      ['Total Cards', String(analytics.overview.totalCards)],
      ['Unique Categories Created', String(analytics.overview.totalCategories)],
      ['Avg Completion Duration', formatDuration(analytics.overview.avgDurationSeconds)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
  });
  y = getLastAutoTableY(doc, y + 30) + 8;

  // 3. Card List
  addSectionHeading('3. Study Card Inventory');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Card Label', 'Top Category', 'Consensus', 'Uncategorized']],
    body: analytics.cardStats.map((c, idx) => [
      String(idx + 1),
      c.label,
      c.topCategory ?? '—',
      `${c.consensusScore}%`,
      String(c.timesUncategorized),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
  });
  y = getLastAutoTableY(doc, y + 30) + 8;

  // 4. Category Analysis
  addSectionHeading('4. Category Analysis');
  if (analytics.popularCategories.length === 0) {
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No completed category placements recorded yet.', margin, y);
    y += 8;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category Name', 'Participants', 'Cards Placed', 'Avg / Participant', 'Top Cards']],
      body: analytics.popularCategories.map((cat) => [
        cat.name,
        String(cat.participantCount),
        String(cat.totalCardsPlaced),
        String(cat.avgCardsPerParticipant),
        cat.topCards
          .slice(0, 3)
          .map((t) => `${t.label} (${t.percentage}%)`)
          .join(', ') || '—',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    });
    y = getLastAutoTableY(doc, y + 30) + 8;
  }

  // 5. Similarity Matrix Summary (High-Affinity & Divergent Pairs)
  addSectionHeading('5. Similarity Matrix Summary');
  const pairRows = [
    ...analytics.highAffinityPairs.slice(0, 8).map((p) => [
      'High Affinity (≥60%)',
      `${p.cardALabel} ↔ ${p.cardBLabel}`,
      `${p.similarity}%`,
    ]),
    ...analytics.divergentPairs.slice(0, 6).map((p) => [
      'Divergent (≤15%)',
      `${p.cardALabel} ↔ ${p.cardBLabel}`,
      `${p.similarity}%`,
    ]),
  ];

  if (pairRows.length === 0) {
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Not enough completed responses to compute pairwise similarity.', margin, y);
    y += 8;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Relationship', 'Card Pair', 'Co-occurrence']],
      body: pairRows,
      theme: 'grid',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    });
    y = getLastAutoTableY(doc, y + 30) + 8;
  }

  // 6. Key Findings & Recommendations
  addSectionHeading('6. Key Findings & Recommendations');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('Key Findings', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (analytics.insights.keyFindings.length === 0) {
    doc.text('• No completed participant data available yet.', margin + 2, y);
    y += 6;
  } else {
    for (const finding of analytics.insights.keyFindings) {
      const wrapped = doc.splitTextToSize(`• ${finding}`, maxWidth - 4);
      ensureSpace(wrapped.length * 4.5 + 2);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4.5 + 1.5;
    }
  }

  y += 3;
  ensureSpace(12);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Recommendations', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (analytics.insights.recommendations.length === 0) {
    doc.text('• Collect at least one completed sort to generate recommendations.', margin + 2, y);
    y += 6;
  } else {
    for (const rec of analytics.insights.recommendations) {
      const wrapped = doc.splitTextToSize(`• ${rec}`, maxWidth - 4);
      ensureSpace(wrapped.length * 4.5 + 2);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4.5 + 1.5;
    }
  }

  // 7. Captured Chart Snapshots
  if (chartImages && chartImages.length > 0) {
    for (const img of chartImages) {
      doc.addPage();
      y = 18;
      addSectionHeading(`Visual Snapshot: ${img.name}`);
      try {
        const props = doc.getImageProperties(img.dataUrl);
        const ratio = props.height / props.width;
        const imgW = maxWidth;
        const imgH = Math.min(pageHeight - y - 20, imgW * ratio);
        doc.addImage(img.dataUrl, 'PNG', margin, y, imgW, imgH);
      } catch {
        doc.setFontSize(9);
        doc.setTextColor(185, 28, 28);
        doc.text('Could not embed chart image.', margin, y);
      }
    }
  }

  doc.save(`${sanitizeFilename(study.title)}-research-report.pdf`);
}
