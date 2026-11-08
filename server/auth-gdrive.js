import http from 'node:http';
import fs from 'node:fs';
import { exec } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'gdrive-client.json'), 'utf-8'));

const { client_id, client_secret, folder_id } = clientConfig;
const PORT = 8585;
const REDIRECT_URI = `http://localhost:${PORT}`;

const authUrl = `https://accounts.google.com/o/oauth2/auth?` + new URLSearchParams({
  client_id,
  redirect_uri: REDIRECT_URI,
  response_type: 'code',
  scope: 'https://www.googleapis.com/auth/drive',
  access_type: 'offline',
  prompt: 'consent'
}).toString();

console.log('\n======================================================');
console.log('🔗 GOOGLE DRIVE AUTHORIZATION FOR TEAMIN');
console.log('======================================================');
console.log('Opening authorization page in your browser...');
console.log('If your browser does not open automatically, copy & open this link:');
console.log('\n' + authUrl + '\n');
console.log('Waiting for approval on http://localhost:' + PORT + ' ...');

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
  const code = reqUrl.searchParams.get('code');
  const error = reqUrl.searchParams.get('error');

  if (error) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <div style="font-family: monospace; padding: 40px; background: #FFF; border: 3px solid #000; max-width: 500px; margin: 40px auto; box-shadow: 6px 6px 0px #000;">
        <h2 style="color: #E11D48;">❌ Authorization Cancelled</h2>
        <p>Google returned error: ${error}</p>
      </div>
    `);
    console.error('Authorization was denied or failed:', error);
    server.close();
    process.exit(1);
    return;
  }

  if (code) {
    try {
      console.log('Authorization code received! Exchanging for permanent refresh token...');

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id,
          client_secret,
          redirect_uri: REDIRECT_URI,
          grant_type: 'authorization_code'
        })
      });

      const tokenData = await tokenRes.json();

      if (!tokenData.refresh_token && !tokenData.access_token) {
        throw new Error('No tokens in response: ' + JSON.stringify(tokenData));
      }

      // Save token file
      const tokenPayload = {
        client_id,
        client_secret,
        folder_id,
        refresh_token: tokenData.refresh_token,
        access_token: tokenData.access_token,
        scope: tokenData.scope,
        updated_at: new Date().toISOString()
      };

      fs.writeFileSync(path.join(__dirname, 'gdrive-oauth.json'), JSON.stringify(tokenPayload, null, 2), 'utf-8');
      console.log('✅ SUCCESS! Refresh token saved to server/gdrive-oauth.json');

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <div style="font-family: monospace; padding: 40px; background: #FAF7EE; border: 4px solid #000; max-width: 540px; margin: 60px auto; box-shadow: 8px 8px 0px #000;">
          <div style="display: inline-block; background: #A3E635; padding: 4px 10px; border: 2px solid #000; font-weight: bold; font-size: 14px; margin-bottom: 12px;">
            TEAMIN 5TB STORAGE CONNECTED
          </div>
          <h1 style="margin: 0 0 10px 0; font-size: 26px; font-weight: 900;">✅ Google Drive Authorized!</h1>
          <p style="font-size: 14px; color: #333; line-height: 1.5;">
            Your 5TB Google Drive is now linked to TeamIn. The server has securely stored your permanent refresh token.
          </p>
          <div style="background: #FFF; border: 2px solid #000; padding: 12px; margin: 20px 0; font-size: 12px;">
            <strong>Target Folder ID:</strong> ${folder_id}
          </div>
          <p style="font-size: 13px; font-weight: bold; color: #16A34A;">
            You can close this browser tab now and return to your terminal / TeamIn!
          </p>
        </div>
      `);

      setTimeout(() => {
        server.close();
        process.exit(0);
      }, 1500);

    } catch (err) {
      console.error('Failed to exchange code:', err);
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h1>Error exchanging code: ${err.message}</h1>`);
      server.close();
      process.exit(1);
    }
  }
});

server.listen(PORT, () => {
  // Try opening browser automatically on Windows
  exec(`start "" "${authUrl}"`, (err) => {
    if (err) {
      console.log('Could not open browser automatically. Please open the link above manually.');
    }
  });
});
