const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const shoppingCol = () => getCollection('shoppingItems');
const eventsCol = () => getCollection('events');

// CREATE : élément unique par événement
router.post('/', async (req, res) => {
  const { eventId, userId, name, quantity, arrivalTime } = req.body;

  if (!eventId || !userId || !name || quantity === undefined || !arrivalTime) {
    return res.status(400).json({
      error: 'eventId, userId, name, quantity et arrivalTime sont requis.'
    });
  }

  const event = await eventsCol().findOne({ id: eventId });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
  if (!event.shoppingListEnabled) {
    return res.status(400).json({ error: 'La shopping list n’est pas activée pour cet événement.' });
  }

  const normalizedName = String(name).trim().toLowerCase();
  const duplicate = await shoppingCol().findOne({ eventId, normalizedName });
  if (duplicate) {
    return res.status(409).json({
      error: 'Cet élément est déjà prévu dans la shopping list de cet événement.'
    });
  }

  const item = {
    id: createId('shp'),
    eventId,
    userId,
    name: String(name).trim(),
    normalizedName,
    quantity,
    arrivalTime,
    createdAt: new Date().toISOString()
  };

  await shoppingCol().insertOne({ ...item });
  const { normalizedName: _ignored, ...publicItem } = item;
  return res.status(201).json(publicItem);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { eventId, q } = req.query;
  const filter = {};
  if (eventId) filter.eventId = eventId;
  if (q) {
    filter.name = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const results = await shoppingCol()
    .find(filter, { projection: { _id: 0, normalizedName: 0 } })
    .toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const item = await shoppingCol().findOne(
    { id: req.params.id },
    { projection: { _id: 0, normalizedName: 0 } }
  );
  if (!item) return res.status(404).json({ error: 'Élément introuvable.' });
  res.json(item);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const existing = await shoppingCol().findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Élément introuvable.' });

  const updates = { updatedAt: new Date().toISOString() };
  if (req.body.name) {
    const normalizedName = String(req.body.name).trim().toLowerCase();
    const duplicate = await shoppingCol().findOne({
      eventId: existing.eventId,
      normalizedName,
      id: { $ne: existing.id }
    });
    if (duplicate) {
      return res.status(409).json({ error: 'Cet élément existe déjà pour cet événement.' });
    }
    updates.name = String(req.body.name).trim();
    updates.normalizedName = normalizedName;
  }
  if (req.body.quantity !== undefined) updates.quantity = req.body.quantity;
  if (req.body.arrivalTime) updates.arrivalTime = req.body.arrivalTime;

  const updated = await shoppingCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0, normalizedName: 0 } }
  );

  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await shoppingCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0, normalizedName: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Élément introuvable.' });
  res.json({ deleted });
});

module.exports = router;