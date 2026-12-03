# VC-Sortly – UX Card Sorting Tool

> *"Organize ideas. Understand users. Build better experiences."*

**VC-Sortly** is a 100% free, privacy-first, no-login UX Card Sorting web application built for UX researchers, product designers, information architects, and students.

---

## Creator

**Venkatesh Ammireddy**  
*Creative UX Director · AI-Native UX Architect · Design Director*  
Portfolio: [https://venkateshcreations.github.io/portfolio/](https://venkateshcreations.github.io/portfolio/)

---

## Key Features

- **Zero Login & Zero Account Friction**: Start creating studies, sorting cards, analyzing results, and exporting reports immediately with no signup or personal data collection.
- **Open, Closed & Hybrid Card Sorting**:
  - **Open**: Participants create, rename, and organize their own groups.
  - **Closed**: Participants sort cards into predefined categories only.
  - **Hybrid**: Predefined categories plus the flexibility to add custom groups.
- **Accessible Interactive Sorting**:
  - Smooth drag-and-drop powered by `@dnd-kit/core`.
  - Keyboard-accessible `"Move to..."` controls on every card.
  - Undo/Redo history stack, Reset with confirmation, and local autosave.
- **Practice & Sample Data**:
  - **Sample Study**: Pre-loaded *E-commerce Website Navigation* demo (`18` cards, `12` participant responses) clearly labeled as Demo data.
  - **Practice Templates**: One-click starter templates (*E-commerce Storefront*, *SaaS App & Settings*, *University Student Portal*) in Study Creator.
- **UX Research Analytics Dashboard**:
  - Study Overview KPIs & Recharts visualizations.
  - Interactive **Similarity Matrix** heatmap with sorting, filtering, and pair relationship inspector.
  - **Category Analysis** (popular categories, struggled/uncategorized cards, high-affinity & divergent pairs).
  - **Hierarchical Clustering (UPGMA)** rendered as an interactive **SVG Dendrogram** with a similarity threshold slider.
  - Individual participant response inspection.
- **Complete Export Center**:
  - **PDF Research Report** (methodology, participant summary, card list, category analysis, similarity summary, key findings, recommendations, and chart snapshots).
  - **Excel (.xlsx)** multi-sheet workbook, **CSV**, **JSON**, and **PNG** chart/matrix exports.
- **Flexible Sharing**:
  - **Local-First Mode**: Browser `localStorage` persistence + portable `.json` study packages and `#import=` URL links.
  - **Lightweight Anonymous Backend**: Optional Express server (`server/index.js`) for `?share=<shareId>` links that collect anonymous responses across devices.
- **Light & Dark Mode** + Interactive **FAQ Accordions** in Help / How It Works.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, `@dnd-kit/core`, `recharts`, `lucide-react`
- **Exports**: `jspdf`, `jspdf-autotable`, `xlsx`, `html-to-image`
- **Backend (Optional Sharing)**: Node.js, Express 5, CORS, JSON persistence
- **Testing & Quality**: Vitest, Oxlint, TypeScript (`tsc -b`)

---

## Getting Started

```bash
cd vc-sortly-app
pnpm install
```

### Run Frontend + Anonymous Sharing Backend
```bash
npm run dev:full
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

### Run Frontend Only (Local-First Mode)
```bash
npm run dev
```

### Run Tests, Lint & Production Build
```bash
npm test
npm run lint
npm run build
```

---

## Repository

[https://github.com/venkateshcreations/VC-Sortly-.git](https://github.com/venkateshcreations/VC-Sortly-.git)
