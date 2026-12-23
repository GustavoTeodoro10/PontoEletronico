// Remove o acesso "qualquer pessoa com o link" dos atestados já enviados.
// Uso: node --env-file=.env.local scripts/revogar-links.mjs
import { google } from 'googleapis';

const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  },
  scopes: ['https://www.googleapis.com/auth/drive'],
});
const drive = google.drive({ version: 'v3', auth });

let pageToken;
let revogados = 0;
let semLink = 0;
do {
  const { data } = await drive.files.list({
    q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and trashed = false`,
    fields: 'nextPageToken, files(id)',
    pageToken,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  for (const f of data.files ?? []) {
    try {
      await drive.permissions.delete({ fileId: f.id, permissionId: 'anyoneWithLink', supportsAllDrives: true });
      revogados++;
    } catch (e) {
      semLink++;
      if (e.code !== 404) console.log('falhou', f.id, e.message);
    }
  }
  pageToken = data.nextPageToken;
} while (pageToken);

console.log(`Links revogados: ${revogados}. Sem link ou com falha: ${semLink}.`);
