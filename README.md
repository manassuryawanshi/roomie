<a href="https://b-202.vercel.app/"><img src="docs/cover.svg" width="100%" alt="ROOMIE. Five flatmates. One app."></a>

### Rent, bills and cleaning turns, in one place the whole flat can see.

My flat runs on ROOMIE, and yours can too. The code here is the demo and its website, with five made-up flatmates, so you can press anything.

**[Try the demo](https://b-202.vercel.app/)** · **[Use it with your flat](https://roomie-flat.vercel.app/)** · [See it in my portfolio](https://manassuryawanshi.vercel.app/#room)

<img src="docs/how.svg" width="100%" alt="Bills: who has paid. Turns: whose turn it is to clean. Votes: dinner, decided by the flat. Nudge: a reminder for the late one.">

## What's inside

| Part | What it does |
| --- | --- |
| Today | Everything you still have to do, on one screen |
| Bills | Shows who has paid and who hasn't. Shares don't have to be equal, because rooms aren't. |
| Bills that change | Asks one person for this month's electricity or gas, then splits it |
| Pay | Makes a UPI code with the amount already filled in |
| Turns | The bathroom, the bins and the balcony each have their own line. Do yours and it passes on. |
| Votes | Ask the flat, give a few answers and let everyone pick |
| Nudge | Reminds one person, so you don't have to say it in the kitchen |

<img src="docs/screens.svg" width="100%" alt="The Money, Turns and Flat screens of ROOMIE">

People who still owe money duck. Flatmates who haven't joined yet are asleep.

## How it's built

React and Vite. On a computer you get a [short website](src/site) with the demo running inside its phone, and on a phone you get the demo itself. The flatmates are plain CSS, and their eyes follow your cursor.

The rules of a flat, such as who owes what and whose turn is next, live in one file, [`src/next/flat.js`](src/next/flat.js), with [its own tests](src/next/flat.test.js).

The demo has no server and no database. It runs in your browser and resets when you reload. Every person, amount and payment ID in it is made up.

<details>
<summary><b>Run it yourself</b></summary>

```bash
git clone https://github.com/manassuryawanshi/roomie.git
cd roomie
npm install
npm run dev    # open it
npm test       # check the rules of a flat
```

</details>

---

Designed and built by [Manas Suryawanshi](https://manassuryawanshi.vercel.app/).
