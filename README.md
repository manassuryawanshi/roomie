<a href="https://b-202.vercel.app/"><img src="docs/cover.svg" width="100%" alt="ROOMIE. Five flatmates. One app."></a>

### The app my flat used to settle who owes what, whose turn it is, and what's for dinner.

I built ROOMIE for the flat I shared, and we used it on our phones. This is a demo of it with five made-up flatmates, so you can press anything.

**[Try it in your browser](https://b-202.vercel.app/)** · [See it in my portfolio](https://manassuryawanshi.vercel.app/)

<img src="docs/how.svg" width="100%" alt="Bills: who has paid. Chores: whose turn it is to clean. Chat: polls that settle dinner. Nudge: a reminder for the late one.">

## What's inside

| Part | What it does |
| --- | --- |
| Bills | Splits rent, electricity and the washing machine. Shares don't have to be equal, because rooms aren't. |
| Pay QR | Makes a UPI code with your share already filled in |
| Chores | Gives every bathroom and balcony its own rota. Mark one as cleaned and the turn passes on. |
| Chat | Messages, reactions and polls in one place |
| Nudge | Reminds one person, or everyone |
| Calendar | Shows what is due and who cleaned what |

<img src="docs/screens.png" width="100%" alt="The bills, chores and chat screens of ROOMIE">

## How it's built

React and Vite, installable as a web app. On a computer you get a [short website](src/site) with the app running inside its phone, and on a phone you get the app itself. The five characters are plain CSS, and their eyes follow your cursor.

The demo has no server and no database. It runs in your browser, starts from [`src/data/sampleData.js`](src/data/sampleData.js) and resets when you reload. Every person, number, address and payment ID in it is made up.

<details>
<summary><b>Run it yourself</b></summary>

```bash
git clone https://github.com/manassuryawanshi/roomie.git
cd roomie
npm install
npm run dev
```

</details>

---

Designed and built by [Manas Suryawanshi](https://manassuryawanshi.vercel.app/).
