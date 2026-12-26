import React, { useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import * as f from './flat.js';
import { Scene } from './Roomie.jsx';
import { Chips, Field, Input, Row, toggle } from './ui.jsx';
import { InviteBody, LookPicker, takenBy } from './sheets.jsx';

const BILLS = ['Rent', 'Electricity', 'Wi-Fi', 'Water', 'Gas', 'Cook', 'Groceries'];
const TURNS = ['Bathroom', 'Kitchen', 'Bins', 'Balcony', 'Sweeping', 'Water cans'];
const CREW = f.sampleFlat().people.map((p) => ({ ...p, joined: true }));

const Page = ({ title, sub, scene, back, children, onSubmit }) => (
  <form className="arrive" onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}>
    {back && <button type="button" className="round back" aria-label="Back" onClick={back}><ArrowLeft size={20} /></button>}
    <Field title={title} sub={sub}>{scene}</Field>
    <div className="below">{children}</div>
  </form>
);

const problem = (e) =>
  /taken/.test(e.message) ? 'Someone just took that name. Go back and pick again.'
  : /too many tries/.test(e.message) ? 'That’s a lot of codes. Wait an hour, then try again.'
  : /code changed/.test(e.message) ? 'That code no longer works. Ask for the new one.'
  : 'That didn’t work. Check your connection and try again.';

export default function Arrive({ ctx }) {
  const { invite, findCode, startFlat, joinFlat, left, signedIn, signIn } = ctx;
  // After signing in, carry on where they were going
  const [step, setStep] = useState((signedIn && ctx.heading) || 'welcome');
  const [heading, setHeading] = useState('you');
  const [busy, setBusy] = useState(false);
  const [you, setYou] = useState({ name: '', color: 'blue', shape: 'tall' });
  const [flatName, setFlatName] = useState('');
  const [others, setOthers] = useState([]);
  const [other, setOther] = useState('');
  const [bills, setBills] = useState(['Rent', 'Electricity']);
  const [turns, setTurns] = useState(['Bathroom', 'Bins']);
  const [code, setCode] = useState(ctx.invited || '');
  const [joining, setJoining] = useState(null); // { flat, as }
  const [error, setError] = useState('');
  const go = (s) => { setError(''); setStep(s); };
  const toward = (s) => { setHeading(s); go(signedIn ? s : 'signin'); };
  const attempt = async (work) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await work(); } catch (e) { setError(problem(e)); }
    setBusy(false);
  };

  const self = { id: 'you', joined: true, ...you };
  // The flat fills up while you type
  let crew = { people: [self] };
  others.forEach((n) => (crew = f.addPerson(crew, n)));
  crew.people.forEach((p, i) => { if (i) p.id = `other-${i}`; });

  const openInvite = (flat) => { setJoining({ flat, as: null }); go('door'); };

  if (step === 'welcome') return (
    <div className="arrive">
      <Field title={left ? `You’ve left ${left}` : 'Run the flat together'} sub={left ? 'Start a new flat, or join the next one' : 'Rent, bills and cleaning turns, without the arguments'}>
        <Scene people={left ? [CREW[0]] : CREW} />
      </Field>
      <div className="below">
        {invite && (
          <div className="nudged">
            <p><b>Message from {f.nameOf(invite, invite.sentBy)}</b>Join {invite.name} on ROOMIE. Our code is {invite.code}.</p>
            <button className="act" onClick={() => { setCode(invite.code); toward('code'); }}>Open</button>
          </div>
        )}
        <button className={ctx.invited ? 'main plain' : 'main'} onClick={() => toward('you')}>Start a flat</button>
        <button className={ctx.invited ? 'main' : 'main plain'} onClick={() => toward('code')}>{ctx.invited ? 'Join with your invite' : 'I have a code'}</button>
        {ctx.live && !signedIn && <button className="quiet wide" onClick={() => toward('welcome')}>I’m already in a flat</button>}
        {ctx.signOut && signedIn && (
          <div className="pair">
            <button className="quiet" onClick={ctx.signOut}>Sign out</button>
            <button className="quiet" onClick={() => ctx.open({ name: 'remove' })}>Delete account</button>
          </div>
        )}
      </div>
    </div>
  );

  if (step === 'signin') return (
    <Page key={step} title="Sign in" sub="So your flat stays yours when you change phones" back={() => go('welcome')} scene={<Scene people={[self]} />}>
      <button type="button" className="main" disabled={busy} onClick={() => attempt(async () => { if (await signIn(heading)) go(heading); })}>Continue with Google</button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="note">{ctx.live ? 'ROOMIE gets your email address from Google, to know it’s you. Flatmates don’t see it.' : 'This is a demo, so no account is made.'}</p>
      {ctx.live && <a className="quiet" href="/privacy.html">How ROOMIE treats your details</a>}
    </Page>
  );

  if (step === 'you') return (
    <Page key={step} title="Who are you?" sub="Pick a look, so everyone can spot you" back={() => go('welcome')} scene={<Scene people={[self]} />}
      onSubmit={() => (you.name.trim() ? go('name') : setError('Add your name.'))}>
      <Input label="Your name" value={you.name} onChange={(name) => setYou({ ...you, name })} maxLength={14} />
      <LookPicker look={you} setLook={setYou} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main">Next</button>
    </Page>
  );

  if (step === 'name') return (
    <Page key={step} title={flatName.trim() || 'Name the flat'} sub="A number, a building, or whatever you call it" back={() => go('you')} scene={<Scene people={[self]} />}
      onSubmit={() => (flatName.trim() ? go('others') : setError('Give the flat a name.'))}>
      <Input label="Name of the flat" value={flatName} onChange={setFlatName} placeholder="Flat 12" maxLength={22} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main">Next</button>
    </Page>
  );

  const add = () => { if (other.trim()) { setOthers([...others, other.trim()]); setOther(''); } };
  if (step === 'others') return (
    <Page key={step} title="Who else lives here?" sub="Names are enough. They can join later" back={() => go('name')} scene={<Scene people={crew.people} say={(p) => p.name} />} onSubmit={add}>
      <div className="inline">
        <Input label="Flatmate’s name" value={other} onChange={setOther} maxLength={14} />
        <button className="act">Add</button>
      </div>
      {others.length > 0 && (
        <div className="chips">
          {others.map((n, i) => <button type="button" key={i} aria-label={`Remove ${n}`} onClick={() => setOthers(others.filter((_, k) => k !== i))}>{n}<X size={16} /></button>)}
        </div>
      )}
      <button type="button" className="main" onClick={() => { if (other.trim()) add(); go('share'); }}>{others.length || other.trim() ? 'Next' : 'Skip for now'}</button>
    </Page>
  );

  if (step === 'share') return (
    <Page key={step} title="What do you share?" sub="You can change all of this later" back={() => go('others')} scene={<Scene people={crew.people} />}
      onSubmit={() => attempt(() => startFlat({ name: flatName.trim(), you: { ...you, name: you.name.trim() }, others, bills, turns }))}>
      <Chips label="Bills" options={BILLS} picked={bills} onPick={(x) => setBills(toggle(bills, x))} />
      <Chips label="Turns" options={TURNS} picked={turns} onPick={(x) => setTurns(toggle(turns, x))} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={busy}>Open {flatName.trim()}</button>
    </Page>
  );

  if (step === 'code') return (
    <Page key={step} title="Type the code" sub="Six letters and numbers, from someone in the flat" back={() => go('welcome')} scene={<Scene people={[self]} />}
      onSubmit={() => attempt(async () => { const flat = await findCode(code); if (flat) openInvite(flat); else setError('No flat has that code. Check it with whoever sent it.'); })}>
      <Input label="Code" value={code} onChange={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={6} autoCapitalize="characters" hint={ctx.live ? undefined : 'To try it, use FLAT77.'} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={busy}>Find the flat</button>
    </Page>
  );

  const { flat, as } = joining;
  const waiting = f.living(flat).filter((p) => !p.joined);
  const claim = (p) => {
    const taken = takenBy(flat, p?.id);
    setYou(p ? { name: p.name, color: p.color, shape: p.shape } : { name: '', ...f.nextLook(flat.people) });
    setJoining({ flat, as: p?.id || null, taken });
    go('joinYou');
  };
  if (step === 'door') return (
    <Page key={step} title={flat.name} sub={`${f.living(flat).filter((p) => p.joined).map((p) => p.name).join(', ')} ${f.living(flat).filter((p) => p.joined).length === 1 ? 'lives' : 'live'} here. Which one are you?`} back={() => go('welcome')} scene={<Scene people={f.living(flat)} say={(p) => p.name} />}>
      <ul className="rows">
        {waiting.map((p) => <Row key={p.id} who={p} title={`I’m ${p.name}`} sub="Your bills and turns are already here" onOpen={() => claim(p)} />)}
        <Row title="I’m someone new" sub="Add yourself to the flat" onOpen={() => claim(null)} />
      </ul>
    </Page>
  );
  return (
    <Page key={step} title={you.name.trim() ? `Hi, ${you.name.trim()}` : 'Who are you?'} sub="Pick a look, so everyone can spot you" back={() => go('door')} scene={<Scene people={[self]} />}
      onSubmit={() => {
        if (!you.name.trim()) return setError('Add your name.');
        attempt(() => joinFlat(flat, as, { ...you, name: you.name.trim() }));
      }}>
      <Input label="Your name" value={you.name} onChange={(name) => setYou({ ...you, name })} maxLength={14} />
      <LookPicker look={you} setLook={setYou} taken={joining.taken} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={busy}>Move in</button>
    </Page>
  );
}

// Shown once, right after the flat is made
export const FirstInvite = ({ ctx, onDone }) => (
  <div className="arrive">
    <Field title={`${ctx.flat.name} is open`} sub="Send the code, and everyone sees the same flat">
      <Scene people={f.living(ctx.flat)} say={(p) => p.name} />
    </Field>
    <div className="below">
      <InviteBody ctx={ctx} onSent={ctx.sent} />
      <button className="quiet wide" onClick={onDone}>Go to the flat</button>
    </div>
  </div>
);
