const wp = require('web-push');
console.log('web-push keys:', Object.keys(wp));
console.log('wp.setVapidDetails:', typeof wp.setVapidDetails);
console.log('wp.default:', wp.default ? Object.keys(wp.default) : 'undefined');
