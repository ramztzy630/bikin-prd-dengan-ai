import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS,
  validateProjectInput,
  validateChatMessage,
} from '../src/lib/validation/projectInput.ts';

describe('Project Input Validation Limits', () => {
  it('rejects empty project name', () => {
    const res = validateProjectInput({ name: '' });
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
    assert.equal(res.errors[0].field, 'name');
  });

  it('rejects whitespace-only project name', () => {
    const res = validateProjectInput({ name: '   ' });
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
  });

  it('accepts project name with exactly 120 characters', () => {
    const res = validateProjectInput({ name: 'a'.repeat(120) });
    assert.equal(res.valid, true);
    assert.equal(res.errors.length, 0);
  });

  it('rejects project name with 121 characters', () => {
    const res = validateProjectInput({ name: 'a'.repeat(121) });
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
    assert.equal(res.errors[0].field, 'name');
  });

  it('accepts idea with exactly 4000 characters', () => {
    const res = validateProjectInput({ name: 'Valid Project', idea: 'a'.repeat(4000) });
    assert.equal(res.valid, true);
    assert.equal(res.errors.length, 0);
  });

  it('rejects idea with 4001 characters', () => {
    const res = validateProjectInput({ name: 'Valid Project', idea: 'a'.repeat(4001) });
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
    assert.equal(res.errors[0].field, 'idea');
  });

  it('accepts description with exactly 2000 characters', () => {
    const res = validateProjectInput({ name: 'Valid Project', description: 'a'.repeat(2000) });
    assert.equal(res.valid, true);
    assert.equal(res.errors.length, 0);
  });

  it('rejects description with 2001 characters', () => {
    const res = validateProjectInput({ name: 'Valid Project', description: 'a'.repeat(2001) });
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
    assert.equal(res.errors[0].field, 'description');
  });
});

describe('Chat Message Validation Limits', () => {
  it('accepts chat message with 1 character', () => {
    const res = validateChatMessage('a');
    assert.equal(res.valid, true);
    assert.equal(res.errors.length, 0);
  });

  it('rejects empty or whitespace chat message', () => {
    const emptyRes = validateChatMessage('');
    assert.equal(emptyRes.valid, false);
    assert.ok(emptyRes.errors.length > 0);

    const wsRes = validateChatMessage('   ');
    assert.equal(wsRes.valid, false);
    assert.ok(wsRes.errors.length > 0);
  });

  it('accepts chat message with exactly 8000 characters', () => {
    const res = validateChatMessage('a'.repeat(8000));
    assert.equal(res.valid, true);
    assert.equal(res.errors.length, 0);
  });

  it('rejects chat message with 8001 characters', () => {
    const res = validateChatMessage('a'.repeat(8001));
    assert.equal(res.valid, false);
    assert.ok(res.errors.length > 0);
  });
});

describe('Contract Limits Constants', () => {
  it('asserts LIMITS literal values match contract limits', () => {
    assert.equal(LIMITS.projectNameMax, 120);
    assert.equal(LIMITS.ideaMax, 4000);
    assert.equal(LIMITS.descriptionMax, 2000);
    assert.equal(LIMITS.chatMessageMax, 8000);
    assert.equal(LIMITS.projectNameMin, 1);
    assert.equal(LIMITS.chatMessageMin, 1);
  });
});
