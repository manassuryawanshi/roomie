import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Share } from 'lucide-react';
import * as f from './flat.js';
import Roomie, { Scene } from './Roomie.jsx';
import { Chips, copy, Input, Row, Sheet, toggle } from './ui.jsx';

// `ctx` is what every sheet gets: the flat, who is holding the phone, and ways to change things or move on
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const Name = (ctx, id) => cap(f.nameOf(ctx.flat, id, ctx.me));
const chipsOf = (ctx, people = f.living(ctx.flat)) => people.map((p) => ({ value: p.id, text: Name(ctx, p.id), who: p }));

export function BillSheet({ ctx, id }) {
  const { flat, me, act, open, close } = ctx;
  const bill = flat.bills.find((b) => b.id === id);
  if (!bill) return null;
  if (bill.ask) return <AmountSheet ctx={ctx} bill={bill} />;
  const mine = f.isOpen(bill, me);
  const people = flat.people.filter((p) => p.id in bill.shares);
  const waiting = f.waitingOn(bill);
  const canEdit = bill.to === me || flat.keys === me;
  return (
    <Sheet title={bill.title} onClose={close}>
      <div className="field inset">
        <p className="amount">{f.rupees(f.totalOf(bill))}</p>
        <p>{Name(ctx, bill.to)} {bill.to === me ? 'collect' : 'collects'} it, due {f.when(bill.due)}{bill.monthly ? ', every month' : ''}</p>
        <Scene people={people} duck={(p) => waiting.includes(p.id)} say={(p) => (waiting.includes(p.id) ? 'Not yet' : 'Paid')} />
      </div>
      <ul className="rows">
        {people.map((p) => {
          const open_ = waiting.includes(p.id);
          return (
            <Row
              key={p.id} who={p} title={Name(ctx, p.id)}
              sub={p.id === bill.to ? 'Collects the money' : open_ ? 'Not paid yet' : 'Paid'}
              side={f.rupees(bill.shares[p.id])}
              action={bill.to === me && p.id !== me ? (open_ ? 'Got it' : 'Undo') : null}
              onAction={() => (open_ ? act((x) => f.pay(x, id, p.id), `${p.name} marked as paid`) : act((x) => f.unpay(x, id, p.id), `${p.name} is back to not paid`))}
            />
          );
        })}
      </ul>
      <div className="foot">
        {mine && <button className="main" onClick={() => open({ name: 'pay', id })}>Pay {f.rupees(bill.shares[me])}</button>}
        {!mine && waiting.some((x) => x !== me) && (
          <button className="main" onClick={() => open({ name: 'nudge', about: bill.title, to: waiting.filter((x) => x !== me), text: `${bill.title} is due ${f.when(bill.due)}. Can you pay ${Name(ctx, bill.to) === 'You' ? 'me' : Name(ctx, bill.to)}?` })}>
            Nudge {waiting.filter((x) => x !== me).length === 1 ? f.nameOf(flat, waiting.find((x) => x !== me)) : 'who’s left'}
          </button>
        )}
        {bill.to === me && waiting.length > 0 && f.isUpi(f.person(flat, me).upi) && <button className="main plain" onClick={() => open({ name: 'qr', id })}>Get paid by QR</button>}
      </div>
      {canEdit && (
        <div className="pair">
          <button className="quiet" onClick={() => open({ name: 'billForm', id })}>Change it</button>
          <button className="quiet" onClick={() => { close(); act((x) => ({ ...x, bills: x.bills.filter((b) => b.id !== id) }), `${bill.title} deleted`); }}>Delete it</button>
        </div>
      )}
    </Sheet>
  );
}

// Only web addresses, because a flatmate typed it
const webLink = (text) => { try { const u = new URL(text); return u.protocol === 'https:' ? u.href : null; } catch { return null; } };

function AmountSheet({ ctx, bill }) {
  const { flat, me, act, open, close, say } = ctx;
  const [total, setTotal] = useState('');
  const [error, setError] = useState('');
  const sum = Math.round(Number(total)) || 0;
  const people = flat.people.filter((p) => p.id in bill.shares);
  const shares = sum > 0 ? f.reshare(bill.shares, sum) : null;
  const site = webLink(bill.link);
  const save = (e) => {
    e.preventDefault();
    if (sum <= 0) return setError('Add the amount on the bill.');
    close();
    act((x) => f.setAmount(x, bill.id, sum, me), `${bill.title} is ${f.rupees(sum)}, split between ${people.length}`);
  };
  return (
    <Sheet title={`${bill.title} this month`} onClose={close}>
      <div className="field inset">
        <p>Type the amount on the bill. ROOMIE splits it like last time, when it was {f.rupees(f.totalOf(bill))}.</p>
        <Scene people={people} say={shares && ((p) => f.rupees(shares[p.id]))} />
      </div>
      {bill.number && (
        <ul className="rows">
          <Row title={bill.number} sub="Consumer number" action="Copy" onAction={async () => say((await copy(bill.number)) ? 'Number copied' : `Copy it by hand: ${bill.number}`)} />
        </ul>
      )}
      {site && <a className="main plain" href={site} target="_blank" rel="noreferrer">Check it on {new URL(site).hostname.replace(/^www\./, '')}</a>}
      <form onSubmit={save}>
        <Input label="Amount in ₹" value={total} onChange={(v) => setTotal(v.replace(/[^\d.]/g, ''))} inputMode="decimal" />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main">Split it</button>
      </form>
      {(bill.to === me || flat.keys === me) && <button className="quiet wide" onClick={() => open({ name: 'billForm', id: bill.id })}>Change who shares it</button>}
    </Sheet>
  );
}

function Qr({ text, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => { QRCode.toDataURL(text, { width: 480, margin: 2 }).then(setSrc); }, [text]);
  return <img className="qr" src={src || undefined} alt={label} width="240" height="240" />;
}

// The person collecting holds this up, and a flatmate scans it
export function QrSheet({ ctx, id }) {
  const { flat, me, act, close } = ctx;
  const bill = flat.bills.find((b) => b.id === id);
  const waiting = bill ? f.waitingOn(bill) : [];
  const [picked, setPicked] = useState(null);
  if (!waiting.length) return null;
  const who = waiting.includes(picked) ? picked : waiting[0];
  const sum = bill.shares[who];
  const { name } = f.person(flat, who);
  return (
    <Sheet title="Get paid" onClose={close}>
      {waiting.length > 1 && <Chips label="Who is paying" options={chipsOf(ctx, flat.people.filter((p) => waiting.includes(p.id)))} picked={who} onPick={setPicked} />}
      <Qr text={f.upiLink(f.person(flat, me), sum, bill.title)} label={`QR code to pay ${f.rupees(sum)}`} />
      <p className="note">{name} scans this in any UPI app. {f.rupees(sum)} for {bill.title.toLowerCase()} is already filled in. Check that the money arrived before you tap.</p>
      <button className="main" onClick={() => { if (waiting.length === 1) close(); act((x) => f.pay(x, id, who), `${name} marked as paid`); }}>Got {f.rupees(sum)} from {name}</button>
    </Sheet>
  );
}

export function PaySheet({ ctx, id }) {
  const { flat, me, act, close, say } = ctx;
  const bill = flat.bills.find((b) => b.id === id);
  if (!bill) return null;
  const to = f.person(flat, bill.to);
  const done = () => { close(); act((x) => f.pay(x, id, me), `Paid ${f.rupees(bill.shares[me])} to ${to.name}`); };
  return (
    <Sheet title={`Pay ${to.name}`} onClose={close}>
      <div className="field inset">
        <p className="amount">{f.rupees(bill.shares[me])}</p>
        <p>Your share of {bill.title.toLowerCase()}</p>
        <Scene people={[f.person(flat, me), to]} />
      </div>
      {to.upi ? (
        <ul className="rows">
          <Row title={to.upi} sub={`${to.name}’s UPI ID`} action="Copy" onAction={async () => say((await copy(to.upi)) ? 'UPI ID copied' : `Copy it by hand: ${to.upi}`)} />
        </ul>
      ) : <p>{to.name} hasn’t added a UPI ID yet. Pay them in cash, or ask for it.</p>}
      {f.isUpi(to.upi) && matchMedia('(pointer: coarse)').matches && <a className="main plain" href={f.upiLink(to, bill.shares[me], bill.title)} onClick={(e) => { if (!ctx.live) { e.preventDefault(); ctx.say('This is a demo, so no money moves'); } }}>Open my UPI app</a>}
      {f.isUpi(to.upi) && !matchMedia('(pointer: coarse)').matches && <Qr text={f.upiLink(to, bill.shares[me], bill.title)} label={`QR code to pay ${to.name} ${f.rupees(bill.shares[me])}`} />}
      <p className="note">Pay in your own UPI app. ROOMIE never holds the money, it only remembers who has paid.</p>
      <button className="main" onClick={done}>I’ve paid</button>
    </Sheet>
  );
}

const CHANGES = ['Electricity', 'Water', 'Gas'];
const MSEDCL = 'https://www.mahadiscom.in/';
const BILL_KINDS = ['Rent', 'Electricity', 'Wi-Fi', 'Water', 'Gas', 'Cook', 'Groceries'];
export function BillForm({ ctx, id, title: start = '' }) {
  const { flat, me, act, close } = ctx;
  const old = flat.bills.find((b) => b.id === id);
  const [title, setTitle] = useState(old?.title || start);
  const [total, setTotal] = useState(old && !old.ask ? String(f.totalOf(old)) : '');
  const [due, setDue] = useState(old?.due || f.day(5));
  const [to, setTo] = useState(old?.to || me);
  const [monthly, setMonthly] = useState(old?.monthly ?? start !== '');
  const [who, setWho] = useState((old ? flat.people.filter((p) => p.id in old.shares) : f.living(flat)).map((p) => p.id));
  const [varies, setVaries] = useState(old ? !!old.varies : CHANGES.includes(start));
  const [number, setNumber] = useState(old?.number || '');
  const [link, setLink] = useState(old?.link || '');
  const equal = !old || f.isEqual(old.shares);
  const [how, setHow] = useState(equal ? 'equal' : 'own');
  const [own, setOwn] = useState(old ? Object.fromEntries(Object.entries(old.shares).map(([k, v]) => [k, String(v)])) : {});
  const [error, setError] = useState('');
  const sum = Math.round(Number(total)) || 0;
  const ownShares = Object.fromEntries(who.map((x) => [x, Math.round(Number(own[x])) || 0]));
  const left = sum - Object.values(ownShares).reduce((a, b) => a + b, 0);
  const people = flat.people.filter((p) => !p.left || old?.shares[p.id]);

  const save = (e) => {
    e.preventDefault();
    if (!title.trim()) return setError('Give the bill a name.');
    if (sum <= 0) return setError('Add the total amount.');
    if (!who.length) return setError('Pick who shares it.');
    if (how === 'own' && left) return setError(left > 0 ? `${f.rupees(left)} still belongs to no one.` : `The shares are ${f.rupees(-left)} more than the total.`);
    if (!due) return setError('Pick a due date.');
    if (monthly && varies && link.trim() && !webLink(link.trim())) return setError('The website should start with https://');
    const bill = {
      id: id || f.newId(), title: title.trim(), to, due, monthly, ask: false, varies: monthly && varies, number: number.trim(), link: link.trim(),
      shares: how === 'own' ? ownShares : f.split(sum, who)
    };
    close();
    act((x) => f.saveBill(x, bill, me), old ? `${bill.title} changed` : `${bill.title} added`);
  };
  return (
    <Sheet title={old ? 'Change the bill' : 'Add a bill'} onClose={close}>
      <form onSubmit={save}>
        <Input label="What is it for" value={title} onChange={setTitle} placeholder="Rent, pizza, a new bulb" maxLength={30} />
        {!old && <Chips label="Common ones" options={BILL_KINDS} picked={title} onPick={(t) => { setTitle(t); setMonthly(t !== 'Groceries'); setVaries(CHANGES.includes(t)); }} />}
        <Input label="Total amount in ₹" value={total} onChange={(v) => setTotal(v.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="2700" />
        <Input label="Due date" type="date" value={due} onChange={setDue} />
        <Chips label="Who collects the money" options={chipsOf(ctx)} picked={to} onPick={setTo} />
        <Chips label="Who shares it" options={chipsOf(ctx, people)} picked={who} onPick={(x) => setWho(toggle(who, x))} />
        <Chips label="How to split it" options={[{ value: 'equal', text: 'Equally' }, { value: 'own', text: 'Different amounts' }]} picked={how} onPick={setHow} />
        {how === 'equal' && sum > 0 && who.length > 0 && <p className="note">{f.rupees(f.split(sum, who)[who.at(-1)])} each{sum % who.length ? `, and ₹1 more for ${sum % who.length === 1 ? 'one person' : `${sum % who.length} people`} so it adds up` : ''}.</p>}
        {how === 'own' && (
          <div className="amounts">
            {who.map((x) => <Input key={x} label={Name(ctx, x)} inputMode="numeric" value={own[x] || ''} onChange={(v) => setOwn({ ...own, [x]: v.replace(/\D/g, '') })} placeholder="0" />)}
            <p className="note">{left === 0 ? 'It all adds up.' : left > 0 ? `${f.rupees(left)} left to share out.` : `${f.rupees(-left)} too much.`}</p>
          </div>
        )}
        <Chips label="How often" options={[{ value: false, text: 'Once' }, { value: true, text: 'Every month' }]} picked={monthly} onPick={setMonthly} />
        {monthly && <Chips label="The amount" options={[{ value: false, text: 'Same every month' }, { value: true, text: 'Changes' }]} picked={varies} onPick={setVaries} />}
        {monthly && varies && (
          <>
            <p className="note">Each month ROOMIE asks {to === me ? 'you' : f.nameOf(flat, to)} for the new amount and splits it for everyone.</p>
            <Input label="Consumer number, if there is one" value={number} onChange={setNumber} maxLength={40} hint="Your flatmates can see it." />
            <Input label="Website to check the bill, if there is one" value={link} onChange={setLink} placeholder="https://" inputMode="url" maxLength={200} />
            {title === 'Electricity' && link !== MSEDCL && <button type="button" className="quiet" onClick={() => setLink(MSEDCL)}>Use MSEDCL, for Maharashtra</button>}
          </>
        )}
        {old && old.paid.length > 0 && <p className="note">Anyone whose share changes goes back to not paid.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main">{old ? 'Save the change' : 'Add the bill'}</button>
      </form>
    </Sheet>
  );
}

export function TurnSheet({ ctx, id }) {
  const { flat, me, act, open, close } = ctx;
  const turn = flat.turns.find((t) => t.id === id);
  if (!turn) return null;
  const queue = turn.order.map((x) => f.person(flat, x));
  const up = turn.order[0];
  return (
    <Sheet title={turn.title} onClose={close}>
      <div className="field inset">
        <p><b>{up === me ? 'You’re up' : `${queue[0].name} is up`}</b>, due {f.when(turn.due)}. {f.every(turn.every)}.</p>
        <Scene people={queue} broom={up} say={(p) => (p.id === up ? 'My turn' : null)} />
      </div>
      <ol className="rows">
        {queue.map((p, i) => <Row key={p.id} who={p} title={Name(ctx, p.id)} sub={i === 0 ? `Due ${f.when(turn.due)}` : i === 1 ? 'Next' : 'After that'} />)}
      </ol>
      {turn.last && <p className="note">Last done by {f.nameOf(flat, turn.last.by, me)}, {ago(turn.last.on)}.</p>}
      {up === me ? (
        <>
          <button className="main" onClick={() => { close(); act((x) => f.doTurn(x, id, me), `${turn.title} done. ${turn.order.length > 1 ? `${queue[1].name} is next` : ''}`); }}>I’ve done it</button>
          {turn.order.length > 1 && <button className="quiet wide" onClick={() => act((x) => f.swapTurn(x, id), `Swapped with ${queue[1].name}`)}>Swap with {queue[1].name}</button>}
        </>
      ) : (
        <button className="main" onClick={() => open({ name: 'nudge', about: turn.title, to: [up], text: `It’s your turn: ${turn.title.toLowerCase()}, due ${f.when(turn.due)}.` })}>Nudge {queue[0].name}</button>
      )}
      <div className="pair">
        <button className="quiet" onClick={() => open({ name: 'turnForm', id })}>Change it</button>
        <button className="quiet" onClick={() => { close(); act((x) => ({ ...x, turns: x.turns.filter((t) => t.id !== id) }), `${turn.title} deleted`); }}>Delete it</button>
      </div>
    </Sheet>
  );
}
const ago = (date) => { const n = -f.daysUntil(date); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };

export function TurnForm({ ctx, id }) {
  const { flat, me, act, close } = ctx;
  const old = flat.turns.find((t) => t.id === id);
  const [title, setTitle] = useState(old?.title || '');
  const [every, setEvery] = useState(old?.every || 7);
  const [order, setOrder] = useState(old?.order || []);
  const [due, setDue] = useState(old?.due || f.day(1));
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (!title.trim()) return setError('Say what needs doing.');
    if (!order.length) return setError('Pick at least one person.');
    if (!due) return setError('Pick the first date.');
    const turn = { id: id || f.newId(), last: old?.last || null, title: title.trim(), every, order, due };
    close();
    act((x) => f.saveTurn(x, turn, me), old ? `${turn.title} changed` : `${turn.title} added`);
  };
  const choices = [1, 2, 4, 7, 14, 30].concat([1, 2, 4, 7, 14, 30].includes(every) ? [] : every);
  return (
    <Sheet title={old ? 'Change the turn' : 'Add a turn'} onClose={close}>
      <form onSubmit={save}>
        <Input label="What needs doing" value={title} onChange={setTitle} placeholder="Balcony, fridge, water cans" maxLength={30} />
        <Chips label="How often" options={choices.map((n) => ({ value: n, text: f.every(n) }))} picked={every} onPick={setEvery} />
        <Input label={old ? 'Next due' : 'First time'} type="date" value={due} onChange={setDue} />
        <Chips label="Tap people in the order they take turns" options={chipsOf(ctx)} picked={order} onPick={(x) => setOrder(toggle(order, x))} />
        {order.length > 0 && <p className="note">{order.map((x) => Name(ctx, x)).join(', then ')}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main">{old ? 'Save the change' : 'Add the turn'}</button>
      </form>
    </Sheet>
  );
}

// What someone still has to do, ready to send as a nudge
const nudgesFor = ({ flat, me }, id) => [
  ...flat.bills.filter((b) => f.isOpen(b, id)).map((b) => ({ about: b.title, text: `${b.title} is due ${f.when(b.due)}. Can you pay ${b.to === me ? 'me' : f.nameOf(flat, b.to)} ${f.rupees(b.shares[id])}?` })),
  ...flat.turns.filter((t) => t.order[0] === id).map((t) => ({ about: t.title, text: `It’s your turn: ${t.title.toLowerCase()}, due ${f.when(t.due)}.` }))
];

export function NudgeSheet({ ctx, to: start = [], about: startAbout = '', text: startText = '' }) {
  const { flat, me, close } = ctx;
  const [to, setTo] = useState(start);
  const [about, setAbout] = useState(startAbout);
  const [text, setText] = useState(startText);
  const others = f.living(flat).filter((p) => p.id !== me);
  const people = to.map((x) => f.person(flat, x));
  const inApp = people.filter((p) => p.joined && !p.left);
  const names = people.map((p) => p.name).join(', ');
  const ideas = to.length === 1 ? nudgesFor(ctx, to[0]) : [];
  const pick = (id) => {
    setTo(toggle(to, id));
    // A ready-made message names one person's share, so it doesn't fit once the people change
    if (about) { setAbout(''); setText(''); }
  };
  return (
    <Sheet title={start.length === 1 ? `Nudge ${f.nameOf(flat, start[0])}` : 'Nudge someone'} onClose={close}>
      {startAbout && <div className="field inset"><Scene people={people} /></div>}
      {!others.length && <p className="empty">Nobody else lives here yet. Invite someone first.</p>}
      {!startAbout && others.length > 0 && <Chips label="Who" options={chipsOf(ctx, others)} picked={to} onPick={pick} />}
      {!startAbout && ideas.length > 0 && (
        <Chips label="What about" options={ideas.map((i) => i.about)} picked={about} onPick={(x) => { setAbout(x); setText(ideas.find((i) => i.about === x).text); }} />
      )}
      {people.length > 0 && (
        <>
          <label className="input"><span>Message to {names}</span><textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setAbout(startAbout); }} placeholder="Write anything, or pick one above" maxLength={200} /></label>
          {inApp.length > 0 && (
            <button className="main" disabled={!text.trim()} onClick={() => {
              close();
              ctx.nudge(inApp.map((p) => p.id), text.trim(), about, `Sent to ${inApp.map((p) => p.name).join(', ')}`);
            }}>Send in ROOMIE</button>
          )}
          {inApp.length < people.length && <p className="note">{people.filter((p) => !inApp.includes(p)).map((p) => p.name).join(', ')} can only be reached on WhatsApp for now.</p>}
          {text.trim() && <a className="main plain" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>}
        </>
      )}
    </Sheet>
  );
}

export function AskSheet({ ctx }) {
  const { me, act, close } = ctx;
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    const filled = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim()) return setError('Write the question.');
    if (filled.length < 2) return setError('Give people at least two answers.');
    close();
    act((x) => f.log({ ...x, polls: [{ id: f.newId(), by: me, question: question.trim(), options: filled.map((text) => ({ text, votes: [] })) }, ...x.polls] }, me, `asked “${question.trim()}”`), 'Question sent to the flat');
  };
  return (
    <Sheet title="Ask the flat" onClose={close}>
      <form onSubmit={save}>
        <Input label="Question" value={question} onChange={setQuestion} placeholder="Who’s home this weekend" maxLength={60} />
        {options.map((o, i) => <Input key={i} label={`Answer ${i + 1}`} value={o} onChange={(v) => setOptions(options.map((x, k) => (k === i ? v : x)))} maxLength={40} />)}
        {options.length < 4 && <button type="button" className="quiet" onClick={() => setOptions([...options, ''])}>Add another answer</button>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main">Ask</button>
      </form>
    </Sheet>
  );
}

export const inviteText = (flat, link) => `Join ${flat.name} on ROOMIE, so we can keep the bills and cleaning turns in one place. Our code is ${flat.code}.${link ? ` ${link}#join-${flat.code}` : ''}`;
export function InviteBody({ ctx, onSent }) {
  const { flat, act, say } = ctx;
  const [name, setName] = useState('');
  const waiting = f.living(flat).filter((p) => !p.joined);
  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    act((x) => f.addPerson(x, name.trim()), `${name.trim()} added`);
    setName('');
  };
  return (
    <>
      <div className="code"><span>Your flat’s code</span><strong>{flat.code}</strong></div>
      <div className="two">
        <a className="main" href={`https://wa.me/?text=${encodeURIComponent(inviteText(flat, ctx.link))}`} target="_blank" rel="noreferrer" onClick={onSent}>Send on WhatsApp</a>
        <button className="main plain" onClick={async () => { onSent(); say((await copy(inviteText(flat, ctx.link))) ? 'Invite copied' : `Tell them the code: ${flat.code}`); }}>Copy the invite</button>
      </div>
      <p className="note">Anyone with the code can join {flat.name} and see its bills. No other flat can.</p>
      <form className="inline" onSubmit={add}>
        <Input label="Add someone by name" value={name} onChange={setName} placeholder="Their name" maxLength={14} hint="You can split bills with them before they join." />
        <button className="act">Add</button>
      </form>
      {waiting.length > 0 && <p className="note">Waiting for {waiting.map((p) => p.name).join(', ')} to join.</p>}
    </>
  );
}
export const InviteSheet = ({ ctx }) => (
  <Sheet title="Invite flatmates" onClose={ctx.close}>
    <InviteBody ctx={ctx} onSent={ctx.sent} />
    <button className="quiet wide" onClick={ctx.newCode}>Make a new code</button>
  </Sheet>
);

export function PersonSheet({ ctx, id }) {
  const { flat, me, act, open, close, say } = ctx;
  const p = f.person(flat, id);
  const theyOwe = flat.bills.filter((b) => f.isOpen(b, id));
  return (
    <Sheet title={p.name} onClose={close}>
      <div className="field inset"><Scene people={[p]} /></div>
      <ul className="rows">
        {theyOwe.map((b) => <Row key={b.id} who={f.person(flat, b.to)} title={`${f.rupees(b.shares[id])} for ${b.title.toLowerCase()}`} sub={`Owes ${f.nameOf(flat, b.to, me)}, due ${f.when(b.due)}`} onOpen={() => open({ name: 'bill', id: b.id })} />)}
        {flat.turns.filter((t) => t.order[0] === id).map((t) => <Row key={t.id} title={t.title} sub={`Is up, due ${f.when(t.due)}`} onOpen={() => open({ name: 'turn', id: t.id })} />)}
      </ul>
      {!theyOwe.length && <p className="note">{p.name} owes nothing.</p>}
      {p.joined && !p.left && <button className="main" onClick={() => open({ name: 'nudge', to: [id] })}>Nudge {p.name}</button>}
      {!p.joined && !p.left && <button className="main" onClick={() => open({ name: 'invite' })}>Send {p.name} the invite</button>}
      {flat.keys === me && !p.left && (
        <>
          {p.joined && <button className="quiet wide" onClick={() => { close(); act((x) => f.log({ ...x, keys: id }, me, 'gave the keys to {to}', id)); say(`${p.name} has the keys now`); }}>Give {p.name} the keys</button>}
          <button className="quiet wide" onClick={() => open({ name: 'leave', id })}>{p.name} is moving out</button>
        </>
      )}
    </Sheet>
  );
}

// The last one out closes the flat
const alone = (flat, me) => !f.living(flat).some((p) => p.joined && p.id !== me);

export function LeaveSheet({ ctx, id }) {
  const { flat, me, act, open, close, leave, say } = ctx;
  const p = f.person(flat, id);
  const self = id === me;
  const owes = f.owes(flat, id);
  const back = f.owedTo(flat, id);
  const heir = flat.keys === id && f.living(flat).find((x) => x.id !== id && x.joined);
  const go = () => {
    close();
    if (self) leave();
    else { act((x) => f.moveOut(x, id)); say(`${p.name} moved out`); }
  };
  return (
    <Sheet title={self ? 'Moving out' : `${p.name} is moving out`} onClose={close}>
      <div className="sums">
        <div><span>{self ? 'You owe' : 'Owes'}</span><strong>{f.rupees(owes)}</strong></div>
        <div><span>Still to come</span><strong>{f.rupees(back)}</strong></div>
      </div>
      <ul className="rows">
        {flat.bills.filter((b) => f.isOpen(b, id)).map((b) => (
          <Row key={b.id} who={f.person(flat, b.to)} title={b.title} sub={`${f.rupees(b.shares[id])} to ${f.nameOf(flat, b.to, me)}`} action={self ? 'Pay' : null} onAction={() => open({ name: 'pay', id: b.id })} />
        ))}
      </ul>
      {!(self && alone(flat, me)) && <p>{owes || back ? `Anything unpaid stays on the flat’s list after ${self ? 'you go' : `${p.name} goes`}, so it isn’t forgotten.` : 'Everything is settled.'} {self ? 'Your cleaning turns pass' : 'Their cleaning turns pass'} to the next person.</p>}
      {self && alone(flat, me) && <p>Nobody else has joined, so {flat.name} and its bills are deleted.</p>}
      {heir && <p>{f.nameOf(flat, heir.id)} gets the keys.</p>}
      <button className="main" onClick={go}>{owes ? 'Move out and pay later' : 'Move out'}</button>
    </Sheet>
  );
}

export function NoteSheet({ ctx, id }) {
  const { flat, act, close } = ctx;
  const old = flat.notes.find((n) => n.id === id);
  const [title, setTitle] = useState(old?.title || '');
  const [text, setText] = useState(old?.text || '');
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    if (!title.trim() || !text.trim()) return setError('Fill in both.');
    const note = { id: id || f.newId(), title: title.trim(), text: text.trim() };
    close();
    act((x) => ({ ...x, notes: old ? x.notes.map((n) => (n.id === id ? note : n)) : [...x.notes, note] }), 'Saved');
  };
  return (
    <Sheet title={old ? 'Change it' : 'Good to know'} onClose={close}>
      <form onSubmit={save}>
        <Input label="What is it" value={title} onChange={setTitle} placeholder="Wi-Fi password, plumber, meter number" maxLength={40} />
        <Input label="Details" value={text} onChange={setText} maxLength={80} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main">Save</button>
        {old && <button type="button" className="quiet wide" onClick={() => { close(); act((x) => ({ ...x, notes: x.notes.filter((n) => n.id !== id) }), `${old.title} deleted`); }}>Delete it</button>}
      </form>
    </Sheet>
  );
}

export function LookPicker({ look, setLook, taken = [] }) {
  return (
    <>
      <fieldset className="swatches">
        <legend>Colour</legend>
        {Object.entries(f.COLORS).map(([name, hex]) => (
          <button type="button" key={name} aria-pressed={look.color === name} aria-label={taken.includes(name) ? `${name}, taken` : name} disabled={taken.includes(name)} style={{ '--color': hex }} onClick={() => setLook({ ...look, color: name })} />
        ))}
      </fieldset>
      <fieldset className="shapes">
        <legend>Shape</legend>
        {f.SHAPES.map((shape) => (
          <button type="button" key={shape} aria-pressed={look.shape === shape} aria-label={shape} onClick={() => setLook({ ...look, shape })}>
            <Roomie who={{ ...look, shape, joined: true }} />
          </button>
        ))}
      </fieldset>
    </>
  );
}
// Colours other people already have. With more people than colours, sharing one is fine.
export const takenBy = (flat, me) => {
  const used = f.living(flat).filter((p) => p.id !== me).map((p) => p.color);
  return Object.keys(f.COLORS).every((c) => used.includes(c)) ? [] : used;
};

export function MeSheet({ ctx }) {
  const { flat, me, act, close } = ctx;
  const p = f.person(flat, me);
  const [name, setName] = useState(p.name);
  const [upi, setUpi] = useState(p.upi);
  const [look, setLook] = useState({ color: p.color, shape: p.shape });
  const save = (e) => {
    e.preventDefault();
    close();
    act((x) => f.savePerson(x, me, { name: name.trim() || p.name, upi: upi.trim(), ...look }), 'Saved');
  };
  return (
    <Sheet title="Your roomie" onClose={close}>
      <form onSubmit={save}>
        <div className="field inset"><Scene people={[{ ...p, ...look }]} /></div>
        <LookPicker look={look} setLook={setLook} taken={takenBy(flat, me)} />
        <Input label="Name" value={name} onChange={setName} maxLength={14} />
        <Input label="UPI ID" value={upi} onChange={setUpi} placeholder="name@bank" hint="Flatmates see this when they pay you." />
        <button className="main">Save</button>
      </form>
    </Sheet>
  );
}

export function FlatNameSheet({ ctx }) {
  const { flat, act, close } = ctx;
  const [name, setName] = useState(flat.name);
  return (
    <Sheet title="Name of the flat" onClose={close}>
      <form onSubmit={(e) => { e.preventDefault(); close(); if (name.trim()) act((x) => ({ ...x, name: name.trim() }), 'Saved'); }}>
        <Input label="Name" value={name} onChange={setName} maxLength={22} />
        <button className="main">Save</button>
      </form>
    </Sheet>
  );
}

export function DeleteSheet({ ctx }) {
  const { flat, me, close, deleteMe } = ctx;
  const owes = flat ? f.owes(flat, me) : 0;
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Delete your account" onClose={close}>
      <p>This removes your account, your name and your UPI ID. It can’t be undone.</p>
      {flat && alone(flat, me) && <p>Nobody else has joined {flat.name}, so the flat and its bills are deleted too.</p>}
      {flat && !alone(flat, me) && <p>You also move out of {flat.name}. {owes ? `The ${f.rupees(owes)} you still owe stays on its list, without your name.` : 'Your old bills stay on its list, without your name.'}</p>}
      <button className="main" disabled={busy} onClick={async () => { setBusy(true); if (!(await deleteMe())) setBusy(false); }}>Delete my account</button>
      <button className="quiet wide" onClick={close}>Keep it</button>
    </Sheet>
  );
}

// Offered once when a flat first opens in a phone's browser, and always there in Settings
export function HomeSheet({ ctx }) {
  const { flat, me, home, close, say } = ctx;
  const steps = home.iphone
    ? [<>Tap <b>•••</b> beside the address, then <b>Share</b> <Share size={18} aria-hidden="true" />. Some iPhones show Share right away</>, <>Scroll down and tap <b>Add to Home Screen</b></>, <>Tap <b>Add</b></>]
    : [<>Open your browser’s menu, usually <b>⋮</b> in the corner</>, <>Tap <b>Add to Home screen</b> or <b>Install app</b></>];
  return (
    <Sheet title="Keep ROOMIE close" onClose={close}>
      <div className="field inset">
        <p>Put it on your home screen. It opens like an app, without the browser around it.</p>
        <Scene people={[f.person(flat, me), ...f.living(flat).filter((p) => p.id !== me)].slice(0, 5).map((p) => ({ ...p, joined: true }))} />
      </div>
      {home.install
        ? <button className="main" onClick={async () => { const added = await home.install(); close(); if (added) say('ROOMIE is on your home screen'); }}>Add to home screen</button>
        : <ol className="steps">{steps.map((step, i) => <li key={i}><span>{step}</span></li>)}</ol>}
      {home.iphone && <p className="note">Then open ROOMIE from its new icon. It asks you to sign in once more there.</p>}
      <button className="quiet wide" onClick={close}>{home.install ? 'Not now' : 'Got it'}</button>
    </Sheet>
  );
}

export const SHEETS = {
  home: HomeSheet, bill: BillSheet, pay: PaySheet, qr: QrSheet, billForm: BillForm, turn: TurnSheet, turnForm: TurnForm, nudge: NudgeSheet, ask: AskSheet,
  invite: InviteSheet, person: PersonSheet, leave: LeaveSheet, note: NoteSheet, me: MeSheet, flatName: FlatNameSheet, remove: DeleteSheet
};
