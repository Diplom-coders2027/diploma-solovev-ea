import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import personsRouter from './routes/persons';
import statsRouter from './routes/stats';
import archiveRouter from './routes/archive';

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

// Раздача загруженных фото и аудио
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API маршруты
app.use('/persons', personsRouter);
app.use('/stats', statsRouter);
app.use('/archive', archiveRouter);

// Раздача собранного фронтенда (в Docker / production)
const publicDir = path.join(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${port}`);
});
