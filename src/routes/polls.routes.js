const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const pollsCol = () => getCollection('polls');
const eventsCol = () => getCollection('events');

// CREATE
router.post('/', async (req, res) => {
  const { eventId, organizerId, title, questions = [] } = req.body;

  if (!eventId || !organizerId || !title || !Array.isArray(questions) || questions.length < 1) {
    return res.status(400).json({
      error: 'eventId, organizerId, title et au moins une question (questions) sont requis.'
    });
  }

  const event = await eventsCol().findOne({ id: eventId });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
  if (!event.organizers.includes(organizerId)) {
    return res.status(403).json({ error: 'Seul un organisateur de l’événement peut créer un sondage.' });
  }

  const formattedQuestions = questions.map((q) => {
    if (!q.text || !Array.isArray(q.options) || q.options.length < 2) {
      throw Object.assign(new Error('Chaque question doit contenir text et au moins 2 options.'), {
        status: 400
      });
    }
    return {
      id: createId('qst'),
      text: q.text,
      options: q.options.map((opt, idx) =>
        typeof opt === 'string'
          ? { id: `opt_${idx + 1}`, label: opt }
          : { id: opt.id || `opt_${idx + 1}`, label: opt.label }
      )
    };
  });

  const poll = {
    id: createId('pll'),
    eventId,
    organizerId,
    title,
    questions: formattedQuestions,
    responses: [],
    createdAt: new Date().toISOString()
  };

  await pollsCol().insertOne({ ...poll });
  return res.status(201).json(poll);
});

// READ ALL + SEARCH (CRUDS)
router.get('/', async (req, res) => {
  const { eventId } = req.query;
  const filter = eventId ? { eventId } : {};
  const results = await pollsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/:id', async (req, res) => {
  const poll = await pollsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!poll) return res.status(404).json({ error: 'Sondage introuvable.' });
  res.json(poll);
});

// UPDATE
router.put('/:id', async (req, res) => {
  const updates = { updatedAt: new Date().toISOString() };
  if (req.body.title !== undefined) updates.title = req.body.title;

  const updated = await pollsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', projection: { _id: 0 } }
  );
  if (!updated) return res.status(404).json({ error: 'Sondage introuvable.' });
  res.json(updated);
});

// DELETE
router.delete('/:id', async (req, res) => {
  const deleted = await pollsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Sondage introuvable.' });
  res.json({ deleted });
});

// Répondre au sondage
router.post('/:id/answers', async (req, res) => {
  const poll = await pollsCol().findOne({ id: req.params.id });
  if (!poll) return res.status(404).json({ error: 'Sondage introuvable.' });

  const event = await eventsCol().findOne({ id: poll.eventId });
  if (!event) return res.status(404).json({ error: 'Événement associé introuvable.' });

  const { participantId, answers = [] } = req.body;
  if (!participantId || !Array.isArray(answers) || answers.length === 0) {
    return res.status(400).json({ error: 'participantId et answers sont requis.' });
  }
  if (!event.participants.includes(participantId) && !event.organizers.includes(participantId)) {
    return res.status(403).json({ error: 'Seul un participant de l’événement peut répondre au sondage.' });
  }

  for (const ans of answers) {
    const question = poll.questions.find((q) => q.id === ans.questionId);
    if (!question) {
      return res.status(400).json({ error: `Question ${ans.questionId} introuvable dans ce sondage.` });
    }
    const validOption = question.options.some((o) => o.id === ans.optionId);
    if (!validOption) {
      return res.status(400).json({ error: `Option ${ans.optionId} invalide pour la question ${ans.questionId}.` });
    }
  }

  const record = {
    id: createId('ans'),
    participantId,
    answers,
    submittedAt: new Date().toISOString()
  };

  await pollsCol().updateOne({ id: req.params.id }, { $push: { responses: record } });
  return res.status(201).json(record);
});

module.exports = router;