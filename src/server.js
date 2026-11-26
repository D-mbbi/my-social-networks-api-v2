const app = require('./app');
const { connectDB, closeDB } = require('./data/db');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await connectDB();
    console.log('Connexion à MongoDB Atlas établie.');

    const server = app.listen(PORT, () => {
      console.log(`My Social Networks API v2.0.0 démarrée sur http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      await closeDB();
      server.close(() => process.exit(0));
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Échec du démarrage :', err.message);
    process.exit(1);
  }
}

startServer();