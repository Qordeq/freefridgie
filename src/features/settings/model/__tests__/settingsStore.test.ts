import { defaultSettings, offsetsFor, useSettingsStore } from '../settingsStore';

describe('settingsStore', () => {
  beforeEach(() => useSettingsStore.setState(defaultSettings));

  it('за замовчуванням нагадує за 2, 1, 0 днів о 09:00 (SPEC 4)', () => {
    const s = useSettingsStore.getState();
    expect(s.reminderOffsets).toEqual([2, 1, 0]);
    expect(s.reminderHour).toBe(9);
    expect(s.reminderScope).toBe('all');
    expect(s.recipeScope).toBe('all');
    expect(s.theme).toBe('chrome');
    expect(s.language).toBe('uk');
  });

  it('offsetsFor(N) → [N … 0]', () => {
    expect(offsetsFor(1)).toEqual([1, 0]);
    expect(offsetsFor(5)).toEqual([5, 4, 3, 2, 1, 0]);
  });

  it('setLeadDays обмежує 1…5 і оновлює offsets', () => {
    const { setLeadDays } = useSettingsStore.getState();
    setLeadDays(9);
    expect(useSettingsStore.getState().leadDays).toBe(5);
    expect(useSettingsStore.getState().reminderOffsets).toEqual([5, 4, 3, 2, 1, 0]);
    setLeadDays(0);
    expect(useSettingsStore.getState().leadDays).toBe(1);
  });

  it('completeOnboarding ставить прапорець', () => {
    useSettingsStore.getState().completeOnboarding();
    expect(useSettingsStore.getState().onboarded).toBe(true);
  });
});
