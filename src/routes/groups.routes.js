const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const groupsCol = () => getCollection('groups');

// CREATE
router.post('/', async (req, res) => {
  const {
    name,
    description = '',
    icon = '',
    coverPhoto = '',
    type = 'public',
    allowMemberPosts = true,
    allowMemberEvents = false,
    admins = [],
    members = []
  } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Le nom du groupe est requis.' });
  }
  if (!['public', 'private', 'secret'].includes(type)) {
    return res.status(400).json({
      error: 'Le type de groupe doit être "public", "private" ou "secret".'
    });
  }
  if (!Array.isArray(admins) || admins.length < 1) {
    return res.status(400).json({ error: 'Un groupe doit avoir au moins un administrateur.' });
  }

  const allMembers = [...new Set([...members, ...admins])];
  if (allMembers.length < 1) {
    return res.status(400).json({ error: 'Un groupe doit posséder au moins un membre.' });
  }

  const group = {
    id: createId('grp'),
    name: String(name).trim(),
    description,
    icon,
    coverPhoto,
    type,
    allowMemberPosts: Boolean(allowMemberPosts),
    allowMemberEvents: Boolean(allowMemberEvents),
    canShareEventsExternally: type === 'public',
    admins: [...new Set(admins)],
    members: allMembers,
    createdAt: new Date().toISOString()
  };

  await groupsCol().insertOne({ ...group });
  return res.status(201).json(group);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { q, type } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (q) {
    filter.name = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const results = await groupsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const group = await groupsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!group) return res.status(404).json({ error: 'Groupe introuvable.' });
  res.json(group);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const existing = await groupsCol().findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Groupe introuvable.' });

  const fields = [
    'name',
    'description',
    'icon',
    'coverPhoto',
    'type',
    'allowMemberPosts',
    'allowMemberEvents',
    'admins',
    'members'
  ];
  const updates = { updatedAt: new Date().toISOString() };

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const nextAdmins = updates.admins || existing.admins;
  const nextMembers = updates.members || existing.members;
  if (!Array.isArray(nextAdmins) || nextAdmins.length < 1) {
    return res.status(400).json({ error: 'Au moins un administrateur est requis.' });
  }
  if (!Array.isArray(nextMembers) || nextMembers.length < 1) {
    return res.status(400).json({ error: 'Au moins un membre est requis.' });
  }

  const nextType = updates.type || existing.type;
  updates.canShareEventsExternally = nextType === 'public';

  const updated = await groupsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );

  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await groupsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Groupe introuvable.' });
  res.json({ deleted });
});

module.exports = router;