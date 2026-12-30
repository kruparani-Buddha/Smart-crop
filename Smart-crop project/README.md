# Smart Crop Store

## Run locally

Use two terminals. Do not open `index.html` with VS Code Live Server: this is a Vite/React app and must be served by Vite.

In the first terminal:

```powershell
Set-Location "Smart-crop project"
npm run dev
```

Open the localhost URL printed by Vite (normally `http://localhost:5173`).

In a second terminal:

```powershell
Set-Location "Smart-crop-backend"
npm start
```

The backend listens on port `5000` by default. Registration, login, and order storage also require a MongoDB instance; set `MONGO_URI` in the backend process environment to its connection string. The voice assistant API works without MongoDB.

Voice input requires a browser that supports the Web Speech Recognition API (for example, Chrome) and microphone permission. Browser microphone access is normally limited to HTTPS or localhost.

## Deployment configuration

- Set `VITE_API_URL` for the frontend to the backend origin, without the `/api` suffix. The local default is `http://localhost:5000`.
- Set `MONGO_URI`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` in the backend environment. Keep the Razorpay secret out of frontend variables and source control.
- The backend returns the public Razorpay key ID with each payment order; no payment key is hardcoded in the frontend.

## Checks

From `Smart-crop project`, run `npm run build` and `npm run lint`.
