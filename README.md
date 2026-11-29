# ROAST.AI

A dark, responsive AI roasting website with text roasting, three heat levels, local roast history, and image commentary.

## Stack
- HTML/CSS/Vanilla JavaScript
- Node.js serverless API on Vercel
- Gemini API for text and image understanding
- Browser localStorage for roast history

## Requirements
- Node.js 20+
- A Gemini API key, subject to Google AI Studio eligibility, model availability, quotas, and current terms
- Vercel account for deployment

## Run locally
1. Install Node.js.
2. Extract this folder and open a terminal inside it.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Put your API key in `.env`.
6. Run `npx vercel dev` and open the local URL it prints.

Do not commit `.env` or expose the API key in frontend JavaScript.

## Deploy free-tier prototype to Vercel
1. Create a GitHub repository and upload the project files (not `.env` and not `node_modules`).
2. Import the repository at https://vercel.com/new.
3. In Vercel Project Settings → Environment Variables, add:
   - Name: `GEMINI_API_KEY`
   - Value: your API key
   - Environments: Production, Preview, Development as needed\n   - Optional: `GEMINI_MODEL` = `gemini-2.5-flash` (change this if Google changes model availability)
4. Deploy.
5. Open the generated URL and test text and image roasts.

Free-plan quotas and provider terms can change. Do not add billing or payment details unless you understand and approve the costs. If you are under 18, ask a parent or guardian to review provider account eligibility and any API-key setup.

## Image handling
Images are sent to the AI provider through the backend to generate commentary. Tell users this clearly. Images are not saved in this app's history; roast text is saved in the current browser's localStorage.

## Notes
- This starter is intended for a small personal prototype, not a public high-traffic service.
- Add rate limiting, abuse prevention, authentication, and monitoring before opening it to the public.
- The backend has a basic input length and image-size limit.
- Roasts are intentionally constrained to playful humour and avoid targeting protected or sensitive personal traits.
