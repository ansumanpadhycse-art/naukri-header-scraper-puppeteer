const express = require('express');
const cron = require('node-cron');
const { extractCookiesAndNkparam } = require('./scraper');

const app = express();
const PORT = process.env.PORT || 3000;

// Store extracted cookies and nkparam pairs
let extractedData = [];

// Express routes
app.get('/', (req, res) => {
  res.json({
    message: 'Naukri Cookie Extractor Server',
    totalExtracted: extractedData.length,
    lastUpdate: extractedData.length > 0 ? extractedData[0].timestamp : null
  });
});

app.get('/data', (req, res) => {
  res.json({
    count: extractedData.length,
    data: extractedData
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Function to run the extraction process
async function runExtraction() {
  console.log(`[${new Date().toISOString()}] Starting extraction process...`);

  const batchData = [];
  const totalRuns = 12; // Extract 12 fresh cookies and nkparam pairs

  for (let i = 1; i <= totalRuns; i++) {
    try {
      console.log(`[${new Date().toISOString()}] Extraction ${i}/${totalRuns}...`);

      const result = await extractCookiesAndNkparam();

      if (result) {
        batchData.push({
          ...result,
          timestamp: new Date().toISOString(),
          batchNumber: i
        });
        console.log(`[${new Date().toISOString()}] Successfully extracted pair ${i}`);
      } else {
        console.log(`[${new Date().toISOString()}] Failed to extract pair ${i}`);
      }

      // Small delay between extractions to avoid rate limiting
      if (i < totalRuns) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Error in extraction ${i}:`, error.message);
    }
  }

  // Replace old data with new batch
  extractedData = batchData;

  console.log(`[${new Date().toISOString()}] Extraction complete. Total extracted: ${batchData.length}`);

  // Return the extracted data
  return batchData;
}

// Manual extraction trigger endpoint
app.get('/extract', async (req, res) => {
  try {
    console.log(`[${new Date().toISOString()}] Manual extraction triggered via API`);

    // Run extraction and get the results
    const results = await runExtraction();

    // Return the array of extracted data
    res.json({
      success: true,
      message: 'Extraction completed successfully',
      count: results.length,
      data: results
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error in manual extraction:`, error);
    res.status(500).json({
      success: false,
      message: 'Extraction failed',
      error: error.message
    });
  }
});

// POST endpoint as well (alternative to GET)
app.post('/extract', async (req, res) => {
  try {
    console.log(`[${new Date().toISOString()}] Manual extraction triggered via API (POST)`);

    // Run extraction and get the results
    const results = await runExtraction();

    // Return the array of extracted data
    res.json({
      success: true,
      message: 'Extraction completed successfully',
      count: results.length,
      data: results
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error in manual extraction:`, error);
    res.status(500).json({
      success: false,
      message: 'Extraction failed',
      error: error.message
    });
  }
});

// Cron job: Run every 5 hours
// Format: minute hour day month weekday
cron.schedule('0 */5 * * *', async () => {
  console.log(`[${new Date().toISOString()}] Cron job triggered`);
  await runExtraction();
});

// Run extraction on server start (don't block server startup)
runExtraction().catch(err => {
  console.error('Error in initial extraction:', err);
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Next cron job will run in 5 hours`);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please stop the other process or use a different port.`);
    process.exit(1);
  } else {
    console.error('Server error:', e);
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  process.exit(0);
});

