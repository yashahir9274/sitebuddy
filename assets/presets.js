// Ready-made mascots shown on the site. Each one opens in the builder.
window.BUDDY_PRESETS = [
  { name: 'Sunny', shape: 'round', color: '#FFC93C', eyes: 'big', hat: 'none', extra: 'blush' },
  { name: 'Miso', shape: 'cat', color: '#F7A8C4', eyes: 'oval', hat: 'none', extra: 'blush' },
  { name: 'Bolt', shape: 'bot', color: '#8FD3FF', eyes: 'dot', hat: 'none', extra: 'bowtie' },
  { name: 'Boo', shape: 'ghost', color: '#FFFFFF', eyes: 'big', hat: 'party', extra: 'none' },
  { name: 'Duke', shape: 'square', color: '#7BE0A8', eyes: 'big', hat: 'crown', extra: 'glasses' },
  { name: 'Pip', shape: 'round', color: '#FF8A65', eyes: 'oval', hat: 'beanie', extra: 'blush' },
  { name: 'Coach', shape: 'square', color: '#C3A6FF', eyes: 'dot', hat: 'cap', extra: 'none' }
];

// Where the script is served from: jsDelivr's free CDN, straight from the GitHub repo.
window.SITEBUDDY_CDN = 'https://cdn.jsdelivr.net/gh/yashahir9274/sitebuddy@main/src/sitebuddy.js';

window.buddyQuery = function (o) {
  var keys = ['name', 'shape', 'color', 'eyes', 'hat', 'extra'];
  return keys.map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&');
};
