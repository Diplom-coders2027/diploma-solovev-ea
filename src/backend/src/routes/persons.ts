import { Router, Request, Response } from 'express';
import { prisma } from '../db';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { parseGedcomFile } from '../gedcom';
import { generateGedcom } from '../gedcomExport';

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `person-${req.params.id}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const audioDir = path.join(__dirname, '../../uploads/audio');
if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, audioDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `audio-person-${req.params.id}-${Date.now()}${ext}`);
  },
});

const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
});

const docDir = path.join(__dirname, '../../uploads/documents');
if (!fs.existsSync(docDir)) {
  fs.mkdirSync(docDir, { recursive: true });
}

const docStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, docDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `doc-person-${req.params.id}-${Date.now()}${ext}`);
  },
});

const uploadDoc = multer({
  storage: docStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const uploadGedcom = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = Router();

function removeFileIfExists(relativeUrl: string | null | undefined) {
  if (!relativeUrl) return;
  const filePath = path.join(__dirname, '../../', relativeUrl);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.error('Ошибка удаления файла:', filePath, e);
    }
  }
}

async function hasCycle(personId: number, candidateParentId: number | null | undefined): Promise<boolean> {
  if (!candidateParentId) return false;
  if (personId === candidateParentId) return true;

  const all = await prisma.person.findMany({
    select: { id: true, parentId: true, parent2Id: true },
  });
  const map = new Map(all.map((p) => [p.id, p]));
  const visited = new Set<number>();
  const stack: number[] = [candidateParentId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === personId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const node = map.get(current);
    if (node?.parentId) stack.push(node.parentId);
    if (node?.parent2Id) stack.push(node.parent2Id);
  }
  return false;
}

// GET /persons — список
router.get('/', async (_req: Request, res: Response) => {
  const persons = await prisma.person.findMany({
    orderBy: { id: 'asc' },
  });
  res.json(persons);
});

// GET /persons/tree — дерево
router.get('/tree', async (_req: Request, res: Response) => {
  const persons = await prisma.person.findMany({
    orderBy: { id: 'asc' },
  });

  type TreeNode = (typeof persons)[number] & { children: TreeNode[] };
  const map = new Map<number, TreeNode>();
  const roots: TreeNode[] = [];

  persons.forEach((p) => {
    map.set(p.id, { ...p, children: [] });
  });

  persons.forEach((p) => {
    const node = map.get(p.id)!;
    let hasParent = false;

    if (p.parentId && map.has(p.parentId)) {
      map.get(p.parentId)!.children.push(node);
      hasParent = true;
    }
    if (p.parent2Id && map.has(p.parent2Id)) {
      map.get(p.parent2Id)!.children.push(node);
      hasParent = true;
    }

    if (!hasParent) {
      roots.push(node);
    }
  });

  res.json(roots);
});

// POST /persons/import/gedcom — импорт GEDCOM
router.post('/import/gedcom', uploadGedcom.single('gedcom'), async (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }

  try {
    const { persons } = parseGedcomFile(req.file.buffer);

    if (persons.length === 0) {
      return res.status(400).json({ error: 'Файл пуст или не содержит людей' });
    }

    const xrefToId = new Map<string, number>();

    for (const p of persons) {
      const created = await prisma.person.create({
        data: {
          name: p.name,
          birthDate: p.birthDate,
          deathDate: p.deathDate ?? null,
          birthPlace: p.birthPlace ?? null,
        },
      });
      xrefToId.set(p.xref, created.id);
    }

    for (const p of persons) {
      const childId = xrefToId.get(p.xref);
      if (!childId) continue;

      const parentId = p.parentXrefs[0] ? xrefToId.get(p.parentXrefs[0]) : null;
      const parent2Id = p.parentXrefs[1] ? xrefToId.get(p.parentXrefs[1]) : null;

      if (parentId || parent2Id) {
        await prisma.person.update({
          where: { id: childId },
          data: {
            parentId: parentId ?? null,
            parent2Id: parent2Id ?? null,
          },
        });
      }
    }

    res.json({
      success: true,
      imported: persons.length,
    });
  } catch (error) {
    console.error('GEDCOM import error:', error);
    res.status(500).json({
      error: 'Не удалось распарсить GEDCOM',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// GET /persons/export/gedcom — экспорт GEDCOM
router.get('/export/gedcom', async (_req: Request, res: Response) => {
  try {
    const gedcom = await generateGedcom();
    const filename = `family-archive-${Date.now()}.ged`;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(gedcom);
  } catch (error) {
    console.error('GEDCOM export error:', error);
    res.status(500).json({ error: 'Не удалось создать GEDCOM' });
  }
});

// POST /persons/:id/photo — загрузить фото
router.post('/:id/photo', upload.single('photo'), async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }

  const photoUrl = `/uploads/${req.file.filename}`;

  try {
    const existing = await prisma.person.findUnique({ where: { id } });
    if (existing?.photoUrl) {
      removeFileIfExists(existing.photoUrl);
    }

    const updated = await prisma.person.update({
      where: { id },
      data: { photoUrl },
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось сохранить фото' });
  }
});

// POST /persons — добавить
router.post('/', async (req: Request, res: Response) => {
  const { name, birthDate, deathDate, birthPlace, bio, parentId, parent2Id } = req.body as {
    name: string;
    birthDate?: string | null;
    deathDate?: string | null;
    birthPlace?: string | null;
    bio?: string | null;
    parentId?: number | null;
    parent2Id?: number | null;
  };

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Имя обязательно' });
  }

  const newPerson = await prisma.person.create({
    data: {
      name: name.trim(),
      birthDate: birthDate || null,
      deathDate: deathDate || null,
      birthPlace: birthPlace?.trim() || null,
      bio: bio?.trim() || null,
      parentId: parentId ?? null,
      parent2Id: parent2Id ?? null,
    },
  });
  res.status(201).json(newPerson);
});

// PUT /persons/:id — обновить
router.put('/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { name, birthDate, deathDate, birthPlace, bio, parentId, parent2Id } = req.body as {
    name?: string;
    birthDate?: string | null;
    deathDate?: string | null;
    birthPlace?: string | null;
    bio?: string | null;
    parentId?: number | null;
    parent2Id?: number | null;
  };

  try {
    if (await hasCycle(id, parentId) || await hasCycle(id, parent2Id)) {
      return res.status(400).json({ error: 'Нельзя указать потомка в качестве родителя (цикл в дереве)' });
    }

    const updated = await prisma.person.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(birthDate !== undefined && { birthDate }),
        ...(deathDate !== undefined && { deathDate }),
        ...(birthPlace !== undefined && { birthPlace: birthPlace?.trim() || null }),
        ...(bio !== undefined && { bio: bio?.trim() || null }),
        ...(parentId !== undefined && { parentId }),
        ...(parent2Id !== undefined && { parent2Id }),
      },
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(404).json({ error: 'Person not found' });
  }
});

// POST /persons/:id/audio — загрузить аудио
router.post('/:id/audio', uploadAudio.single('audio'), async (req: Request, res: Response) => {
  const personId = Number(req.params.id);
  const { title } = req.body as { title?: string };

  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }

  const url = `/uploads/audio/${req.file.filename}`;

  try {
    const audio = await prisma.audio.create({
      data: { personId, url, title: title || null },
    });
    res.status(201).json(audio);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось сохранить аудио' });
  }
});

// GET /persons/:id/audios — список аудио
router.get('/:id/audios', async (req: Request, res: Response) => {
  const personId = Number(req.params.id);
  const audios = await prisma.audio.findMany({
    where: { personId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(audios);
});

// DELETE /persons/:id/audios/:audioId — удалить аудио
router.delete('/:id/audios/:audioId', async (req: Request, res: Response) => {
  const audioId = Number(req.params.audioId);

  try {
    const audio = await prisma.audio.findUnique({ where: { id: audioId } });
    if (!audio) return res.status(404).json({ error: 'Audio not found' });

    removeFileIfExists(audio.url);
    await prisma.audio.delete({ where: { id: audioId } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить аудио' });
  }
});

// POST /persons/:id/documents — загрузить архивный документ/фото
router.post('/:id/documents', uploadDoc.single('document'), async (req: Request, res: Response) => {
  const personId = Number(req.params.id);
  const { title, year } = req.body as { title?: string; year?: string };

  if (!req.file) {
    return res.status(400).json({ error: 'Файл не загружен' });
  }

  const url = `/uploads/documents/${req.file.filename}`;

  try {
    const doc = await prisma.document.create({
      data: {
        personId,
        url,
        title: title?.trim() || null,
        year: year?.trim() || null,
      },
    });
    res.status(201).json(doc);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось сохранить документ' });
  }
});

// GET /persons/:id/documents — список архивных документов
router.get('/:id/documents', async (req: Request, res: Response) => {
  const personId = Number(req.params.id);
  const docs = await prisma.document.findMany({
    where: { personId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(docs);
});

// DELETE /persons/:id/documents/:docId — удалить архивный документ
router.delete('/:id/documents/:docId', async (req: Request, res: Response) => {
  const docId = Number(req.params.docId);

  try {
    const doc = await prisma.document.findUnique({ where: { id: docId } });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    removeFileIfExists(doc.url);
    await prisma.document.delete({ where: { id: docId } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить документ' });
  }
});

// DELETE /persons/:id — удалить человека вместе с медиафайлами
router.delete('/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    const person = await prisma.person.findUnique({
      where: { id },
      include: { audios: true, documents: true },
    });
    if (!person) return res.status(404).json({ error: 'Person not found' });

    removeFileIfExists(person.photoUrl);
    for (const audio of person.audios) {
      removeFileIfExists(audio.url);
    }
    for (const doc of person.documents) {
      removeFileIfExists(doc.url);
    }

    await prisma.person.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить человека' });
  }
});

export default router;

