import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const STUDIES_FILE = path.join(DATA_DIR, 'studies.json');
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Serialize file writes to prevent race conditions when multiple responses arrive together.
let writeQueue = Promise.resolve();

async function ensureDataFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STUDIES_FILE);
  } catch {
    await fs.writeFile(STUDIES_FILE, JSON.stringify({}, null, 2), 'utf8');
  }
}

async function readStudiesMap() {
  await ensureDataFile();
  try {
    const raw = await fs.readFile(STUDIES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

function writeStudiesMap(studiesMap) {
  const nextWrite = writeQueue.then(async () => {
    await ensureDataFile();
    const tempFile = `${STUDIES_FILE}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(studiesMap, null, 2), 'utf8');
    await fs.rename(tempFile, STUDIES_FILE);
  });
  writeQueue = nextWrite.catch(() => {});
  return nextWrite;
}

function generateShareId() {
  return crypto.randomBytes(4).toString('hex');
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/studies', async (req, res) => {
  try {
    const incoming = req.body?.study ?? req.body;
    if (!incoming || typeof incoming !== 'object' || typeof incoming.title !== 'string') {
      return res.status(400).json({ error: 'Invalid study payload.' });
    }

    const studiesMap = await readStudiesMap();
    let shareId =
      typeof incoming.shareId === 'string' && incoming.shareId.trim().length > 0
        ? incoming.shareId.trim()
        : generateShareId();

    while (!incoming.shareId && shareId in studiesMap) {
      shareId = generateShareId();
    }

    const existing = studiesMap[shareId];
    const now = new Date().toISOString();

    // Merge existing collected responses with any incoming ones, deduplicating by response.id
    const responseMap = new Map();
    if (existing && Array.isArray(existing.responses)) {
      for (const r of existing.responses) {
        if (r && typeof r.id === 'string') {
          responseMap.set(r.id, r);
        }
      }
    }
    if (Array.isArray(incoming.responses)) {
      for (const r of incoming.responses) {
        if (r && typeof r.id === 'string' && !responseMap.has(r.id)) {
          responseMap.set(r.id, r);
        }
      }
    }

    const study = {
      ...incoming,
      shareId,
      origin: 'shared',
      sharedAt: now,
      updatedAt: now,
      responses: Array.from(responseMap.values()),
    };

    studiesMap[shareId] = study;
    await writeStudiesMap(studiesMap);

    return res.json({ study });
  } catch (err) {
    console.error('Error saving study:', err);
    return res.status(500).json({ error: 'Failed to save shared study.' });
  }
});

app.get('/api/studies/:shareId', async (req, res) => {
  try {
    const { shareId } = req.params;
    const studiesMap = await readStudiesMap();
    const study = studiesMap[shareId];
    if (!study) {
      return res.status(404).json({ error: 'Shared study not found.' });
    }
    return res.json({ study });
  } catch (err) {
    console.error('Error fetching study:', err);
    return res.status(500).json({ error: 'Failed to load shared study.' });
  }
});

app.post('/api/studies/:shareId/responses', async (req, res) => {
  try {
    const { shareId } = req.params;
    const response = req.body?.response ?? req.body;

    if (!response || typeof response !== 'object' || typeof response.id !== 'string') {
      return res.status(400).json({ error: 'Invalid participant response payload.' });
    }

    const studiesMap = await readStudiesMap();
    const study = studiesMap[shareId];
    if (!study) {
      return res.status(404).json({ error: 'Shared study not found.' });
    }

    const existingResponses = Array.isArray(study.responses) ? study.responses : [];
    const alreadyExists = existingResponses.some((r) => r && r.id === response.id);

    const updatedStudy = {
      ...study,
      updatedAt: new Date().toISOString(),
      responses: alreadyExists ? existingResponses : [...existingResponses, response],
    };

    studiesMap[shareId] = updatedStudy;
    await writeStudiesMap(studiesMap);

    return res.json({ ok: true, study: updatedStudy });
  } catch (err) {
    console.error('Error submitting response:', err);
    return res.status(500).json({ error: 'Failed to submit participant response.' });
  }
});

app.listen(PORT, () => {
  console.log(`VC-Sortly backend listening on http://localhost:${PORT}`);
});
