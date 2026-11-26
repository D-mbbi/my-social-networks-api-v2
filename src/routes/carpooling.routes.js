const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const carpoolCol = () => getCollection('carpoolRides');
const eventsCol = () => getCollection('events');

// CREATE (Bonus)
router.post('/', async (req, res) => {
  const {
    eventId,
    driverId,
    departureLocation,
    departureTime,
    price,
    availableSeats,
    maxDetourMinutes
  } = req.body;

  if (
    !eventId ||
    !driverId ||
    !departureLocation ||
    !departureTime ||
    price === undefined ||
    availableSeats === undefined ||
    maxDetourMinutes === undefined
  ) {
    return res.status(400).json({
      error:
        'eventId, driverId, departureLocation, departureTime, price, availableSeats et maxDetourMinutes sont requis.'
    });
  }

  const event = await eventsCol().findOne({ id: eventId });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
  if (!event.carpoolingEnabled) {
    return res.status(400).json({ error: 'Le covoiturage n’est pas activé pour cet événement.' });
  }

  const ride = {
    id: createId('crp'),
    eventId,
    driverId,
    departureLocation,
    departureTime,
    price: Number(price),
    availableSeats: Number(availableSeats),
    maxDetourMinutes: Number(maxDetourMinutes),
    createdAt: new Date().toISOString()
  };

  await carpoolCol().insertOne({ ...ride });
  return res.status(201).json(ride);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { eventId, departureLocation } = req.query;
  const filter = {};
  if (eventId) filter.eventId = eventId;
  if (departureLocation) {
    filter.departureLocation = new RegExp(
      String(departureLocation).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
  }

  const results = await carpoolCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const ride = await carpoolCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!ride) return res.status(404).json({ error: 'Trajet de covoiturage introuvable.' });
  res.json(ride);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const existing = await carpoolCol().findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Trajet de covoiturage introuvable.' });

  const fields = [
    'departureLocation',
    'departureTime',
    'price',
    'availableSeats',
    'maxDetourMinutes'
  ];
  const updates = { updatedAt: new Date().toISOString() };

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      updates[field] =
        field === 'price' || field === 'availableSeats' || field === 'maxDetourMinutes'
          ? Number(req.body[field])
          : req.body[field];
    }
  }

  const updated = await carpoolCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );

  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await carpoolCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Trajet de covoiturage introuvable.' });
  res.json({ deleted });
});

module.exports = router;