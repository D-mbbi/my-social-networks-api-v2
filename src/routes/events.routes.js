const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const eventsCol = () => getCollection('events');
const groupsCol = () => getCollection('groups');

// CREATE (Étape 1 : configuration rapide + invitation auto si lié à un groupe)
router.post('/', async (req, res) => {
  const {
    name,
    description = '',
    startDate,
    endDate,
    location,
    coverPhoto = '',
    visibility = 'public',
    organizers = [],
    participants = [],
    groupId = null,
    ticketingEnabled = false,
    shoppingListEnabled = false,
    carpoolingEnabled = false
  } = req.body;

  if (!name || !startDate || !endDate || !location) {
    return res.status(400).json({
      error: 'Les champs name, startDate, endDate et location sont obligatoires.'
    });
  }
  if (!Array.isArray(organizers) || organizers.length < 1) {
    return res.status(400).json({
      error: 'Un événement doit être géré par au moins un organisateur (organizers).'
    });
  }
  if (!['public', 'private'].includes(visibility)) {
    return res.status(400).json({
      error: 'La visibilité doit être "public" ou "private".'
    });
  }

  let invitedParticipants = [...new Set(participants)];

  if (groupId) {
    const group = await groupsCol().findOne({ id: groupId });
    if (!group) {
      return res.status(404).json({ error: 'Groupe associé introuvable.' });
    }
    const creator = organizers[0];
    const isAdmin = group.admins.includes(creator);
    if (!isAdmin && !group.allowMemberEvents) {
      return res.status(403).json({
        error: 'Les membres ne sont pas autorisés à créer des événements dans ce groupe.'
      });
    }
    invitedParticipants = [...new Set([...invitedParticipants, ...group.members])];
  }

  const event = {
    id: createId('evt'),
    name: String(name).trim(),
    description,
    startDate,
    endDate,
    location,
    coverPhoto,
    visibility,
    organizers: [...new Set(organizers)],
    participants: invitedParticipants,
    groupId,
    canShareExternally: visibility === 'public',
    ticketingEnabled: Boolean(ticketingEnabled),
    shoppingListEnabled: Boolean(shoppingListEnabled),
    carpoolingEnabled: Boolean(carpoolingEnabled),
    createdAt: new Date().toISOString()
  };

  await eventsCol().insertOne({ ...event });
  return res.status(201).json(event);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { q, visibility, groupId } = req.query;
  const filter = {};
  if (visibility) filter.visibility = visibility;
  if (groupId) filter.groupId = groupId;
  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { location: regex }];
  }

  const results = await eventsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const event = await eventsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
  res.json(event);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const existing = await eventsCol().findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Événement introuvable.' });

  const allowedFields = [
    'name',
    'description',
    'startDate',
    'endDate',
    'location',
    'coverPhoto',
    'visibility',
    'organizers',
    'participants',
    'ticketingEnabled',
    'shoppingListEnabled',
    'carpoolingEnabled'
  ];

  const updates = { updatedAt: new Date().toISOString() };
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const nextOrganizers = updates.organizers || existing.organizers;
  if (!Array.isArray(nextOrganizers) || nextOrganizers.length < 1) {
    return res.status(400).json({ error: 'Au moins un organisateur est requis.' });
  }

  const nextVisibility = updates.visibility || existing.visibility;
  updates.canShareExternally = nextVisibility === 'public';

  const updated = await eventsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );

  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await eventsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Événement introuvable.' });
  res.json({ deleted });
});

module.exports = router;