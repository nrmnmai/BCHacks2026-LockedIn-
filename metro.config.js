// Adds a tiny /api/jobs endpoint to the Expo dev server (npm run web / npm start).
// The app calls it to get real job listings without CORS problems.
const { getDefaultConfig } = require('expo/metro-config');
const { handleJobs } = require('./server/jobsource');

const config = getDefaultConfig(__dirname);

const previous = config.server && config.server.enhanceMiddleware;
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, server) => {
    const base = previous ? previous(middleware, server) : middleware;
    return (req, res, next) => {
      if (req.url && req.url.startsWith('/api/jobs')) return handleJobs(req, res);
      return base(req, res, next);
    };
  },
};

module.exports = config;
