// An asset directory must fall through to the API instead of redirecting it.
// Exact compiled asset files keep the original static-file behavior.
function frontendStatic(directory) {
  return require('express').static(directory, { redirect: false });
}
module.exports = { frontendStatic };
