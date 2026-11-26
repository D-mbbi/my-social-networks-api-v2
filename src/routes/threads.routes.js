const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const threadsCol = () => getCollection('threads');
const groupsCol = () => getCollection('groups');
const eventsCol = () => getCollection('events');

function isGroupMemberOrAdmin(group, userId) {
  return group.members.includes(userId) || group.admins.includes(userId);
}

function isEventParticipantOrOrganizer(event, userId) {
  return event.participants.includes(userId) || event.organizers.includes(userId);
}

// CREATE : lié à 1 groupe OU 1 événement (jamais les deux)
router.post('/', async (req, res) => {
  const { title = '', groupId = null, eventId = null, authorId } = req.body;

  if ((groupId && eventId) || (!groupId && !eventId)) {
    return res.status(400).json({
      error: 'Un fil de discussion doit être lié à 1 groupe OU 1 événement, mais pas les deux.'
    });
  }

  if (groupId) {
    const group = await groupsCol().findOne({ id: groupId });
    if (!group) return res.status(404).json({ error: 'Groupe introuvable.' });
    if (authorId && !isGroupMemberOrAdmin(group, authorId)) {
      return res.status(403).json({ error: 'L’utilisateur n’appartient pas au groupe.' });
    }
  }

  if (eventId) {
    const event = await eventsCol().findOne({ id: eventId });
    if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
    if (authorId && !isEventParticipantOrOrganizer(event, authorId)) {
      return res.status(403).json({ error: 'L’utilisateur ne participe pas à cet événement.' });
    }
  }

  const thread = {
    id: createId('thr'),
    title,
    groupId: groupId || null,
    eventId: eventId || null,
    messages: [],
    createdAt: new Date().toISOString()
  };

  await threadsCol().insertOne({ ...thread });
  return res.status(201).json(thread);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { groupId, eventId } = req.query;
  const filter = {};
  if (groupId) filter.groupId = groupId;
  if (eventId) filter.eventId = eventId;

  const results = await threadsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const thread = await threadsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!thread) return res.status(404).json({ error: 'Fil de discussion introuvable.' });
  res.json(thread);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const updates = { updatedAt: new Date().toISOString() };
  if (req.body.title !== undefined) updates.title = req.body.title;

  const updated = await threadsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );
  if (!updated) return res.status(404).json({ error: 'Fil de discussion introuvable.' });
  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await threadsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Fil de discussion introuvable.' });
  res.json({ deleted });
});

// Ajouter un message
router.post('/:id/messages', async (req, res) => {
  const thread = await threadsCol().findOne({ id: req.params.id });
  if (!thread) return res.status(404).json({ error: 'Fil de discussion introuvable.' });

  const { authorId, content } = req.body;
  if (!authorId || !content) {
    return res.status(400).json({ error: 'Les champs authorId et content sont requis.' });
  }

  if (thread.groupId) {
    const group = await groupsCol().findOne({ id: thread.groupId });
    if (!group || !isGroupMemberOrAdmin(group, authorId)) {
      return res.status(403).json({ error: 'Seul un membre ou administrateur du groupe peut poster.' });
    }
    const isAdmin = group.admins.includes(authorId);
    if (!isAdmin && !group.allowMemberPosts) {
      return res.status(403).json({ error: 'Les membres ne sont pas autorisés à publier dans ce groupe.' });
    }
  }

  if (thread.eventId) {
    const event = await eventsCol().findOne({ id: thread.eventId });
    if (!event || !isEventParticipantOrOrganizer(event, authorId)) {
      return res.status(403).json({ error: 'Seul un participant ou organisateur peut poster.' });
    }
  }

  const message = {
    id: createId('msg'),
    authorId,
    content,
    comments: [],
    createdAt: new Date().toISOString()
  };

  await threadsCol().updateOne({ id: req.params.id }, { $push: { messages: message } });
  return res.status(201).json(message);
});

// Commenter un message
router.post('/:id/messages/:messageId/comments', async (req, res) => {
  const thread = await threadsCol().findOne({ id: req.params.id });
  if (!thread) return res.status(404).json({ error: 'Fil de discussion introuvable.' });

  const message = thread.messages.find((m) => m.id === req.params.messageId);
  if (!message) return res.status(404).json({ error: 'Message introuvable.' });

  const { authorId, content } = req.body;
  if (!authorId || !content) {
    return res.status(400).json({ error: 'Les champs authorId et content sont requis.' });
  }

  if (thread.groupId) {
    const group = await groupsCol().findOne({ id: thread.groupId });
    if (!group || !isGroupMemberOrAdmin(group, authorId)) {
      return res.status(403).json({ error: 'Seul un membre ou administrateur peut commenter.' });
    }
  }

  if (thread.eventId) {
    const event = await eventsCol().findOne({ id: thread.eventId });
    if (!event || !isEventParticipantOrOrganizer(event, authorId)) {
      return res.status(403).json({ error: 'Seul un participant ou organisateur peut commenter.' });
    }
  }

  const comment = {
    id: createId('cmt'),
    authorId,
    content,
    createdAt: new Date().toISOString()
  };

  await threadsCol().updateOne(
    { id: req.params.id, 'messages.id': req.params.messageId },
    { $push: { 'messages.$.comments': comment } }
  );

  return res.status(201).json(comment);
});

module.exports = router;