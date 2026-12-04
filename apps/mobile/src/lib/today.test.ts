import { describe, expect, it } from 'vitest';
import { todayEmptyState, todayTitle } from './today';

// Logic tests only: components are checked on the device (see AGENTS.md).
describe('today screen strings', () => {
  it('titles the screen in French', () => {
    expect(todayTitle).toBe("Aujourd'hui");
  });

  it('explains the empty state', () => {
    expect(todayEmptyState.length).toBeGreaterThan(0);
  });
});
