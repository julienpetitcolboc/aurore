import { describe, expect, it } from 'vitest';
import { greeting } from './greeting';

// Logic tests only: components are checked on the device (see AGENTS.md).
describe('greeting', () => {
  it('names the app', () => {
    expect(greeting()).toBe('Fitness Coach');
  });
});
