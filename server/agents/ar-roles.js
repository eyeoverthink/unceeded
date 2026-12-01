import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../paths.js';

const REQUIRED = ['id', 'name', 'role', 'desk', 'prompt'];
const IDS = ['planner', 'bio', 'cover-concept', 'promo-copy', 'critic'];

let cached = null;

export function loadArRoles(path = join(ROOT, 'agents', 'ar-roles.json')) {
  if (cached && path === join(ROOT, 'agents', 'ar-roles.json')) return cached;
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(data)) throw new Error('agents/ar-roles.json must be an array');
  const seen = new Set();
  const roles = data.map((role, index) => {
    for (const field of REQUIRED) {
      if (typeof role[field] !== 'string' || !role[field].trim()) {
        throw new Error(`A&R role ${role.id || index} is missing ${field}`);
      }
    }
    if (seen.has(role.id)) throw new Error(`Duplicate A&R role ${role.id}`);
    seen.add(role.id);
    return role;
  });
  for (const id of IDS) {
    if (!seen.has(id)) throw new Error(`A&R roles are missing ${id}`);
  }
  if (path === join(ROOT, 'agents', 'ar-roles.json')) cached = roles;
  return roles;
}

export function loadCatalog(path = join(ROOT, 'agents', 'catalog.json')) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(data)) throw new Error('agents/catalog.json must be an array');
  return data;
}

export function roleById(roles, id) {
  return roles.find((role) => role.id === id) || null;
}

export const SPECIALIST_IDS = ['bio', 'cover-concept', 'promo-copy'];
