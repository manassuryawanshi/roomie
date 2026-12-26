import React, { useEffect, useRef } from 'react';
import * as f from './flat.js';
import { Face, Scene } from './Roomie.jsx';
import { Field, Row, Section } from './ui.jsx';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Whoever collects a changing bill is asked for the amount, or the person with the keys if they haven't joined
const asksMe = (flat, me) => (b) => b.ask && (b.to === me || (flat.keys === me && !f.person(flat, b.to).joined));

export const todoOf = (flat, me) => [
  ...flat.turns.filter((t) => t.order[0] === me && f.daysUntil(t.due) <= 2).map((t) => ({ kind: 'turn', due: t.due, item: t })),
  ...flat.bills.filter((b) => f.isOpen(b, me)).map((b) => ({ kind: 'bill', due: b.due, item: b })),
  ...flat.bills.filter(asksMe(flat, me)).filter((b) => f.daysUntil(b.due) <= 10).map((b) => ({ kind: 'ask', due: b.due, item: b })),
  ...(flat.keys === me ? flat.drafts : []).map((title) => ({ kind: 'draft', due: f.day(9), item: { id: title, title } }))
].sort((a, b) => (a.due < b.due ? -1 : 1));

const Poll = ({ ctx, poll }) => {
  const { flat, me, act } = ctx;
  const total = poll.options.reduce((n, o) => n + o.votes.length, 0);
  return (
    <div className="poll">
      <p><b>{poll.question}</b><small>{poll.by === me ? 'You asked' : `${f.nameOf(flat, poll.by)} asked`}, {plural(total, 'vote')}</small></p>
      {poll.options.map((o, i) => (
        <button key={i} aria-pressed={o.votes.includes(me)} onClick={() => act((x) => f.vote(x, poll.id, i, me))} style={{ '--share': total ? o.votes.length / total : 0 }}>
          <span>{o.text}</span>
          <span className="voters">{o.votes.map((v) => <Face key={v} who={f.person(flat, v)} />)}<b>{o.votes.length}</b></span>
        </button>
      ))}
      {poll.by === me && <button className="quiet" onClick={() => act((x) => ({ ...x, polls: x.polls.filter((p) => p.id !== poll.id) }), 'Question closed')}>Close the question</button>}
    </div>
  );
};

export function Today({ ctx }) {
  const { flat, me, act, open, go } = ctx;
  const todo = todoOf(flat, me);
  const field = useRef(null);
  const before = useRef(todo.length);
  // Everyone hops when you finish something
  useEffect(() => {
    if (todo.length < before.current && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      field.current.querySelectorAll('.body').forEach((el, i) =>
        el.animate([{ translate: '0 0' }, { translate: '0 -.35em' }, { translate: '0 0' }], { duration: 420, delay: i * 70, easing: 'cubic-bezier(.3,0,.3,1)' }));
    before.current = todo.length;
  }, [todo.length]);
  const soon = [
    ...flat.turns.filter((t) => t.order[0] !== me).map((t) => ({ id: t.id, due: t.due, who: t.order[0], title: t.title, sub: `${f.nameOf(flat, t.order[0])}, ${f.when(t.due)}`, sheet: 'turn' })),
    ...flat.turns.filter((t) => t.order[0] === me && f.daysUntil(t.due) > 2).map((t) => ({ id: t.id, due: t.due, who: me, title: t.title, sub: `You, ${f.when(t.due)}`, sheet: 'turn' }))
  ].sort((a, b) => (a.due < b.due ? -1 : 1));
  const nudges = flat.nudges.filter((n) => n.to === me);
  const lately = flat.log.slice(0, 6);
  return (
    <>
      <div ref={field}>
        <Field title={todo.length ? `${plural(todo.length, 'thing')} to do` : 'All done'} sub={todo.length ? `${flat.name}, ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}` : `Nothing in ${flat.name} is waiting for you`}>
          <Scene people={f.living(flat)} broom={flat.turns.find((t) => f.daysUntil(t.due) <= 0)?.order[0]} />
        </Field>
      </div>
      <div className="lead two">
        <button className="main plain" onClick={() => open({ name: 'nudge' })}>Nudge someone</button>
        <button className="main plain" onClick={() => open({ name: 'ask' })}>Ask the flat</button>
      </div>
      {nudges.map((n) => (
        <div className="nudged" key={n.id}>
          <Face who={f.person(flat, n.by)} />
          <p><b>{f.nameOf(flat, n.by)}</b>{n.text}</p>
          <span className="answers">
            <button className="quiet" onClick={() => open({ name: 'nudge', to: [n.by] })}>Reply</button>
            <button className="quiet" onClick={() => ctx.clearNudge(n.id)}>OK</button>
          </span>
        </div>
      ))}
      {todo.length > 0 && (
        <Section title="Yours">
          <ul className="rows">
            {todo.map(({ kind, item }) =>
              kind === 'turn' ? (
                <Row key={item.id} who={f.person(flat, me)} title={item.title} sub={`Your turn, ${f.when(item.due)}`} onOpen={() => open({ name: 'turn', id: item.id })} action="Done" onAction={() => act((x) => f.doTurn(x, item.id, me), `${item.title} done`)} />
              ) : kind === 'bill' ? (
                <Row key={item.id} who={f.person(flat, item.to)} title={`${item.title}, ${f.rupees(item.shares[me])}`} sub={`To ${f.nameOf(flat, item.to)}, due ${f.when(item.due)}`} onOpen={() => open({ name: 'bill', id: item.id })} action="Pay" onAction={() => open({ name: 'pay', id: item.id })} />
              ) : kind === 'ask' ? (
                <Row key={item.id} who={f.person(flat, me)} title={`${item.title} this month`} sub="How much is it?" onOpen={() => open({ name: 'bill', id: item.id })} action="Add" onAction={() => open({ name: 'bill', id: item.id })} />
              ) : (
                <Row key={item.id} who={f.person(flat, me)} title={item.title} sub="Set the amount and who shares it" onOpen={() => open({ name: 'billForm', title: item.title })} action="Set up" onAction={() => open({ name: 'billForm', title: item.title })} />
              )
            )}
          </ul>
        </Section>
      )}
      {flat.polls.length > 0 && <Section title="Questions">{flat.polls.map((p) => <Poll key={p.id} ctx={ctx} poll={p} />)}</Section>}
      {soon.length > 0 && (
        <Section title="Coming up" action="All turns" onAction={() => go('turns')}>
          <ul className="rows">{soon.slice(0, 4).map((s) => <Row key={s.id} who={f.person(flat, s.who)} title={s.title} sub={s.sub} onOpen={() => open({ name: s.sheet, id: s.id })} />)}</ul>
        </Section>
      )}
      <Section title="Lately">
        <ul className="lately">
          {lately.map((l) => (
            <li key={l.id}><Face who={f.person(flat, l.by)} /><span><b>{l.by === me ? 'You' : f.nameOf(flat, l.by)}</b> {l.text.replace('{to}', l.to ? f.nameOf(flat, l.to, me) : '')}</span></li>
          ))}
        </ul>
      </Section>
    </>
  );
}

export function Money({ ctx }) {
  const { flat, me, open } = ctx;
  const owe = f.owes(flat, me);
  const back = f.owedTo(flat, me);
  const mine = flat.bills.filter((b) => f.isOpen(b, me));
  const collect = flat.bills.filter((b) => b.to === me && f.waitingOn(b).length);
  const asked = flat.bills.filter((b) => b.ask);
  const rest = flat.bills.filter((b) => !b.ask && !mine.includes(b) && !collect.includes(b));
  const names = (ids) => flat.people.filter((p) => ids.includes(p.id)).map((p) => p.name).join(', ');
  const bill = (b, props) => <Row key={b.id} title={b.title} onOpen={() => open({ name: 'bill', id: b.id })} {...props} />;
  return (
    <>
      <Field title={owe ? `You owe ${f.rupees(owe)}` : 'You owe nothing'} sub={back ? `${f.rupees(back)} is on its way to you` : 'Nobody owes you anything'}>
        <Scene people={f.living(flat)} duck={(p) => f.owes(flat, p.id) > 0} say={(p) => (f.owes(flat, p.id) ? f.rupees(f.owes(flat, p.id)) : null)} />
      </Field>
      <div className="lead"><button className="main" onClick={() => open({ name: 'billForm' })}>Add a bill</button></div>
      {asked.length > 0 && (
        <Section title="How much this month?">
          <ul className="rows">{asked.map((b) => bill(b, { who: f.person(flat, b.to), sub: `${b.to === me ? 'You add' : `${f.nameOf(flat, b.to)} adds`} the amount, or anyone who has the bill`, action: 'Add', onAction: () => open({ name: 'bill', id: b.id }) }))}</ul>
        </Section>
      )}
      {mine.length > 0 && (
        <Section title="To pay">
          <ul className="rows">{mine.map((b) => bill(b, { who: f.person(flat, b.to), sub: `To ${f.nameOf(flat, b.to)}, due ${f.when(b.due)}`, side: f.rupees(b.shares[me]), action: 'Pay', onAction: () => open({ name: 'pay', id: b.id }) }))}</ul>
        </Section>
      )}
      {collect.length > 0 && (
        <Section title="To collect">
          <ul className="rows">{collect.map((b) => bill(b, { who: f.person(flat, me), sub: `Waiting for ${names(f.waitingOn(b))}`, side: f.rupees(f.waitingOn(b).reduce((s, x) => s + b.shares[x], 0)), action: 'Nudge', onAction: () => open({ name: 'nudge', to: f.waitingOn(b), about: b.title, text: `${b.title} is due ${f.when(b.due)}. Can you pay me your share?` }) }))}</ul>
        </Section>
      )}
      {rest.length > 0 && (
        <Section title="Everything else">
          <ul className="rows">{rest.map((b) => bill(b, { who: f.person(flat, b.to), sub: f.waitingOn(b).length ? `Waiting for ${names(f.waitingOn(b))}` : b.monthly ? 'All paid, comes back next month' : 'All paid', side: f.rupees(f.totalOf(b)) }))}</ul>
        </Section>
      )}
      {!flat.bills.length && <p className="empty">Add the first bill and ROOMIE works out who owes what.</p>}
    </>
  );
}

// The soonest turn is the queue on the orange. Finish it and you walk to the back.
export function Turns({ ctx }) {
  const { flat, me, act, open } = ctx;
  const turns = [...flat.turns].sort((a, b) => (a.due < b.due ? -1 : 1));
  const first = turns.find((t) => t.order[0] === me && f.daysUntil(t.due) <= 0) || turns[0];
  const up = first?.order[0];
  return (
    <>
      <Field title={!first ? 'No turns yet' : up === me ? 'You’re up' : `${f.nameOf(flat, up)} is up`} sub={first ? `${first.title}, due ${f.when(first.due)}` : 'Add the jobs you share, and ROOMIE keeps the order'}>
        {first
          ? <Scene people={flat.people.filter((p) => first.order.includes(p.id)).sort((a, b) => first.order.indexOf(a.id) - first.order.indexOf(b.id))} broom={up} say={(p) => (p.id === up ? 'My turn' : p.id === first.order[1] ? 'Next' : null)} />
          : <Scene people={f.living(flat)} />}
      </Field>
      <div className="lead">
        {up === me && <button className="main" onClick={() => act((x) => f.doTurn(x, first.id, me), `${first.title} done`)}>I’ve done it</button>}
        <button className={up === me ? 'main plain' : 'main'} onClick={() => open({ name: 'turnForm' })}>Add a turn</button>
      </div>
      {turns.length > 0 && (
        <Section title="Every turn">
          <ul className="rows">
            {turns.map((t) => (
              <Row key={t.id} who={f.person(flat, t.order[0])} title={t.title} sub={`${t.order[0] === me ? 'You' : f.nameOf(flat, t.order[0])}, ${f.when(t.due)}`} onOpen={() => open({ name: 'turn', id: t.id })}
                side={t.order.length > 1 && <span className="line">{t.order.slice(1, 4).map((x) => <Face key={x} who={f.person(flat, x)} />)}</span>} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

export function Flat({ ctx }) {
  const { flat, me, open, say, copyText } = ctx;
  const people = f.living(flat);
  const gone = flat.people.filter((p) => p.left);
  const status = (p) => [p.id === flat.keys && 'Has the keys', !p.joined && 'Hasn’t joined yet'].filter(Boolean).join(', ') || 'Lives here';
  return (
    <>
      <Field title={flat.name} sub={people.length === 1 ? 'Just you, for now' : `${people.length} people live here`}>
        <Scene people={people} say={(p) => (p.id === me ? 'You' : p.name)} />
      </Field>
      <div className="lead"><button className="main" onClick={() => open({ name: 'invite' })}>Invite flatmates</button></div>
      <Section title="Who lives here">
        <ul className="rows">
          {people.map((p) => <Row key={p.id} who={p} title={p.id === me ? `${p.name} (you)` : p.name} sub={status(p)} onOpen={() => open(p.id === me ? { name: 'me' } : { name: 'person', id: p.id })}
            action={p.id === me ? null : 'Nudge'} onAction={() => open({ name: 'nudge', to: [p.id] })} />)}
        </ul>
      </Section>
      <Section title="Good to know" action="Add" onAction={() => open({ name: 'note' })}>
        {flat.notes.length ? (
          <ul className="rows">
            {flat.notes.map((n) => <Row key={n.id} title={n.text} sub={n.title} onOpen={() => open({ name: 'note', id: n.id })} action="Copy" onAction={async () => say((await copyText(n.text)) ? `${n.title} copied` : 'Couldn’t copy. Press and hold the text instead')} />)}
          </ul>
        ) : <p className="note">The Wi-Fi password, the owner’s number, the plumber. Keep them where everyone can find them.</p>}
      </Section>
      {gone.length > 0 && (
        <Section title="Moved out">
          <ul className="rows">{gone.map((p) => <Row key={p.id} who={p} title={p.name} sub={f.owes(flat, p.id) ? `Still owes ${f.rupees(f.owes(flat, p.id))}` : 'Nothing left to pay'} onOpen={() => open({ name: 'person', id: p.id })} />)}</ul>
        </Section>
      )}
      <Section title="Settings">
        <ul className="rows">
          <Row title="Your roomie" sub="Name, colour, shape, UPI ID" onOpen={() => open({ name: 'me' })} />
          {flat.keys === me && <Row title="Name of the flat" sub={flat.name} onOpen={() => open({ name: 'flatName' })} />}
          {ctx.home && <Row title="Add to home screen" sub="Open ROOMIE like an app" onOpen={() => open({ name: 'home' })} />}
          <Row title="Move out" sub="Settle up and leave this flat" onOpen={() => open({ name: 'leave', id: me })} />
          {ctx.signOut && <Row title="Sign out" sub="Your flat stays as it is" onOpen={ctx.signOut} />}
          {ctx.live && <Row title="Privacy" sub="What ROOMIE keeps and who sees it" onOpen={() => { location.href = '/privacy.html'; }} />}
          {ctx.deleteMe && <Row title="Delete your account" sub="Move out and remove your details" onOpen={() => open({ name: 'remove' })} />}
        </ul>
      </Section>
    </>
  );
}
