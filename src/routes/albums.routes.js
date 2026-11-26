const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const albumsCol = () => getCollection('albums');
const eventsCol = () => getCollection('events');

function isParticipant(event, userId) {
  return event.participants.includes(userId) || event.organizers.includes(userId);
}

// CREATE
router.post('/', async (req, res) => {
  const { eventId, title = 'Album photo' } = req.body;
  if (!eventId) return res.status(400).json({ error: 'Le champ eventId est requis.' });

  const event = await eventsCol().findOne({ id: eventId });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });

  const album = {
    id: createId('alb'),
    eventId,
    title,
    photos: [],
    createdAt: new Date().toISOString()
  };

  await albumsCol().insertOne({ ...album });
  return res.status(201).json(album);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { eventId } = req.query;
  const filter = eventId ? { eventId } : {};
  const results = await albumsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const album = await albumsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!album) return res.status(404).json({ error: 'Album introuvable.' });
  res.json(album);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const updates = { updatedAt: new Date().toISOString() };
  if (req.body.title !== undefined) updates.title = req.body.title;

  const updated = await albumsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );
  if (!updated) return res.status(404).json({ error: 'Album introuvable.' });
  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await albumsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Album introuvable.' });
  res.json({ deleted });
});

// Ajouter une photo
router.post('/:id/photos', async (req, res) => {
  const album = await albumsCol().findOne({ id: req.params.id });
  if (!album) return res.status(404).json({ error: 'Album introuvable.' });

  const event = await eventsCol().findOne({ id: album.eventId });
  if (!event) return res.status(404).json({ error: 'Événement associé introuvable.' });

  const { userId, url, caption = '' } = req.body;
  if (!userId || !url) {
    return res.status(400).json({ error: 'Les champs userId et url sont requis.' });
  }
  if (!isParticipant(event, userId)) {
    return res.status(403).json({ error: 'Seul un participant de l’événement peut poster une photo.' });
  }

  const photo = {
    id: createId('pht'),
    userId,
    url,
    caption,
    comments: [],
    createdAt: new Date().toISOString()
  };

  await albumsCol().updateOne({ id: req.params.id }, { $push: { photos: photo } });
  return res.status(201).json(photo);
});

// Commenter une photo
router.post('/:id/photos/:photoId/comments', async (req, res) => {
  const album = await albumsCol().findOne({ id: req.params.id });
  if (!album) return res.status(404).json({ error: 'Album introuvable.' });

  const event = await eventsCol().findOne({ id: album.eventId });
  if (!event) return res.status(404).json({ error: 'Événement associé introuvable.' });

  const photo = album.photos.find((p) => p.id === req.params.photoId);
  if (!photo) return res.status(404).json({ error: 'Photo introuvable.' });

  const { userId, content } = req.body;
  if (!userId || !content) {
    return res.status(400).json({ error: 'Les champs userId et content sont requis.' });
  }
  if (!isParticipant(event, userId)) {
    return res.status(403).json({ error: 'Seul un participant de l’événement peut commenter une photo.' });
  }

  const comment = {
    id: createId('pcmt'),
    userId,
    content,
    createdAt: new Date().toISOString()
  };

  await albumsCol().updateOne(
    { id: req.params.id, 'photos.id': req.params.photoId },
    { $push: { 'photos.$.comments': comment } }
  );

  return res.status(201).json(comment);
});

module.exports = router;