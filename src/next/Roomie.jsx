import React from 'react';
import { Eyes, Broom } from '../site/Roomies.jsx';
import { COLORS } from './flat.js';

// One flatmate. duck: still has something to do. ghost: added by name, hasn't joined yet.
export default function Roomie({ who, say, duck, broom, style }) {
  return (
    <span
      className={`roomie is-${who.shape}${duck ? ' ducks' : ''}${who.joined ? '' : ' ghost'}`}
      style={{ '--color': COLORS[who.color], ...style }}
      aria-hidden="true"
    >
      {say && <span className="say">{say}</span>}
      <span className="body"><Eyes /></span>
      {broom && <Broom />}
    </span>
  );
}

// Head only, for rows and lists
export const Face = ({ who }) => (
  <span className={`face${who.joined ? '' : ' ghost'}`} style={{ '--color': COLORS[who.color] }} aria-hidden="true">
    <Eyes />
  </span>
);

// Everyone standing on the floor of the orange field
export const Scene = ({ people, say, duck, broom }) => (
  <div className="scene" style={{ '--n': Math.max(people.length, 4) }}>
    {people.map((p, i) => (
      <Roomie key={p.id} who={p} say={say?.(p)} duck={duck?.(p)} broom={broom === p.id} style={{ '--i': i, '--place': i, '--count': people.length }} />
    ))}
  </div>
);
