# Again-gain 🎵

Personalized, ad-free music web application with lyrics synchronization, official video matching, offline local vault, and resilient search instance fallback.

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm 9+

### Development
```bash
npm install
npm run dev
```

### Verification & Testing
```bash
npm run lint
npm test
npm run build
```

---

## Deploy (Vercel)

### Project Configuration
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

### Environment Variables
- `YOUTUBE_API_KEY`: Server-side secret for `/api/yt-search` and `/api/yt-videos` fallback. Configure under **Vercel Project Settings > Environment Variables**.
  > **Security Note**: Never prefix with `VITE_`. The key is exclusively accessed by serverless functions and is never bundled into client JavaScript.

### Multiple GitHub Accounts Note
If managing multiple GitHub accounts (e.g. personal vs. work) on the same machine:
1. Ensure your git author and remote push configuration use the designated account (`wolf7373`):
   ```bash
   git config user.name "wolf7373"
   git config user.email "<your-email>"
   ```
2. In the Vercel dashboard, import the repository while signed in to the `wolf7373` GitHub organization/profile.
