#!/usr/bin/env node
/**
 * Merge two data/simbli-health.json copies from overlapping pipeline runs
 * (used by the workflow's rebase-conflict handler). Prints the merged record.
 *
 * Usage: node scripts/merge-simbli-health.mjs <upstream.json> <mine.json>
 */
import { readFileSync } from 'fs';
import { mergeSimbliHealth } from './lib/simbli-health.mjs';

const [upstreamPath, minePath] = process.argv.slice(2);
if (!upstreamPath || !minePath) {
  console.error('Usage: node scripts/merge-simbli-health.mjs <upstream.json> <mine.json>');
  process.exit(2);
}
const read = (p) => JSON.parse(readFileSync(p, 'utf-8'));
process.stdout.write(JSON.stringify(mergeSimbliHealth(read(upstreamPath), read(minePath)), null, 2) + '\n');
