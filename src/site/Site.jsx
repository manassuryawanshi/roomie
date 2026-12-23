import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import Roomies, { Eyes } from './Roomies.jsx';
import './site.css';

const PHONE = { width: 390, height: 844, bezel: 12 };
const LIVE_URL = 'https://b-202.vercel.app/';

// Reading a section opens the matching screen (`tab`) on the phone beside it. `task` is what to press there.
const SECTIONS = [
  {
    id: 'home',
    tab: 'dashboard',
    task: 'Press Done on your bathroom turn.',
    title: <>Five flatmates. <b>One app.</b></>,
    text: [
      'I built ROOMIE for my own flat. It kept the bills, the cleaning turns and the group chat in one place, and we used it on our phones.',
      'The phone beside this is a working copy with made-up flatmates.'
    ]
  },
  {
    id: 'bills',
    menu: 'Bills',
    tab: 'bills',
    task: 'Scroll to Electricity and press Mark Paid.',
    title: <>Who still <b>hasn’t paid?</b></>,
    text: [
      'Every bill shows who has paid and who hasn’t. Shares don’t have to be equal, because rooms aren’t.',
      'Click Pay QR on a bill to get a UPI code with your share already filled in.'
    ]
  },
  {
    id: 'chores',
    menu: 'Chores',
    tab: 'chores',
    task: 'Press Mark as Cleaned to pass the turn on.',
    title: <>Whose turn <b>is it?</b></>,
    text: [
      'Each bathroom and balcony has its own rota. Mark one as cleaned and the turn passes to the next person.',
      'The leaderboard settles the argument about who does the most.'
    ]
  },
  {
    id: 'chat',
    menu: 'Chat',
    tab: 'messages',
    task: 'Vote in the poll. Kabir hasn’t decided yet.',
    title: <>What’s for <b>dinner?</b></>,
    text: [
      'The flat talks and votes in one chat. Start a poll, or vote in the one that’s already open.',
      'Someone late with the rent? The orange megaphone on the home screen sends a nudge to one person or to everyone.'
    ]
  },
  {
    id: 'phone',
    menu: 'Get it',
    tab: 'dashboard',
    task: 'Nudge a flatmate with the megaphone.',
    title: <>Take it <b>with you.</b></>
  }
];

export default function Site() {
  const page = useRef(null);
  const phone = useRef(null);
  const [current, setCurrent] = useState(SECTIONS[0]);
  const [scale, setScale] = useState(1);
  const [qr, setQr] = useState('');

  const showTab = () => phone.current?.contentWindow?.postMessage({ roomieTab: current.tab }, '*');
  useEffect(showTab, [current]);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - 176) / (PHONE.height + PHONE.bezel * 2)));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const next = entries.find((entry) => entry.isIntersecting)?.target.id;
        if (next) setCurrent(SECTIONS.find((section) => section.id === next));
      },
      { rootMargin: '-50% 0px -50% 0px' }
    );
    page.current.querySelectorAll('section').forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // Every pair of eyes looks at the cursor, also while it is over the phone
  useEffect(() => {
    const eyes = [...page.current.querySelectorAll('.eyes')];
    const look = (x, y) => eyes.forEach((pair) => {
      const box = pair.getBoundingClientRect();
      const dx = x - box.x - box.width / 2;
      const dy = y - box.y - box.height / 2;
      const reach = Math.max(180, Math.hypot(dx, dy));
      pair.style.setProperty('--look-x', dx / reach);
      pair.style.setProperty('--look-y', dy / reach);
    });
    const onMove = (e) => look(e.clientX, e.clientY);
    const onMessage = (e) => {
      if (e.source !== phone.current?.contentWindow || !e.data?.roomieLook) return;
      const box = phone.current.getBoundingClientRect();
      look(box.x + box.width * e.data.roomieLook[0], box.y + box.height * e.data.roomieLook[1]);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('message', onMessage);
    };
  }, []);

  useEffect(() => {
    QRCode.toString(LIVE_URL, { type: 'svg', margin: 0, color: { dark: '#2b0b00', light: '#0000' } })
      .then((svg) => setQr(`data:image/svg+xml,${encodeURIComponent(svg)}`));
  }, []);

  return (
    <div className="site" ref={page}>
      <main>
        <header>
          <a className="brand" href="#home"><Eyes />ROOMIE</a>
          <nav>
            {SECTIONS.filter((section) => section.menu).map(({ id, menu }) => (
              <a key={id} href={`#${id}`} aria-current={current.id === id ? 'true' : undefined}>{menu}</a>
            ))}
          </nav>
        </header>
        {SECTIONS.map(({ id, title, text }, i) => {
          const Title = i === 0 ? 'h1' : 'h2';
          return (
            <section key={id} id={id}>
              <div className="story">
                <Title>{title}</Title>
                {text?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {!text && (
                  <>
                    <div className="scan">
                      {qr && <img src={qr} alt="QR code that opens the ROOMIE demo" width="148" height="148" />}
                      <p>Scan this to open the demo on your phone. It’s a web app, so you can add it to your home screen like any other.</p>
                    </div>
                    <p>
                      Designed and built by Manas Suryawanshi. <a href="https://manassuryawanshi.vercel.app/">See the rest of my work</a>
                    </p>
                  </>
                )}
              </div>
              <Roomies scene={id} />
            </section>
          );
        })}
      </main>
      <div className="stage">
        <div className="hint">
          <svg viewBox="0 0 60 80" aria-hidden="true"><path d="M50 6C14 10 10 34 22 68M6 54l17 18 16-20" /></svg>
          <div>
            <strong>This phone works. Use it.</strong>
            <span key={current.id}>{current.task}</span>
          </div>
        </div>
        <div className="screen" style={{ width: (PHONE.width + PHONE.bezel * 2) * scale, height: (PHONE.height + PHONE.bezel * 2) * scale }}>
          <div
            className="phone"
            style={{
              width: PHONE.width + PHONE.bezel * 2,
              height: PHONE.height + PHONE.bezel * 2,
              padding: PHONE.bezel,
              transform: `scale(${scale})`
            }}
          >
            <iframe ref={phone} src="./index.html#app" title="ROOMIE demo, ready to use" onLoad={showTab} />
          </div>
        </div>
      </div>
    </div>
  );
}
