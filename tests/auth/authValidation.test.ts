// Run with:  node --experimental-strip-types --test tests/auth/authValidation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyAuthError, passwordStrength, safeNext, validateEmail, validateName, validatePassword, validatePhone } from '../../src/lib/authValidation.ts';

test('email', () => {
  for (const ok of ['a@b.co', 'first.last+tag@example.com']) assert.equal(validateEmail(ok), null);
  for (const bad of ['', '  ', 'nope', 'a@b', 'a b@c.com', '@x.com', 'a@@b.com', `${'a'.repeat(250)}@b.com`]) assert.ok(validateEmail(bad), bad);
});

test('password rules: 8-72 chars, a letter and a number', () => {
  assert.equal(validatePassword('abcd1234'), null);
  assert.ok(validatePassword('short1'));
  assert.ok(validatePassword('allletters'));
  assert.ok(validatePassword('12345678'));
  assert.ok(validatePassword('a1'.repeat(40)));
  assert.equal(validatePassword('a1'.repeat(36)), null);
});

test('password strength hint is 0..4', () => {
  assert.equal(passwordStrength(''), 0);
  assert.ok(passwordStrength('abcd1234') <= 2);
  assert.equal(passwordStrength('Abcdefgh1234!'), 4);
});

test('name and phone', () => {
  assert.ok(validateName('   ')); assert.equal(validateName('Asha Rao'), null); assert.ok(validateName('x'.repeat(81)));
  assert.equal(validatePhone(''), null);
  for (const ok of ['9876543210', '+91 98765 43210', '098765-43210']) assert.equal(validatePhone(ok), null, ok);
  for (const bad of ['12345', 'abcdefghij', '98765 4321x']) assert.ok(validatePhone(bad), bad);
});

test('safeNext only allows same-site paths (no open redirect)', () => {
  assert.equal(safeNext('/templates'), '/templates');
  assert.equal(safeNext('/products?category=x'), '/products?category=x');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', 'evil', '', null, undefined, '/a\nb']) {
    assert.equal(safeNext(bad as string), '/account', String(bad));
  }
  assert.equal(safeNext('/login?next=/x'), '/account');
  assert.equal(safeNext('/reset-password'), '/account');
  assert.equal(safeNext('//x', '/'), '/');
});

test('login errors never reveal whether an email exists', () => {
  const a = friendlyAuthError('Invalid login credentials', 'login');
  const b = friendlyAuthError('User not found', 'login');
  assert.equal(a, b); assert.equal(a, 'Incorrect email or password.');
  assert.match(friendlyAuthError('Email not confirmed', 'login'), /confirm your email/i);
  assert.match(friendlyAuthError('email rate limit exceeded', 'signup'), /too many/i);
  assert.match(friendlyAuthError('TypeError: Failed to fetch', 'login'), /could not reach/i);
  assert.ok(!/user already registered/i.test(friendlyAuthError('User already registered', 'signup')));
});

test('a CAPTCHA rejection is never reported as a wrong password', () => {
  for (const kind of ['login', 'signup', 'reset'] as const) {
    const text = friendlyAuthError('captcha protection: request disallowed (no captcha_token found)', kind);
    assert.match(text, /temporarily unavailable/);
    assert.doesNotMatch(text, /Incorrect/);
  }
});
