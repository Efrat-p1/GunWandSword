const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const script = html.substring(html.indexOf('<script>') + 8, html.indexOf('</script>'));
fs.writeFileSync('test.js', script);
