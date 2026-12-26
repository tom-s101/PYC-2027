const { loginHandler } = require('./login-guard');

// Login for the dashboards, check-in, meals and visitor stats.
exports.handler = loginHandler({ admin: 'admin', checkin: 'checkin' }, 24);
