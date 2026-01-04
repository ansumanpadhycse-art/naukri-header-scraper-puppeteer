# Naukri Cookie & nkparam Extractor

An Express server with Puppeteer that automatically extracts fresh cookies and nkparam headers from naukri.com using a cron job that runs every 5 hours.

## Features

- Automated extraction of cookies and nkparam from naukri.com
- Cron job runs every 5 hours
- Extracts 12 fresh cookie/nkparam pairs per run
- Express API to view extracted data
- Headless browser automation using Puppeteer

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

The server will:
- Start on `http://localhost:3000` (or PORT environment variable)
- Run an initial extraction immediately
- Schedule cron jobs to run every 5 hours

## API Endpoints

- `GET /` - Server status and extraction info
- `GET /data` - View all extracted cookies and nkparam pairs
- `GET /extract` or `POST /extract` - Manually trigger extraction (returns all extracted data)
- `GET /health` - Health check endpoint

## How It Works

1. The cron job triggers every 5 hours
2. For each run, it opens a new browser instance 12 times
3. Each browser instance:
   - Navigates to naukri.com job search page
   - Monitors network requests using Chrome DevTools Protocol
   - Captures the `nkparam` header from the API request
   - Extracts all cookies from the browser
   - Closes the browser
4. All extracted pairs are stored in memory and accessible via API

## Usage

The extracted cookies and nkparam can be used in your scraping project. Access them via the `/data` endpoint:

```bash
curl http://localhost:3000/data
```

Each entry contains:
- `cookie`: Cookie string in format "name=value; name2=value2; ..." (ready for axios headers)
- `nkparam`: The nkparam header value
- `timestamp`: ISO timestamp of when it was extracted
- `batchNumber`: The sequence number in the batch

## Environment Variables

- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment mode (set to "production" for deployment)
- `PUPPETEER_EXECUTABLE_PATH`: Path to Chrome executable (set automatically in Docker)

## Deployment to Render

This app is ready for deployment to Render using Docker:

1. Push your code to a Git repository (GitHub, GitLab, etc.)
2. In Render dashboard, create a new "Web Service"
3. Connect your repository
4. Render will automatically detect the Dockerfile
5. Set environment variables (they're pre-configured in render.yaml):
   - `NODE_ENV=production`
   - `PORT=3000`
   - `PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable`

The Dockerfile uses the official Puppeteer Docker image which includes all necessary dependencies for Chrome/Chromium.

## Notes

- The extraction process takes time as it opens 12 separate browser instances
- Browser instances are closed after each extraction
- Data is stored in memory and will be lost on server restart
- For persistent storage, modify the code to save to a database or file
- On Render free tier, services spin down after 15 minutes of inactivity but will restart on the next request

