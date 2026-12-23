import http from 'node:http';
import fs from 'node:fs';
import { exec } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const clientJsonPath = path.join(__dirname, 'gdrive-client.json');
const oauthJsonPath = path.join(__dirname, 'gdrive-oauth.json');
const importEnvPath = path.join(projectRoot, 'import.env');

let client_id = '';
let client_secret = '';
let folder_id = '1TTyiz2iG6Y8U6-JTzfep7-hYVuKKA7YN';

if (fs.existsSync(clientJsonPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(clientJsonPath, 'utf-8'));
    client_id = raw.client_id || client_id;
    client_secret = raw.client_secret || client_secret;
    folder_id = raw.folder_id || folder_id;
  } catch (e) {
    console.warn('[Auth] Warning reading gdrive-client.json:', e);
  }
}

if (!client_id && fs.existsSync(oauthJsonPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(oauthJsonPath, 'utf-8'));
    client_id = raw.client_id || client_id;
    client_secret = raw.client_secret || client_secret;
    folder_id = raw.folder_id || folder_id;
  } catch (e) {
    console.warn('[Auth] Warning reading gdrive-oauth.json:', e);
  }
}

if (!client_id && process.env.GDRIVE_CLIENT_ID) {
  client_id = process.env.GDRIVE_CLIENT_ID;
  client_secret = process.env.GDRIVE_CLIENT_SECRET || '';
  folder_id = process.env.GDRIVE_FOLDER_ID || folder_id;
}

if (!client_id || !client_secret) {
  console.error('\n❌ Error: client_id and client_secret could not be found.');
  console.error('Ensure server/gdrive-client.json or server/gdrive-oauth.json exists.\n');
  process.exit(1);
}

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

console.log('\n' + '='.repeat(64));
console.log('🔗 GOOGLE DRIVE AUTHORIZATION REFRESH FOR CLASSOS');
console.log('='.repeat(64));
console.log('\nOpening authorization page in your browser...');
console.log('If the browser does not open automatically, click or paste this link:\n');
console.log(authUrl + '\n');
console.log(`Waiting for approval callback on http://localhost:${PORT} ...\n`);

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
  const code = reqUrl.searchParams.get('code');
  const error = reqUrl.searchParams.get('error');

  if (error) {
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <div style="font-family: sans-serif; padding: 40px; background: #FFF; border: 3px solid #000; max-width: 500px; margin: 40px auto; box-shadow: 6px 6px 0px #000;">
        <h2 style="color: #E11D48; margin-top: 0;">❌ Authorization Cancelled</h2>
        <p>Google returned error: <strong>${error}</strong></p>
        <p>Please re-run <code>npm run auth:gdrive</code> to try again.</p>
      </div>
    `);
    console.error('\n❌ Authorization was denied or failed:', error);
    server.close();
    process.exit(1);
    return;
  }

  if (code) {
    try {
      console.log('⏳ Authorization code received! Exchanging with Google for fresh tokens...');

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
        throw new Error('No tokens in Google response: ' + JSON.stringify(tokenData));
      }

      const newTokenPayload = {
        client_id,
        client_secret,
        folder_id,
        refresh_token: tokenData.refresh_token || (fs.existsSync(oauthJsonPath) ? JSON.parse(fs.readFileSync(oauthJsonPath, 'utf-8')).refresh_token : ''),
        access_token: tokenData.access_token,
        scope: tokenData.scope,
        updated_at: new Date().toISOString()
      };

      fs.writeFileSync(oauthJsonPath, JSON.stringify(newTokenPayload, null, 2), 'utf-8');
      console.log('✅ Updated server/gdrive-oauth.json with new credentials.');

      // Also update import.env
      const envLines = [
        `GDRIVE_CLIENT_ID=${newTokenPayload.client_id}`,
        `GDRIVE_CLIENT_SECRET=${newTokenPayload.client_secret}`,
        `GDRIVE_REFRESH_TOKEN=${newTokenPayload.refresh_token}`,
        `GDRIVE_FOLDER_ID=${newTokenPayload.folder_id}`,
        `NODE_VERSION=20`,
      ];
      fs.writeFileSync(importEnvPath, envLines.join('\n') + '\n', 'utf-8');
      console.log('✅ Updated import.env with new GDRIVE_REFRESH_TOKEN.');

      console.log('\n' + '='.repeat(64));
      console.log('🎉 SUCCESS! NEW REFRESH TOKEN GENERATED:');
      console.log('='.repeat(64));
      console.log(`\nGDRIVE_REFRESH_TOKEN=${newTokenPayload.refresh_token}\n`);
      console.log('If you are deployed on Render / Koyeb / Railway:');
      console.log('1. Go to your cloud host dashboard -> Environment Variables');
      console.log('2. Update GDRIVE_REFRESH_TOKEN with the new token above');
      console.log('3. Trigger a redeploy!\n');

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <div style="font-family: sans-serif; padding: 36px; background: #FAF7EE; border: 4px solid #000; max-width: 580px; margin: 40px auto; box-shadow: 8px 8px 0px #000;">
          <div style="display: inline-block; background: #A3E635; padding: 4px 12px; border: 2px solid #000; font-weight: 800; font-size: 13px; margin-bottom: 14px; text-transform: uppercase;">
            ClassOS Storage Re-Authorized
          </div>
          <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 900; color: #111;">
            ✅ Google Drive Re-connected!
          </h1>
          <p style="font-size: 15px; color: #333; line-height: 1.5; margin: 0 0 16px 0;">
            A fresh Google Drive refresh token has been created and automatically saved to <code>server/gdrive-oauth.json</code> and <code>import.env</code>.
          </p>
          <div style="background: #FFF; border: 2px solid #000; padding: 14px; margin: 16px 0; font-size: 13px; word-break: break-all;">
            <strong>Target Folder ID:</strong> ${folder_id}<br/>
            <strong>Updated:</strong> ${newTokenPayload.updated_at}
          </div>
          <div style="background: #FEF08A; border: 2px solid #000; padding: 12px; font-size: 13px; line-height: 1.4; margin-top: 16px;">
            <strong>📌 Note:</strong> If TeamIn is deployed on Render/Railway/Koyeb, remember to copy the new <code>GDRIVE_REFRESH_TOKEN</code> into your cloud host's Environment Variables.
          </div>
          <p style="margin-top: 20px; font-weight: bold; color: #15803D;">
            You can close this tab now!
          </p>
        </div>
      `);

      setTimeout(() => {
        server.close();
        process.exit(0);
      }, 1500);

    } catch (err) {
      console.error('\n❌ Failed to exchange code for tokens:', err);
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h1>Error exchanging code: ${err.message}</h1>`);
      server.close();
      process.exit(1);
    }
  }
});

server.listen(PORT, () => {
  exec(`start "" "${authUrl}"`, (err) => {
    if (err) {
      console.log('Note: Browser could not be opened automatically. Please click the link above.');
    }
  });
});
