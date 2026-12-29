// Offline unit test: node --experimental-strip-types tests/password.test.mjs
import { checkPassword, generatePassword } from '../lib/password.ts';
let fail = 0; const ok = (n, c) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) fail++; };
ok('short password rejected', checkPassword('Ab1!').length > 0);
ok('only lowercase rejected', checkPassword('abcdefghijklmnop').length > 0);
ok('common password rejected', checkPassword('Password123!').length > 0);
ok('repeated chars rejected', checkPassword('Aaaaa#9xyzQw').length > 0);
ok('email name rejected', checkPassword('AhmedKhan#92x', { email: 'ahmedkhan@school.pk' }).length > 0);
ok('strong password accepted', checkPassword('Tulip#River84!x').length === 0);
ok('100 generated passwords pass policy', Array.from({ length: 100 }, () => generatePassword()).every((p) => checkPassword(p).length === 0));
ok('generated passwords are unique', new Set(Array.from({ length: 100 }, () => generatePassword())).size === 100);
process.exit(fail ? 1 : 0);
