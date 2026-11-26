const crypto = require('crypto');
const { MongoClient, ServerApiVersion } = require('mongodb');

let client;
let db;

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

async function connectDB() {
  if (db) return db;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME || 'my_social_networks_v2';

  if (!uri) {
    throw new Error('La variable d’environnement MONGODB_URI est manquante dans le fichier .env.');
  }

  client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true
    }
  });

  await client.connect();
  db = client.db(dbName);

  // Index d'unicité métier (cahier des charges)
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('shoppingItems').createIndex({ eventId: 1, normalizedName: 1 }, { unique: true });
  await db.collection('tickets').createIndex({ eventId: 1, buyerKey: 1 }, { unique: true });

  return db;
}

function getCollection(name) {
  if (!db) {
    throw new Error('La base MongoDB n’est pas encore initialisée.');
  }
  return db.collection(name);
}

async function closeDB() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

module.exports = {
  connectDB,
  getCollection,
  closeDB,
  createId
};