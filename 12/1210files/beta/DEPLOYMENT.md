# Castle Online - Deployment Guide

## Project Status
✅ Backend Server: Running on port 5000
✅ WebSocket Multiplayer: Active and working
✅ Frontend: Ready for deployment

## Deployment Options

### Option 1: Frontend on Netlify + Backend on Railway (Recommended)

**Step 1: Deploy Backend to Railway**
1. Go to [railway.app](https://railway.app)
2. Connect your GitHub repo or upload this project
3. Set Node.js as the runtime
4. Set start command: `cd ./12/1210files/beta/backend && npm start`
5. Railway will give you a public URL (e.g., `https://your-app.railway.app`)

**Step 2: Update Frontend WebSocket URL**
- In `frontend/script.js`, change line 1-4:
```javascript
const WEBSOCKET_URL = (() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const backendURL = 'YOUR_RAILWAY_URL'; // e.g., https://your-app.railway.app
    return `${protocol.replace('https', 'wss').replace('http', 'ws')}//${backendURL.split('//')[1]}/ws`;
})();
```

**Step 3: Deploy Frontend to Netlify**
1. Go to [netlify.com](https://netlify.com)
2. Connect your GitHub repo
3. Build command: `echo "Ready"`
4. Publish directory: `12/1210files/beta/frontend`
5. Deploy!

### Option 2: Full App on Railway (Simplest)

1. Go to [railway.app](https://railway.app)
2. Import this project
3. Set Node.js runtime
4. Start command: `cd ./12/1210files/beta/backend && npm start`
5. Railway handles everything - no configuration needed!

### Option 3: Full App on Heroku

1. Install [Heroku CLI](https://devcenter.heroku.com/articles/heroku-cli)
2. Run: `heroku login`
3. Create Procfile in `./12/1210files/beta/`:
```
web: node backend/server.js
```
4. Deploy: `git push heroku main`

## What's Configured

- ✅ Server listens on PORT environment variable (defaults to 5000)
- ✅ WebSocket server at `/ws` endpoint
- ✅ Static file serving for frontend
- ✅ Proper CORS headers configured
- ✅ Cache control headers set

## Testing Locally

Your game is currently running at: **http://0.0.0.0:5000**
- Works with multiplayer
- All features functional
- WebSocket connections active

## Important Notes

- **Netlify limitation**: Cannot host Node.js WebSocket servers directly
- **Railway advantage**: Best for Node.js apps with WebSocket support
- **Multiplayer**: Works anywhere with proper backend deployment
- **Frontend files**: Located in `./12/1210files/beta/frontend/`

## Next Steps

1. Choose a deployment platform (Railway recommended)
2. Deploy your backend
3. Update WebSocket URL in frontend if using Netlify
4. Deploy frontend
5. Test multiplayer on the live site!
