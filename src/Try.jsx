import React, { useEffect, useState } from 'react';
import './next/next.css';
import DemoPhone, { living } from './next/DemoPhone.jsx';
import { REAL_APP } from './links.js';

// The demo: one phone with a made-up flat. Inside the website's phone (`framed`) the page around it says the rest.
export default function Try({ framed }) {
  const [start] = useState(living);
  const [flats, setFlats] = useState(start.flats);
  const [spot, setSpot] = useState(start.spots[0]);
  const [show, setShow] = useState(null);
  useEffect(() => {
    const onMessage = (e) => { if (e.source === window.parent && e.data?.roomieTab) setShow({ tab: e.data.roomieTab }); };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  return (
    <div className="stage try">
      {!framed && (
        <aside>
          <p>A made-up flat to try</p>
          <a href={REAL_APP}>Use it with your flat</a>
        </aside>
      )}
      <figure className="shown"><DemoPhone flats={flats} setFlats={setFlats} spot={spot} setSpot={setSpot} show={show} /></figure>
    </div>
  );
}
