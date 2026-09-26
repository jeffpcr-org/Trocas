// The config module validates this at import time, exactly as the app does. Tests get a local,
// obviously non-production address.
process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3333';
