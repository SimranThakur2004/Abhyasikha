/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import YouTubeTranscriptApi from 'youtube-transcript-api-node';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const api = new YouTubeTranscriptApi();

  app.use(express.json());

  // API Route to fetch YouTube Transcript
  app.post('/api/transcript', async (req, res) => {
    const { videoUrl } = req.body;
    if (!videoUrl) {
      return res.status(400).json({ error: 'Video URL is required' });
    }

    try {
      // Extract video ID
      const videoIdMatch = videoUrl.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([^& \n]+)/);
      const videoId = videoIdMatch ? videoIdMatch[1] : videoUrl;

      const transcript = await api.fetch(videoId, {
        languages: ['en', 'hi', 'mr'], // priority list
      });
      const fullText = transcript.getText();
      
      res.json({ transcript: fullText, videoId });
    } catch (error) {
      console.error('Error fetching transcript:', error);
      res.status(500).json({ error: 'Failed to fetch transcript. Ensure the video has captions enabled.' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
