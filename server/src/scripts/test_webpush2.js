const wp = require('web-push');
const webpush = wp.default || wp;
console.log('webpush.setVapidDetails exists?', typeof webpush.setVapidDetails === 'function');
