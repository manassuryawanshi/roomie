import React, { useState } from 'react';
import * as f from './flat.js';
import Phone from './Phone.jsx';

// A phone with made-up flats, kept in memory
export default function DemoPhone({ flats, setFlats, spot, setSpot, show }) {
  const [signedIn, setSignedIn] = useState(false);
  const flat = flats.find((x) => x.id === spot.flat);
  const person = flat && f.person(flat, spot.me);
  const me = person && !person.left ? spot.me : null;
  const put = (id, next) => setFlats((all) => all.map((x) => (x.id === id ? next : x)));
  const change = (fn) => { const next = fn(flat); put(flat.id, next); return next; };
  const store = {
    flat, doc: flat, me, change, signedIn,
    undo: (before) => put(flat.id, before),
    fresh: spot.fresh, settle: () => setSpot({ ...spot, fresh: false }),
    left: person?.left ? flat.name : null,
    leave: () => change((x) => f.moveOut(x, me)),
    nudge: async (ids, text, about) => change((x) => ({ ...x, nudges: [...ids.map((to) => ({ id: f.newId(), by: me, to, text, about })), ...x.nudges] })),
    clearNudge: (id) => change((x) => ({ ...x, nudges: x.nudges.filter((n) => n.id !== id) })),
    sent: () => change((x) => ({ ...x, sentBy: me })),
    newCode: async () => change((x) => ({ ...x, code: f.newCode(), sentBy: null })),
    signIn: async () => { setSignedIn(true); return true; },
    invite: flats.find((x) => x.sentBy && x.id !== spot.flat),
    findCode: async (code) => flats.find((x) => x.code === code),
    startFlat: async (plan) => {
      const made = { id: f.newId(), code: f.newCode(), nudges: [], ...f.startFlat(plan) };
      setFlats((all) => [made, ...all]);
      setSpot({ flat: made.id, me: made.keys, fresh: true });
    },
    joinFlat: async ({ id }, as, you) => {
      const target = flats.find((x) => x.id === id);
      if (as && f.person(target, as).joined) throw new Error('taken');
      const who = as || f.newId();
      const people = as ? target.people : [...target.people, { id: who, upi: '' }];
      put(id, f.log({ ...f.savePerson({ ...target, people }, who, { ...you, joined: true }), sentBy: null, keys: target.keys || who }, who, 'moved in'));
      setSpot({ flat: id, me: who });
    }
  };
  return <Phone store={store} show={show} />;
}

export const living = () => ({ flats: [{ id: 'sample', code: 'FLAT77', nudges: f.sampleNudges(), ...f.sampleFlat() }], spots: [{ flat: 'sample', me: 'kabir' }, { flat: 'sample', me: 'meera' }] });
export const empty = () => ({ flats: [{ id: 'sample', code: 'FLAT77', nudges: [], ...f.sampleFlat() }], spots: [{}, {}] });
