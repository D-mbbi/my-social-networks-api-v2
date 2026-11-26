const express = require('express');
const { getCollection, createId } = require('../data/db');

const router = express.Router();
const ticketTypesCol = () => getCollection('ticketTypes');
const ticketsCol = () => getCollection('tickets');
const eventsCol = () => getCollection('events');

// Créer un type de billet
router.post('/types', async (req, res) => {
  const { eventId, organizerId, name, amount, quantity } = req.body;

  if (!eventId || !organizerId || !name || amount === undefined || quantity === undefined) {
    return res.status(400).json({
      error: 'eventId, organizerId, name, amount et quantity sont requis.'
    });
  }

  const event = await eventsCol().findOne({ id: eventId });
  if (!event) return res.status(404).json({ error: 'Événement introuvable.' });
  if (event.visibility !== 'public') {
    return res.status(400).json({ error: 'La billetterie est réservée aux événements publics.' });
  }
  if (!event.ticketingEnabled) {
    return res.status(400).json({ error: 'La billetterie n’est pas activée pour cet événement.' });
  }
  if (!event.organizers.includes(organizerId)) {
    return res.status(403).json({ error: 'Seul un organisateur peut créer des types de billets.' });
  }

  const ticketType = {
    id: createId('tkt_type'),
    eventId,
    organizerId,
    name: String(name).trim(),
    amount: Number(amount),
    quantity: Number(quantity),
    soldCount: 0,
    createdAt: new Date().toISOString()
  };

  await ticketTypesCol().insertOne({ ...ticketType });
  return res.status(201).json(ticketType);
});

// Lister les types de billets
router.get('/types', async (req, res) => {
  const { eventId } = req.query;
  const filter = eventId ? { eventId } : {};
  const results = await ticketTypesCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// Acheter un billet (maximum 1 billet par personne extérieure sur l'événement)
router.post('/purchases', async (req, res) => {
  const { ticketTypeId, lastName, firstName, address } = req.body;

  if (!ticketTypeId || !lastName || !firstName || !address) {
    return res.status(400).json({
      error: 'ticketTypeId, lastName, firstName et address sont requis.'
    });
  }

  const ticketType = await ticketTypesCol().findOne({ id: ticketTypeId });
  if (!ticketType) return res.status(404).json({ error: 'Type de billet introuvable.' });

  const normalizedKey = `${String(lastName).trim().toLowerCase()}|${String(firstName)
    .trim()
    .toLowerCase()}|${String(address).trim().toLowerCase()}`;

  const alreadyHasTicket = await ticketsCol().findOne({
    eventId: ticketType.eventId,
    buyerKey: normalizedKey
  });

  if (alreadyHasTicket) {
    return res.status(409).json({
      error: 'Une personne extérieure ne peut obtenir qu’un seul billet pour cet événement.'
    });
  }

  // Incrémentation atomique du stock vendu uniquement s'il reste des places
  const reserved = await ticketTypesCol().findOneAndUpdate(
    { id: ticketTypeId, $expr: { $lt: ['$soldCount', '$quantity'] } },
    { $inc: { soldCount: 1 } },
    { returnDocument: 'after' }
  );

  if (!reserved) {
    return res.status(409).json({ error: 'Plus de billets disponibles pour ce type.' });
  }

  const ticket = {
    id: createId('tkt'),
    ticketTypeId,
    eventId: ticketType.eventId,
    buyer: {
      lastName: String(lastName).trim(),
      firstName: String(firstName).trim(),
      address: String(address).trim()
    },
    buyerKey: normalizedKey,
    purchaseDate: new Date().toISOString()
  };

  try {
    await ticketsCol().insertOne({ ...ticket });
  } catch (err) {
    // Libère la place réservée si l'insertion échoue (ex. doublon simultané)
    await ticketTypesCol().updateOne({ id: ticketTypeId }, { $inc: { soldCount: -1 } });
    throw err;
  }

  return res.status(201).json(ticket);
});

// READ ALL + SEARCH (CRUDS)
router.get('/purchases', async (req, res) => {
  const { eventId } = req.query;
  const filter = eventId ? { eventId } : {};
  const results = await ticketsCol().find(filter, { projection: { _id: 0 } }).toArray();
  res.json(results);
});

// READ ONE
router.get('/purchases/:id', async (req, res) => {
  const ticket = await ticketsCol().findOne({ id: req.params.id }, { projection: { _id: 0 } });
  if (!ticket) return res.status(404).json({ error: 'Billet introuvable.' });
  res.json(ticket);
});

// UPDATE
router.put('/purchases/:id', async (req, res) => {
  const existing = await ticketsCol().findOne({ id: req.params.id });
  if (!existing) return res.status(404).json({ error: 'Billet introuvable.' });

  const buyer = { ...existing.buyer };
  if (req.body.lastName) buyer.lastName = String(req.body.lastName).trim();
  if (req.body.firstName) buyer.firstName = String(req.body.firstName).trim();
  if (req.body.address) buyer.address = String(req.body.address).trim();

  const buyerKey = `${buyer.lastName.toLowerCase()}|${buyer.firstName.toLowerCase()}|${buyer.address.toLowerCase()}`;

  const updated = await ticketsCol().findOneAndUpdate(
    { id: req.params.id },
    { $set: { buyer, buyerKey, updatedAt: new Date().toISOString() } },
    { returnDocument: 'after', projection: { _id: 0 } }
  );

  res.json(updated);
});

// DELETE (annulation + libération du stock)
router.delete('/purchases/:id', async (req, res) => {
  const deleted = await ticketsCol().findOneAndDelete(
    { id: req.params.id },
    { projection: { _id: 0 } }
  );
  if (!deleted) return res.status(404).json({ error: 'Billet introuvable.' });

  await ticketTypesCol().updateOne(
    { id: deleted.ticketTypeId, soldCount: { $gt: 0 } },
    { $inc: { soldCount: -1 } }
  );

  res.json({ deleted });
});

module.exports = router;