const { put } = require('@vercel/blob');
const { createPool } = require('./db_client');

function isBlobUrl(val) {
  return typeof val === 'string' && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//i.test(val.trim());
}

function sanitize(name) {
  return (name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

async function uploadDataUrl(dataUrl, pathname, fallbackMime = 'application/octet-stream') {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
  const mimeType = match ? match[1] : fallbackMime;
  const base64Body = match ? match[2] : dataUrl.replace(/^data:[^,]+,/, '');
  const buffer = Buffer.from(base64Body, 'base64');

  const blob = await put(pathname, buffer, {
    access: 'public',
    contentType: mimeType,
    addRandomSuffix: true
  });

  return {
    url: blob.url,
    downloadUrl: blob.downloadUrl || `${blob.url}?download=1`,
    mimeType: blob.contentType || mimeType,
    size: buffer.length
  };
}

async function run() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('BLOB_READ_WRITE_TOKEN environment variable is required.');
  }

  const pool = createPool();
  try {
    await pool.query('ALTER TABLE expance.tbluser ADD COLUMN IF NOT EXISTS us_photo_url TEXT;');

    // 1. Migrate User Profile Photos (us_photo BYTEA -> us_photo_url)
    const users = await pool.query(
      'SELECT us_id, us_family_id, us_name, us_photo, us_photo_url FROM expance.tbluser WHERE us_photo IS NOT NULL'
    );
    for (const u of users.rows) {
      if (isBlobUrl(u.us_photo_url)) continue;
      let buffer;
      if (Buffer.isBuffer(u.us_photo)) {
        buffer = u.us_photo;
      } else if (typeof u.us_photo === 'string') {
        const b64 = u.us_photo.replace(/^data:image\/\w+;base64,/, '');
        buffer = Buffer.from(b64, 'base64');
      } else {
        continue;
      }

      const blob = await put(`avatars/fam-${u.us_family_id || 0}/avatar_${u.us_id}.jpg`, buffer, {
        access: 'public',
        contentType: 'image/jpeg',
        addRandomSuffix: true
      });

      await pool.query(
        'UPDATE expance.tbluser SET us_photo_url = $1, us_photo = NULL WHERE us_id = $2',
        [blob.url, u.us_id]
      );
      console.log(`Migrated avatar for user ${u.us_id} (${u.us_name}) -> ${blob.url}`);
    }

    // 2. Migrate Home Vault Documents (file_data & files JSONB base64 -> Blob URLs)
    const docs = await pool.query(
      'SELECT doc_id, fam_id, title, file_name, mime_type, file_data, files FROM expance.tbl_home_documents'
    );
    for (const d of docs.rows) {
      let changed = false;
      let filesList = Array.isArray(d.files) ? [...d.files] : [];

      if (filesList.length === 0 && d.file_data) {
        filesList.push({
          name: d.file_name || 'document',
          mimeType: d.mime_type || (String(d.file_data).startsWith('data:application/pdf') ? 'application/pdf' : 'image/jpeg'),
          data: d.file_data
        });
      }

      const updatedFiles = [];
      for (let i = 0; i < filesList.length; i++) {
        const f = filesList[i];
        const src = f?.url || f?.data;
        if (!src) continue;

        if (isBlobUrl(src)) {
          updatedFiles.push({
            ...f,
            data: src,
            url: src,
            downloadUrl: f.downloadUrl || `${src}?download=1`
          });
        } else {
          const fname = sanitize(f.name || `doc_${d.doc_id}_${i + 1}`);
          const uploaded = await uploadDataUrl(
            src,
            `vault/fam-${d.fam_id}/${fname}`,
            f.mimeType || 'image/jpeg'
          );
          updatedFiles.push({
            name: f.name || fname,
            mimeType: uploaded.mimeType,
            data: uploaded.url,
            url: uploaded.url,
            downloadUrl: uploaded.downloadUrl,
            size: f.size || uploaded.size
          });
          changed = true;
          console.log(`Migrated Vault doc ${d.doc_id} file #${i + 1} (${fname}) -> ${uploaded.url}`);
        }
      }

      if (changed || (d.file_data && !isBlobUrl(d.file_data))) {
        const primary = updatedFiles[0] || null;
        await pool.query(
          `UPDATE expance.tbl_home_documents
           SET file_name = COALESCE($1, file_name),
               mime_type = COALESCE($2, mime_type),
               file_data = $3,
               files = $4::jsonb
           WHERE doc_id = $5`,
          [
            primary ? primary.name : d.file_name,
            primary ? primary.mimeType : d.mime_type,
            primary ? primary.url : null,
            JSON.stringify(updatedFiles),
            d.doc_id
          ]
        );
      }
    }

    // 3. Migrate Settlement Receipts (receipt_data base64 -> Blob URL)
    const settles = await pool.query(
      'SELECT settle_id, fam_id, receipt_data, receipt_mime_type FROM expance.tbl_settlement_history WHERE receipt_data IS NOT NULL'
    );
    for (const s of settles.rows) {
      if (isBlobUrl(s.receipt_data) || !String(s.receipt_data).startsWith('data:')) continue;
      const uploaded = await uploadDataUrl(
        s.receipt_data,
        `receipts/fam-${s.fam_id}/settlement_${s.settle_id}.jpg`,
        s.receipt_mime_type || 'image/jpeg'
      );
      await pool.query(
        'UPDATE expance.tbl_settlement_history SET receipt_data = $1, receipt_mime_type = $2 WHERE settle_id = $3',
        [uploaded.url, uploaded.mimeType, s.settle_id]
      );
      console.log(`Migrated settlement ${s.settle_id} receipt -> ${uploaded.url}`);
    }

    console.log('\nAll existing DB files & photos migrated cleanly to Vercel Blob!');
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
