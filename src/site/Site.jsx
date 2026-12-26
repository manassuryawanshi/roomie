import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import Roomies from './Roomies.jsx';
import { REAL_APP } from '../links.js';
import './site.css';

const PHONE = { width: 390, height: 844, bezel: 12 };

// Reading a section opens the matching screen (`tab`) on the phone beside it. `task` is what to press there.
const SECTIONS = [
  {
    id: 'home',
    tab: 'today',
    task: 'It’s your turn to clean. Press Done.',
    title: <>Five flatmates. <b>One app.</b></>,
    text: [
      'I built ROOMIE for my own flat, then made it again for yours. Rent, bills and cleaning turns stay in one place that everyone can see.',
      'The phone beside this works. Its flat and flatmates are made up.'
    ]
  },
  {
    id: 'bills',
    menu: 'Bills',
    tab: 'money',
    task: 'Press Add on Gas and type 1000.',
    title: <>Who still <b>hasn’t paid?</b></>,
    text: [
      'Every bill shows who has paid and who hasn’t. Shares don’t have to be equal, because rooms aren’t.',
      'Electricity changes every month, so ROOMIE asks one person for the amount and splits it. A UPI code with the amount filled in does the rest.'
    ]
  },
  {
    id: 'chores',
    menu: 'Turns',
    tab: 'turns',
    task: 'Press I’ve done it to pass the turn on.',
    title: <>Whose turn <b>is it?</b></>,
    text: [
      'The bathroom, the bins and the balcony each have their own line. Do your turn and it passes to the next person.',
      'Everyone sees who is next, so nobody has to ask.'
    ]
  },
  {
    id: 'chat',
    menu: 'Votes',
    tab: 'today',
    task: 'Scroll to Questions and vote on dinner.',
    title: <>What’s for <b>dinner?</b></>,
    text: [
      'Ask the flat, give a few answers and let everyone vote.',
      'Someone late with the rent? Press Nudge someone. It’s easier than saying it in the kitchen.'
    ]
  },
  {
    id: 'phone',
    tab: 'flat',
    task: 'Press Invite flatmates to see how they join.',
    title: <>Now try it with <b>your flat.</b></>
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
    QRCode.toString(REAL_APP, { type: 'svg', margin: 0, color: { dark: '#2b0b00', light: '#0000' } })
      .then((svg) => setQr(`data:image/svg+xml,${encodeURIComponent(svg)}`));
  }, []);

  return (
    <div className="site" ref={page}>
      <main>
        <header>
          <a className="brand" href="#home"><img src={`${import.meta.env.BASE_URL}roomie.svg`} alt="" width="64" height="64" />ROOMIE</a>
          <nav>
            {SECTIONS.filter((section) => section.menu).map(({ id, menu }) => (
              <a key={id} href={`#${id}`} aria-current={current.id === id ? 'true' : undefined}>{menu}</a>
            ))}
            <a className="real" href="#phone">Use it with your flat</a>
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
                      {qr && <img src={qr} alt="QR code that opens ROOMIE" width="148" height="148" />}
                      <p>Scan this with your phone and sign in with Google. Start your flat, then send its code to your flatmates. It’s free.</p>
                    </div>
                    <p><a href={REAL_APP}>Open ROOMIE on this computer</a></p>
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
