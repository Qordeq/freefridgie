import { inviteLink, normalizeCode, parseInviteCode } from '../model/invite';

describe('invite codes', () => {
  it('приймає код у будь-якому регістрі, з пробілами й дефісами', () => {
    expect(parseInviteCode('AB3K7Q')).toBe('AB3K7Q');
    expect(parseInviteCode(' ab3-k7q ')).toBe('AB3K7Q');
    expect(normalizeCode('ab 3k-7q')).toBe('AB3K7Q');
  });

  it('витягає код із посилання QR', () => {
    expect(parseInviteCode(inviteLink('XYZ234'))).toBe('XYZ234');
    expect(parseInviteCode('https://example.com/join?x=1&code=xyz234#a')).toBe('XYZ234');
  });

  it('відкидає не-коди (схожі 0/O, 1/I, неправильна довжина, чужий QR)', () => {
    expect(parseInviteCode('AB0K7Q')).toBeNull();
    expect(parseInviteCode('AB1K7Q')).toBeNull();
    expect(parseInviteCode('ABCDE')).toBeNull();
    expect(parseInviteCode('4820000000001')).toBeNull();
    expect(parseInviteCode('')).toBeNull();
  });
});
