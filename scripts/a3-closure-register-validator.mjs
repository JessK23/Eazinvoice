import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_CLOSURE_STATUSES = new Set(['open','partial','complete-offline','blocked-live','accepted-independent']);
export const ALLOWED_EVIDENCE_TYPES = new Set(['source','test','archive','inventory','independent-acceptance','live-verification']);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_LAYERS = new Map([
  ...Array.from({length:10},(_,i)=>[`C1-R${String(i+1).padStart(2,'0')}`, i===8?'target':'candidate']),
  ...Array.from({length:5},(_,i)=>[`C2-0${i+1}`, i===4?'target':'candidate']),
  ...Array.from({length:5},(_,i)=>[`C1-R2-RES-0${i+1}`, i===4?'architecture':'target']),
  ...Array.from({length:7},(_,i)=>[`C2-RES-0${i+1}`, i===4?'application':(i===5?'target':(i===6?'architecture':'candidate'))]),
  ...Array.from({length:7},(_,i)=>[`C3-RES-0${i+1}`,'candidate']),
  ['A2-MANDATORY','candidate'],['LIVE-CATALOG','live'],['LIVE-RECOVERY','live'],['OPERATIONAL','operational']
]);

export function validateEvidence(e, requirementId, repoRoot = REPO_ROOT, maxBytes = 1024 * 1024) {
  if (!e || typeof e !== 'object' || !ALLOWED_EVIDENCE_TYPES.has(e.type) || e.requirementId !== requirementId || typeof e.path !== 'string' || e.path.includes('\\') || !/^[^/][^:]*\//.test(e.path) || /^[A-Za-z]:|^\\\\|^\//.test(e.path) || e.path.split('/').includes('..') || !/^[0-9A-F]{64}$/i.test(e.sha256 || '') || !e.method || !e.result) throw new Error(`structured evidence missing or invalid: ${requirementId}`);
  const absolute = path.resolve(repoRoot, ...e.path.split('/'));
  const root = fs.realpathSync(repoRoot);
  const real = fs.realpathSync(absolute);
  if (!(real === root || real.startsWith(`${root}${path.sep}`))) throw new Error(`evidence outside repository: ${requirementId}`);
  let cursor = root;
  for (const segment of e.path.split('/')) { cursor = path.join(cursor, segment); if (fs.lstatSync(cursor).isSymbolicLink()) throw new Error(`evidence symlink rejected: ${requirementId}`); }
  const stat = fs.statSync(real);
  if (!stat.isFile()) throw new Error(`evidence is not a regular file: ${requirementId}`);
  if (stat.size > maxBytes) throw new Error(`evidence artifact oversized: ${requirementId}`);
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(real, 'r');
  try { const buffer = Buffer.allocUnsafe(64 * 1024); let total = 0; let read; do { read = fs.readSync(fd, buffer, 0, buffer.length, total); if (read > 0) { total += read; hash.update(buffer.subarray(0, read)); } if (total > maxBytes) throw new Error(`evidence artifact oversized: ${requirementId}`); } while (read > 0); } finally { fs.closeSync(fd); }
  const actual = hash.digest('hex').toUpperCase();
  if (actual !== e.sha256.toUpperCase()) throw new Error(`evidence hash mismatch: ${requirementId}`);
  return true;
}
export const REQUIRED_IDS = new Set([
  ...Array.from({length:10},(_,i)=>`C1-R${String(i+1).padStart(2,'0')}`),
  ...Array.from({length:5},(_,i)=>`C2-0${i+1}`),
  ...Array.from({length:5},(_,i)=>`C1-R2-RES-0${i+1}`),
  ...Array.from({length:7},(_,i)=>`C2-RES-0${i+1}`),
  ...Array.from({length:7},(_,i)=>`C3-RES-0${i+1}`),
  'A2-MANDATORY','LIVE-CATALOG','LIVE-RECOVERY','OPERATIONAL'
]);

export function validateA3ClosureRegister(register, options = {}) {
  if (!register || register.status !== 'PARTIAL' || !Array.isArray(register.entries) || register.entries.length === 0) throw new Error('invalid cumulative closure register');
  const ids = new Set();
  for (const entry of register.entries) {
    if (!entry.id || ids.has(entry.id)) throw new Error(`duplicate or missing closure identifier: ${entry.id || '<missing>'}`);
    ids.add(entry.id);
    if (!ALLOWED_CLOSURE_STATUSES.has(entry.status)) throw new Error(`unsupported closure classification: ${entry.id}`);
    if (!REQUIRED_IDS.has(entry.id)) throw new Error(`unknown or grouped closure identifier: ${entry.id}`);
    if (EXPECTED_LAYERS.get(entry.id) !== entry.layer) throw new Error(`requirement layer mismatch: ${entry.id}`);
    if (!entry.evidence || !entry.requiredResolution || !entry.layer) throw new Error(`missing evidence or resolution: ${entry.id}`);
    if (entry.status === 'complete-offline' || entry.status === 'accepted-independent') {
      const e = entry.evidence;
      throw new Error(`unsupported completion classification: ${entry.id}`);
      if (entry.status === 'accepted-independent') throw new Error(`independent acceptance is not authorized: ${entry.id}`);
    }
    if (entry.evidence && typeof entry.evidence === 'object' && entry.status !== 'complete-offline' && entry.status !== 'accepted-independent') validateEvidence(entry.evidence, entry.id, options.repoRoot || REPO_ROOT, options.maxEvidenceBytes);
  }
  for (const id of REQUIRED_IDS) if (!ids.has(id)) throw new Error(`mandatory closure identifier missing: ${id}`);
  if (register.entries.some(e => e.status === 'accepted-independent' && e.layer === 'live')) throw new Error('live acceptance cannot be asserted by offline register');
  if (register.entries.some(e => e.status === 'complete-offline' && e.layer === 'live')) throw new Error('live requirement cannot be complete-offline');
  return true;
}

if (process.argv[1]?.endsWith('a3-closure-register-validator.mjs')) {
  const file = process.argv[2] || 'docs/EAZINVOICE-BATCH-A3-CUMULATIVE-ARCHITECTURE-CLOSURE-REGISTER.json';
  validateA3ClosureRegister(JSON.parse(fs.readFileSync(file, 'utf8')));
  console.log('A3 cumulative closure register valid');
}
