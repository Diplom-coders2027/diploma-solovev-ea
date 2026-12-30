import { Router, Request, Response } from 'express';
import { prisma } from '../db';

const router = Router();

// ==================== МЕСТА ====================

router.get('/places', async (_req: Request, res: Response) => {
  try {
    const places = await prisma.place.findMany({
      include: {
        _count: { select: { events: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json(places);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось загрузить места' });
  }
});

router.post('/places', async (req: Request, res: Response) => {
  const { name, region, description } = req.body as {
    name?: string;
    region?: string | null;
    description?: string | null;
  };

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Название места обязательно' });
  }

  try {
    const place = await prisma.place.create({
      data: {
        name: name.trim(),
        region: region?.trim() || null,
        description: description?.trim() || null,
      },
    });
    res.status(201).json(place);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось создать место' });
  }
});

router.put('/places/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { name, region, description } = req.body as {
    name?: string;
    region?: string | null;
    description?: string | null;
  };

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Название места обязательно' });
  }

  try {
    const updated = await prisma.place.update({
      where: { id },
      data: {
        name: name.trim(),
        region: region?.trim() || null,
        description: description?.trim() || null,
      },
      include: {
        _count: { select: { events: true } },
      },
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось обновить место' });
  }
});

router.delete('/places/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    await prisma.place.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить место' });
  }
});

// ==================== СОБЫТИЯ ====================

router.get('/events', async (_req: Request, res: Response) => {
  try {
    const events = await prisma.event.findMany({
      include: {
        place: true,
        persons: {
          select: { id: true, name: true, photoUrl: true },
        },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(events);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось загрузить события' });
  }
});

router.post('/events', async (req: Request, res: Response) => {
  const { title, date, description, placeId, personIds } = req.body as {
    title?: string;
    date?: string | null;
    description?: string | null;
    placeId?: number | null;
    personIds?: number[];
  };

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название события обязательно' });
  }

  try {
    const event = await prisma.event.create({
      data: {
        title: title.trim(),
        date: date || null,
        description: description?.trim() || null,
        placeId: placeId ?? null,
        ...(Array.isArray(personIds) &&
          personIds.length > 0 && {
            persons: {
              connect: personIds.map((id) => ({ id: Number(id) })),
            },
          }),
      },
      include: {
        place: true,
        persons: { select: { id: true, name: true, photoUrl: true } },
      },
    });
    res.status(201).json(event);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось создать событие' });
  }
});

router.put('/events/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { title, date, description, placeId, personIds } = req.body as {
    title?: string;
    date?: string | null;
    description?: string | null;
    placeId?: number | null;
    personIds?: number[];
  };

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Название события обязательно' });
  }

  try {
    const updated = await prisma.event.update({
      where: { id },
      data: {
        title: title.trim(),
        date: date || null,
        description: description?.trim() || null,
        placeId: placeId ?? null,
        persons: {
          set: Array.isArray(personIds)
            ? personIds.map((pid) => ({ id: Number(pid) }))
            : [],
        },
      },
      include: {
        place: true,
        persons: { select: { id: true, name: true, photoUrl: true } },
      },
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось обновить событие' });
  }
});

router.delete('/events/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    await prisma.event.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить событие' });
  }
});

// ==================== ИСТОРИИ ====================

router.get('/stories', async (_req: Request, res: Response) => {
  try {
    const stories = await prisma.story.findMany({
      include: {
        persons: {
          select: { id: true, name: true, photoUrl: true },
        },
      },
      orderBy: [{ year: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(stories);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось загрузить истории' });
  }
});

router.post('/stories', async (req: Request, res: Response) => {
  const { title, content, year, personIds } = req.body as {
    title?: string;
    content?: string;
    year?: string | null;
    personIds?: number[];
  };

  if (!title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({ error: 'Заголовок и текст истории обязательны' });
  }

  try {
    const story = await prisma.story.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        year: year?.trim() || null,
        ...(Array.isArray(personIds) &&
          personIds.length > 0 && {
            persons: {
              connect: personIds.map((id) => ({ id: Number(id) })),
            },
          }),
      },
      include: {
        persons: { select: { id: true, name: true, photoUrl: true } },
      },
    });
    res.status(201).json(story);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось сохранить историю' });
  }
});

router.put('/stories/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { title, content, year, personIds } = req.body as {
    title?: string;
    content?: string;
    year?: string | null;
    personIds?: number[];
  };

  if (!title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({ error: 'Заголовок и текст истории обязательны' });
  }

  try {
    const updated = await prisma.story.update({
      where: { id },
      data: {
        title: title.trim(),
        content: content.trim(),
        year: year?.trim() || null,
        persons: {
          set: Array.isArray(personIds)
            ? personIds.map((pid) => ({ id: Number(pid) }))
            : [],
        },
      },
      include: {
        persons: { select: { id: true, name: true, photoUrl: true } },
      },
    });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось обновить историю' });
  }
});

router.delete('/stories/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    await prisma.story.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Не удалось удалить историю' });
  }
});

export default router;
