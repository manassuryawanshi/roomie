import React from 'react';

// The five sample flatmates, in the app's own avatar colours (Meera is yellower, to stand out on orange)
const ROOMIES = [
  { name: 'Kabir', color: '#007aff', height: 1.25 },
  { name: 'Meera', color: '#ffc91f', height: 1.6 },
  { name: 'Tara', color: '#ff2d55', height: 1.05 },
  { name: 'Dev', color: '#1fae4b', height: 1.75 },
  { name: 'Nikhil', color: '#8a3ff0', height: 1.35 }
];

// What each of them says in each section. The votes match the poll in the demo.
const LINES = {
  home: ROOMIES.map((r) => r.name),
  bills: ['Who, me?', 'Paid', 'Paid', 'Paid', 'Paid'],
  chores: ROOMIES.map(() => 'My turn'),
  chat: ['Hmm…', 'Hungry!', 'Biryani', 'Biryani', 'Zzz…'],
  phone: ['Scan', 'the', 'code,', 'say', 'hi!']
};

export function Eyes() {
  return <span className="eyes"><i /><i /></span>;
}

export function Broom() {
  return (
    <svg className="broom" viewBox="0 0 60 160">
      <path d="M30 6v92" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      <path d="M16 96h28l12 56H4z" fill="#ffc91f" stroke="#2b0b00" strokeWidth="5" strokeLinejoin="round" />
      <path d="M20 122l-4 28M30 122v28M40 122l4 28" stroke="#2b0b00" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export default function Roomies({ scene }) {
  return (
    <div className={`scene scene-${scene}`} aria-hidden="true">
      {ROOMIES.map((roomie, i) => (
        <span className="roomie" key={roomie.name} style={{ '--i': i, '--color': roomie.color, '--height': roomie.height }}>
          <span className="say">{LINES[scene][i]}</span>
          <span className="body"><Eyes /></span>
          {scene === 'chores' && <Broom />}
        </span>
      ))}
    </div>
  );
}
