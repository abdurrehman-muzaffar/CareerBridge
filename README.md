# CareerBridge CS325 project page

Serve this directory over HTTP. The static page includes a 114-second narrated and captioned tour and a browser MCP demonstration. The main project lives on the main branch. To rebuild the client run npm ci followed by npx esbuild source.js --bundle --format=esm --minify --outfile=chat.js. The worker imports domain.js from the project. The page does not require accounts or keys.
