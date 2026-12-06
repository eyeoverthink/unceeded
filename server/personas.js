import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.js';

const REQUIRED = ['id', 'name', 'role', 'voice', 'backstory', 'greeting'];

export function validatePersona(persona, index = 0) {
  if (!persona || typeof persona !== 'object') {
    throw new Error(`Persona ${index} is not an object`);
  }
  for (const field of REQUIRED) {
    if (typeof persona[field] !== 'string' || !persona[field].trim()) {
      throw new Error(`Persona ${persona.id || index} is missing ${field}`);
    }
  }
  if (!/^[a-z0-9-]+$/.test(persona.id)) {
    throw new Error(`Persona id ${persona.id} must be lowercase letters, numbers, and dashes`);
  }
  return persona;
}

export function loadPersonas(path = join(ROOT, 'agents', 'personas.json')) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('agents/personas.json must be a non-empty array');
  }
  const seen = new Set();
  return data.map((persona, index) => {
    validatePersona(persona, index);
    if (seen.has(persona.id)) throw new Error(`Duplicate persona id ${persona.id}`);
    seen.add(persona.id);
    return persona;
  });
}

export function personaById(personas, id) {
  return personas.find((persona) => persona.id === id) || null;
}
