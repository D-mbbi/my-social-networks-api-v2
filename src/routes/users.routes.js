const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const usersCol = () => getCollection('users');

// CREATE
router.post('/', async (req, res) => {
  const { name, email, role = 'member' } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Les champs name et email sont requis.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = await usersCol().findOne({ email: normalizedEmail });
  if (exists) {
    return res.status(409).json({ error: 'Un utilisateur avec cet email existe déjà.' });
  }

  const user = {
    id: createId('usr'),
    name: String(name).trim(),
    email: normalizedEmail,
    role,
    createdAt: new Date().toISOString()
  };

  await usersCol().insertOne({ ...user });
  return res.status(201).json(user);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { q, email } = req.query;
  const filter = {};

  if (email) {
    filter.email = String(email).trim().toLowerCase();
  }
  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const results = await usersCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const user = await usersCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  res.json(user);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const user = await usersCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });

  const updates = { updatedAt: new Date().toISOString() };

  if (req.body.email) {
    const normalizedEmail = String(req.body.email).trim().toLowerCase();
    const duplicate = await usersCol().findOne({
      email: normalizedEmail,
      id: { $ne: user.id }
    });
    if (duplicate) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé par un autre compte.' });
    }
    updates.email = normalizedEmail;
  }
  if (req.body.name) updates.name = String(req.body.name).trim();
  if (req.body.role) updates.role = req.body.role;

  const updated = await usersCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );

  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await usersCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Utilisateur introuvable.' });
  res.json({ deleted });
});

module.exports = router;