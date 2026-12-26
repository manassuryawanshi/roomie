import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrushCleaning, DoorOpen, House, IndianRupee } from 'lucide-react';
import * as f from './flat.js';
import Roomie from './Roomie.jsx';
import Arrive, { FirstInvite } from './Arrive.jsx';
import { Flat, Money, Today, Turns } from './tabs.jsx';
import { SHEETS } from './sheets.jsx';
import { copy } from './ui.jsx';

const TABS = [
  ['today', 'Today', House, Today],
  ['money', 'Money', IndianRupee, Money],
  ['turns', 'Turns', BrushCleaning, Turns],
  ['flat', 'Flat', DoorOpen, Flat]
];

const look = (e) => {
  document.documentElement.style.setProperty('--look-x', (e.clientX / innerWidth) * 2 - 1);
  document.documentElement.style.setProperty('--look-y', (e.clientY / innerHeight) * 2 - 1);
};
addEventListener('pointermove', look);
addEventListener('pointerdown', look);

// The app itself. `store` keeps the flat: in memory here (DemoPhone.jsx), in a database in the real app.
// `show` ({ tab }) turns the phone to that tab: the website does it while you read.
export default function Phone({ store, show }) {
  const { flat, me, doc } = store;
  const [tab, setTab] = useState('today');
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null); // { text, undo?: doc before, now: doc after }
  const scroller = useRef(null);
  const person = me && f.person(flat, me);

  const say = useCallback((text) => setToast({ text, at: Date.now() }), []);
  const act = (change, text) => {
    const now = store.change(change);
    if (text) setToast({ text, undo: doc, now, at: Date.now() });
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => { if (store.problem) say(store.problem.text); }, [store.problem, say]);

  useEffect(() => {
    if (!show) return;
    setSheet(null);
    setTab(show.tab);
    scroller.current?.scrollTo(0, 0);
  }, [show]);

  // The first time a flat opens in a phone's browser, show how to keep it on the home screen
  const { home, fresh } = store;
  useEffect(() => {
    if (me && !fresh && home?.first()) setSheet({ name: 'home' });
  }, [me, fresh, home]);

  // What flatmates do on their phones shows up here. Moving in or out starts the count again.
  const latest = me && flat.log[0];
  const nudged = me && flat.nudges.find((n) => n.to === me);
  const seen = useRef({});
  useEffect(() => {
    const was = seen.current;
    seen.current = { me, log: latest?.id, nudge: nudged?.id };
    if (!me || was.me !== me) return;
    if (nudged && nudged.id !== was.nudge) say(`${f.nameOf(flat, nudged.by)} ${nudged.about ? `nudged you about ${nudged.about.toLowerCase()}` : 'sent you a message'}`);
    else if (latest && latest.id !== was.log && latest.by !== me) say(`${f.nameOf(flat, latest.by)} ${latest.text.replace('{to}', latest.to ? f.nameOf(flat, latest.to, me) : '')}`);
  }, [latest, nudged, me, flat, say]);

  const ctx = {
    ...store, act, say, copyText: copy,
    open: (s) => { setToast(null); setSheet(s); },
    close: () => setSheet(null),
    go: (t) => { setTab(t); scroller.current?.scrollTo(0, 0); },
    leave: () => { setToast(null); setTab('today'); store.leave(); },
    nudge: async (ids, text, about, done) => say((await store.nudge(ids, text, about)) ? done : 'That didn’t send. Try again'),
    newCode: async () => say((await store.newCode()) ? 'New code made. The old one no longer works' : 'That didn’t work. Try again')
  };

  const View = TABS.find(([id]) => id === tab)[3];
  const Open = sheet && SHEETS[sheet.name];
  return (
    <div className="phone">
      <div className="screen" ref={scroller} inert={!!sheet} key={me ? (store.fresh ? 'fresh' : tab) : 'out'}>
        {!me ? <Arrive ctx={ctx} /> : store.fresh ? <FirstInvite ctx={ctx} onDone={store.settle} /> : <main><View ctx={ctx} /></main>}
      </div>
      {me && !store.fresh && (
        <nav className="tabs" inert={!!sheet}>
          {TABS.map(([id, label, Icon]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => ctx.go(id)}>
              <span className="mark">{tab === id ? <Roomie who={{ ...person, shape: 'short' }} /> : <Icon size={24} strokeWidth={1.75} />}</span>
              {label}
            </button>
          ))}
        </nav>
      )}
      {Open && (me || sheet.name === 'remove') && <Open key={JSON.stringify(sheet)} ctx={ctx} {...sheet} />}
      <div className="toast" role="status">
        {toast && (
          <p key={toast.at}>
            <span>{toast.text}</span>
            {toast.undo && toast.now === doc && <button onClick={() => { store.undo(toast.undo); setToast(null); }}>Undo</button>}
          </p>
        )}
      </div>
    </div>
  );
}
