const { loginHandler } = require('./login-guard');

// Login for the lodging pages. The admin login works here too.
exports.handler = loginHandler({ accommodation: 'accommodation', admin: 'accommodation' }, 24);
