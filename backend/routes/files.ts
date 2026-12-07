import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticateToken, type AuthRequest } from '../middleware/auth.ts';
import { UPLOADS_DIR } from '../middleware/upload.ts';

const router = Router();

interface StoredAttachment {
  path: string;
  original_name: string;
  mime_type: string;
  size: number;
}

function parseAttachments(raw: unknown): StoredAttachment[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as StoredAttachment[];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredAttachment[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

router.get('/leave-requests/:id/attachments/:index', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const index = Number(req.params.index);
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(index) || index < 0) {
      res.status(400).json({ error: 'Invalid attachment reference.' });
      return;
    }

    const db = await getDb();
    const record = await db.get<{
      id: number;
      user_id: number;
      attachments_json: unknown;
    }>('SELECT id, user_id, attachments_json FROM leave_requests WHERE id = ?', [id]);

    if (!record) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }

    if (req.user!.role !== 'admin' && record.user_id !== req.user!.id) {
      res.status(403).json({ error: 'You do not have permission to access this file.' });
      return;
    }

    const files = parseAttachments(record.attachments_json);
    const target = files[index];
    if (!target || !target.path) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    const safeFilename = path.basename(target.path);
    const resolvedPath = path.resolve(UPLOADS_DIR, safeFilename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Attachment file is missing from storage.' });
      return;
    }

    const downloadName = (target.original_name || safeFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', target.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    res.sendFile(resolvedPath);
  } catch (err) {
    console.error('Attachment retrieval error:', err);
    res.status(500).json({ error: 'Failed to retrieve attachment.' });
  }
});

export default router;
