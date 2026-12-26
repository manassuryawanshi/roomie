// How a flat works: people, bills, turns, polls. No React in here. Every change returns a new flat.
export const COLORS = {
  blue: '#007aff', yellow: '#ffc91f', pink: '#ff2d55', green: '#1fae4b',
  purple: '#8a3ff0', teal: '#00b3a4', sky: '#7ad7ff', ink: '#2b0b00'
};
export const SHAPES = ['tall', 'short', 'block', 'slope'];

const pad = (n) => String(n).padStart(2, '0');
export const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const daysUntil = (date) => Math.round((new Date(`${date}T00:00`) - new Date(`${day()}T00:00`)) / 864e5);
export const when = (date) => {
  const n = daysUntil(date);
  if (n < 0) return n === -1 ? '1 day late' : `${-n} days late`;
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n < 7) return `in ${n} days`;
  return new Date(`${date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
export const every = (n) => ({ 1: 'Every day', 7: 'Every week', 14: 'Every 2 weeks', 30: 'Every month' })[n] || `Every ${n} days`;

export const newId = () => crypto.randomUUID();
// No 0/O or 1/I, so a code can be read out loud
export const newCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export const person = (flat, id) => flat.people.find((p) => p.id === id);
export const nameOf = (flat, id, me) => (id === me ? 'you' : person(flat, id)?.name || 'someone');
export const living = (flat) => flat.people.filter((p) => !p.left);

// Equal shares in whole rupees. The first people carry the odd rupees, so it always adds up.
export const split = (total, ids) => {
  const base = Math.floor(total / ids.length);
  return Object.fromEntries(ids.map((id, i) => [id, base + (i < total - base * ids.length ? 1 : 0)]));
};

export const isEqual = (shares) => Math.max(...Object.values(shares)) - Math.min(...Object.values(shares)) <= 1;
// The same people share a new total: equally if they did before, else in the same proportions
export const reshare = (shares, total) => {
  const ids = Object.keys(shares);
  if (isEqual(shares)) return split(total, ids);
  const sum = Object.values(shares).reduce((a, b) => a + b, 0);
  const next = Object.fromEntries(ids.map((id) => [id, Math.floor((shares[id] * total) / sum)]));
  let left = total - Object.values(next).reduce((a, b) => a + b, 0);
  for (const id of ids) if (shares[id] && left > 0) { next[id] += 1; left -= 1; }
  return next;
};

export const totalOf = (bill) => Object.values(bill.shares).reduce((a, b) => a + b, 0);
// `ask`: a bill whose amount changes, waiting for this month's amount. Its shares are still last month's.
export const isOpen = (bill, id) => !bill.ask && id !== bill.to && bill.shares[id] > 0 && !bill.paid.includes(id);
export const waitingOn = (bill) => Object.keys(bill.shares).filter((id) => isOpen(bill, id));
export const owes = (flat, id) => flat.bills.filter((b) => isOpen(b, id)).reduce((sum, b) => sum + b.shares[id], 0);
export const owedTo = (flat, id) =>
  flat.bills.filter((b) => b.to === id).reduce((sum, b) => sum + waitingOn(b).reduce((s, who) => s + b.shares[who], 0), 0);

// `{to}` in the text becomes "you" or the person's name
export const log = (flat, by, text, to) => ({ ...flat, log: [{ id: newId(), by, text, to }, ...flat.log].slice(0, 30) });
const edit = (list, id, change) => list.map((x) => (x.id === id ? { ...x, ...change(x) } : x));

export const pay = (flat, billId, who) => {
  const bill = flat.bills.find((b) => b.id === billId);
  return log(
    { ...flat, bills: edit(flat.bills, billId, (b) => ({ paid: [...b.paid, who] })) },
    who, `paid {to} ${rupees(bill.shares[who])} for ${bill.title.toLowerCase()}`, bill.to
  );
};
export const unpay = (flat, billId, who) => ({
  ...flat, bills: edit(flat.bills, billId, (b) => ({ paid: b.paid.filter((x) => x !== who) }))
});
// An edited share goes back to unpaid, because the person paid a different amount
export const saveBill = (flat, bill, by) => {
  const old = flat.bills.find((b) => b.id === bill.id);
  const paid = old ? old.paid.filter((id) => old.shares[id] === bill.shares[id] && old.to === bill.to) : [];
  // A new due date sets a new day of the month to come back on
  const next = { ...old, ...bill, paid, dom: old?.due === bill.due ? old.dom : undefined };
  return log(
    {
      ...flat,
      bills: old ? edit(flat.bills, bill.id, () => next) : [next, ...flat.bills],
      drafts: flat.drafts.filter((d) => d !== bill.title)
    },
    by, `${old && !old.ask ? 'changed' : 'added'} ${bill.title.toLowerCase()}, ${rupees(totalOf(bill))}`
  );
};

export const setAmount = (flat, billId, total, by) => {
  const bill = flat.bills.find((b) => b.id === billId);
  return saveBill(flat, { ...bill, ask: false, shares: reshare(bill.shares, total) }, by);
};

// Monthly bills come back once their month is over. The id is made from the month,
// so two phones doing this at the same time make the same bill.
export const rollover = (flat) => {
  const today = day();
  const over = flat.bills.filter((b) => b.monthly && b.due.slice(0, 7) < today.slice(0, 7));
  if (!over.length) return flat;
  const [y, m] = today.split('-').map(Number);
  const here = living(flat).map((p) => p.id);
  const back = over.map((b) => {
    const series = b.series || b.id;
    const dom = b.dom || Number(b.due.slice(8));
    return {
      ...b, id: `${series}-${today.slice(0, 7)}`, series, dom, paid: [], ask: !!b.varies,
      due: `${today.slice(0, 7)}-${pad(Math.min(dom, new Date(y, m, 0).getDate()))}`,
      to: here.includes(b.to) ? b.to : flat.keys,
      shares: Object.fromEntries(Object.entries(b.shares).filter(([id]) => here.includes(id)))
    };
  }).filter((b) => Object.keys(b.shares).length);
  const old = day(-180);
  return {
    ...flat,
    bills: [...back, ...flat.bills.filter((b) => !(b.ask && over.includes(b))).map((b) => (over.includes(b) ? { ...b, monthly: false } : b)).filter((b) => b.due > old || waitingOn(b).length)]
  };
};

export const isUpi = (upi) => /^[\w.-]+@[\w.-]+$/.test(upi);
// What a UPI app reads from a QR code or a link
export const upiLink = (to, amount, note) => `upi://pay?pa=${to.upi}&pn=${encodeURIComponent(to.name)}&am=${amount}.00&cu=INR&tn=${encodeURIComponent(note)}`;

export const doTurn = (flat, turnId, who) => {
  const turn = flat.turns.find((t) => t.id === turnId);
  return log(
    {
      ...flat,
      turns: edit(flat.turns, turnId, (t) => ({
        order: [...t.order.filter((x) => x !== who), who],
        due: day(t.every),
        last: { by: who, on: day() }
      }))
    },
    who, `finished ${turn.title.toLowerCase()}`
  );
};
export const swapTurn = (flat, turnId) => {
  const turn = flat.turns.find((t) => t.id === turnId);
  const [a, b, ...rest] = turn.order;
  return log(
    { ...flat, turns: edit(flat.turns, turnId, () => ({ order: [b, a, ...rest] })) },
    a, `swapped ${turn.title.toLowerCase()} with {to}`, b
  );
};
export const saveTurn = (flat, turn, by) => {
  const old = flat.turns.some((t) => t.id === turn.id);
  return log(
    { ...flat, turns: old ? edit(flat.turns, turn.id, () => turn) : [...flat.turns, turn] },
    by, `${old ? 'changed' : 'added'} ${turn.title.toLowerCase()}`
  );
};

export const vote = (flat, pollId, option, who) => ({
  ...flat,
  polls: edit(flat.polls, pollId, (p) => ({
    options: p.options.map((o, i) => ({ ...o, votes: [...o.votes.filter((v) => v !== who), ...(i === option ? [who] : [])] }))
  }))
});

export const savePerson = (flat, id, change) => ({ ...flat, people: edit(flat.people, id, () => change) });
export const nextLook = (people) => {
  const used = people.filter((p) => !p.left).map((p) => p.color);
  const colors = Object.keys(COLORS);
  return {
    color: colors.find((c) => !used.includes(c)) || colors[people.length % colors.length],
    shape: SHAPES[people.length % SHAPES.length]
  };
};
export const addPerson = (flat, name) => ({
  ...flat, people: [...flat.people, { id: newId(), name, joined: false, upi: '', ...nextLook(flat.people) }]
});
// Bills and history stay. Future turns don't wait for someone who has gone.
export const moveOut = (flat, id) => {
  const heir = flat.keys === id ? living(flat).find((p) => p.id !== id && p.joined)?.id : flat.keys;
  return log(
    {
      ...flat,
      keys: heir || null,
      people: edit(flat.people, id, () => ({ left: true })),
      turns: flat.turns.map((t) => ({ ...t, order: t.order.filter((x) => x !== id) })).filter((t) => t.order.length)
    },
    id, 'moved out'
  );
};

// Someone deleting their account: their bills still add up, but nothing says who they were
export const forget = (flat, id) => savePerson(moveOut(flat, id), id, { name: 'Someone who left', upi: '' });

export const startFlat = ({ name, you, others, bills, turns }) => {
  const me = { id: newId(), joined: true, upi: '', ...you };
  let flat = {
    name, keys: me.id, people: [me], bills: [], turns: [], polls: [], notes: [], log: [], drafts: bills
  };
  others.forEach((n) => (flat = addPerson(flat, n)));
  const ids = flat.people.map((p) => p.id);
  flat.turns = turns.map((title, i) => ({
    id: newId(), title, every: 7, due: day(i), last: null,
    order: ids.map((_, k) => ids[(i + k) % ids.length])
  }));
  return log(flat, me.id, `started ${name}`);
};

// Everything below is made up. No person, payment ID, code or password is real.
const sample = (id, name, color, shape) => ({ id, name, color, shape, joined: true, upi: `${id}@sample` });
export const sampleFlat = () => ({
  name: 'Flat 7', keys: 'meera',
  people: [
    sample('kabir', 'Kabir', 'blue', 'block'),
    sample('meera', 'Meera', 'yellow', 'tall'),
    sample('tara', 'Tara', 'pink', 'short'),
    sample('dev', 'Dev', 'green', 'slope'),
    { ...sample('nikhil', 'Nikhil', 'purple', 'block'), joined: false, upi: '' }
  ],
  bills: [
    { id: 'rent', title: 'Rent', to: 'meera', due: day(3), monthly: true, paid: ['tara', 'dev'], shares: { kabir: 8000, meera: 6000, tara: 6000, dev: 6000, nikhil: 6000 } },
    { id: 'power', title: 'Electricity', to: 'kabir', due: day(6), monthly: true, varies: true, number: '000000000000', paid: ['meera'], shares: split(2700, ['kabir', 'meera', 'tara', 'dev', 'nikhil']) },
    { id: 'gas', title: 'Gas', to: 'kabir', due: day(8), monthly: true, varies: true, ask: true, number: '0000000', link: '', paid: [], shares: split(900, ['kabir', 'meera', 'tara', 'dev', 'nikhil']) },
    { id: 'pizza', title: 'Saturday pizza', to: 'dev', due: day(1), monthly: false, paid: ['tara'], shares: split(960, ['dev', 'kabir', 'tara']) },
    { id: 'wifi', title: 'Wi-Fi', to: 'tara', due: day(-4), monthly: true, paid: ['kabir', 'meera', 'dev', 'nikhil'], shares: split(1000, ['tara', 'kabir', 'meera', 'dev', 'nikhil']) }
  ],
  turns: [
    { id: 'bath', title: 'Common bathroom', every: 4, due: day(), order: ['kabir', 'dev', 'nikhil'], last: { by: 'nikhil', on: day(-4) } },
    { id: 'bins', title: 'Bins', every: 2, due: day(1), order: ['meera', 'tara', 'kabir', 'dev', 'nikhil'], last: { by: 'nikhil', on: day(-1) } },
    { id: 'kitchen', title: 'Kitchen', every: 7, due: day(3), order: ['tara', 'dev', 'kabir', 'meera', 'nikhil'], last: { by: 'meera', on: day(-4) } },
    { id: 'balcony', title: 'Hall balcony', every: 7, due: day(5), order: ['dev', 'nikhil', 'kabir'], last: { by: 'kabir', on: day(-2) } }
  ],
  polls: [
    { id: 'dinner', by: 'tara', question: 'Dinner on Saturday', options: [{ text: 'Biryani at home', votes: ['tara', 'dev'] }, { text: 'Order pizza', votes: [] }] }
  ],
  notes: [
    { id: 'wifi', title: 'Wi-Fi password', text: 'sample-password' },
    { id: 'owner', title: 'Flat owner', text: 'Mrs. Rao, 00000 00000' },
    { id: 'meter', title: 'Electricity consumer number', text: '000000000000' }
  ],
  drafts: [],
  log: [
    { id: 'l1', by: 'dev', text: 'paid {to} ₹6,000 for rent', to: 'meera' },
    { id: 'l2', by: 'tara', text: 'asked about dinner on Saturday' },
    { id: 'l3', by: 'kabir', text: 'finished hall balcony' }
  ]
});
export const sampleNudges = () => [{ id: 'n1', by: 'meera', to: 'kabir', about: 'Rent', text: 'Yours is the last big share of the rent. Can you send it this week?' }];
