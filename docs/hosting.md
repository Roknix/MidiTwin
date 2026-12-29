# Hosting the web app

`MidiTwin-web.html` is a complete, static page. The server only delivers this one file. There is no server program, no database and no upload, so nobody can reach your server through MidiTwin itself.

1. Rename the file to `index.html` and put it into a folder of your web server.
2. Use HTTPS.
3. Recommended response headers:

```
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Content-Security-Policy: frame-ancestors 'none'
```

The page already contains a policy that stops it from loading or sending anything.

## Legal notice

Some countries require a legal notice for public websites, Germany for example. Build the file yourself to add a link to yours:

```sh
IMPRINT_URL=https://example.org/legal npm run build:web
```

The server may keep access logs with IP addresses, so check whether you need a privacy notice as well.
