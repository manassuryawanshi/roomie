// node src/next/flat.test.js
import assert from 'node:assert/strict';
import * as f from './flat.js';

const s = f.sampleFlat();
assert.deepEqual(f.split(100, ['a', 'b', 'c']), { a: 34, b: 33, c: 33 });
assert.equal(f.owes(s, 'kabir'), 8000 + 320);
assert.equal(f.owedTo(s, 'kabir'), 540 * 3);
const sum = (flat, fn) => flat.people.reduce((t, p) => t + fn(flat, p.id), 0);
assert.equal(sum(s, f.owes), sum(s, f.owedTo), 'what is owed and what is due must match');

const paid = f.pay(s, 'rent', 'kabir');
assert.equal(f.owes(paid, 'kabir'), 320);
assert.equal(f.owes(f.unpay(paid, 'rent', 'kabir'), 'kabir'), 8320);
const rent = s.bills[0];
const edited = f.saveBill(s, { ...rent, shares: { ...rent.shares, dev: 7000 } }, 'meera');
assert.deepEqual(edited.bills[0].paid, ['tara'], 'only the changed share goes back to unpaid');

assert.deepEqual(f.doTurn(s, 'bath', 'kabir').turns[0].order, ['dev', 'nikhil', 'kabir']);
assert.deepEqual(f.swapTurn(s, 'bath').turns[0].order, ['dev', 'kabir', 'nikhil']);

const gone = f.moveOut(s, 'meera');
assert.notEqual(gone.keys, 'meera');
assert.ok(f.person(gone, gone.keys).joined, 'the keys go to someone who has joined');
assert.ok(gone.turns.every((t) => !t.order.includes('meera')));
assert.equal(f.owedTo(gone, 'meera'), f.owedTo(s, 'meera'), 'money owed to someone who left is still owed');

const mine = f.startFlat({ name: 'Flat 12', you: { name: 'A', color: 'blue', shape: 'tall' }, others: ['B', 'C'], bills: ['Rent'], turns: ['Bins', 'Kitchen'] });
assert.equal(new Set(mine.people.map((p) => p.color)).size, 3);
assert.notEqual(mine.turns[0].order[0], mine.turns[1].order[0], 'the first turns are shared out');
assert.equal(f.vote(f.vote(s, 'dinner', 0, 'kabir'), 'dinner', 1, 'kabir').polls[0].options[0].votes.length, 2);
const past = { ...s, bills: [
  { ...rent, due: '2020-01-31', monthly: true, paid: ['kabir', 'tara', 'dev', 'nikhil'] },
  { ...rent, id: 'gas', due: '2020-01-05', monthly: true, paid: [] }
] };
const back = f.rollover(past);
assert.equal(back.bills.length, 3, 'both come back, the settled old one goes, the unpaid old one stays');
assert.ok(back.bills.slice(0, 2).every((b) => b.due.startsWith(f.day().slice(0, 7)) && !b.paid.length && b.monthly));
assert.equal(f.rollover(back), back, 'it happens once a month');
assert.equal(f.rollover(f.moveOut(past, 'meera')).bills[0].to, f.moveOut(past, 'meera').keys, 'someone still here collects');
assert.equal(f.person(f.forget(s, 'dev'), 'dev').name, 'Someone who left');

// A bill whose amount changes comes back without one, and nobody owes anything until it's added
const last = { ...s, bills: [{ ...s.bills[1], due: '2020-01-20', varies: true, number: '123' }] };
const asked = f.rollover(last);
const [power] = asked.bills;
assert.ok(power.ask && power.number === '123' && !f.waitingOn(power).length);
assert.equal(sum({ ...asked, bills: [power] }, f.owes), 0);
const known = f.setAmount(asked, power.id, 3001, 'kabir').bills[0];
assert.ok(!known.ask && known.varies && known.due === power.due);
assert.equal(f.totalOf(known), 3001);
assert.equal(f.waitingOn(known).length, 4);
assert.equal(f.rollover({ ...asked, bills: [{ ...power, due: '2020-01-20' }] }).bills.length, 1, 'a month nobody filled in is dropped');
assert.deepEqual(f.reshare({ a: 200, b: 100, c: 0 }, 1000), { a: 667, b: 333, c: 0 });
assert.equal(f.upiLink({ upi: 'a.b@bank', name: 'A B' }, 540, 'Gas & water'), 'upi://pay?pa=a.b@bank&pn=A%20B&am=540.00&cu=INR&tn=Gas%20%26%20water');
assert.ok(f.isUpi('a.b-1@ok') && !f.isUpi('a@b&am=1') && !f.isUpi(''));
console.log('flat rules ok');
