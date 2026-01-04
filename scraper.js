const puppeteer = require('puppeteer');

const TARGET_URL = 'https://www.naukri.com/fullstack-development-jobs?k=fullstack%20development';
const API_URL_PATTERN = 'jobapi/v3/search';

/**
 * Extracts cookies and nkparam from naukri.com
 * @returns {Promise<{cookies: string, nkparam: string}|null>}
 */
async function extractCookiesAndNkparam() {
  let browser = null;
  
  try {
    // Launch browser with new headless mode
    browser = await puppeteer.launch({
      headless: 'new',
      executablePath:
        process.env.NODE_ENV === "production" && process.env.PUPPETEER_EXECUTABLE_PATH
          ? process.env.PUPPETEER_EXECUTABLE_PATH
          : puppeteer.executablePath(),
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled'
      ]
    });
    
    const page = await browser.newPage();
    
    // Set user agent to match the curl example
    await page.setUserAgent('Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36');
    
    // Variables to store extracted data
    let nkparam = null;
    let cookies = null;
    
    // Use Chrome DevTools Protocol to capture request headers
    const client = await page.target().createCDPSession();
    await client.send('Network.enable');
    
    // Helper function to get header case-insensitively
    const getHeader = (headers, headerName) => {
      const lowerHeaderName = headerName.toLowerCase();
      for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === lowerHeaderName) {
          return value;
        }
      }
      return null;
    };
    
    // Promise to capture nkparam from network requests using CDP
    const nkparamPromise = new Promise((resolve) => {
      let resolved = false;
      
      const handler = (params) => {
        if (resolved) return;
        
        try {
          if (params.request && params.request.url && params.request.url.includes(API_URL_PATTERN)) {
            const headers = params.request.headers || {};
            
            // Log the URL to confirm we found the right request
            console.log('Found API request:', params.request.url.substring(0, 100) + '...');
            
            // Try to get nkparam (case-insensitive)
            const nkparamValue = getHeader(headers, 'nkparam');
            
            if (nkparamValue) {
              nkparam = nkparamValue;
              console.log('✓ Successfully captured nkparam');
              resolved = true;
              client.off('Network.requestWillBeSent', handler);
              resolve(nkparam);
            } else {
              // Log available headers for debugging
              const headerKeys = Object.keys(headers).filter(h => 
                h.toLowerCase().includes('nk') || 
                h.toLowerCase().includes('param') ||
                h.toLowerCase().includes('auth')
              );
              if (headerKeys.length > 0) {
                console.log('Available similar headers:', headerKeys);
              }
            }
          }
        } catch (error) {
          console.error('Error in CDP handler:', error);
        }
      };
      
      client.on('Network.requestWillBeSent', handler);
      
      // Timeout after 30 seconds
      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          client.off('Network.requestWillBeSent', handler);
          console.log('Timeout: nkparam not found within 30 seconds');
          resolve(null);
        }
      }, 30000);
    });
    
    // Navigate to the page (listener is already set up)
    console.log('Navigating to:', TARGET_URL);
    await page.goto(TARGET_URL, {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    
    // Wait for the API call to be made
    console.log('Waiting for API request...');
    await nkparamPromise;
    
    // Wait a bit more to ensure cookies are set
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // If nkparam still not found, try waiting for response and get request headers
    if (!nkparam) {
      console.log('Trying alternative method: waiting for response...');
      try {
        const response = await page.waitForResponse(
          (response) => response.url().includes(API_URL_PATTERN),
          { timeout: 10000 }
        );
        
        if (response) {
          const request = response.request();
          const headers = request.headers();
          nkparam = getHeader(headers, 'nkparam');
          
          if (nkparam) {
            console.log('✓ Successfully captured nkparam from response request');
          }
        }
      } catch (error) {
        console.log('Response method also failed:', error.message);
      }
    }
    
    // Get cookies from the page
    const cookieObjects = await page.cookies();
    cookies = cookieObjects
      .filter(cookie => cookie.name !== 'g_state')
      .map(cookie => `${cookie.name}=${cookie.value}`)
      .join('; ');
    
    console.log(`✓ Cookies extracted: ${cookieObjects.length} cookies`);
    console.log(`${nkparam ? '✓' : '✗'} nkparam extracted: ${nkparam ? 'Yes' : 'No'}`);
    
    if (nkparam) {
      console.log('nkparam value (first 50 chars):', nkparam.substring(0, 50) + '...');
    }
    
    await client.detach();
    await browser.close();
    
    if (cookies && nkparam) {
      return {
        cookie: cookies,  // Changed from 'cookies' to 'cookie' for axios compatibility
        nkparam
      };
    } else {
      console.log('Failed to extract cookies or nkparam');
      if (!cookies) console.log('✗ Cookies not found');
      if (!nkparam) console.log('✗ nkparam not found');
      return null;
    }
    
  } catch (error) {
    console.error('Error in extractCookiesAndNkparam:', error);
    if (browser) {
      await browser.close().catch(() => {});
    }
    return null;
  }
}

module.exports = {
  extractCookiesAndNkparam
};
