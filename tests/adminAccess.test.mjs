import test from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorizedGoogleAccount } from '../src/lib/adminAccess.ts';

const cases = [
  ['Wanderson', 'wanderson@grupovorp.com', true, 'google.com', true],
  ['Pedro Castro', 'pedro.castro@grupovorp.com', true, 'google.com', true],
  ['Pedro Anderson', 'pedro.anderson@grupovorp.com', true, 'google.com', true],
  ['uppercase normalized', 'WANDERSON@GRUPOVORP.COM', true, 'google.com', true],
  ['other corporate account', 'colaborador@grupovorp.com', true, 'google.com', false],
  ['Google alias not authorized', 'wanderson+admin@grupovorp.com', true, 'google.com', false],
  ['external Google account', 'wanderson@gmail.com', true, 'google.com', false],
  ['lookalike domain', 'wanderson@grupovorp.com.exemplo.net', true, 'google.com', false],
  ['subdomain', 'wanderson@sub.grupovorp.com', true, 'google.com', false],
  ['lookalike punctuation', 'wanderson@grupovorpXcom', true, 'google.com', false],
  ['unverified allowed email', 'wanderson@grupovorp.com', false, 'google.com', false],
  ['missing verification', 'pedro.castro@grupovorp.com', undefined, 'google.com', false],
  ['string verification', 'pedro.anderson@grupovorp.com', 'true', 'google.com', false],
  ['password provider', 'pedro.castro@grupovorp.com', true, 'password', false],
  ['missing provider', 'wanderson@grupovorp.com', true, null, false],
  ['missing email', undefined, true, 'google.com', false],
  ['empty local part', '@grupovorp.com', true, 'google.com', false],
  ['whitespace', ' wanderson@grupovorp.com', true, 'google.com', false],
  ['multiple @', 'a@wanderson@grupovorp.com', true, 'google.com', false],
  ['newline', 'wanderson@grupovorp.com\n', true, 'google.com', false],
];
for (const [name, email, verified, provider, expected] of cases) {
  test(name, () => assert.equal(isAuthorizedGoogleAccount(email, verified, provider), expected));
}
