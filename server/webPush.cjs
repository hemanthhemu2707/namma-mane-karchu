// Keep native import() intact when the API is compiled to CommonJS.
// web-push 4 is ESM only. It is needed only for a subscribed web device.
module.exports = () => import('web-push');
