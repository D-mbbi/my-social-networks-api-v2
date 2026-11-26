const express = require('express');
const usersRoutes = require('./routes/users.routes');
const eventsRoutes = require('./routes/events.routes');
const groupsRoutes = require('./routes/groups.routes');
const threadsRoutes = require('./routes/threads.routes');
const albumsRoutes = require('./routes/albums.routes');
const pollsRoutes = require('./routes/polls.routes');
const ticketingRoutes = require('./routes/ticketing.routes');
const shoppingListRoutes = require('./routes/shoppingList.routes');
const carpoolingRoutes = require('./routes/carpooling.routes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    api: 'My Social Networks API',
    version: '2.0.0',
    database: 'MongoDB Atlas'
  });
});

app.use('/api/v2/users', usersRoutes);
app.use('/api/v2/events', eventsRoutes);
app.use('/api/v2/groups', groupsRoutes);
app.use('/api/v2/threads', threadsRoutes);
app.use('/api/v2/albums', albumsRoutes);
app.use('/api/v2/polls', pollsRoutes);
app.use('/api/v2/ticketing', ticketingRoutes);
app.use('/api/v2/shopping-list', shoppingListRoutes);
app.use('/api/v2/carpooling', carpoolingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;