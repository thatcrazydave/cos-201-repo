/* build.js — inline the site into single files.
   dist/index.html        a standalone page you can open from disk, or point any
                          static host straight at dist/
   dist/artifact.html     the same page shaped for Claude Artifacts (no wrapper tags)
   Run: node site/build.js */
var fs = require('fs');
var path = require('path');

var SITE = path.join(__dirname);
var OUT = path.join(__dirname, '..', 'dist');
var ORDER = ['seed.js', 'agent.js', 'store.js', 'voice.js', 'ui.js', 'desk.js', 'studio.js', 'activity.js', 'operator.js', 'app.js'];

var html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(SITE, 'styles.css'), 'utf8');
var js = ORDER.map(function (f) {
  return '/* ---- ' + f + ' ---- */\n' + fs.readFileSync(path.join(SITE, 'js', f), 'utf8');
}).join('\n');

if (js.indexOf('</scr' + 'ipt>') !== -1) {
  console.error('A source file contains a literal closing script tag; escape it as <\\/script>.');
  process.exit(1);
}

/* Replacements go through functions, never strings: the payload contains dollar
   signs (currency symbols) that String.replace would read as patterns. */
function put(hay, needle, payload) {
  if (hay.indexOf(needle) === -1) throw new Error('build: could not find ' + needle);
  return hay.replace(needle, function () { return payload; });
}

var bundled = html.replace(/\n\s*<script src="js\/[a-z]+\.js"><\/script>/g, '');
bundled = put(bundled, '<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>');
bundled = put(bundled, '</body>', '<script>\n' + js + '\n</script>\n</body>');

fs.mkdirSync(OUT, { recursive: true });
/* index.html, so dist/ can be pointed at any static host as-is */
fs.writeFileSync(path.join(OUT, 'index.html'), bundled);

/* The artifact host supplies doctype, html, head and body, so hand it the
   page contents only. */
var head = bundled.slice(bundled.indexOf('<title>'), bundled.indexOf('</head>'));
var body = bundled.slice(bundled.indexOf('<body>') + 6, bundled.lastIndexOf('</body>'));
fs.writeFileSync(path.join(OUT, 'artifact.html'), head.trim() + '\n' + body.trim() + '\n');

function kb(p) { return Math.round(fs.statSync(p).size / 1024) + 'kB'; }
console.log('dist/index.html     ' + kb(path.join(OUT, 'index.html')));
console.log('dist/artifact.html  ' + kb(path.join(OUT, 'artifact.html')));
