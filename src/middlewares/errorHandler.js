function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Ressource introuvable',
    path: req.originalUrl
  });
}

function errorHandler(err, req, res, next) {
  if (err && err.code === 11000) {
    return res.status(409).json({
      error: 'Conflit de données : un enregistrement identique existe déjà.'
    });
  }

  const status = err.status || 400;
  res.status(status).json({
    error: err.message || 'Erreur interne du serveur'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};