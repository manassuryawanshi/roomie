// Everything here is made up. No person, number, address or payment ID below is real.
const DAY = 24 * 60 * 60 * 1000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 60 * 60 * 1000).toISOString();
const inDays = (days) => ago(-days).slice(0, 10);
const MONTH = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

const member = (id, name, room, roomBadge, n) => ({
  id,
  name,
  room,
  roomBadge,
  initials: name.slice(0, 2).toUpperCase(),
  phone: `000000000${n}`,
  displayPhone: `00000 0000${n}`,
  upiId: `${id}@sample`
});

const members = [
  member('kabir', 'Kabir', 'Bedroom 1', 'Bed 1', 1),
  member('meera', 'Meera', 'Bedroom 2', 'Bed 2', 2),
  member('tara', 'Tara', 'Bedroom 2', 'Bed 2', 3),
  member('dev', 'Dev', 'Bedroom 3', 'Bed 3', 4),
  member('nikhil', 'Nikhil', 'Bedroom 3', 'Bed 3', 5)
];
const nameOf = (id) => members.find((m) => m.id === id).name;

export const RENT_SHARES = { kabir: 8000, meera: 6000, tara: 6000, dev: 6000, nikhil: 6000 };
export const WASHING_MACHINE_SHARES = { kabir: 100, meera: 100, tara: 100, dev: 100, nikhil: 100 };
export const ELECTRICITY_SHARES = { kabir: 640, meera: 520, tara: 480, dev: 560, nikhil: 500 };

const bill = (id, title, type, dueInDays, payee, shares, paidBy) => ({
  id,
  title,
  type,
  totalAmount: Object.values(shares).reduce((a, b) => a + b, 0),
  dueDate: inDays(dueInDays),
  monthYear: MONTH,
  remarks: '',
  creatorId: payee,
  recipientName: nameOf(payee),
  recipientUpi: `${payee}@sample`,
  isCustomSplit: true,
  shares,
  payments: Object.fromEntries(
    Object.entries(shares).map(([who, amount]) => [
      who,
      paidBy.includes(who)
        ? { paid: true, amount, date: ago(1), utr: 'SAMPLE' }
        : { paid: false, amount, date: null, utr: '' }
    ])
  )
});

const area = (id, name, type, location, suggestedCycle, rotationOrder, cleanedDaysAgo) => ({
  id,
  name,
  type,
  location,
  usedBy: rotationOrder.map(nameOf).join(', '),
  suggestedCycle,
  rotationOrder,
  currentTurn: rotationOrder[0],
  nextTurn: rotationOrder[1],
  lastCleaned: ago(cleanedDaysAgo),
  lastCleanedBy: rotationOrder.at(-1)
});

const areas = [
  area('common-bath', 'Common Bathroom', 'Bathroom', 'Hallway', 'Every 4 days', ['kabir', 'dev', 'nikhil'], 4),
  area('attached-bath', 'Attached Bathroom', 'Bathroom', 'Inside Bedroom 2', 'Weekly', ['meera', 'tara'], 3),
  area('hall-balcony', 'Hall Balcony', 'Balcony', 'Next to the living room', 'Weekly', ['dev', 'nikhil', 'kabir'], 6),
  area('kitchen-balcony', 'Kitchen Balcony', 'Balcony', 'Next to the washing machine', 'Weekly', ['tara', 'kabir', 'meera', 'dev', 'nikhil'], 5)
];

const chore = (areaId, cleanedBy, days, notes) => ({
  id: `chore-${areaId}-${days}`,
  areaId,
  areaName: areas.find((a) => a.id === areaId).name,
  cleanedBy,
  cleanedByName: nameOf(cleanedBy),
  date: ago(days),
  notes
});

const message = (id, senderId, days, hours, text, extra = {}) => ({
  id,
  senderId,
  senderName: nameOf(senderId),
  category: 'general',
  text,
  timestamp: ago(days, hours),
  reactions: {},
  ...extra
});

export const sampleFlat = () => ({
  members,
  areas,
  owner: {
    name: 'Mrs. Rao',
    title: 'Flat Owner',
    phone: '0000000000',
    displayPhone: '00000 00000'
  },
  flat: {
    name: 'Flat 7, Sample Heights',
    street: '1 Example Street, Demo City',
    area: 'Demo City',
    electricityConsumerNumber: '000000000000'
  },
  bills: [
    bill('sample-electricity', 'Electricity Bill', 'electricity', 6, 'kabir', ELECTRICITY_SHARES, ['meera']),
    bill('sample-rent', 'Flat Rent', 'rent', 3, 'meera', RENT_SHARES, ['meera', 'tara', 'dev']),
    bill('sample-washing', 'Washing Machine Bill', 'washing-machine', 9, 'kabir', WASHING_MACHINE_SHARES, ['kabir', 'tara'])
  ],
  choreHistory: [
    chore('attached-bath', 'tara', 3, 'Mirrors and floor done.'),
    chore('common-bath', 'nikhil', 4, 'Scrubbed the tiles.'),
    chore('kitchen-balcony', 'nikhil', 5, 'Swept and mopped.'),
    chore('hall-balcony', 'kabir', 6, 'Watered the plants too.')
  ],
  messages: [
    message('m1', 'meera', 1, 5, 'Rent is due this week. Three of us are done!', { reactions: { thumbs: 2 } }),
    message('m2', 'dev', 1, 4, 'Paid. Who is cooking tonight?'),
    message('m3', 'tara', 1, 3, 'Poll: Dinner on Saturday?', {
      type: 'poll',
      poll: {
        question: 'Dinner on Saturday?',
        options: [
          { id: 'o1', text: 'Biryani at home', votes: ['tara', 'dev', 'meera'] },
          { id: 'o2', text: 'Order pizza', votes: ['nikhil'] }
        ]
      }
    }),
    message('m4', 'nikhil', 0, 2, 'I will pick up the groceries on the way back.')
  ],
  notifications: [
    {
      id: 'sample-notif',
      title: 'Nudge from Meera',
      body: 'Kabir, your rent share is the last big one left.',
      type: 'broadcast',
      senderId: 'meera',
      senderName: 'Meera',
      recipientIds: ['kabir'],
      timestamp: ago(0, 3),
      time: '3 hours ago',
      unread: true
    }
  ]
});
